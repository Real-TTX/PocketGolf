using System.Numerics;

namespace PocketGolf.Web.Game;

internal sealed class Golfer(string id, string name, string skin, bool isBot)
{
    public string Id { get; } = id;
    public string Name { get; } = name;
    public string Skin { get; set; } = skin;
    public string Club { get; set; } = "classic";
    public bool IsBot { get; } = isBot;
    public Vector2 Position;
    public Vector2 Velocity;
    public float Height;
    public float VerticalSpeed;
    public bool Airborne;
    public float Clock;
    public BallImpact? Impact;
    public Vector3 Previous;
    public Vector3? LastLie;
    // Physics uses (X, Z, bottom of ball). A common radius cancels for pairs.
    public Vector3 Center => new(Position, Height);
    public int MovingSteps;
    public int PortalPasses;
    public void RememberLie()
    {
        LastLie = Center;
        MovingSteps = PortalPasses = 0;
    }

    // Keep the most recent impact between network frames. Suppress resting contact chatter.
    public void Mark(string kind, float strength, Vector3? point = null, float lag = 0)
    {
        if (strength < .07f) return;
        float time = Math.Max(0, Clock - lag);
        if (Impact is { } last && last.Time >= time && last.Strength > strength &&
            kind is not ("reset" or "launch")) return;
        var at = point ?? Center;
        Impact = new((Impact?.Seq ?? 0) + 1, kind, Math.Min(1, strength), at.X, at.Z, at.Y, time);
    }
    public float RouteProgress = -1;
    public float RouteSpeed;
    public float PhaseSeconds;
    public int Strokes;
    public bool Holed;
    public bool Capped;
    public int Wins;
    public double BotDelay;
    public List<int> Scores { get; } = [];
}

internal static class BallPhysics
{
    internal const float Radius = .31f;
    internal const float Friction = 4.5f;
    internal const float MaxSpeed = 23f;

    // Index the course's IReadOnlyLists in the 100 Hz loops. Enumerating
    // them via the interface allocates an iterator for every moving ball.
    internal static void Step(Hole hole, List<Golfer> players, float dt, float time = 0)
    {
        foreach (var ball in players)
        {
            if (ball.Holed) continue;
            ball.Previous = ball.Center;
            ball.Clock = time;
            if (!ball.Airborne && ball.RouteProgress < 0 && (ball.LastLie == null || ball.Velocity == Vector2.Zero))
                ball.RememberLie();
            ball.PhaseSeconds = Math.Max(0, ball.PhaseSeconds - dt);
            if (ball.RouteProgress >= 0) { ShortcutPhysics.Transit(hole, ball, dt); continue; }
            var onBridge = ShortcutPhysics.RideBridge(hole.Shortcut, ball, time, dt);
            if (!onBridge && !ball.Airborne && ball.Velocity == Vector2.Zero) continue;
            var previous = ball.Position;
            TrickPhysics.Field(hole, ball, dt, time);
            SeventhHolePhysics.Field(hole, ball, time, dt);
            var beforeImpact = ball.Impact;
            Move(hole, ball, dt, time, onBridge);
            if (ball.Holed) continue;
            if (ball.Impact != beforeImpact && ball.Impact?.Kind == "reset") continue;
            TrickPhysics.Enter(hole, ball, previous, time);
            ShortcutPhysics.Enter(hole, ball, previous);
            FinalePhysics.Cross(hole, ball, previous);
            CupPhysics.Roll(hole, ball);
        }

        for (var i = 0; i < players.Count; i++)
        {
            if (players[i].Holed || players[i].RouteProgress >= 0) continue;
            for (var j = i + 1; j < players.Count; j++)
            {
                if (!players[j].Holed && players[j].RouteProgress < 0) BallContacts.Resolve(players[i], players[j], dt);
            }
        }

        // A ball touching a wall can also be nudged by another ball in the same step.
        foreach (var ball in players)
        {
            if (ball.Holed || ball.RouteProgress >= 0) continue;
            Track.Rails(hole, ball);
            if (ball.Airborne && Outside(hole, ball)) continue;
            BlockSides(hole, ball);
            TrickPhysics.Contact(hole, ball, time);
            SeventhHolePhysics.Contact(hole, ball, time);
            Track.MovingBarrier(hole, ball, time);
            if (hole.Finale is { Kind: "clock" } clock)
                Track.MovingBarrier(hole, ball, time, FinalePhysics.ClockGate(clock));
            Track.Rails(hole, ball);
            // Mechanical bumpers can add energy. Keep their fastest kicks within one radius per step.
            if (ball.Velocity.LengthSquared() > 30 * 30) ball.Velocity = Vector2.Normalize(ball.Velocity) * 30;
            CupPhysics.Roll(hole, ball);
        }
    }

    private static void Move(Hole hole, Golfer ball, float dt, float time, bool onBridge)
    {
        var oldHeight = ball.Height;
        var oldPosition = ball.Position;
        var onBow = hole.Shortcut is { Kind: "bow" } prow && !ball.Airborne &&
            ShortcutPhysics.Surface(prow, oldPosition, time) is float deck && Math.Abs(oldHeight - deck) < .025f;
        var bowGrade = onBow && oldPosition.Y < hole.Shortcut!.FarZ + 3.4f ? -1.8f / 3.4f : 0;
        var leftRamp = RampAt(hole, oldPosition);
        if (!ball.Airborne)
        {
            var grade = onBow ? bowGrade : onBridge ? MathF.Tan(ShortcutPhysics.Angle(hole.Shortcut!, time))
                : Track.Slope(hole, oldPosition.Y) - (leftRamp == null ? 0 : leftRamp.Height / leftRamp.Depth);
            ball.Velocity.Y -= hole.Track.Gravity * grade / (1 + grade * grade) * dt;
        }
        var lie = hole.Track.Lie;
        var onPatch = hole.Tricks.Count == 0 && Math.Abs(oldPosition.X - lie.X) < lie.Width / 2 && Math.Abs(oldPosition.Y - lie.Z) < lie.Depth / 2;
        var drag = onPatch ? lie.Drag : hole.Track.Drag;
        if (!ball.Airborne && onPatch && lie.Kind == "boost") ball.Velocity.Y -= 4.5f * dt;
        if (SeventhHolePhysics.OnIce(hole, oldPosition)) drag = .95f;
        drag = TrickPhysics.Drag(hole, ball, drag, time);
        var speed = ball.Velocity.Length();
        if (speed > 0)
        {
            var nextSpeed = ball.Airborne ? speed : Math.Max(0, speed - drag * dt);
            var direction = ball.Velocity / speed;
            ball.Position += direction * ((speed + nextSpeed) * .5f * dt);
            ball.Velocity = nextSpeed < .05f ? Vector2.Zero : direction * nextSpeed;
        }
        Track.Rails(hole, ball);

        var nextRamp = RampAt(hole, ball.Position);
        // A roll can climb a continuous incline over this step. The tall end and sides
        // of a wedge remain solid when approached from below.
        var climb = nextRamp == null ? 0 : Math.Max(0, oldPosition.Y - ball.Position.Y) * nextRamp.Height / nextRamp.Depth;
        var surfaceChange = Track.Floor(hole, ball.Position.Y) - Track.Floor(hole, oldPosition.Y);
        if (onBridge) surfaceChange = (ball.Position.Y - oldPosition.Y) * MathF.Tan(ShortcutPhysics.Angle(hole.Shortcut!, time));
        if (onBow) surfaceChange = (ShortcutPhysics.Surface(hole.Shortcut, ball.Position, time) ?? oldHeight) - oldHeight;
        var support = SupportHeight(hole, ball.Position, oldHeight + Math.Max(0, surfaceChange) + climb + .012f, time, ball.PhaseSeconds > 0);
        if (!ball.Airborne && oldHeight + surfaceChange > support + .012f && (leftRamp == null || leftRamp != nextRamp))
        {
            float slope = onBow && ball.Position.Y < hole.Shortcut!.FarZ ? bowGrade :
                leftRamp == null ? 0 : -leftRamp.Height / leftRamp.Depth;
            // Redirect the approach speed into the tangent at the lip. Sideways
            // speed is unaffected. A steep lip trades carry for height.
            if (slope != 0) ball.Velocity.Y /= MathF.Sqrt(1 + slope * slope);
            Launch(ball, slope * ball.Velocity.Y);
        }
        else if (!ball.Airborne && !onBridge && !onBow && leftRamp == null && nextRamp == null &&
            Math.Abs(oldHeight - Track.Floor(hole, oldPosition.Y)) < .015f && Math.Abs(ball.Velocity.Y) > 7)
        {
            // A fast roll carries over a convex crest instead of snapping downhill.
            var rise = Track.Slope(hole, oldPosition.Y) * ball.Velocity.Y;
            var nextRise = Track.Slope(hole, ball.Position.Y) * ball.Velocity.Y;
            if (rise - nextRise > 2.4f && rise >= 0)
                Launch(ball, Math.Min(4, rise));
        }
        if (ball.Airborne)
        {
            ball.Height += ball.VerticalSpeed * dt - .5f * hole.Track.Gravity * dt * dt;
            ball.VerticalSpeed -= hole.Track.Gravity * dt;
            if (Outside(hole, ball))
            {
                // A high cut can cross a bend. It is only out if it comes down off the course.
                if (!AboveRail(hole, ball) || Math.Abs(ball.Position.Y) > hole.Length / 2 + 5)
                    Recover(hole, ball, time);
                return;
            }
            if (ball.Height <= support && !CupPhysics.OverOpening(hole, ball, support))
                Land(hole, ball, support, drag, time);
            if (ball.Holed) return;
        }
        else
            ball.Height = support;
        var top = ShortcutPhysics.Surface(hole.Shortcut, ball.Position, time);
        if (top is float roof)
        {
            if (oldHeight + 2 * Radius <= roof - .21f && ball.Height + 2 * Radius >= roof - .22f && ball.VerticalSpeed > 0)
            {
                ball.Height = roof - .22f - 2 * Radius;
                ball.Mark("rail", ball.VerticalSpeed / 9);
                ball.VerticalSpeed *= -.55f;
            }
            if (ShortcutPhysics.Surface(hole.Shortcut, oldPosition, time) == null && ball.Height < roof - .015f && ball.Height + 2 * Radius > roof - .22f)
            {
                ball.Position = oldPosition;
                var route = hole.Shortcut!;
                var normal = oldPosition.Y > ShortcutPhysics.TipZ(route, time) ? Vector2.UnitY :
                    oldPosition.Y < route.FarZ ? -Vector2.UnitY : new Vector2(Math.Sign(oldPosition.X - route.X), 0);
                Reflect(ball, normal);
            }
        }
        if (hole.Shortcut is { Kind: "ship" or "bow" } ship && ball.Height < ship.Y - .02f &&
            ball.Height + 2 * Radius > .24f && ball.Position.Y >= ship.FarZ - Radius && ball.Position.Y <= ship.NearZ + Radius)
        {
            float immersion = Math.Clamp((ball.Height + 2 * Radius - .24f) / (ship.Y - .46f), 0, 1);
            float hull = ShortcutPhysics.HalfWidth(ship, ball.Position.Y) * float.Lerp(.52f, 1, immersion);
            BounceBox(ball, new(ship.X, (ship.NearZ + ship.FarZ) / 2), new(hull, (ship.NearZ - ship.FarZ) / 2));
        }
        ShortcutPhysics.PipeWall(hole, ball, oldPosition);
        var span = hole.Track.Span;
        if (span.Kind == "tunnel")
        {
            var entry = hole.Track.Sections[span.First]; var exit = hole.Track.Sections[span.Last];
            var ceiling = Track.Floor(hole, ball.Position.Y) + 2f;
            if (ball.Position.Y <= entry.Z && ball.Position.Y >= exit.Z && ball.Height + Radius * 2 > ceiling)
            {
                if (oldPosition.Y > entry.Z || oldPosition.Y < exit.Z)
                {
                    ball.Position.Y = oldPosition.Y;
                    Reflect(ball, new(0, oldPosition.Y > entry.Z ? 1 : -1));
                }
                else
                {
                    ball.Height = Math.Min(ball.Height, ceiling - 2 * Radius);
                    ball.Mark("rail", ball.VerticalSpeed / 9);
                    ball.VerticalSpeed = -Math.Abs(ball.VerticalSpeed) * .6f;
                }
            }
        }

        BlockSides(hole, ball);
    }

    internal static void Jump(Hole hole, Golfer ball)
    {
        // A running jump keeps the heading and costs some of the remaining roll.
        // Full hops clear a low rail, gentle putts only pop up a fraction as high.
        var speed = ball.Velocity.Length();
        var lift = hole.Chip.Lift * Math.Min(.72f, .36f + .045f * speed);
        ball.Velocity *= 1 - Math.Min(.5f, 1.65f / speed);
        Launch(ball, lift);
    }

    internal static void Launch(Golfer ball, float lift)
    {
        ball.Airborne = true;
        ball.VerticalSpeed = lift;
        ball.Mark("launch", Math.Abs(lift) / 8);
    }

    private static void Land(Hole hole, Golfer ball, float support, float drag, float time)
    {
        var ramp = RampAt(hole, ball.Position);
        var floor = Track.Floor(hole, ball.Position.Y);
        var onDeck = ShortcutPhysics.Surface(hole.Shortcut, ball.Position, time) is float top &&
            Math.Abs(top - support) < .02f;
        var grade = Math.Abs(support - floor) < .02f ? Track.Slope(hole, ball.Position.Y) : 0;
        if (ramp != null && support > floor && !onDeck) grade = Track.Slope(hole, ball.Position.Y) - ramp.Height / ramp.Depth;
        var impact = Math.Max(0, grade * ball.Velocity.Y - ball.VerticalSpeed);
        var soft = drag > hole.Track.Drag * 1.25f;
        var spring = onDeck ? .13f : soft ? .07f : drag <= 2 ? .46f : .335f;
        var rebound = Math.Min(4.4f, impact * spring);
        // A downward impact redirects some of the impulse downhill. Absorb the rest
        // in the turf, especially in sand and honey. Cut off micro-bounces completely.
        if (rebound < 1.1f || impact < 2.5f) rebound = 0;
        ball.Height = support;
        ball.Velocity.Y -= (impact + rebound) * grade / (1 + grade * grade);
        ball.Velocity *= 1 - Math.Clamp(impact * (soft ? .047f : onDeck ? .009f : .0175f), .015f, .43f);
        ball.Airborne = rebound > 0;
        ball.VerticalSpeed = ball.Airborne ? grade * ball.Velocity.Y + rebound : 0;
        if (impact > 1.25f) ball.Mark("land", impact / 10);
    }

    internal static bool AboveRail(Hole h, Golfer ball)
    {
        if (!ball.Airborne) return false;
        var span = h.Track.Span;
        var z = ball.Position.Y;
        var inSpan = z <= h.Track.Sections[span.First].Z && z >= h.Track.Sections[span.Last].Z;
        var height = inSpan ? span.Kind switch { "bridge" => .99f, "tunnel" => 2.52f, _ => .354f } : .354f;
        return ball.Height > Track.Floor(h, z) + height;
    }

    private static bool Outside(Hole h, Golfer ball)
    {
        var at = Track.At(h.Track, ball.Position.Y);
        return Math.Abs(ball.Position.X - at.X) > at.Half || Math.Abs(ball.Position.Y) > h.Length / 2;
    }

    internal static void Recover(Hole h, Golfer ball, float time)
    {
        var lie = ball.LastLie ?? new Vector3(h.Tee.X, h.Tee.Z, Track.Floor(h, h.Tee.Z));
        ball.Position = new(lie.X, lie.Y);
        ball.Height = SupportHeight(h, ball.Position, lie.Z + .02f, time, false);
        ball.Velocity = Vector2.Zero;
        ball.VerticalSpeed = 0;
        ball.Airborne = false;
        ball.RouteProgress = -1;
        ball.PhaseSeconds = 0;
        ball.Previous = ball.Center;
        ball.Mark("reset", 1);
    }

    private static Ramp? RampAt(Hole hole, Vector2 position)
    {
        for (int i = 0; i < hole.Ramps.Count; i++)
        {
            var r = hole.Ramps[i];
            if (Math.Abs(position.X - r.X) <= r.Width / 2 && Math.Abs(position.Y - r.Z) <= r.Depth / 2)
                return r;
        }
        return null;
    }

    private static float RampHeight(Ramp r, float z) => r.Height * Math.Clamp(.5f - (z - r.Z) / r.Depth, 0, 1);

    private static float SupportHeight(Hole hole, Vector2 pos, float ceiling, float time, bool phased)
    {
        var ramp = RampAt(hole, pos);
        var rampY = ramp == null ? 0 : RampHeight(ramp, pos.Y);
        var floor = Track.Floor(hole, pos.Y);
        var support = floor + rampY <= ceiling ? floor + rampY : floor;
        if (ShortcutPhysics.Surface(hole.Shortcut, pos, time) is float topY && topY <= ceiling) support = Math.Max(support, topY);
        if (phased) return support;
        for (int i = 0; i < hole.Obstacles.Count; i++)
        {
            var obstacle = hole.Obstacles[i];
            var top = Track.Floor(hole, obstacle.Z) + obstacle.Height;
            if (top > ceiling || top <= support) continue;
            var offset = pos - new Vector2(obstacle.X, obstacle.Z);
            var onTop = obstacle.Kind == "post"
                ? offset.LengthSquared() <= obstacle.Width * obstacle.Width * .25f
                : Math.Abs(offset.X) <= obstacle.Width / 2 && Math.Abs(offset.Y) <= obstacle.Depth / 2;
            if (onTop) support = top;
        }
        return support;
    }

    private static void BlockSides(Hole hole, Golfer ball)
    {
        for (int i = 0; i < hole.Obstacles.Count; i++)
            BounceObstacle(hole, ball, hole.Obstacles[i]);
        for (int i = 0; i < hole.Ramps.Count; i++)
        {
            var ramp = hole.Ramps[i];
            if (ball.Height >= Track.Floor(hole, ball.Position.Y) + RampHeight(ramp, ball.Position.Y) - .015f) continue;
            BounceBox(ball, new(ramp.X, ramp.Z), new(ramp.Width * .5f, ramp.Depth * .5f));
        }
    }

    private static void BounceObstacle(Hole hole, Golfer ball, Obstacle obstacle)
    {
        if (ball.PhaseSeconds > 0 || ball.Height >= Track.Floor(hole, obstacle.Z) + obstacle.Height - .012f) return;
        var center = new Vector2(obstacle.X, obstacle.Z);
        var delta = ball.Position - center;
        if (obstacle.Kind == "post")
        {
            var clearance = Radius + obstacle.Width * .5f;
            if (delta.LengthSquared() >= clearance * clearance) return;
            var normal = delta == Vector2.Zero ? Vector2.UnitX : Vector2.Normalize(delta);
            ball.Position = center + normal * clearance;
            Reflect(ball, normal);
            return;
        }

        BounceBox(ball, center, new(obstacle.Width * .5f, obstacle.Depth * .5f));
    }

    internal static void BounceBox(Golfer ball, Vector2 center, Vector2 half)
    {
        var delta = ball.Position - center;
        var nearest = Vector2.Clamp(delta, -half, half);
        var offset = delta - nearest;
        var distanceSquared = offset.LengthSquared();
        if (distanceSquared >= Radius * Radius) return;

        Vector2 outward;
        if (distanceSquared > .0000001f)
        {
            outward = Vector2.Normalize(offset);
        }
        else if (half.X - Math.Abs(delta.X) < half.Y - Math.Abs(delta.Y))
        {
            outward = new Vector2(delta.X >= 0 ? 1 : -1, 0);
            nearest.X = outward.X * half.X;
        }
        else
        {
            outward = new Vector2(0, delta.Y >= 0 ? 1 : -1);
            nearest.Y = outward.Y * half.Y;
        }
        ball.Position = center + nearest + outward * Radius;
        Reflect(ball, outward);
    }

    internal static void Reflect(Golfer ball, Vector2 normal, Vector2 moving = default, float? bounce = null)
    {
        var speed = -Vector2.Dot(ball.Velocity - moving, normal);
        if (speed <= 0) return;
        // A bank carries the tangent, even on a shallow cut. Feathered touches die at the cushion.
        var restitution = bounce ?? float.Lerp(.56f, .9f, Math.Clamp(speed / 8, 0, 1));
        ball.Velocity += (1 + restitution) * speed * normal;
        ball.Mark("rail", speed / 17);
    }
}

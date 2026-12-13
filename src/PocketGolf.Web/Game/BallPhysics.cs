using System.Numerics;

namespace PocketGolf.Web.Game;

internal sealed class Golfer(string id, string name, string skin, bool isBot)
{
    public string Id { get; } = id;
    public string Name { get; } = name;
    public string Skin { get; set; } = skin;
    public bool IsBot { get; } = isBot;
    public Vector2 Position;
    public Vector2 Velocity;
    public float Height;
    public float VerticalSpeed;
    public bool Airborne;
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
    private const float RailBounce = .77f;
    private const float BallBounce = .89f;

    internal static void Step(Hole hole, List<Golfer> players, float dt, float time = 0)
    {
        foreach (var ball in players)
        {
            if (ball.Holed) continue;
            ball.PhaseSeconds = Math.Max(0, ball.PhaseSeconds - dt);
            if (ball.RouteProgress >= 0) { ShortcutPhysics.Transit(hole, ball, dt); continue; }
            var onBridge = ShortcutPhysics.RideBridge(hole.Shortcut, ball, time, dt);
            if (!onBridge && !ball.Airborne && ball.Velocity == Vector2.Zero) continue;
            var previous = ball.Position;
            TrickPhysics.Field(hole, ball, dt, time);
            SeventhHolePhysics.Field(hole, ball, time, dt);
            Move(hole, ball, dt, time, onBridge);
            TrickPhysics.Enter(hole, ball, previous, time);
            ShortcutPhysics.Enter(hole, ball, previous);
            FinalePhysics.Cross(hole, ball, previous);
            Capture(hole, ball);
        }

        for (var i = 0; i < players.Count; i++)
        {
            if (players[i].Holed || players[i].RouteProgress >= 0) continue;
            for (var j = i + 1; j < players.Count; j++)
            {
                if (!players[j].Holed && players[j].RouteProgress < 0) Collide(players[i], players[j]);
            }
        }

        // A ball touching a wall can also be nudged by another ball in the same step.
        foreach (var ball in players)
        {
            if (ball.Holed || ball.RouteProgress >= 0) continue;
            Track.Rails(hole, ball);
            foreach (var obstacle in hole.Obstacles)
                BounceObstacle(hole, ball, obstacle);
            BlockRampSides(hole, ball);
            TrickPhysics.Contact(hole, ball, time);
            SeventhHolePhysics.Contact(hole, ball, time);
            Track.MovingBarrier(hole, ball, time);
            if (hole.Finale is { Kind: "clock" } clock)
                Track.MovingBarrier(hole, ball, time, FinalePhysics.ClockGate(clock));
            Track.Rails(hole, ball);
            Capture(hole, ball);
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
        if (!ball.Airborne) { var grade = onBow ? bowGrade : onBridge ? MathF.Tan(ShortcutPhysics.Angle(hole.Shortcut!, time)) : Track.Slope(hole, oldPosition.Y); ball.Velocity.Y -= hole.Track.Gravity * grade / (1 + grade * grade) * dt; }
        if (!ball.Airborne && leftRamp != null)
        {
            var slope = leftRamp.Height / leftRamp.Depth;
            ball.Velocity.Y += hole.Track.Gravity * slope / (1 + slope * slope) * dt;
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
            ball.Airborne = true;
            ball.VerticalSpeed = onBow && ball.Position.Y < hole.Shortcut!.FarZ ? ball.Velocity.Y * bowGrade : leftRamp == null ? 0 : -ball.Velocity.Y * leftRamp.Height / leftRamp.Depth;
        }
        if (ball.Airborne)
        {
            ball.Height += ball.VerticalSpeed * dt - .5f * hole.Track.Gravity * dt * dt;
            ball.VerticalSpeed -= hole.Track.Gravity * dt;
            if (ball.Height <= support && ball.VerticalSpeed <= 0)
            {
                ball.Height = support;
                ball.VerticalSpeed = 0;
                ball.Airborne = false;
                ball.Velocity *= .9f;
            }
        }
        else
            ball.Height = support;
        var top = ShortcutPhysics.Surface(hole.Shortcut, ball.Position, time);
        if (top is float roof)
        {
            if (oldHeight + 2 * Radius <= roof - .21f && ball.Height + 2 * Radius >= roof - .22f && ball.VerticalSpeed > 0)
            {
                ball.Height = roof - .22f - 2 * Radius; ball.VerticalSpeed *= -.55f;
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
            var ceiling = entry.Y + 2f;
            if (ball.Position.Y <= entry.Z && ball.Position.Y >= exit.Z && ball.Height + Radius * 2 > ceiling)
            {
                if (oldPosition.Y > entry.Z || oldPosition.Y < exit.Z)
                {
                    ball.Position.Y = oldPosition.Y;
                    Reflect(ball, new(0, oldPosition.Y > entry.Z ? 1 : -1));
                }
                else { ball.Height = Math.Min(ball.Height, ceiling - 2 * Radius); ball.VerticalSpeed = -Math.Abs(ball.VerticalSpeed) * .6f; }
            }
        }

        foreach (var obstacle in hole.Obstacles)
            BounceObstacle(hole, ball, obstacle);
        BlockRampSides(hole, ball);
    }

    private static Ramp? RampAt(Hole hole, Vector2 position)
    {
        foreach (var r in hole.Ramps)
            if (Math.Abs(position.X - r.X) <= r.Width / 2 && Math.Abs(position.Y - r.Z) <= r.Depth / 2)
                return r;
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
        foreach (var obstacle in hole.Obstacles)
        {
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

    private static void BlockRampSides(Hole hole, Golfer ball)
    {
        foreach (var ramp in hole.Ramps)
        {
            if (ball.Height >= Track.Floor(hole, ball.Position.Y) + RampHeight(ramp, ball.Position.Y) - .015f) continue;
            BounceBox(ball, new(ramp.X, ramp.Z), new(ramp.Width * .5f, ramp.Depth * .5f));
        }
    }

    private static void Capture(Hole hole, Golfer ball)
    {
        var cup = new Vector2(hole.Cup.X, hole.Cup.Z);
        if (ball.Airborne || ball.Height > Track.Floor(hole, ball.Position.Y) + .02f ||
            Vector2.DistanceSquared(cup, ball.Position) > hole.CupRadius * hole.CupRadius ||
            ball.Velocity.LengthSquared() > 5 * 5) return;
        ball.Position = cup;
        ball.Velocity = Vector2.Zero;
        ball.Holed = true;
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

    internal static void Reflect(Golfer ball, Vector2 normal)
    {
        var towardWall = Vector2.Dot(ball.Velocity, normal);
        if (towardWall < 0)
            ball.Velocity -= (1 + RailBounce) * towardWall * normal;
    }

    private static void Collide(Golfer first, Golfer second)
    {
        var separation = second.Position - first.Position;
        var distance = separation.Length();
        var vertical = second.Height - first.Height;
        var diameter = Radius * 2;
        if (distance * distance + vertical * vertical >= diameter * diameter) return;
        var normal = distance > .00001f ? separation / distance : Vector2.UnitX;
        var horizontalClearance = MathF.Sqrt(diameter * diameter - vertical * vertical);
        var correction = normal * ((horizontalClearance - distance) * .5f);
        first.Position -= correction;
        second.Position += correction;
        var approach = Vector2.Dot(first.Velocity - second.Velocity, normal);
        if (approach <= 0) return;
        var impulse = (1 + BallBounce) * .5f * approach * normal;
        first.Velocity -= impulse;
        second.Velocity += impulse;
    }
}

using System.Numerics;

namespace PocketGolf.Web.Game;

internal static class TrickPhysics
{
    internal static bool Active(TrickPiece p, float time) => p.Rate == 0 || MathF.Sin(time * p.Rate + p.Phase) >= 0;
    private static Vector2 Center(TrickPiece p) => new(p.X, p.Z);
    private static Vector2 Heading(float radians) => new(MathF.Sin(radians), -MathF.Cos(radians));
    private static bool Inside(TrickPiece p, Vector2 position) => Vector2.DistanceSquared(Center(p), position) < p.Radius * p.Radius;

    internal static float Drag(Hole h, Golfer b, float drag, float time)
    {
        for (int i = 0; i < h.Tricks.Count; i++)
        {
            var p = h.Tricks[i];
            if (p.Kind is not ("rough" or "skid" or "mire") || !Inside(p, b.Position) || !Active(p, time)) continue;
            return p.Kind == "mire" ? float.Lerp(p.Strength, drag, Vector2.Distance(b.Position, Center(p)) / p.Radius) : p.Strength;
        }
        return drag;
    }

    internal static void Field(Hole h, Golfer b, float dt, float time)
    {
        if (b.Airborne || b.Velocity.LengthSquared() < .49f) return;
        for (int i = 0; i < h.Tricks.Count; i++)
        {
            var p = h.Tricks[i];
            if (!Inside(p, b.Position)) continue;
            var delta = b.Position - Center(p);
            switch (p.Kind)
            {
                case "belt":
                case "tide":
                    float flow = p.Kind == "tide" ? MathF.Sin(time * p.Rate + p.Phase) : 1;
                    b.Velocity += Heading(p.Angle) * (p.Strength * flow * dt);
                    break;
                case "repel" when Active(p, time) && delta.LengthSquared() > .0001f:
                    b.Velocity += Vector2.Normalize(delta) * (p.Strength * dt);
                    break;
                case "turntable":
                    b.Velocity += new Vector2(-delta.Y, delta.X) * (p.Strength * dt / p.Radius);
                    break;
                case "curl":
                    float angle = p.Strength * dt;
                    var v = b.Velocity;
                    b.Velocity = new(v.X * MathF.Cos(angle) - v.Y * MathF.Sin(angle), v.X * MathF.Sin(angle) + v.Y * MathF.Cos(angle));
                    break;
                case "guide":
                    var heading = Heading(p.Angle);
                    b.Velocity = Vector2.Lerp(b.Velocity, heading * Vector2.Dot(b.Velocity, heading), Math.Min(1, dt * p.Strength));
                    break;
            }
        }
    }

    internal static void Enter(Hole h, Golfer b, Vector2 previous, float time)
    {
        if (b.Airborne) return;
        for (int i = 0; i < h.Tricks.Count; i++)
        {
            var p = h.Tricks[i];
            if (!Inside(p, b.Position) || Inside(p, previous) || (p.Kind != "scoop" && !Active(p, time))) continue;
            switch (p.Kind)
            {
                case "hop":
                    BallPhysics.Launch(b, p.Strength);
                    return;
                case "kick":
                    b.Velocity += Heading(p.Angle) * p.Strength;
                    return;
                case "limiter" when b.Velocity.LengthSquared() > p.Strength * p.Strength:
                    b.Velocity = Vector2.Normalize(b.Velocity) * p.Strength;
                    return;
                case "mirror":
                    b.Velocity.X *= -p.Strength;
                    return;
                case "scoop":
                    b.Velocity = Heading(p.Angle + .92f * MathF.Sin(time * p.Rate + p.Phase)) * p.Strength;
                    return;
                case "valve" when b.Velocity.LengthSquared() < 64:
                    b.Velocity += Heading(p.Angle) * p.Strength;
                    return;
                case "portal":
                    // A warp has no swept path through the intervening players, cup or walls.
                    for (int j = 0; j < h.Tricks.Count; j++)
                    {
                        var exit = h.Tricks[j];
                        if (exit.Kind != "exit" || (exit.Skin != p.Skin && exit.Skin != "exit")) continue;
                        b.Position = Center(exit);
                        b.Height = Track.Floor(h, exit.Z);
                        b.Previous = b.Center;
                        b.Velocity = Heading(exit.Angle) * b.Velocity.Length();
                        b.PortalPasses++;
                        b.Mark("portal", 1);
                        return;
                    }
                    break;
                case "inlet" when b.Velocity.LengthSquared() > p.Strength * p.Strength:
                    var normal = Vector2.Normalize(previous - Center(p));
                    BallPhysics.Reflect(b, normal);
                    b.Position = Center(p) + normal * (p.Radius + .01f);
                    return;
                case "inlet":
                    var outlet = h.Tricks.First(q => q.Kind == "outlet");
                    b.Position = Center(outlet);
                    b.Height = Track.Floor(h, outlet.Z);
                    return;
            }
        }
    }

    // The client uses the same phase, axis and dimensions to animate every solid.
    internal static void Contact(Hole h, Golfer b, float time)
    {
        for (int i = 0; i < h.Tricks.Count; i++)
        {
            var p = h.Tricks[i];
            if (p.Kind is not ("peg" or "ram" or "rail" or "ghost")) continue;
            if (p.Skin == "turnstile" && b.Velocity.Y <= 0) continue;
            float phase = time * p.Rate + p.Phase;
            float travel = MathF.Sin(phase) * p.Travel;
            float speed = MathF.Cos(phase) * p.Travel * p.Rate;
            var center = Center(p);
            var surfaceVelocity = Vector2.Zero;
            var radius = p.Radius;
            if (p.Kind is "rail" or "ghost")
            {
                var angle = p.Angle + travel;
                var axis = new Vector2(MathF.Cos(angle), MathF.Sin(angle));
                var arm = axis * Math.Clamp(Vector2.Dot(b.Position - center, axis), -p.Radius, p.Radius);
                center += arm;
                surfaceVelocity = speed * new Vector2(-arm.Y, arm.X);
                radius = .22f;
            }
            else if (p.Kind == "ram") { center.Y += travel; surfaceVelocity.Y = speed; }
            else { center.X += travel; surfaceVelocity.X = speed; }

            float gap = radius + BallPhysics.Radius;
            var offset = b.Position - center;
            if (offset.LengthSquared() >= gap * gap || b.Height > Track.Floor(h, center.Y) + SolidHeight(p)) continue;
            if (p.Kind == "ghost")
            {
                if (b.PhaseSeconds > 0) continue;
                // A glancing shot should bank even when fast. Measure the component across the membrane.
                var through = Math.Abs(b.Velocity.Y * MathF.Cos(p.Angle) - b.Velocity.X * MathF.Sin(p.Angle));
                if (through >= p.Strength)
                {
                    b.PhaseSeconds = .28f;
                    b.Mark("phase", 1);
                    continue;
                }
            }
            var normal = offset.LengthSquared() > .000001f ? Vector2.Normalize(offset) : Vector2.UnitX;
            b.Position = center + normal * gap;
            if (b.Velocity == Vector2.Zero) continue;
            BallPhysics.Reflect(b, normal, surfaceVelocity, p.Skin is "bell" or "tire" ? 1.18f : null);
        }
    }

    private static float SolidHeight(TrickPiece p) => p.Kind == "rail" ? .92f : p.Skin switch
    {
        "pancake" => .77f, "crater" => .68f, "tire" => .95f, _ => 1.65f
    };
}

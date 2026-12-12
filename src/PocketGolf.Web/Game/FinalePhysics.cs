using System.Numerics;

namespace PocketGolf.Web.Game;

internal static class FinalePhysics
{
    internal static Mechanism ClockGate(Finale f) => new("gate", f.X, f.Z, f.Radius, 1.85f);

    // Impulses trigger at the rim, once per crossing. A stopped ball can always be played again.
    internal static void Cross(Hole hole, Golfer ball, Vector2 previous, float time)
    {
        if (hole.Finale is not { } f || ball.Airborne || f.Kind == "clock") return;
        var center = new Vector2(f.X, f.Z);
        float radiusSquared = f.Radius * f.Radius;
        if (Vector2.DistanceSquared(previous, center) <= radiusSquared ||
            Vector2.DistanceSquared(ball.Position, center) > radiusSquared) return;

        var goal = new Vector2(hole.Cup.X, hole.Cup.Z);
        var downhill = Vector2.Normalize(goal - center);
        var speed = ball.Velocity.Length();
        switch (f.Kind)
        {
            case "tide":
                ball.Velocity += new Vector2(6 * MathF.Sin(time * 1.6f), -2);
                break;
            case "avalanche":
                ball.Velocity = ball.Velocity * .45f + downhill * 10;
                break;
            case "orbit":
                ball.Velocity = downhill * Math.Clamp(speed, 5, 11);
                Launch(ball, 3.8f);
                break;
            case "bumper":
                var normal = Vector2.Normalize(ball.Position - center);
                ball.Velocity = Vector2.Reflect(ball.Velocity, normal) + normal * 3;
                break;
            case "vortex":
                ball.Velocity = Vector2.Transform(ball.Velocity, Matrix3x2.CreateRotation(.95f));
                break;
            case "portal":
                ball.Position = new(f.Exit.X, f.Exit.Z);
                ball.Height = Track.Floor(hole, f.Exit.Z);
                ball.Velocity = downhill * Math.Clamp(speed * .45f, 1, 5);
                break;
            case "toaster":
                ball.Velocity = downhill * 8.5f;
                Launch(ball, 7.6f);
                break;
        }
    }

    private static void Launch(Golfer ball, float verticalSpeed)
    {
        ball.Airborne = true;
        ball.VerticalSpeed = verticalSpeed;
    }
}

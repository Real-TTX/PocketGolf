using System.Numerics;

namespace PocketGolf.Web.Game;

// Consecutive cross-sections define the playable ribbon from the tee to the green.
// A named span replaces the normal foundation with a bridge or a covered passage.
public readonly record struct Section(float Z, float X, float Half, float Y);
public sealed record Mechanism(string Kind, float X, float Z, float Reach, float Speed);
public sealed record Span(string Kind, int First, int Last);
public sealed record Lie(string Kind, float X, float Z, float Width, float Depth, float Drag);
public sealed record Layout(Section[] Sections, Span Span, Mechanism Mover, Lie Lie, float Drag, float Gravity, string Tip);

internal static class Track
{
    internal static Section At(Layout track, float z)
    {
        var s = track.Sections;
        for (var i = 1; i < s.Length; i++)
        {
            if (z < s[i].Z && i < s.Length - 1) continue;
            var a = s[i - 1]; var b = s[i]; var t = Math.Clamp((z - a.Z) / (b.Z - a.Z), 0, 1);
            return new(z, float.Lerp(a.X, b.X, t), float.Lerp(a.Half, b.Half, t), float.Lerp(a.Y, b.Y, t));
        }
        throw new InvalidOperationException();
    }

    internal static float Floor(Hole h, float z) => At(h.Track, z).Y;
    internal static float Slope(Hole h, float z) => (Floor(h, z + .02f) - Floor(h, z - .02f)) / .04f;

    internal static void Rails(Hole h, Golfer ball)
    {
        if (BallPhysics.AboveRail(h, ball)) return;
        var z = Math.Clamp(ball.Position.Y, -h.Length / 2 + BallPhysics.Radius, h.Length / 2 - BallPhysics.Radius);
        if (z != ball.Position.Y) { BallPhysics.Reflect(ball, new(0, Math.Sign(z - ball.Position.Y))); ball.Position.Y = z; }
        var s = h.Track.Sections;
        // Sections are ordered from tee to cup. Include a ball's radius on
        // either end so glancing hits at a mitred corner reach both rails.
        for (int i = 1; i < s.Length; i++)
        {
            if (ball.Position.Y > s[i - 1].Z + BallPhysics.Radius ||
                ball.Position.Y < s[i].Z - BallPhysics.Radius) continue;
            foreach (var side in Sides)
            {
                var a = new Vector2(s[i - 1].X + side * s[i - 1].Half, s[i - 1].Z);
                var b = new Vector2(s[i].X + side * s[i].Half, s[i].Z);
                var ab = b - a;
                var t = Math.Clamp(Vector2.Dot(ball.Position - a, ab) / ab.LengthSquared(), 0, 1);
                var delta = ball.Position - (a + ab * t);
                if (delta.LengthSquared() >= BallPhysics.Radius * BallPhysics.Radius) continue;
                var inward = Vector2.Normalize(new Vector2(ab.Y, -ab.X)) * side;
                var normal = delta.LengthSquared() > .000001f && Vector2.Dot(delta, inward) > 0
                    ? Vector2.Normalize(delta) : inward;
                ball.Position = a + t * ab + normal * BallPhysics.Radius;
                BallPhysics.Reflect(ball, normal);
            }
        }
    }
    private static readonly int[] Sides = [-1, 1];

    internal static void MovingBarrier(Hole h, Golfer ball, float time, Mechanism? extra = null)
    {
        var m = extra ?? h.Track.Mover;
        if (m.Kind == "none") return;
        float phase = time * m.Speed;
        var center = new Vector2(m.X, m.Z); var angle = 0f; var half = m.Reach; var velocity = Vector2.Zero; float omega = 0;
        var floor = Floor(h, m.Z);
        if (m.Kind == "gate")
        {
            float bottom = (1 + MathF.Sin(phase)) * 1.15f;
            if (ball.Height + 2 * BallPhysics.Radius < floor + bottom || ball.Height > floor + bottom + 1.1f) return;
        }
        else if (ball.Height > floor + 1) return;
        if (m.Kind == "slide") { center.X += MathF.Sin(phase) * m.Reach; velocity.X = m.Speed * m.Reach * MathF.Cos(phase); half = .65f; }
        if (m.Kind == "spin") { angle = phase; omega = m.Speed; }
        if (m.Kind == "swing") { angle = MathF.Sin(phase) * 1.12f; omega = MathF.Cos(phase) * 1.12f * m.Speed; }
        var axis = new Vector2(MathF.Cos(angle), MathF.Sin(angle)); var arm = axis * Math.Clamp(Vector2.Dot(ball.Position - center, axis), -half, half);
        var delta = ball.Position - center - arm; var r = BallPhysics.Radius + .24f;
        if (delta.LengthSquared() >= r * r) return;
        var normal = delta.LengthSquared() > .000001f ? Vector2.Normalize(delta) : new Vector2(-axis.Y, axis.X);
        velocity += omega * new Vector2(-arm.Y, arm.X); ball.Position = center + arm + normal * r;
        BallPhysics.Reflect(ball, normal, velocity, .76f);
    }
}

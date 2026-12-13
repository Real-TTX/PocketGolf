using System.Numerics;

namespace PocketGolf.Web.Game;

internal static class SeventhHolePhysics
{
    internal static float CargoBottom(Shortcut s, float t) => .08f + 2.9f * (.5f + .5f * MathF.Sin(t * s.Rate));
    internal static bool OnIce(Hole h, Vector2 p) => h.Shortcut is { Kind: "ice" } s &&
        p.Y < s.NearZ + 3 && p.Y > s.FarZ - 4 && Math.Abs(p.X - Track.At(h.Track, p.Y).X) < 2.45f;

    internal static void Field(Hole h, Golfer b, float time, float dt)
    {
        if (b.Airborne || h.Shortcut is not { } s) return;
        var p = b.Position;
        if (s.Kind == "magnet")
        {
            var d = new Vector2(s.X, s.NearZ) - p;
            float radius = d.Length();
            if (radius > .01f && radius < 5.4f) b.Velocity += d / radius * (12 * (1 - radius / 6)) * dt;
        }
        if (s.Kind == "wind" && p.Y < s.NearZ + 2 && p.Y > s.FarZ - 2)
        {
            float sign = p.Y > (s.NearZ + s.FarZ) / 2 ? 1 : -1;
            b.Velocity.X += sign * (5 + 2 * MathF.Sin(time * s.Rate)) * dt;
        }
    }

    internal static void Contact(Hole h, Golfer b, float time)
    {
        if (h.Shortcut is not { Variant: 2 } s) return;
        switch (s.Kind)
        {
            case "crane":
                float bottom = CargoBottom(s, time);
                if (b.Height + 2 * BallPhysics.Radius >= bottom && b.Height < bottom + 1.65f)
                    BallPhysics.BounceBox(b, new(s.X, s.NearZ), new(s.Width / 2, 1.05f));
                break;
            case "pendulum":
                float phase = time * s.Rate;
                float angle = .93f * MathF.Sin(phase);
                var center = new Vector2(s.X + 3.1f * MathF.Sin(angle), s.NearZ);
                float y = 3.83f - 3.1f * MathF.Cos(angle);
                float dy = b.Height + BallPhysics.Radius - y;
                const float clearance = .85f + BallPhysics.Radius;
                if (Math.Abs(dy) < clearance)
                {
                    var delta = b.Position - center;
                    float reach = MathF.Sqrt(clearance * clearance - dy * dy);
                    if (delta.LengthSquared() < reach * reach)
                    {
                        var n = delta.LengthSquared() < .000001f ? Vector2.UnitY : Vector2.Normalize(delta);
                        b.Position = center + n * reach;
                        float vx = 3.1f * MathF.Cos(angle) * .93f * MathF.Cos(phase) * s.Rate;
                        float hit = Vector2.Dot(b.Velocity - new Vector2(vx, 0), n);
                        if (hit < 0) b.Velocity -= 1.7f * hit * n;
                    }
                }
                break;
            case "bank" when b.Height < 1.15f:
                var axis = Vector2.Normalize(new Vector2(1, -1));
                var origin = new Vector2(s.X, s.NearZ);
                var contact = origin + axis * Math.Clamp(Vector2.Dot(b.Position - origin, axis), -2.7f, 2.7f);
                var offset = b.Position - contact;
                if (offset.LengthSquared() < .56f * .56f)
                {
                    var n = offset.LengthSquared() < .000001f ? new Vector2(1, 1) * .7071f : Vector2.Normalize(offset);
                    b.Position = contact + n * .56f;
                    BallPhysics.Reflect(b, n);
                }
                break;
            case "whisks":
                Track.MovingBarrier(h, b, time, new("spin", s.X - 1.6f, s.NearZ, 1.95f, 1.6f));
                Track.MovingBarrier(h, b, time, new("spin", s.X + 1.6f, s.NearZ - 3.4f, 1.95f, -1.25f));
                break;
        }
    }
}

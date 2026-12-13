using System.Numerics;

namespace PocketGolf.Web.Game;

// Vector3 here stores (course X, course Z, height). Both balls have unit mass.
// Use the first point of contact, not the line between already overlapping balls:
// the difference is especially noticeable on high-speed cuts across a moving target.
internal static class BallContacts
{
    private const float Diameter = BallPhysics.Radius * 2;

    internal static void Resolve(Golfer a, Golfer b, float dt)
    {
        var offset = b.Center - a.Center;
        var start = b.Previous - a.Previous;
        var motion = offset - start;
        float fraction = 1;
        var distanceSq = offset.LengthSquared();
        var travelSq = motion.LengthSquared();
        var dot = Vector3.Dot(start, motion);
        var gap = start.LengthSquared() - Diameter * Diameter;
        // Ignore discontinuities such as the two ends of a portal or a return to the course.
        if (gap >= 0 && dot < 0 && travelSq > 1e-10f && travelSq < 1 &&
            Vector3.DistanceSquared(a.Previous, a.Center) < .49f &&
            Vector3.DistanceSquared(b.Previous, b.Center) < .49f)
        {
            var disc = dot * dot - travelSq * gap;
            if (disc >= 0) fraction = Math.Min(1, gap / (MathF.Sqrt(disc) - dot));
        }
        if (fraction >= 1 && distanceSq >= Diameter * Diameter) return;

        var contact = start + motion * fraction;
        bool grounded = !a.Airborne && !b.Airborne;
        if (grounded) contact.Z = 0;
        var relative = new Vector3(a.Velocity - b.Velocity, a.VerticalSpeed - b.VerticalSpeed);
        var normal = Unit(contact, relative);
        var approach = Vector3.Dot(relative, normal);
        if (approach > 0)
        {
            // The floor takes the downward component on a supported ball. A direct
            // drop bounces up instead of ejecting the lower ball sideways.
            var axisA = !a.Airborne && normal.Z > 0 ? new Vector3(normal.X, normal.Y, 0) : normal;
            var axisB = !b.Airborne && normal.Z < 0 ? new Vector3(normal.X, normal.Y, 0) : normal;
            var restitution = float.Lerp(.76f, .963f, Math.Clamp(approach / 10, 0, 1));
            if (!grounded) restitution *= 1 - .5f * normal.Z * normal.Z;
            var impulse = (1 + restitution) * approach / Vector3.Dot(normal, axisA + axisB);
            var remaining = dt * (1 - fraction);
            a.Mark("ball", approach / 19, Vector3.Lerp(a.Previous, a.Center, fraction), remaining);
            b.Mark("ball", approach / 19, Vector3.Lerp(b.Previous, b.Center, fraction), remaining);
            Impulse(a, -axisA * impulse, remaining);
            Impulse(b, axisB * impulse, remaining);
            // Break the unstable, exactly vertical stack once the second bounce dies out.
            if (Math.Abs(normal.Z) > .9999f && approach < 2.4f)
            {
                var upper = normal.Z > 0 ? b : a;
                upper.Velocity.X += .36f;
            }
            if (grounded && approach > 10)
            {
                // A hard, square hit skips the struck ball. Convert some of its
                // horizontal speed to lift rather than creating extra kinetic energy.
                var drift = Vector3.Dot(new(a.Velocity + b.Velocity, 0), normal);
                var lift = Math.Min(2.6f, (approach - 10) * .19f);
                // Equal opposing shots lift both balls, independent of join order.
                if (drift < 1) Skip(a, lift);
                if (drift > -1) Skip(b, lift);
            }
        }

        // Resolve residual penetration from a previous contact or from a wall.
        offset = b.Center - a.Center;
        var distance = offset.Length();
        if (distance >= Diameter) return;
        var n = Unit(offset, normal);
        if (grounded)
        {
            var reach = MathF.Sqrt(Math.Max(0, Diameter * Diameter - offset.Z * offset.Z));
            var delta = b.Position - a.Position;
            var correction = (reach - delta.Length()) * .5f * new Vector2(normal.X, normal.Y);
            a.Position -= correction;
            b.Position += correction;
        }
        else
        {
            var correction = n * ((Diameter - distance) * .5f);
            var slide = new Vector2(correction.X, correction.Y);
            a.Position -= slide;
            b.Position += slide;
            if (a.Airborne && b.Airborne) { a.Height -= correction.Z; b.Height += correction.Z; }
            else if (a.Airborne) a.Height -= correction.Z * 2;
            else b.Height += correction.Z * 2;
        }
    }

    private static void Skip(Golfer ball, float lift)
    {
        var speed = ball.Velocity.Length();
        lift = Math.Min(speed * .14f, lift);
        if (lift <= .85f) return;
        ball.Velocity *= MathF.Sqrt(1 - lift * lift / (speed * speed));
        ball.VerticalSpeed = lift;
        ball.Airborne = true;
    }

    private static Vector3 Unit(Vector3 v, Vector3 fallback) =>
        v.LengthSquared() > 1e-9f ? Vector3.Normalize(v) :
        fallback.LengthSquared() > 1e-9f ? Vector3.Normalize(fallback) : Vector3.UnitX;

    private static void Impulse(Golfer ball, Vector3 delta, float remaining)
    {
        var push = new Vector2(delta.X, delta.Y);
        ball.Velocity += push;
        ball.Position += push * remaining;
        if (!ball.Airborne && delta.Z < .12f) return;
        ball.Airborne = true;
        ball.VerticalSpeed += delta.Z;
        ball.Height += remaining * delta.Z;
    }
}

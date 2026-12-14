using System.Numerics;

namespace PocketGolf.Web.Game;

// The green ends at the mouth of the cup. A fast ball loses support here,
// falls under the course's gravity and can catch the far lip on its way out.
internal static class CupPhysics
{
    private const float Radius = BallPhysics.Radius;
    private const float Trim = .08f;

    internal static void Roll(Hole hole, Golfer ball)
    {
        if (ball.Holed || ball.Airborne || ball.RouteProgress >= 0) return;
        var center = new Vector2(hole.Cup.X, hole.Cup.Z);
        var offset = ball.Position - center;
        float outer = hole.CupRadius + Trim;
        if (offset.LengthSquared() > outer * outer) return;
        float floor = Track.Floor(hole, ball.Position.Y);
        if (Math.Abs(ball.Height - floor) > .025f) return;

        float speed = ball.Velocity.Length();
        var direction = speed > 0 ? ball.Velocity / speed : Vector2.Zero;
        var across = offset - direction * Vector2.Dot(offset, direction);
        float miss = across.Length();
        if (offset.LengthSquared() > hole.CupRadius * hole.CupRadius)
        {
            // The outside bevel clips a grazing shot, not a ball moving away
            // from the hole or a soft shot directed through the opening.
            var before = new Vector2(ball.Previous.X, ball.Previous.Y) - center;
            if (speed >= 1.25f && miss >= hole.CupRadius && Vector2.Dot(before, direction) < 0)
                Glance(hole, ball, floor, across / miss, (outer - miss) / Trim);
            return;
        }

        // A central approach spends longer over the opening than a thin cut.
        float chord = MathF.Sqrt(Math.Max(0, 1 - miss * miss / (hole.CupRadius * hole.CupRadius)));
        if (speed <= 3.25f + 3.55f * chord)
        {
            Sink(hole, ball);
            return;
        }
        if (miss > hole.CupRadius * .78f)
        {
            Glance(hole, ball, floor, across / miss, 1);
            return;
        }
        ball.Airborne = true;
        ball.VerticalSpeed = Track.Slope(hole, ball.Position.Y) * ball.Velocity.Y;
    }

    // Called instead of a turf landing when the ball is crossing the mouth.
    internal static bool OverOpening(Hole hole, Golfer ball, float support)
    {
        var offset = ball.Position - new Vector2(hole.Cup.X, hole.Cup.Z);
        float r = hole.CupRadius;
        if (offset.LengthSquared() > (r + Radius) * (r + Radius) ||
            Math.Abs(support - Track.Floor(hole, ball.Position.Y)) > .01f) return false;
        float distance = offset.Length();
        if (distance > r && ball.Previous.Z >= Track.Floor(hole, ball.Previous.Y)) return false;

        // As the ball leaves, the supporting point travels round the sphere.
        float inset = Math.Clamp(r - distance, 0, Radius);
        float sag = Radius - MathF.Sqrt(Radius * Radius - inset * inset);
        float grade = Track.Slope(hole, ball.Position.Y);
        float descent = grade * ball.Velocity.Y - ball.VerticalSpeed;
        if (descent < 0)
        {
            ball.Height = Math.Max(ball.Height, support - sag);
            return true;
        }
        float depth = support - ball.Height;
        if (distance <= r && (ball.Velocity.LengthSquared() <= 3.25f * 3.25f ||
            depth >= Radius * .64f && distance <= r - Radius * .9f))
        {
            Sink(hole, ball);
            return true;
        }
        if (depth < sag || Vector2.Dot(offset, ball.Velocity) < 0) return true;

        // The opposite rim takes speed out of the outward component. The
        // tangent survives, so an oblique miss turns along the rim.
        var normal = offset / distance;
        float outward = Vector2.Dot(ball.Velocity, normal);
        ball.Height = support - sag;
        ball.Velocity = .9f * ball.Velocity - .28f * outward * normal;
        float hop = Math.Clamp(.095f + .055f * descent + .006f * outward, .1f, .24f);
        Rebound(hole, ball, grade, hop, Math.Min(1, .32f + outward / 16));
        return true;
    }

    private static void Glance(Hole hole, Golfer ball, float floor, Vector2 side, float contact)
    {
        float speed = ball.Velocity.Length();
        float kick = .12f + .24f * contact;
        var direction = Vector2.Normalize(ball.Velocity / speed + kick * side);
        float hop = Math.Min(.036f + .11f * contact, speed * speed * .09f / hole.Track.Gravity);
        ball.Velocity = direction * (speed * .86f);
        ball.Height = floor + .012f;
        Rebound(hole, ball, Track.Slope(hole, ball.Position.Y), hop, .2f + .5f * contact);
    }

    private static void Rebound(Hole hole, Golfer ball, float grade, float hop, float strength)
    {
        ball.Airborne = true;
        ball.VerticalSpeed = grade * ball.Velocity.Y + MathF.Sqrt(2 * hole.Track.Gravity * hop);
        ball.Mark("rim", strength);
    }

    private static void Sink(Hole hole, Golfer ball)
    {
        ball.Position = new(hole.Cup.X, hole.Cup.Z);
        ball.Height = Track.Floor(hole, hole.Cup.Z);
        ball.Velocity = Vector2.Zero;
        ball.VerticalSpeed = 0;
        ball.Airborne = false;
        ball.Holed = true;
    }
}

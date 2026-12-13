using System.Numerics;

namespace PocketGolf.Web.Game;

internal static class BotCaddie
{
    // At rest on a rail the ball can head along it. Leave a small tolerance for contact.
    private const float Clearance = BallPhysics.Radius - .015f;

    internal static Vector2 Putt(Hole hole, Golfer bot)
    {
        var target = NextTarget(hole, bot.Position);
        var offset = target - bot.Position;
        var distance = offset.Length();
        if (distance < .001f) return Vector2.UnitX;
        var speed = MathF.Min(BallPhysics.MaxSpeed, MathF.Sqrt(Math.Max(.5f, 2 * hole.Track.Drag * distance + 2 * hole.Track.Gravity * (Track.Floor(hole, target.Y) - Track.Floor(hole, bot.Position.Y)))));
        return offset * (speed / distance);
    }

    private static Vector2 NextTarget(Hole hole, Vector2 start)
    {
        var cup = new Vector2(hole.Cup.X, hole.Cup.Z);
        var barriers = NavigationBarriers(hole).ToArray();
        if (Visible(hole, barriers, start, cup)) return cup;
        List<Vector2> nodes = [start, cup];
        foreach (var s in hole.Track.Sections)
        {
            foreach (var offset in new[] { -.68f, 0f, .68f }) Add(new(s.X + s.Half * offset, s.Z));
        }
        foreach (var obstacle in barriers)
        {
            var center = new Vector2(obstacle.X, obstacle.Z);
            if (obstacle.Kind == "post")
            {
                var radius = (obstacle.Width / 2 + BallPhysics.Radius + .35f) / MathF.Cos(MathF.PI / 8);
                for (var i = 0; i < 8; i++)
                {
                    var angle = i * MathF.Tau / 8;
                    Add(center + radius * new Vector2(MathF.Cos(angle), MathF.Sin(angle)));
                }
            }
            else
            {
                var x = obstacle.Width / 2 + BallPhysics.Radius + .4f;
                var z = obstacle.Depth / 2 + BallPhysics.Radius + .4f;
                Add(center + new Vector2(-x, -z));
                Add(center + new Vector2(-x, z));
                Add(center + new Vector2(x, -z));
                Add(center + new Vector2(x, z));
            }
        }

        var distance = Enumerable.Repeat(float.PositiveInfinity, nodes.Count).ToArray();
        var firstHop = new int[nodes.Count];
        var visited = new bool[nodes.Count];
        distance[0] = 0;
        for (var step = 0; step < nodes.Count; step++)
        {
            var next = -1;
            for (var i = 0; i < nodes.Count; i++)
                if (!visited[i] && (next < 0 || distance[i] < distance[next])) next = i;
            if (next < 0 || float.IsPositiveInfinity(distance[next])) break;
            if (next == 1) return nodes[firstHop[1]];
            visited[next] = true;
            for (var i = 1; i < nodes.Count; i++)
            {
                if (visited[i]) continue;
                var candidate = distance[next] + Vector2.Distance(nodes[next], nodes[i]);
                if (candidate >= distance[i] || !Visible(hole, barriers, nodes[next], nodes[i])) continue;
                distance[i] = candidate;
                firstHop[i] = next == 0 ? i : firstHop[next];
            }
        }
        return cup;

        void Add(Vector2 p)
        {
            var s = Track.At(hole.Track, p.Y);
            if (Math.Abs(p.X - s.X) < s.Half - BallPhysics.Radius &&
                Math.Abs(p.Y) < hole.Length / 2 - BallPhysics.Radius)
                nodes.Add(p);
        }
    }

    private static IEnumerable<Obstacle> NavigationBarriers(Hole hole)
    {
        foreach (var obstacle in hole.Obstacles) yield return obstacle;
        foreach (var p in hole.Tricks)
        {
            // Moving hazards are timed on the course. Plan around the permanent footprint only.
            if (p.Travel != 0 || p.Skin == "turnstile") continue;
            if (p.Kind == "peg") yield return new("post", p.X, p.Z, 2 * p.Radius, 2 * p.Radius, 1);
            if (p.Kind != "rail") continue;
            var axis = new Vector2(MathF.Cos(p.Angle), MathF.Sin(p.Angle));
            int steps = (int)MathF.Ceiling(2 * p.Radius / .65f);
            for (int i = 0; i <= steps; i++)
            {
                var point = new Vector2(p.X, p.Z) + axis * float.Lerp(-p.Radius, p.Radius, (float)i / steps);
                yield return new("post", point.X, point.Y, .52f, .52f, 1);
            }
        }
    }

    private static bool Visible(Hole hole, IReadOnlyList<Obstacle> barriers, Vector2 start, Vector2 end)
    {
        foreach (var s in hole.Track.Sections)
        {
            if ((s.Z - start.Y) * (s.Z - end.Y) >= 0) continue;
            var x = float.Lerp(start.X, end.X, (s.Z - start.Y) / (end.Y - start.Y));
            if (Math.Abs(x - s.X) > s.Half - Clearance) return false;
        }
        foreach (var obstacle in barriers)
        {
            var center = new Vector2(obstacle.X, obstacle.Z);
            if (obstacle.Kind == "post")
            {
                if (NearSegment(start, end, center, obstacle.Width / 2 + Clearance)) return false;
                continue;
            }
            var half = new Vector2(obstacle.Width / 2, obstacle.Depth / 2);
            var localStart = start - center;
            var localEnd = end - center;
            if (CrossesBox(localStart, localEnd, half + new Vector2(Clearance, 0)) ||
                CrossesBox(localStart, localEnd, half + new Vector2(0, Clearance))) return false;
            if (NearSegment(localStart, localEnd, half, Clearance) ||
                NearSegment(localStart, localEnd, -half, Clearance) ||
                NearSegment(localStart, localEnd, new Vector2(half.X, -half.Y), Clearance) ||
                NearSegment(localStart, localEnd, new Vector2(-half.X, half.Y), Clearance)) return false;
        }
        return true;
    }

    private static bool NearSegment(Vector2 start, Vector2 end, Vector2 center, float radius)
    {
        var direction = end - start;
        var lengthSquared = direction.LengthSquared();
        var t = lengthSquared == 0 ? 0 : Math.Clamp(Vector2.Dot(center - start, direction) / lengthSquared, 0, 1);
        return Vector2.DistanceSquared(start + t * direction, center) < radius * radius;
    }

    private static bool CrossesBox(Vector2 start, Vector2 end, Vector2 half)
    {
        float from = 0, to = 1;
        return ClipAxis(start.X, end.X - start.X, half.X, ref from, ref to) &&
               ClipAxis(start.Y, end.Y - start.Y, half.Y, ref from, ref to);
    }

    private static bool ClipAxis(float origin, float direction, float extent, ref float from, ref float to)
    {
        if (Math.Abs(direction) < .000001f) return Math.Abs(origin) <= extent;
        var a = (-extent - origin) / direction;
        var b = (extent - origin) / direction;
        from = Math.Max(from, Math.Min(a, b));
        to = Math.Min(to, Math.Max(a, b));
        return from <= to;
    }
}

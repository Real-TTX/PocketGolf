using System.Numerics;

namespace PocketGolf.Web.Game;

internal static class BotCaddie
{
    // At rest on a rail the ball can head along it. Leave a small tolerance for contact.
    private const float Clearance = BallPhysics.Radius - .015f;

    internal static Vector2 Putt(Hole hole, Golfer bot)
    {
        var start = bot.Position;
        // A reset marker persists between frames, even after a later uneventful putt.
        var recovering = bot.Impact is { Kind: "reset" } reset &&
            Vector2.DistanceSquared(start, new(reset.X, reset.Z)) < BallPhysics.Radius * BallPhysics.Radius;
        var avoidShortcut = recovering && hole.Shortcut is { } route && start.Y > route.NearZ + .5f;
        var barriers = NavigationBarriers(hole, avoidShortcut).ToArray();
        var target = NextTarget(hole, start, barriers);

        // A straight putt over a high crest can fly over the opposite rail.
        // Set up on the crest before aiming around the bend.
        var floor = Track.Floor(hole, start.Y);
        foreach (var section in hole.Track.Sections)
        {
            if (section.Z >= start.Y - 1 || section.Z <= target.Y + 1 || section.Y < floor + .9f) continue;
            var summit = new Vector2(section.X, section.Z);
            if (Visible(hole, barriers, start, summit)) target = summit;
            break;
        }

        var offset = target - start;
        var distance = offset.Length();
        if (distance < .001f) return Vector2.UnitX;
        var climb = Track.Floor(hole, target.Y) - floor;
        var speed = MathF.Min(BallPhysics.MaxSpeed, MathF.Sqrt(Math.Max(.5f,
            2 * hole.Track.Drag * distance + 2 * hole.Track.Gravity * climb)));
        // A shorter approach changes the arrival time at a moving hazard.
        var blocked = bot.Strokes >= 2 && bot.Impact?.Kind == "rail" && distance > hole.Length * .55f;
        if (blocked || (recovering && !avoidShortcut))
            speed *= bot.Strokes % 2 == 0 ? .68f : .52f;
        return offset * (speed / distance);
    }

    private static Vector2 NextTarget(Hole hole, Vector2 start, Obstacle[] barriers)
    {
        var cup = new Vector2(hole.Cup.X, hole.Cup.Z);
        if (Visible(hole, barriers, start, cup)) return cup;
        List<Vector2> nodes = [start, cup];
        foreach (var s in hole.Track.Sections)
        {
            Add(new(s.X - s.Half * .68f, s.Z));
            Add(new(s.X, s.Z));
            Add(new(s.X + s.Half * .68f, s.Z));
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
            if (Math.Abs(p.X - s.X) >= s.Half - BallPhysics.Radius ||
                Math.Abs(p.Y) >= hole.Length / 2 - BallPhysics.Radius) return;
            // Many overlapping posts approximate one rail. A waypoint inside another
            // post has no visible edge. Keep borderline cases for the segment test.
            foreach (var obstacle in barriers)
            {
                if (obstacle.Kind != "post") continue;
                float r = obstacle.Width / 2 + Clearance - .01f;
                if (Vector2.DistanceSquared(p, new(obstacle.X, obstacle.Z)) < r * r) return;
            }
            nodes.Add(p);
        }
    }

    private static IEnumerable<Obstacle> NavigationBarriers(Hole hole, bool avoidShortcut)
    {
        // If a launch went out of bounds, route around its entrance on the next attempt.
        if (avoidShortcut && hole.Shortcut is { } route)
            yield return new("box", route.X, route.NearZ, route.Width, .1f, 1);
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

    private static bool Visible(Hole hole, Obstacle[] barriers, Vector2 start, Vector2 end)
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

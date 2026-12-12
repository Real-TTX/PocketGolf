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
    private sealed record Design(float LeftBend, float RightBend, float Neck, float Rise, float End, string Span, string Mover);
    private static Design D(float a, float b, float neck, float rise, float end, string span, string mover) => new(a, b, neck, rise, end, span, mover);
    private static readonly Dictionary<string, (float Drag, float Gravity, string Tip, Design[] Holes)> Worlds = new()
    {
        ["harbor"] = (4.8f, 12, "Spiele über die schmalen Stege. Die Hafenboje pendelt quer zur Fahrrinne.", [
          D(-.26f,.13f,2.1f,2.1f,.4f,"bridge","slide"),D(.23f,-.27f,2.4f,1.2f,.2f,"tunnel","gate"),D(-.28f,.22f,2.2f,2.6f,.5f,"bridge","swing")]),
        ["alpine"] = (4.4f, 12, "Vor dem Gipfel kostet der Anstieg Kraft. Hinter der Kuppe beschleunigt die Kugel.", [
          D(.29f,-.2f,3,3.8f,.3f,"ridge","spin"),D(-.28f,.18f,2.2f,2.8f,1,"bridge","slide"),D(.24f,-.27f,3,4.2f,.35f,"tunnel","gate")]),
        ["lunar"] = (3.3f, 5.3f, "Auf dem Mond rollt die Kugel weit. Sprünge bleiben länger in der Luft.", [
          D(.19f,-.25f,3.1f,1.7f,.4f,"tunnel","gate"),D(-.24f,.27f,2.5f,3.1f,.25f,"ridge","spin"),D(.32f,-.13f,2.5f,2.4f,1,"bridge","slide")]),
        ["comic"] = (4.7f, 12, "Nutze die schrägen Banden im Zickzack und warte am Bahnübergang auf die Lücke.", [
          D(-.3f,.28f,2.6f,1.1f,.25f,"tunnel","slide"),D(.28f,-.28f,2.2f,2.1f,.25f,"bridge","gate"),D(-.35f,.2f,2.6f,1.6f,.65f,"ridge","spin")]),
        ["oasis"] = (6.2f, 12, "Der sandige Belag bremst früh. Plane mehr Kraft für die nächste Düne ein.", [
          D(.19f,-.31f,2.9f,2.8f,.4f,"ridge","swing"),D(-.27f,.17f,2.3f,2.5f,.2f,"bridge","spin"),D(.26f,-.19f,3,2,.75f,"tunnel","slide")]),
        ["castle"] = (4.1f, 12, "Die Burg hat schmale Zugänge. Unter dem Fallgatter zählt der Zeitpunkt des Schlags.", [
          D(-.23f,.22f,2.5f,1.7f,.2f,"tunnel","gate"),D(.3f,-.23f,2,2.8f,.35f,"bridge","swing"),D(-.2f,.32f,2.8f,2.3f,.8f,"tunnel","spin")]),
        ["spooky"] = (3.6f, 12, "Auf dem feuchten Steg rollt der Ball lange nach. Halte Abstand zum Schwingarm.", [
          D(.32f,-.14f,2,2,.4f,"bridge","swing"),D(-.22f,.33f,2.4f,1.7f,.2f,"tunnel","gate"),D(.27f,-.27f,2.1f,2.4f,.55f,"bridge","slide")]),
        ["kitchen"] = (4.5f, 12, "Über Schneidebretter und unter dem Regal hindurch. Achte auf das rollende Nudelholz.", [
          D(-.08f,.23f,3.1f,0,0,"tunnel","slide"),D(.29f,-.15f,2.5f,2.2f,.7f,"bridge","spin"),D(-.31f,.2f,2.7f,2.7f,.2f,"tunnel","swing")])
    };

    internal static Hole Build(string world, int index, Hole hole)
    {
        var spec = Worlds[world]; var d = spec.Holes[index];
        float length = hole.Length, width = hole.Width;
        Section S(float t, float x, float half, float y) => new(length * (.5f - t), x, half, y);
        var midA = d.LeftBend * width; var midB = d.RightBend * width;
        float startY = world == "lunar" || world == "spooky" || (world == "alpine" && index == 2) ? 2.4f : 0;
        // Harbor crossings are long and exposed. Castle arches come early, alpine peaks late.
        var (entry, exit) = world switch
        {
            "harbor" => (.39f, .61f),
            "castle" => (.35f, .48f),
            "alpine" => (.48f, .64f),
            "oasis" => (.42f, .62f),
            "spooky" => (.36f, .56f),
            _ => (.44f, .56f)
        };
        bool island = index == 1 && world is "lunar" or "oasis" or "castle";
        var bendAt = index == 1 ? .24f : .29f;
        Section[] sections = [S(0,hole.Tee.X,2.6f,startY),S(.13f,hole.Tee.X,3.55f,startY),
            S(bendAt,midA,island?5.4f:world=="oasis"?4.8f:3.4f,startY*.32f),S(entry,midA,d.Neck,d.Rise),
            S(exit,midB,d.Neck,d.Rise),S(.72f,midB,3.75f,d.End),
            S(.87f,hole.Cup.X,3.55f,d.End),S(1,hole.Cup.X,2.45f,d.End)];
        // Soften the bends while preserving the bridge and tunnel endpoints.
        var rounded = new List<Section>();
        for (int i = 0; i < sections.Length; i++)
        {
            var section = sections[i];
            if (i is 2 or 5)
            {
                var a = Blend(section, sections[i - 1], .22f);
                var b = Blend(section, sections[i + 1], .22f);
                rounded.Add(a);
                rounded.Add(Blend(Blend(a, section, .5f), Blend(section, b, .5f), .5f));
                rounded.Add(b);
            }
            else rounded.Add(section);
        }
        var gateZ = length * (-.29f);
        var gateX = float.Lerp(midB, hole.Cup.X, .07f / .15f);
        var lieKind = world switch { "lunar" => "dust", "alpine" => "ice", "oasis" or "harbor" => "sand", "comic" or "kitchen" => "boost", _ => "moss" };
        var lieDrag = lieKind switch { "ice" => 1.2f, "sand" => 9.5f, "boost" => 1.8f, "dust" => 6.8f, _ => 8f };
        var pad = new Lie(lieKind, midA + 1.25f, sections[2].Z, 1.8f, 2.6f, lieDrag);
        var track = new Layout(rounded.ToArray(), new(d.Span, rounded.IndexOf(sections[3]), rounded.IndexOf(sections[4])), new(d.Mover, gateX, gateZ, 1.7f, .8f + index * .17f), pad, spec.Drag, spec.Gravity, spec.Tip);
        // Keep landmarks within the usable bays. Never barricade a narrow span.
        var obstacles = hole.Obstacles.Where(o => Math.Abs(o.Z) < length * .32f && Math.Abs(o.Z) > length * .10f && Math.Abs(o.Z - gateZ) > 3.6f)
            .Select((o, i) =>
            {
                var s = At(track, o.Z); var w = Math.Min(o.Width, s.Half * .65f);
                return o with { X = s.X + (i % 2 == 0 ? 1 : -1) * s.Half * .62f, Width = w, Depth = Math.Min(o.Depth, w) };
            }).ToArray();
        if (island)
        {
            var bay = At(track, sections[2].Z);
            obstacles = [.. obstacles.Where(o => Math.Abs(o.Z - bay.Z) > 3), new("post", bay.X, bay.Z, 2.4f, 2.4f, 1.35f)];
        }
        var ramps = hole.Ramps.Select(r =>
        {
            var s = At(track, r.Z);
            return r with { X = Math.Clamp(r.X, s.X - s.Half + r.Width / 2, s.X + s.Half - r.Width / 2) };
        }).ToArray();
        return hole with { Track = track, Obstacles = obstacles, Ramps = ramps };
    }

    private static Section Blend(Section a, Section b, float t) => new(float.Lerp(a.Z, b.Z, t), float.Lerp(a.X, b.X, t), float.Lerp(a.Half, b.Half, t), float.Lerp(a.Y, b.Y, t));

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
        var z = Math.Clamp(ball.Position.Y, -h.Length / 2 + BallPhysics.Radius, h.Length / 2 - BallPhysics.Radius);
        if (z != ball.Position.Y) { BallPhysics.Reflect(ball, new(0, Math.Sign(z - ball.Position.Y))); ball.Position.Y = z; }
        var s = h.Track.Sections;
        // Visit neighbouring edges too, so glancing hits at a mitred corner cannot leak.
        for (int i = 1; i < s.Length; i++) foreach (var side in Sides)
        {
            var a = new Vector2(s[i - 1].X + side * s[i - 1].Half, s[i - 1].Z);
            var b = new Vector2(s[i].X + side * s[i].Half, s[i].Z);
            var ab = b - a; var t = Math.Clamp(Vector2.Dot(ball.Position - a, ab) / ab.LengthSquared(), 0, 1);
            var delta = ball.Position - (a + ab * t);
            if (delta.LengthSquared() >= BallPhysics.Radius * BallPhysics.Radius) continue;
            var inward = Vector2.Normalize(new Vector2(ab.Y, -ab.X)) * side;
            var normal = delta.LengthSquared() > .000001f && Vector2.Dot(delta, inward) > 0 ? Vector2.Normalize(delta) : inward;
            ball.Position = a + t * ab + normal * BallPhysics.Radius; BallPhysics.Reflect(ball, normal);
        }
    }
    private static readonly int[] Sides = [-1, 1];

    internal static void MovingBarrier(Hole h, Golfer ball, float time, Mechanism? extra = null)
    {
        var m = extra ?? h.Track.Mover; float phase = time * m.Speed;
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
        float hit = Vector2.Dot(ball.Velocity - velocity, normal); if (hit < 0) ball.Velocity -= 1.65f * hit * normal;
    }
}

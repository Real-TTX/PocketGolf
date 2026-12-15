namespace PocketGolf.Web.Game;

// Only these bounded controls travel from the editor to the server. No client physics, paths or assets.
public sealed record CourseDraft(string Name, string Theme, DraftHole[] Holes);
public sealed record DraftHole(int Length, int Width, string Span, DraftNode[] Nodes, DraftItem[] Items);
public readonly record struct DraftNode(float X, float Height);
public sealed record DraftItem(string Kind, float Along, float Side);

internal static class Workshop
{
    internal const string Id = "custom";

    internal static Course Build(CourseDraft draft)
    {
        if (draft is null || draft.Name is not { Length: >= 1 and <= 36 } || string.IsNullOrWhiteSpace(draft.Name)
            || draft.Name.Any(char.IsControl) || draft.Holes is not { Length: >= 1 and <= 9 })
            throw new InvalidOperationException("Gib deinem Kurs einen Namen und baue eine bis neun Bahnen.");
        var theme = Courses.All.FirstOrDefault(c => c.Theme == draft.Theme)
            ?? throw new InvalidOperationException("Unbekannte Spielwelt.");
        return new(Id, draft.Name.Trim(), theme.Theme,
            draft.Holes.Select((hole, index) => BuildHole(hole, index + 1, theme.Holes[0].Track)).ToArray());
    }

    private static bool Signed(float n) => n is >= -1 and <= 1;
    private static bool Unit(float n) => n is >= 0 and <= 1;

    private static Hole BuildHole(DraftHole h, int index, Layout home)
    {
        if (h is null || h.Length is < 18 or > 128 || h.Width is < 6 or > 14
            || h.Span is not ("bridge" or "tunnel" or "ridge")
            || h.Nodes is not { Length: 5 } || h.Nodes.Any(n => !Signed(n.X) || !Unit(n.Height))
            || h.Items is not { Length: <= 12 } || h.Items.Any(i => i is null || !Unit(i.Along) || !Signed(i.Side)))
            throw new InvalidOperationException($"Bahn {index} hat einen ungültigen Streckenentwurf.");

        // Match editor-model.js. Keep the tee and the entire green level, including the second row of players.
        float end = h.Length / 2f, half = h.Width / 2f, step = (h.Length - 8) / 4f;
        var sections = new Section[7];
        for (var i = 0; i < 5; i++)
        {
            var n = h.Nodes[i];
            sections[i + 1] = new(end - 4 - i * step, n.X * Math.Min(10, step * .7f), half,
                n.Height * Math.Min(4, step * .45f));
        }
        sections[0] = sections[1] with { Z = end };
        sections[6] = sections[5] with { Z = -end };
        var layout = new Layout(sections, new(h.Span, 2, 3), new("none", 0, 0, 0, 0),
            new("sand", 0, 0, 0, 0, home.Drag), home.Drag, home.Gravity, Hint(h));
        var portals = h.Items.Count(i => i.Kind == "portal");
        if (portals > 1 || portals != h.Items.Count(i => i.Kind == "exit"))
            throw new InvalidOperationException($"Das Portal auf Bahn {index} braucht einen Eingang und einen Ausgang.");

        List<TrickPiece> pieces = [];
        foreach (var item in h.Items)
        {
            var z = (end - 5) * (1 - 2 * item.Along);
            var x = Track.At(layout, z).X + item.Side * (half - 1.65f);
            var piece = item.Kind switch
            {
                "portal" or "exit" => new TrickPiece(item.Kind, item.Kind, z, x, 1.05f),
                "ghost" => new("ghost", "ghost", z, x, 1.55f, 6),
                "bumper" => new("peg", "tire", z, x, .82f),
                "slide" => new("peg", "brush", z, x, .65f, Travel: .9f, Rate: 1.9f),
                "kick" => new("kick", "kick", z, x, 1.2f, 8),
                "hop" => new("hop", "hop", z, x, 1.22f, 6),
                "skid" => new("skid", "skid", z, x, 1.55f, .65f),
                "spin" => new("rail", "paint", z, x, 1.38f, Travel: 1.5f, Rate: 1.6f),
                _ => throw new InvalidOperationException($"Bahn {index} enthält ein unbekanntes Bauteil.")
            };
            foreach (var previous in pieces)
            {
                var min = Clearance(previous) + Clearance(piece);
                if (MathF.Pow(previous.X - x, 2) + MathF.Pow(previous.Z - z, 2) < min * min)
                    throw new InvalidOperationException($"Auf Bahn {index} stehen zwei Bauteile zu dicht zusammen.");
            }
            pieces.Add(piece);
        }

        return new Hole($"Bahn {index} · Eigenbau", Math.Clamp(2 + h.Length / 20, 3, 8),
            2 * sections.Max(s => Math.Abs(s.X) + half) + 2, h.Length,
            new(sections[0].X, end - 2.8f), new(sections[6].X, 2 - end), .62f, [])
        {
            Track = layout, Tricks = pieces.ToArray()
        };
    }

    private static float Clearance(TrickPiece p) => p.Kind is "rail" or "ghost" || p.Travel > 0 ? 1.6f : p.Radius;

    private static string Hint(DraftHole hole)
    {
        List<string> tips = [];
        if (hole.Items.Any(i => i.Kind == "portal")) tips.Add("Das türkise Portal führt zum violetten Ausgang.");
        if (hole.Items.Any(i => i.Kind == "ghost")) tips.Add("Triff die rosa Lichtwand mit Tempo und möglichst gerade.");
        if (tips.Count == 0) tips.Add(hole.Span == "tunnel"
            ? "Spiele flach durch den Tunnel, damit du nicht an der Decke hängen bleibst."
            : "Schau dir den Streckenverlauf vor dem ersten Schlag in der Übersicht an.");
        return string.Join(" ", tips);
    }
}

namespace PocketGolf.Web.Game;

public sealed record Finale(string Kind, float X, float Z, float Radius, GroundPoint Exit, string Tip);

internal static class BackNine
{
    // Bend is the ground route's outer turn, Green the return turn into the cup.
    // The width of the landing strip and the length of the approach are authored per hole.
    private sealed record Card(string Name, int Length, float Bend, float Green, float Rise, string Span, string Mover, float RouteWidth = 0);
    private static readonly Dictionary<string, Card[]> Cards = new()
    {
        ["harbor"] = [
            new("Fischmarkt-Slalom", 37, -5, 3, 1, "tunnel", "slide"),
            new("Sprung auf den Frachter", 44, 5, -4, 1.5f, "bridge", "gate", 3.8f),
            new("Backbord bei Flut", 42, -7, -2, 2, "bridge", "swing"),
            new("Lotsenkehre", 46, 7, -5, 2.7f, "bridge", "spin")],
        ["alpine"] = [
            new("Kehre an der Alm", 40, 6, -4, 3, "ridge", "swing"),
            new("Sprung zur Bergwacht", 44, -4, 6, 2, "bridge", "spin", 3.6f),
            new("Die Eisrinne", 41, -7, -3, 2.5f, "tunnel", "gate"),
            new("Siebte Serpentine", 49, 7, -5, 4, "ridge", "swing")],
        ["lunar"] = [
            new("Andockmanöver", 38, -5, 4, 1.2f, "tunnel", "gate"),
            new("Über das Antennendeck", 47, 5, -5, 2, "bridge", "slide", 4),
            new("Tycho-Schleife", 45, 7, -3, 2.8f, "ridge", "spin"),
            new("Die Luftschleuse", 44, -7, -4, 1.6f, "tunnel", "gate")],
        ["comic"] = [
            new("Kaugummigasse", 36, 5, -4, .8f, "ridge", "slide"),
            new("Dachsprung am Kiosk", 43, -5, 4, 1, "bridge", "spin", 3.5f),
            new("Slalom im Waschsalon", 39, -7, -3, 1.4f, "tunnel", "gate"),
            new("Sackgassen-Rallye", 44, 7, -6, 2, "ridge", "slide")],
        ["oasis"] = [
            new("Am Schöpfbrunnen", 39, -5, 5, 1.4f, "ridge", "swing"),
            new("Der hohe Aquädukt", 45, 6, -5, 2.4f, "bridge", "slide", 3.7f),
            new("Pass der Kamele", 43, -7, -3, 3, "tunnel", "gate"),
            new("Sicheldüne", 48, 7, -6, 3.3f, "ridge", "swing")],
        ["castle"] = [
            new("Im Burggraben", 39, 5, -4, 1.3f, "tunnel", "gate"),
            new("Die erste Zugbrücke", 45, -5, 5, 2, "bridge", "swing", 3.7f),
            new("Der Kräutergarten", 40, -7, -2, 1.5f, "ridge", "slide"),
            new("Wendeltor", 46, 7, -6, 2.7f, "tunnel", "gate")],
        ["spooky"] = [
            new("Laternenpfad", 37, -5, 4, 1, "bridge", "swing"),
            new("Auf dem Gruftdach", 44, 5, -5, 2, "bridge", "gate", 3.6f),
            new("Knochenkurve", 43, 7, -3, 2.4f, "tunnel", "spin"),
            new("Die versunkene Kapelle", 45, -7, -4, 2, "tunnel", "swing")],
        ["kitchen"] = [
            new("Besteckschublade", 36, -5, 4, 1, "tunnel", "slide"),
            new("Abfluss unter der Keksplatte", 42, 5, -4, 1.4f, "bridge", "spin", 3.8f),
            new("Pfeffermühlen-Pass", 40, -7, -2, 1.8f, "ridge", "swing"),
            new("Spülbecken-Slalom", 43, 7, -6, 2.3f, "tunnel", "slide")]
    };

    internal static IEnumerable<Hole> Build(string world, Layout home)
    {
        var cards = Cards[world];
        yield return BuildHole(world, cards[0], 0, home);
        yield return BuildHole(world, cards[1], 1, home);
        yield return BuildHole(world, cards[2], 2, home);
        yield return SignatureHoles.Build(world, false, home);
        yield return BuildHole(world, cards[3], 4, home);
        yield return SignatureHoles.Build(world, true, home);
    }

    private static Hole BuildHole(string world, Card card, int index, Layout home)
    {
        var length = card.Length;
        float Z(float t) => (.5f - t) * length;
        Section S(float t, float x, float half, float y = 0) => new(Z(t), x, half, y);
        bool hasShortcut = card.RouteWidth > 0;
        var side = Math.Sign(card.Bend);
        var lane = side * 1.4f;
        var lip = Z(.25f);
        // Each shortcut starts before the chicane and ends beyond its second barrier.
        float gap = world is "lunar" or "alpine" ? 4.2f : 2.8f;
        float height = world switch { "castle" => 1.65f, "lunar" => 2.7f, _ => 2.45f };
        var entry = world switch { "alpine" => lip - .32f, "castle" => lip, _ => lip - gap };
        var route = hasShortcut ? ShortcutPhysics.Design(world, lane, entry, Z(.60f), card.RouteWidth,
            height) : null;
        var floor = hasShortcut ? 0 : card.Rise;
        Section[] sections = [
            S(0,0,3.8f), S(.15f,0,4.6f), S(.26f,hasShortcut ? 0 : -card.Bend*.56f,5.6f),
            S(.38f, hasShortcut ? side*1.1f : card.Bend*.5f,6,floor),
            S(.53f, hasShortcut ? side*1.5f : card.Bend,6,floor),
            S(.64f, card.Bend*.7f,4.8f,hasShortcut ? 0 : floor*.35f),
            S(.73f,card.Bend,4.25f,card.Rise), S(.86f,card.Green,4,0),
            S(1,card.Green,3,0)];
        // Keep the scenic span beyond the shortcut exit.
        int spanStart = hasShortcut ? 5 : 3;
        if (hasShortcut && card.Span == "tunnel") sections[6] = sections[6] with { Y = sections[5].Y };
        var mover = new Mechanism(card.Mover, card.Green, Z(.88f), 1.45f,
            .75f + index * .11f);
        var lie = home.Lie with { X = sections[6].X - side * 1.4f, Z = sections[6].Z };
        var track = home with { Sections = sections, Span = new(card.Span, spanStart, spanStart + 1), Mover = mover, Lie = lie };
        Obstacle[] obstacles = hasShortcut ? [
            new("box",lane+side*1.25f,Z(.39f),4.3f,1,1.05f),
            new("box",lane-side*1.3f,Z(.54f),4.4f,1,1.05f)
        ] : [
            new("post",sections[2].X,Z(.26f),2.3f,2.3f,1.5f),
            new("box",sections[3].X+side*1.65f,Z(.38f),4.6f,1.1f,1.25f),
            new("post",sections[4].X-side*1.4f,Z(.53f),2.9f,2.9f,1.7f)
        ];
        if (route is { Kind: "ship" } ship)
        {
            obstacles = [.. obstacles.Select((o, i) => new Obstacle("post", lane + (i == 0 ? 1 : -1) * side * (ship.Width / 2 + 1.35f), o.Z, 1.3f, 1.3f, 1.1f))];
        }
        if (route is { Kind: "plunger" })
        {
            obstacles = [.. obstacles.Select((o, i) => o with { X = lane - side * (i == 0 ? 1.65f : 2.6f) })];
        }
        var cup = new GroundPoint(card.Green, Z(.94f));
        return new Hole(card.Name, length >= 45 ? 4 : 3, 29, length,
            new(hasShortcut ? lane : 0, Z(.065f)), cup, .62f, obstacles)
        {
            Track = track,
            Shortcut = route,
            Ramps = route?.Kind switch
            {
                "ship" or "ski" or "ring" => [new(lane, lip + 2, 2.5f, 4, 1.7f)],
                "drawbridge" => [new(lane, lip + 2, card.RouteWidth, 4, route.Y)],
                _ => []
            }
        };
    }

}

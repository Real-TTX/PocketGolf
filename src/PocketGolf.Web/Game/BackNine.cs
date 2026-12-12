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
            new("Der Klüverbaum", 48, -5, 6, 2, "ridge", "slide", 2.4f),
            new("Lotsenkehre", 46, 7, -5, 2.7f, "bridge", "spin"),
            new("Der Krakenstrudel", 55, -7, 5, 1, "bridge", "swing", 3.2f)],
        ["alpine"] = [
            new("Kehre an der Alm", 40, 6, -4, 3, "ridge", "swing"),
            new("Sprung zur Bergwacht", 44, -4, 6, 2, "bridge", "spin", 3.6f),
            new("Die Eisrinne", 41, -7, -3, 2.5f, "tunnel", "gate"),
            new("Adlerhorst", 47, 5, -6, 3.5f, "bridge", "slide", 2.6f),
            new("Siebte Serpentine", 49, 7, -5, 4, "ridge", "swing"),
            new("Lawinenabfahrt", 56, 8, -6, 4.5f, "ridge", "slide", 3.1f)],
        ["lunar"] = [
            new("Andockmanöver", 38, -5, 4, 1.2f, "tunnel", "gate"),
            new("Über das Antennendeck", 47, 5, -5, 2, "bridge", "slide", 4),
            new("Tycho-Schleife", 45, 7, -3, 2.8f, "ridge", "spin"),
            new("Trümmerkorridor", 52, -6, 5, 2, "bridge", "swing", 2.5f),
            new("Die Luftschleuse", 44, -7, -4, 1.6f, "tunnel", "gate"),
            new("Schwerkraftschleuder", 58, 6, -7, 2.8f, "bridge", "spin", 3.8f)],
        ["comic"] = [
            new("Kaugummigasse", 36, 5, -4, .8f, "ridge", "slide"),
            new("Dachsprung am Kiosk", 43, -5, 4, 1, "bridge", "spin", 3.5f),
            new("Slalom im Waschsalon", 39, -7, -3, 1.4f, "tunnel", "gate"),
            new("Über die Feuerleiter", 46, 6, -4, 1.8f, "bridge", "swing", 2.7f),
            new("Sackgassen-Rallye", 44, 7, -6, 2, "ridge", "slide"),
            new("Flipper auf dem Jahrmarkt", 50, -6, 7, 1, "ridge", "spin", 3.4f)],
        ["oasis"] = [
            new("Am Schöpfbrunnen", 39, -5, 5, 1.4f, "ridge", "swing"),
            new("Der hohe Aquädukt", 45, 6, -5, 2.4f, "bridge", "slide", 3.7f),
            new("Pass der Kamele", 43, -7, -3, 3, "tunnel", "gate"),
            new("Über dem Palmenhain", 47, -6, 4, 2.5f, "bridge", "spin", 2.5f),
            new("Sicheldüne", 48, 7, -6, 3.3f, "ridge", "swing"),
            new("Im Auge des Sandsturms", 54, -8, 6, 2.5f, "ridge", "slide", 3.3f)],
        ["castle"] = [
            new("Im Burggraben", 39, 5, -4, 1.3f, "tunnel", "gate"),
            new("Die erste Zugbrücke", 45, -5, 5, 2, "bridge", "swing", 3.7f),
            new("Der Kräutergarten", 40, -7, -2, 1.5f, "ridge", "slide"),
            new("Schuss zur Bastion", 48, 6, -5, 2.6f, "bridge", "spin", 2.5f),
            new("Wendeltor", 46, 7, -6, 2.7f, "tunnel", "gate"),
            new("Das Uhrwerk des Königs", 54, 7, -5, 2, "tunnel", "gate", 3)],
        ["spooky"] = [
            new("Laternenpfad", 37, -5, 4, 1, "bridge", "swing"),
            new("Auf dem Gruftdach", 44, 5, -5, 2, "bridge", "gate", 3.6f),
            new("Knochenkurve", 43, 7, -3, 2.4f, "tunnel", "spin"),
            new("Zwischen den Welten", 49, -6, 5, 1.6f, "ridge", "slide", 2.6f),
            new("Die versunkene Kapelle", 45, -7, -4, 2, "tunnel", "swing"),
            new("Das Spiegelmoor", 53, -7, 7, 1.7f, "bridge", "swing", 3.1f)],
        ["kitchen"] = [
            new("Besteckschublade", 36, -5, 4, 1, "tunnel", "slide"),
            new("Abfluss unter der Keksplatte", 42, 5, -4, 1.4f, "bridge", "spin", 3.8f),
            new("Pfeffermühlen-Pass", 40, -7, -2, 1.8f, "ridge", "swing"),
            new("Die Kuchengabel", 46, -5, 6, 2, "bridge", "gate", 2.6f),
            new("Spülbecken-Slalom", 43, 7, -6, 2.3f, "tunnel", "slide"),
            new("Der Mitternachtstoaster", 51, 6, -7, 1.3f, "ridge", "spin", 3.2f)]
    };

    internal static IEnumerable<Hole> Build(string world, Layout home)
    {
        var cards = Cards[world];
        for (int i = 0; i < cards.Length; i++)
            yield return BuildHole(world, cards[i], i, home);
    }

    private static Hole BuildHole(string world, Card card, int index, Layout home)
    {
        var length = card.Length;
        float Z(float t) => (.5f - t) * length;
        Section S(float t, float x, float half, float y = 0) => new(Z(t), x, half, y);
        bool hasShortcut = card.RouteWidth > 0;
        var side = Math.Sign(card.Bend);
        var lane = side * (index == 3 ? 2.1f : 1.4f);
        var lip = Z(index switch { 1 => .25f, 3 => .22f, _ => .19f });
        // Each shortcut starts before the chicane and ends beyond its second barrier.
        float gap = index == 3 ? 4.1f : world is "lunar" or "alpine" ? 4.2f : 2.8f;
        float height = world switch { "castle" => 1.65f, "lunar" => 2.7f, _ => 2.45f };
        var entry = world switch { "alpine" => lip - .32f, "castle" => lip, _ => lip - gap };
        var route = hasShortcut ? ShortcutPhysics.Design(world, lane, entry, Z(index == 5 ? .63f : .60f), card.RouteWidth,
            height, index) : null;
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
        var mover = new Mechanism(card.Mover, card.Green, Z(.88f), index == 5 ? 2.1f : 1.45f,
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
        var finale = index == 5 ? MakeFinale(world, sections[6], cup) : null;
        if (finale != null)
        {
            // The final approach changes the line of play as well as the centerpiece.
            // Keep the original cup and its final flat bay after the feature.
            var approach = world switch
            {
                "harbor" => S(.79f, card.Bend * .35f, 5.3f, .35f),
                "alpine" => S(.79f, card.Bend * .42f, 3.2f, card.Rise * .47f),
                "lunar" => S(.79f, card.Green * .5f, 6, 1),
                "comic" => S(.80f, card.Bend * .8f, 6.4f, .3f),
                "oasis" => S(.80f, card.Bend + side * 2, 5.5f, 1.1f),
                "castle" => S(.79f, card.Bend * .55f, 3.1f, 0),
                "spooky" => S(.81f, card.Bend + side * 2.7f, 3.6f, .7f),
                _ => S(.78f, card.Green * .36f, 4.8f, .4f)
            };
            track = track with { Sections = [.. sections[..7], approach, .. sections[7..]] };
            if (world == "comic")
                obstacles = [.. obstacles, new("post", approach.X-3,approach.Z,1.8f,1.8f,1.4f),
                    new("post",approach.X+3,approach.Z,1.8f,1.8f,1.4f)];
        }
        return new Hole(card.Name, index == 5 ? 5 : length >= 45 ? 4 : 3, 29, length,
            new(hasShortcut ? lane : 0, Z(.065f)), cup, .62f, obstacles)
        {
            Track = track,
            Shortcut = route,
            Finale = finale,
            Ramps = route?.Kind switch
            {
                "ship" or "ski" or "ring" => [new(lane, lip + 2, 2.5f, 4, 1.7f)],
                "drawbridge" => [new(lane, lip + 2, card.RouteWidth, 4, route.Y)],
                _ => []
            }
        };
    }

    private static Finale MakeFinale(string world, Section s, GroundPoint cup)
    {
        var (kind, tip) = world switch
        {
            "harbor" => ("tide", "Der Kraken schickt abwechselnd Wellen nach Backbord und Steuerbord. Beobachte die Bojen."),
            "alpine" => ("avalanche", "Das Lawinenfeld beschleunigt die Kugel talwärts zum Grün."),
            "lunar" => ("orbit", "Der Orbitalring lenkt deinen Schlag in Richtung Fahne und hebt die Kugel an."),
            "comic" => ("bumper", "Triff den Flipperpilz seitlich und nutze den Rückstoß für den nächsten Bandenschlag."),
            "oasis" => ("vortex", "Der Sandwirbel dreht die Schlagrichtung im Uhrzeigersinn."),
            "castle" => ("clock", "Zwei Fallgatter laufen in unterschiedlichem Takt. Warte auf deinen Durchlass."),
            "spooky" => ("portal", "Der violette Spiegel bringt deine Kugel zum grünen Ausgang hinter dem Schwingarm."),
            "kitchen" => ("toaster", "Triff den glühenden Toastschlitz. Die Feder schleudert dich über den Mixer."),
            _ => throw new ArgumentOutOfRangeException(nameof(world))
        };
        return new(kind, s.X, s.Z, 2.1f, new(cup.X, cup.Z + 1.6f), tip);
    }
}

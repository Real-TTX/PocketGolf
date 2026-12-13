namespace PocketGolf.Web.Game;

public sealed record Finale(string Kind, float X, float Z, float Radius, GroundPoint Exit, string Tip);

internal static class BackNine
{
    // Bend is the ground route's outer turn, Green the return turn into the cup.
    // The width of the landing strip and the length of the approach are authored per hole.
    private sealed record Card(string Name, int Length, float Bend, float Green, float Rise, string Span, string Mover, float RouteWidth);
    private static readonly Dictionary<string, Card> Cards = new()
    {
        ["harbor"] = new("Sprung auf den Frachter", 44, 5, -4, 1.5f, "bridge", "gate", 3.8f),
        ["alpine"] = new("Sprung zur Bergwacht", 44, -4, 6, 2, "bridge", "spin", 3.6f),
        ["lunar"] = new("Über das Antennendeck", 47, 5, -5, 2, "bridge", "slide", 4),
        ["comic"] = new("Dachsprung am Kiosk", 43, -5, 4, 1, "bridge", "spin", 3.5f),
        ["oasis"] = new("Der hohe Aquädukt", 45, 6, -5, 2.4f, "bridge", "slide", 3.7f),
        ["castle"] = new("Die erste Zugbrücke", 45, -5, 5, 2, "bridge", "swing", 3.7f),
        ["spooky"] = new("Auf dem Gruftdach", 44, 5, -5, 2, "bridge", "gate", 3.6f),
        ["kitchen"] = new("Abfluss unter der Keksplatte", 42, 5, -4, 1.4f, "bridge", "spin", 3.8f),
    };

    internal static Hole Fifth(string world, Layout home)
    {
        var card = Cards[world];
        var length = card.Length;
        float Z(float t) => (.5f - t) * length;
        Section S(float t, float x, float half, float y = 0) => new(Z(t), x, half, y);
        var side = Math.Sign(card.Bend);
        var lane = side * 1.4f;
        var lip = Z(.25f);
        // Each shortcut starts before the chicane and ends beyond its second barrier.
        float gap = world is "lunar" or "alpine" ? 4.2f : 2.8f;
        float height = world switch { "castle" => 1.65f, "lunar" => 2.7f, _ => 2.45f };
        var entry = world switch { "alpine" => lip - .32f, "castle" => lip, _ => lip - gap };
        var route = ShortcutPhysics.Design(world, lane, entry, Z(.60f), card.RouteWidth,
            height);
        Section[] sections = [
            S(0,0,3.8f), S(.15f,0,4.6f), S(.26f,0,5.6f),
            S(.38f, side*1.1f,6),
            S(.53f, side*1.5f,6),
            S(.64f, card.Bend*.7f,4.8f,0),
            S(.73f,card.Bend,4.25f,card.Rise), S(.86f,card.Green,4,0),
            S(1,card.Green,3,0)];
        // Keep the scenic span beyond the shortcut exit.
        int spanStart = 5;
        if (card.Span == "tunnel") sections[6] = sections[6] with { Y = sections[5].Y };
        var mover = new Mechanism(card.Mover, card.Green, Z(.88f), 1.45f,
            .86f);
        var lie = home.Lie with { X = sections[6].X - side * 1.4f, Z = sections[6].Z };
        var track = home with { Sections = sections, Span = new(card.Span, spanStart, spanStart + 1), Mover = mover, Lie = lie };
        Obstacle[] obstacles = [
            new("box",lane+side*1.25f,Z(.39f),4.3f,1,1.05f),
            new("box",lane-side*1.3f,Z(.54f),4.4f,1,1.05f)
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
            new(lane, Z(.065f)), cup, .62f, obstacles)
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

namespace PocketGolf.Web.Game;

// The coordinates below are the playable ribbon, ordered from tee to cup.
// Each seventh hole and finale has its own footprint, approach and scoring line.
internal static class SignatureHoles
{
    private sealed record Design(string Name, string Kind, string Tip, Section[] Lane, float FeatureZ,
        string Barrier, float BarrierZ, Obstacle[] Obstacles);

    private static Section S(float z, float x, float half, float y = 0) => new(z, x, half, y);
    private static Obstacle Post(float x, float z, float diameter, float y = 1.3f) => new("post", x, z, diameter, diameter, y);
    private static Obstacle Wall(float x, float z, float w, float d, float y = 1.2f) => new("box", x, z, w, d, y);

    private static readonly Dictionary<string, (Design Seven, Design Nine)> Cards = new()
    {
        ["harbor"] = (
            new("Unter dem Ladekran", "crane", "Warte, bis die Fracht angehoben ist. Spiele flach unter der Kiste zum Ausladekai.",
                [S(20, -3, 3.8f), S(12, -2, 4.2f), S(6, 0, 6), S(-4, 0, 6), S(-10, 5, 4), S(-15, 5, 3.6f), S(-20, 3, 3.4f)], 1, "slide", -14,
                [Post(-3.3f, 4, 1.3f), Post(3.3f, 4, 1.3f)]),
            new("Vom Bug über den Kraken", "kraken", "Du startest an Deck. Ziele längs über die helle Bugkante und lade genug Kraft, um über den Kopf des Kraken zu fliegen.",
                [S(21, 0, 5), S(11, 0, 5.4f), S(3, 0, 6), S(-4, 0, 6.6f), S(-10, 0, 5.3f), S(-16, 3, 4), S(-21, 3, 3.5f)], 0, "swing", -15,
                [Post(0, 0, 3.1f, 3.75f)])),
        ["alpine"] = (
            new("Eisslalom", "ice", "Auf dem blau markierten Eis rollt die Kugel weit. Schneide die Tore mit wenig Kraft an.",
                [S(21, -3, 3.5f, 1.4f), S(13, -3, 4, 1.4f), S(7, 0, 4, .8f), S(1, 3, 3.8f, .45f), S(-5, -1, 4), S(-11, -4, 3.5f), S(-21, 1, 3.7f)], 8, "slide", -14,
                [Post(-1.6f, 7, 1), Post(4.5f, 1, 1), Post(-2.8f, -5, 1)]),
            new("Lawinenabfahrt", "avalanche", "Spiele von der Hochalm ins Lawinenfeld. Die Schneemassen geben Schub für die lange Abfahrt.",
                [S(23, -5, 4, 5), S(15, -5, 4.3f, 5), S(8, -2, 4.4f, 3.8f), S(2, 0, 4.6f, 2), S(-6, 3, 4, 1), S(-14, 6, 3.8f), S(-23, 6, 3.3f)], 8, "swing", -12,
                [Post(3, -9, 1.9f), Post(7, -14, 1.6f)])),
        ["lunar"] = (
            new("Am Magnetkern", "magnet", "Streife das violette Magnetfeld seitlich. Die Anziehung krümmt deine Rollbahn um den Kern.",
                [S(21, -4, 4), S(13, -4, 4), S(6, -1, 5.8f), S(0, 0, 7), S(-6, 2, 6), S(-13, 6, 4.2f), S(-21, 6, 3.5f)], 0, "slide", -15,
                [Post(0, 0, 1.3f, 1.6f)]),
            new("Schwerkraftschleuder", "orbit", "Rolle in den Orbitalring am Kraterrand. Er lenkt die Kugel in der Luft zum schräg gegenüberliegenden Landefeld.",
                [S(22, 5, 4), S(14, 5, 4.1f), S(7, 4, 4.8f), S(2, 2, 6.5f), S(-6, -2, 6.5f), S(-14, -5, 4.2f), S(-22, -7, 3.6f)], 7, "spin", -11,
                [Wall(1.4f, 1, 5.1f, 1, .95f)])),
        ["comic"] = (
            new("Die Graffiti-Bande", "bank", "Triff die schräge Reklametafel aus der Seitengasse. Die Bande lenkt den Schlag zum Hinterhof.",
                [S(18, -6, 3.6f), S(9, -6, 3.6f), S(3, -5, 4.8f), S(0, -2, 8), S(-4, 2, 7), S(-8, 7, 4), S(-18, 8, 3.6f)], 1, "slide", -11,
                [Wall(1, 5, 3, 1.3f)]),
            new("Flipper auf dem Jahrmarkt", "bumper", "Triff die rechte Flanke des großen Flipperpilzes. Der Rückstoß bringt dich in die Seitengasse zum Loch.",
                [S(19, -4, 4), S(11, -4, 4.2f), S(5, -2, 6), S(0, 0, 7.8f), S(-4, 3, 7), S(-9, 7, 4.5f), S(-19, 7, 3.5f)], 1, "spin", -12,
                [Post(-4, -2, 1.8f), Post(4.9f, -3, 1.6f)])),
        ["oasis"] = (
            new("Gasse der Windtürme", "wind", "Beobachte die Windsäcke und halte gegen. Zwei Luftströme drücken die Kugel seitlich über den Sand.",
                [S(22, 0, 4), S(15, 0, 3.8f), S(8, 0, 5), S(0, 1, 5.8f), S(-7, 1, 5), S(-14, -3, 4), S(-22, -4, 3.6f)], 6, "swing", -15,
                [Post(-2, 1, 1.4f), Post(3, -6, 1.4f)]),
            new("Im Auge des Sandsturms", "vortex", "Der Wirbel dreht deinen Schlag nach rechts. Nutze ihn, um den Knick in der Sicheldüne zu nehmen.",
                [S(21, -5, 4), S(12, -5, 4), S(5, -4, 5), S(0, -2, 7), S(-4, 2, 7.5f), S(-8, 8, 4.4f), S(-15, 9, 4), S(-21, 6, 3.5f)], 3, "slide", -13,
                [Wall(-4, -3, 3.1f, 1.3f), Post(6.6f, -8, 2)])),
        ["castle"] = (
            new("Die drei Schießscharten", "slits", "Richte den Ball auf die drei goldenen Scharten aus. Nur die schräge Sichtlinie führt durch alle Mauern.",
                [S(19, -4, 4), S(11, -4, 4.4f), S(6, -1, 5.6f), S(0, 0, 6), S(-6, 2, 5.6f), S(-12, 5, 4), S(-19, 5, 3.6f)], 6, "swing", -14, []),
            new("Das Uhrwerk des Königs", "clock", "Zwei Fallgatter öffnen sich in unterschiedlichem Takt. Spiele in einem Zug durch beide oder parke im Vorhof.",
                [S(21, 0, 4), S(14, 0, 3.2f), S(7, 0, 3), S(0, 0, 4.2f), S(-6, 0, 3), S(-12, 0, 3.4f), S(-16, 4, 3.6f), S(-21, 5, 3.5f)], 7, "gate", -6,
                [Post(-2.8f, 1, 1.2f), Post(2.8f, 1, 1.2f)])),
        ["spooky"] = (
            new("Das Gruftpendel", "pendulum", "Warte auf den Umkehrpunkt des Pendels. Dann ist die Mitte der Gruft frei.",
                [S(19, 3, 4), S(11, 3, 4), S(5, 0, 4), S(-2, 0, 4), S(-7, -3, 3.8f), S(-12, -5, 3.8f), S(-19, -3, 3.5f)], 2, "gate", -13,
                [Post(-2.8f, 5, 1.1f), Post(2.8f, 5, 1.1f)]),
            new("Das Spiegelmoor", "portal", "Triff den violetten Spiegel vor der Kurve. Der grüne Ausgang überspringt den Umweg um die Gruft.",
                [S(22, 4, 3.6f), S(14, 4, 4), S(8, 2, 4.6f), S(3, -4, 4), S(-4, -8, 3.2f), S(-10, -5, 3.6f), S(-16, 3, 4.5f), S(-22, 5, 3.8f)], 9, "swing", -11,
                [Wall(-8, -4, 2.4f, 1.3f), Post(-4, -10, 1.4f)])),
        ["kitchen"] = (
            new("Zwischen den Quirlen", "whisks", "Zwei Schneebesen drehen gegeneinander. Ziele durch die wandernde Lücke zwischen ihren Armen.",
                [S(20, -3, 3.6f), S(13, -3, 4), S(7, 0, 5.3f), S(-2, 0, 5.8f), S(-8, 2, 4.5f), S(-13, 4, 4), S(-20, 4, 3.6f)], 3, "slide", -13, []),
            new("Der Mitternachtstoaster", "toaster", "Triff den glühenden Toastschlitz. Die Feder schleudert die Kugel über den Mixer in die Auffangrinne.",
                [S(21, -3, 3.8f), S(14, -3, 4.1f), S(7, -2, 4.5f), S(1, 0, 5.7f), S(-6, 2, 5.4f), S(-14, 5, 3.8f), S(-21, 5, 3.5f)], 6, "spin", -1,
                [Post(4, -9, 1.6f), Post(-1, -9, 1.4f)]))
    };

    internal static Hole Build(string world, bool last, Layout home)
    {
        var card = last ? Cards[world].Nine : Cards[world].Seven;
        var lane = card.Lane;
        var length = lane[0].Z - lane[^1].Z;
        var track = home with { Sections = lane, Span = new("ridge", 2, 3), Tip = card.Tip };
        var c = Track.At(track, card.FeatureZ);
        var m = Track.At(track, card.BarrierZ);
        var cup = new GroundPoint(lane[^1].X, lane[^1].Z + 2);
        var tee = new GroundPoint(lane[0].X, lane[0].Z - 2.8f);
        var obstacles = card.Obstacles.ToList();
        var mover = new Mechanism(card.Barrier, m.X, m.Z, card.Barrier == "gate" ? 2.3f : 1.55f, .96f);
        var lie = home.Lie with { X = lane[^2].X - 1.6f, Z = lane[^2].Z };
        track = track with { Mover = mover, Lie = lie };
        Shortcut? route = null;
        if (!last)
        {
            route = new(card.Kind, c.X, c.Z, c.Z - 11, card.Kind == "crane" ? 4.4f : 3.4f, 0, 1.5f, 1.1f, 2, card.Tip);
            if (card.Kind == "slits")
            {
                tee = tee with { X = c.X - 1.3f - (tee.Z - c.Z) * 1.35f / 5 };
                for (int i = 0; i < 3; i++)
                {
                    var row = Track.At(track, c.Z - i * 5);
                    float gap = c.X - 1.3f + i * 1.35f;
                    // An alternating outside gap is the longer route around the precision shot.
                    float left = row.X - row.Half + (i % 2 == 0 ? 1.8f : 0), right = row.X + row.Half - (i % 2 == 1 ? 1.8f : 0);
                    obstacles.Add(Wall((left + gap - .83f) / 2, row.Z, gap - .83f - left, .55f, 1.55f));
                    obstacles.Add(Wall((right + gap + .83f) / 2, row.Z, right - gap - .83f, .55f, 1.55f));
                }
            }
        }
        if (card.Kind == "kraken")
        {
            route = new("bow", 0, lane[0].Z - .3f, 6.4f, 5.1f, 2.15f, 0, 1, 3, card.Tip);
            tee = new(route.X, route.FarZ + 5.9f);
        }
        var finale = last ? new Finale(card.Kind, c.X, c.Z, card.Kind == "kraken" ? 1.55f : 2.1f,
            new(cup.X, cup.Z + 1.6f), card.Tip) : null;
        return new(card.Name, last ? 5 : 3, 30, length, tee, cup, .62f, obstacles) { Track = track, Shortcut = route, Finale = finale };
    }
}

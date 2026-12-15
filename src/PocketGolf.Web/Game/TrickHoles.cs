namespace PocketGolf.Web.Game;

// X is authored relative to the center of the ribbon at Z, then resolved once for both clients and simulation.
public sealed record TrickPiece(string Kind, string Skin, float Z, float X, float Radius,
    float Strength = 0, float Angle = 0, float Travel = 0, float Rate = 0, float Phase = 0);

internal static partial class TrickHoles
{
    private sealed record Card(string Name, string Tip, Section[] Lane, TrickPiece[] Pieces,
        string Span = "ridge", int SpanAt = 2, Ramp? Ramp = null, int? Par = null,
        Mechanism? Mover = null, Finale? Finale = null);

    private static Section S(float z, float x, float half, float y = 0) => new(z, x, half, y);
    private static TrickPiece Peg(string skin, float z, float x, float radius, float travel = 0, float rate = 0, float phase = 0) =>
        new("peg", skin, z, x, radius, Travel: travel, Rate: rate, Phase: phase);
    private static TrickPiece Rail(string skin, float z, float x, float half, float angle, float swing = 0, float rate = 0, float phase = 0) =>
        new("rail", skin, z, x, half, Angle: angle, Travel: swing, Rate: rate, Phase: phase);
    private static TrickPiece Tile(string kind, float z, float x, float radius, float strength, float angle = 0, float rate = 0, float phase = 0) =>
        new(kind, kind, z, x, radius, strength, angle, Rate: rate, Phase: phase);

    // Ordered as holes 1, 2, 3, 4, 6 and 8. Angles on tiles are measured from the direction of play.
    private static readonly Dictionary<string, Card[]> Cards = new()
    {
        ["harbor"] = [
            new("Die Tonnenlinie", "Peile die Lücke zwischen Rot und Grün an. Hinter dem ersten Tonnenpaar versetzt sich die Fahrrinne nach Steuerbord.",
                [S(15,-3,3), S(9,-3,4), S(4,-2,4.6f), S(-3,2,4.5f), S(-8,4,3.8f), S(-15,4,3)],
                [Peg("buoy",4,-1.7f,.83f), Peg("greenBuoy",4,1.7f,.83f), Peg("buoy",-4,-1.4f,.9f), Peg("greenBuoy",-4,1.6f,.9f)], "bridge"),
            new("Schub von der Hafenfähre", "Spiele quer auf die Pfeile am Fähranleger. Das Förderdeck trägt den Ball schräg auf den gegenüberliegenden Kai.",
                [S(17,-6,3), S(9,-6,4), S(4,-4,4.8f), S(-2,1,6), S(-6,6,3.8f), S(-17,6,3)],
                [Tile("belt",4,0,2.4f,17,1.03f), Rail("timber",-2,-2.5f,1.6f,-.5f)], "bridge",3),
            new("Zwischen den Ankertauen", "Ziele durch das V zwischen den schrägen Taubalken. Ein Streifschuss an der Innenseite fädelt den Ball in den Engpass.",
                [S(18,4,3), S(10,4,5), S(4,1,6), S(-3,0,2.3f), S(-9,-3,3.6f), S(-18,-4,3)],
                [Rail("rope",4,-2.2f,2.5f,1.02f), Rail("rope",4,2.2f,2.5f,-1.02f), Peg("bollard",-6,1,.65f)]),
            new("Rollende Heringsfässer", "Die Fässer kreuzen den Fischmarkt nacheinander. Spiele durch die erste Lücke und halte für das zweite Fass vor.",
                [S(19,-4,3), S(11,-4,3.5f), S(6,-1,5), S(-2,1,5.3f), S(-9,-3,4), S(-19,-5,3)],
                [Peg("barrel",5,0,1.1f,2.6f,1.15f), Peg("barrel",-3,.1f,1.25f,2.4f,1.65f,2)]),
            new("Ebbe am Wattbogen", "Bei Ebbe kostet das Schlickfeld Schwung. Spiele, wenn die Schlickmarke verblasst, oder nimm den festen Rand.",
                [S(20,1,3.2f), S(13,1,4,1), S(6,-3,5), S(-2,-5,5.5f), S(-9,0,4.5f), S(-20,5,3)],
                [Tile("rough",3,.2f,3,19,0,1.2f), Peg("bollard",-5,-2,.75f)]),
            new("Sog der Kielspur", "Streife die beiden Kielwirbel versetzt. Der erste krümmt den Schlag nach Backbord, der zweite richtet ihn zum Leuchtturm aus.",
                [S(22,5,3), S(14,5,4), S(7,2,5.7f), S(0,-2,6), S(-8,-5,4.5f), S(-15,-2,4), S(-22,2,3)],
                [Tile("curl",7,0,2.8f,-2.8f), Tile("curl",-4,0,3,2.2f)], "bridge",4)],
        ["kitchen"] = [
            new("Pfannkuchenwender", "Lade auf und spiele längs über den Pfannenwender. Die Kante hebt dich über den Stapel Pfannkuchen.",
                [S(16,0,3.8f), S(10,0,4), S(5,0,5), S(-4,0,5.3f), S(-10,1,4), S(-16,3,3)],
                [Peg("pancake",1,0,1.2f)], Ramp: new(0,7,3.2f,4.4f,1.7f)),
            new("Honig auf dem Brett", "Lass den Honig einen kräftigen Schlag vor der Kehre abbremsen. Der saubere Rand trägt den Ball deutlich weiter.",
                [S(16,-4,3), S(8,-4,3.8f), S(2,-4,5.4f), S(-4,0,5.5f), S(-8,5,4), S(-16,5,3)],
                [Tile("rough",2,0,2.7f,25), Rail("wafer",-4,-2.3f,1.7f,-.66f)]),
            new("Die Gabelzinken", "Schicke einen geraden Putt zwischen zwei Zinken hindurch. Außen herum holst du vor der Tischkante weiter aus.",
                [S(18,2,3), S(10,2,4), S(4,0,5.3f), S(-3,0,5.3f), S(-9,-3,4), S(-18,-4,3)],
                [Rail("steel",1,-2,3,1.57f), Rail("steel",1,0,3,1.57f), Rail("steel",1,2,3,1.57f)]),
            new("Butter auf der Rutsche", "Nimm die glänzende Butterspur bergab mit wenig Kraft. Die Keksdose am Ende bestraft einen zu langen Schlag.",
                [S(19,5,3,3), S(12,5,4,3), S(5,3,4.8f,2.5f), S(-3,1,4.7f,1), S(-9,-2,5), S(-19,-6,3)],
                [Tile("skid",4,0,2.8f,.45f), Tile("skid",-1,0,2.5f,.45f), Peg("cookie",-8,1,1.4f)]),
            new("Der Schwenklöffel", "Die Löffelmulde schwenkt von links nach rechts. Spiele hinein, wenn ihre Spitze zur Lücke im Keksriegel zeigt.",
                [S(20,-3,3), S(12,-3,4), S(6,-1,5), S(0,0,5.6f), S(-9,3,4.7f), S(-20,5,3)],
                [Tile("scoop",6,0,1.8f,13,0,1.5f), Rail("wafer",1,-1.7f,1.55f,0), Rail("wafer",1,2.65f,.7f,0)]),
            new("Das Kuchenkarussell", "Spiele auf den äußeren Rand der Tortenplatte. Ihre Drehung nimmt die Kugel in die seitliche Kuchengasse mit.",
                [S(21,-5,3), S(12,-5,4), S(4,-4,5.5f), S(-2,0,7), S(-6,5,5), S(-12,7,3.5f), S(-21,6,3)],
                [Tile("turntable",0,0,3.5f,13), Peg("cake",0,0,.8f)])],
        ["lunar"] = [
            new("Bremsfeld im Hangar", "Spiele durch die blaue Fangschleife im Hangar. Sie drosselt schnelle Bälle für die kurze Landebucht.",
                [S(15,-3,3,1), S(9,-3,4,1), S(4,-1,4,1), S(-3,1,4,1), S(-8,3,4), S(-15,3,3)],
                [Tile("limiter",-5,0,2.1f,4.2f)], "tunnel"),
            new("Der Rückstoßkrater", "Streife die Außenseite des Repulsorfelds. Der Rückstoß drückt dich um den Krater in den rechten Ausläufer.",
                [S(18,-4,3), S(10,-4,4), S(4,-2,5.3f), S(-2,0,6.6f), S(-7,6,4.5f), S(-18,6,3)],
                [Tile("repel",0,-1.2f,3.8f,18), Peg("crater",0,-1.2f,.8f)]),
            new("Die Solarflügel", "Zwei Solarpaneele klappen in versetzten Winkeln. Ziele durch die Schneise, sobald beide Flügel längs stehen.",
                [S(18,3,3), S(10,3,4), S(5,1,5), S(-3,0,5), S(-9,-2,4), S(-18,-4,3)],
                [Rail("solar",4,-1.1f,2.15f,.7f,.88f,1.3f), Rail("solar",-3,1.2f,2.15f,-.7f,.88f,1.3f,3.14f)]),
            new("Docking-Korridor", "Fädle schräg in den Leitstrahl ein. Er dämpft die Querbewegung und richtet die Kugel auf den schmalen Andockstutzen aus.",
                [S(19,-6,3), S(11,-5,4), S(5,-1,5.3f), S(-2,0,4.5f), S(-8,0,1.9f), S(-19,0,3)],
                [Tile("guide",1,0,3.2f,5.5f), Peg("dish",-7,-1.32f,.48f), Peg("dish",-7,1.32f,.48f)], "bridge",4),
            new("Geysir im Mondstaub", "Der Geysir feuert im Puls. Rolle im hellen Moment über die Düse und schwebe in der niedrigen Schwerkraft über die Kraterkante.",
                [S(21,3,3), S(13,3,4), S(6,1,5.5f), S(-2,0,5.8f), S(-9,-3,5), S(-21,-6,3)],
                [Tile("hop",6,0,1.8f,5.5f,0,1.1f), Peg("crater",0,0,1.45f), Peg("crater",-2,1.9f,.83f)]),
            new("Die Ionenweiche", "Wähle die linke oder rechte Ionenbahn. Beide Antriebe beschleunigen schräg an der Antenne vorbei und treffen sich am grünen Dock.",
                [S(22,0,3), S(13,0,4), S(7,0,6.2f), S(-1,0,7), S(-8,0,6), S(-14,2,4), S(-22,3,3)],
                [Tile("kick",6,-1.7f,1.35f,6,-.46f), Tile("kick",6,1.7f,1.35f,6,.46f), Peg("dish",0,0,1.9f)])],
        ["alpine"] = [
            new("Am Holzstoß", "Spiele bergauf entlang der schrägen Stämme. Ihre lange Bande lenkt einen flachen Putt in die Waldkehre.",
                [S(16,0,3), S(10,0,4), S(4,-1,5,2.4f), S(-2,-1,5,2.4f), S(-8,3,4,1), S(-16,5,3)],
                [Rail("log",1,-1.55f,2.8f,-.79f), Peg("stump",-6,1.9f,.85f)]),
            new("Die Geröllrinne", "Ein großer Fels kreuzt die Rinne, ein zweiter rollt langsamer zurück. Spiele hinter dem ersten Stein in die Ausweichbucht.",
                [S(18,-4,3), S(11,-4,3.5f), S(5,-1,5.2f), S(0,2,6), S(-6,3,4), S(-18,1,3)],
                [Peg("rock",4,0,1.23f,2.6f,1.32f), Peg("rock",-5,0,.92f,1.9f,.72f,2)]),
            new("Gratwanderung", "Peile vom Hochplateau den schmalen Grat an. Der blanke Fels trägt weit, das Geröll rechts hinter dem Grat fängt lange Schläge ab.",
                [S(19,5,3,3.5f), S(12,5,4,3.5f), S(6,2,1.55f,3), S(-2,-1,1.5f,3), S(-8,-3,4.7f,.5f), S(-19,-6,3)],
                [Tile("skid",4,0,1.17f,.3f), Tile("rough",-8,1.4f,1.85f,18)], "bridge"),
            new("Weiche auf der Alm", "Das Weidegatter schwenkt um den Wegweiser. Spiele an seiner offenen Seite vorbei und nutze die Kehre hinter dem Pfosten.",
                [S(20,2,3), S(12,2,4), S(5,-1,4.5f), S(-2,-4,5.3f), S(-8,0,4), S(-20,5,3)],
                [Rail("fence",1,0,2.75f,.3f,.98f,.95f), Peg("stump",-4,-1.8f,.7f)]),
            new("Der Schmelzwasserbach", "Triff das blaue Bachbett am Hang. Das Wasser trägt den Ball diagonal talwärts, am trockenen Ufer behältst du die Richtung.",
                [S(20,-5,3,3), S(12,-5,4,3), S(5,-3,5.2f,2), S(-2,1,5.6f,1), S(-9,5,4), S(-20,6,3)],
                [Tile("belt",4,0,2.8f,14,.74f), Tile("belt",-2,0,2.3f,11,.42f)]),
            new("Schellen am Viehtrieb", "Die drei Kuhglocken federn den Ball zurück. Streife die erste seitlich, damit die nächste Schelle den Schlag weiter ins Tal lenkt.",
                [S(22,-3,3,2), S(13,-3,4,2), S(7,0,5.8f,1), S(1,2,6), S(-6,-1,5.5f), S(-14,-4,4), S(-22,-5,3)],
                [Peg("bell",6,-.8f,1), Peg("bell",0,1.3f,1.2f), Peg("bell",-6,-1.1f,.92f)])],
        ["oasis"] = [
            new("Das Nadelöhr der Karawane", "Peile die versetzten Durchgänge zwischen den Tonkrügen an. Am zweiten Tor ist die Lücke auf der anderen Seite.",
                [S(15,3,3), S(9,3,4), S(4,1,4.7f), S(-3,-1,4.7f), S(-8,-3,4), S(-15,-4,3)],
                [Peg("jar",3,-1.9f,1.25f), Peg("jar",3,1.8f,.8f), Peg("jar",-4,-1.6f,.7f), Peg("jar",-4,1.6f,1.3f)]),
            new("Die Wanderdüne", "Die Sandwelle schiebt abwechselnd nach links und rechts. Beobachte den Richtungspfeil und nutze den Schub an der Kuppe.",
                [S(18,-5,3), S(10,-5,4), S(4,-3,5.4f,1), S(-2,1,5.8f,2), S(-9,4,4,.5f), S(-18,5,3)],
                [Tile("tide",2,0,3,19,1.57f,1.35f)]),
            new("Teppiche am Basar", "Der rote Teppich schluckt Tempo, der türkise gleitet. Wähle die Spur passend zur Stärke deines Abschlags.",
                [S(17,0,3), S(10,0,4), S(4,0,5.9f), S(-4,0,5.9f), S(-8,-3,4), S(-17,-5,3)],
                [Tile("rough",2,-2.25f,2.15f,21), Tile("skid",2,2.25f,2.15f,.55f), Peg("jar",-5,0,.95f)]),
            new("Wasserrad am Brunnen", "Die Schaufel am Brunnen streicht durch die Rinne. Nimm ihren Rückprall mit oder spiele außen am Brunnen vorbei.",
                [S(19,4,3), S(11,4,4), S(5,1,5), S(-2,-1,6), S(-9,-4,4), S(-19,-6,3)],
                [Rail("paddle",1,0,2.7f,0,1.55f,1.2f), Peg("jar",1,0,.7f)]),
            new("Die Kristallbande", "Spiele eine Doppelbande über die beiden schrägen Salzkristalle. Der erste schickt die Kugel quer, der zweite lenkt sie wieder vorwärts.",
                [S(21,-3,3), S(13,-3,4), S(6,0,6.4f), S(-3,1,6.4f), S(-10,4,4), S(-21,4,3)],
                [Rail("crystal",3,-2,2,-.68f), Rail("crystal",-1,2.6f,2,-.8f)]),
            new("Die versetzte Fata Morgana", "Rolle langsam in die flimmernde Quelle, dann trägt sie dich hinter den Felsbogen. Ein zu schneller Ball prallt an der Wasserhaut zurück.",
                [S(22,5,3), S(14,5,4), S(7,3,4.5f), S(1,-2,4.5f), S(-6,-6,4.5f), S(-13,-3,4), S(-22,1,3)],
                [Tile("inlet",8,0,1.65f,8), Tile("outlet",-10,0,1.35f,0)], "tunnel",3)],
        ["castle"] = [
            new("Einlass am Wachhaus", "Das Drehkreuz lässt dich nur vorwärts durch. Ziele vom Abschlag durch die Mitte und nutze die Sperre als Rückhalt für die Schräge dahinter.",
                [S(15,-2,3), S(9,-2,3.8f), S(3,0,3.2f), S(-3,0,3.2f,.9f), S(-8,2,4,1.8f), S(-15,3,3,.8f)],
                [Rail("turnstile",1,0,1.55f,0), Peg("tower",1,-2.1f,.77f), Peg("tower",1,2.1f,.77f)], "bridge"),
            new("Schach im Zwinger", "Spiele diagonal zwischen Läufern und Türmen. Von der linken Flanke öffnet sich die Linie zur Königsreihe.",
                [S(18,4,3), S(10,4,4), S(5,1,6), S(-4,-1,6), S(-10,-4,4), S(-18,-5,3)],
                [Peg("bishop",5,0,1.05f), Peg("tower",1,-2,1.1f), Peg("bishop",-3,1.8f,1.05f), Peg("tower",-6,-1.7f,.85f)]),
            new("Das Schild der Wache", "Die Schildwand wirft einen steilen Treffer zurück. Streife den schrägen Schild entlang der hellen Kante in den Seitenhof.",
                [S(18,-5,3), S(10,-5,3.9f), S(4,-4,5.4f), S(-1,0,6.6f), S(-7,6,4.6f), S(-18,6,3)],
                [Rail("shield",1,-1.4f,3.1f,-.79f), Peg("tower",-5,1.8f,.78f)]),
            new("Der Mühlkanal", "Der Mühlbach zieht die Kugel in der Kurve mit. Triff erst die gerade Rinne und dann den abgewinkelten Auslauf.",
                [S(19,3,3), S(12,3,4), S(6,2,4.5f), S(0,0,5), S(-6,-4,4.8f), S(-12,-6,4), S(-19,-6,3)],
                [Tile("guide",6,0,2.4f,5), Tile("belt",-1,0,2.8f,16,-.87f)], "bridge",4),
            new("Das Gegengewicht", "Die Druckplatte am Gegengewicht hebt den Ball über die niedrige Brustwehr. Für den flachen Weg ziele am rechten Mauerende vorbei.",
                [S(20,0,3), S(12,0,4), S(6,0,5.5f), S(-2,0,5.7f), S(-10,3,4), S(-20,4,3)],
                [Tile("hop",7,-.4f,1.7f,7.2f), Rail("stone",2,-.6f,2.5f,0), Peg("tower",-4,-2,.85f)]),
            new("Die Ramme im Bergfried", "Die Ramme stößt längs durch die Mitte. Kreuze ihre Bahn im Rückzug und halte dich vor dem zweiten Stoß seitlich.",
                [S(22,-4,3), S(13,-4,4), S(7,-1,5.3f), S(-1,0,5.3f), S(-7,2,4.8f), S(-14,4,3.5f), S(-22,5,3)],
                [new("ram","timber",2,0,1.15f, Travel:3.1f,Rate:1.55f), Rail("stone",-6,-1.7f,1.65f,.73f)])],
        ["spooky"] = [
            new("Tanz der Irrlichter", "Spiele auf die dunkle Seite der Lichtung. Die Irrlichter wandern gegeneinander und stoßen die Kugel bei Berührung weg.",
                [S(16,3,3), S(9,3,4), S(4,1,4.8f), S(-3,-1,5), S(-8,-3,4), S(-16,-4,3)],
                [Peg("wisp",3,0,.68f,2,1.3f), Peg("wisp",-3,0,.82f,2.4f,.82f,3.14f)]),
            new("Der hungrige Moorgrund", "Der schwarze Schlamm bremst zur Mitte hin. Schlage kräftig über das Moor oder balanciere am schmalen trockenen Ufer entlang.",
                [S(17,-4,3), S(10,-4,3.7f), S(4,-2,5.5f), S(-3,1,5.4f), S(-8,4,3.8f), S(-17,5,3)],
                [Tile("mire",1,0,3.5f,28), Peg("grave",-6,-1.5f,.85f)]),
            new("Die flüsternden Grabsteine", "Schneide den ersten Grabstein seitlich an. Der Fluchkreis dreht die Rollrichtung zur schrägen Grabreihe.",
                [S(18,5,3), S(11,5,4), S(5,2,5), S(-1,-1,5.8f), S(-7,-5,4.5f), S(-18,-6,3)],
                [Tile("curl",4,.3f,2.4f,-2.4f), Rail("grave",-2,-1.5f,1.4f,.63f), Rail("grave",-6,1.3f,1.4f,.63f)]),
            new("Kerzen im Beinhaus", "Zwischen den Kerzen pulsiert ein Bannkreis. Spiele bei erloschenem Ring hindurch, bevor er den Ball wieder nach außen drückt.",
                [S(19,-1,3), S(12,-1,4), S(5,0,5.6f), S(-2,0,5.7f), S(-9,3,4), S(-19,4,3)],
                [Tile("repel",1,0,3.3f,24,0,1.45f), Peg("candle",1,-2.9f,.46f), Peg("candle",1,2.9f,.46f)]),
            new("Rippenbogen", "Zwei Knochenreihen bilden einen schrägen Gang. Richte den ersten Schlag längs der Rippen aus, bevor der Pfad zur Gruft abknickt.",
                [S(20,-5,3), S(12,-5,3.8f), S(6,-2,5), S(-1,1,5.5f), S(-8,4,4), S(-20,1,3)],
                [Rail("bone",4,-1.8f,2.5f,-1.12f), Rail("bone",4,1.8f,2.5f,-1.12f), Rail("bone",-2,-1.6f,2,-1.12f), Rail("bone",-2,1.7f,2,-1.12f)]),
            new("Die rückwärts tickende Uhr", "Auf dem Zifferblatt kehrt der helle Zeitpuls den Seitendrall um. Spiele schräg hinein, damit dein Schlag in die Gegengasse knickt.",
                [S(22,5,3), S(13,5,4), S(6,2,5.5f), S(0,0,6.2f), S(-7,4,5), S(-14,6,3.5f), S(-22,6,3)],
                [Tile("mirror",1,0,2.9f,.96f,0,1.08f), Peg("candle",-6,-2,.55f)])],
        ["comic"] = [
            new("Die Litfaßsäule", "Spiele rechts oder links an der dicken Plakatsäule vorbei. Die kleine Säule dahinter deckt die direkte Linie zur Kreuzung.",
                [S(15,-3,3), S(9,-3,4), S(3,0,5.6f), S(-3,1,5), S(-8,4,3.8f), S(-15,4,3)],
                [Peg("poster",3,0,1.65f), Peg("poster",-4,1.2f,.85f)]),
            new("Ampel am Zebrastreifen", "Bei Grün gibt der Zebrastreifen Schub über die Kreuzung. Bei Rot rollt der Ball nur mit seiner eigenen Schlagkraft weiter.",
                [S(16,2,3), S(9,2,4), S(3,0,5), S(-3,0,5), S(-8,-3,4), S(-16,-4,3)],
                [Tile("kick",2,0,2.1f,7.5f,0,1.5f), Peg("cone",-3,1.9f,.62f)]),
            new("Reifenpanne im Hinterhof", "Triff den Luftschlauch zwischen den Reifen. Er gibt langsamen Bällen einen kräftigen Stoß. Mit einem harten Schlag kannst du den Reifenstapel außen umspielen.",
                [S(18,4,3), S(11,4,4), S(5,2,5.5f), S(-1,0,6), S(-7,-5,4.3f), S(-18,-6,3)],
                [Tile("valve",6,0,1.4f,11,-.5f), Peg("tire",4,1.8f,1.15f), Peg("tire",-2,-1.35f,1.2f)]),
            new("Die Rolltreppe", "Nimm die aufwärts laufende Rolltreppe. Auf der zweiten Spur läuft das Band bergab und arbeitet gegen deinen Schlag.",
                [S(19,-1,3), S(12,-1,4), S(6,0,5.7f), S(-2,0,5.7f,2), S(-9,3,4,2), S(-19,4,3,2)],
                [Tile("belt",2,-2.1f,2,19), Tile("belt",2,2.1f,2,14,3.14f)]),
            new("In der Waschstraße", "Ziele in die Lücke zwischen den wandernden Bürsten. Die dritte Bürste kreuzt den Ausgang mit schnellerem Takt.",
                [S(20,-3,3), S(12,-3,4), S(6,0,5.5f), S(-2,0,5.5f), S(-8,-2,4.5f), S(-20,-5,3)],
                [Peg("brush",6,-1,1.05f,1.65f,1.25f), Peg("brush",0,1,1.05f,1.65f,1.25f,3.14f), Peg("brush",-6,0,.9f,2.1f,1.82f)]),
            new("Skatepark am Kaugummiautomat", "Springe über die erste Kante und lande auf dem Kaugummifleck. Er fängt den Ball vor der engen Ausfahrt ab.",
                [S(21,3,3), S(13,3,4), S(7,2,5.2f), S(0,1,5.6f), S(-6,-2,5), S(-12,-5,3.8f), S(-21,-6,3)],
                [Tile("rough",-3,0,2.7f,30), Rail("paint",4,-1,1.55f,0)], Ramp:new(2,9,3,4,1.45f))]
    };

    internal static Hole[] Build(string world, float drag, float gravity, Lie lie) =>
        Build(Cards[world], drag, gravity, lie);

    private static Hole[] Build(Card[] cards, float drag, float gravity, Lie lie, string? style = null) =>
        cards.Select((card, i) =>
        {
            var lane = card.Lane;
            var length = lane[0].Z - lane[^1].Z;
            var track = new Layout(lane, new(card.Span, card.SpanAt, card.SpanAt + 1),
                card.Mover ?? new("none", 0, 0, 0, 0),
                lie, drag, gravity, card.Tip);
            var pieces = card.Pieces.Select(p => p with { X = Track.At(track, p.Z).X + p.X }).ToArray();
            return new Hole(card.Name, card.Par ?? (i < 2 ? 3 : 4), 2 * lane.Max(s => Math.Abs(s.X) + s.Half) + 2, length,
                new(lane[0].X, lane[0].Z - 2.8f), new(lane[^1].X, lane[^1].Z + 2), .62f, [])
            {
                Track = track, Tricks = pieces, Ramps = card.Ramp is { } ramp ? [ramp] : [],
                Style = style, Finale = card.Finale
            };
        }).ToArray();
}

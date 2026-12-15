namespace PocketGolf.Web.Game;

// Short precision courses and long links use the same section builder as the original trick holes.
// Trick offsets follow the fairway. Movers, ramps and the finale are authored in world coordinates.
internal static partial class TrickHoles
{
    private static TrickPiece Portal(float z, float offset, float r, string pair = "portal") =>
        new("portal", pair, z, offset, r);
    private static TrickPiece Exit(float z, float offset, float r, float angle = 0, string pair = "portal") =>
        new("exit", pair, z, offset, r, Angle: angle);
    private static TrickPiece Ghost(float z, float offset, float half, float strength = 6) =>
        new("ghost", "ghost", z, offset, half, strength);

    private static Course Circuit(string id, string name, string theme, float drag, float gravity, Card[] cards) =>
        new(id, name, theme, Array.AsReadOnly(Build(cards, drag, gravity, new("none", 0, 0, 0, 0, drag), id)));

    internal static Course Arcade() => Circuit("arcade", "Neonviertel", "comic", 5.2f, 12,
    [
        new("Münze einwerfen", "Ziele gerade in den blauen Strudel. Er schickt dich durch die Reklame zum Pfeil auf dem Grün.",
            [S(6,-2,3), S(3,-2,3.8f), S(0,0,5), S(-2,2,4), S(-6,2,3)],
            [Portal(1.3f,-1.15f,1), Rail("paint",0,.1f,2.4f,0), Exit(-2.2f,0,1)], Par:2),
        new("Der Phasenprüfer", "Schlage mit mindestens halber Kraft durch die rosa Energiewand. Ein sanfter Putt prallt daran ab.",
            [S(7,0,3), S(4,0,4), S(0,0,4.7f), S(-4,0,3.3f), S(-7,0,3)],
            [Ghost(1,0,2.6f)], Par:2),
        new("Der Münzschlitz", "In der schmalen Öffnung liegt ein Bremsfeld. Triff es gerade, sonst werfen dich die Gummipuffer zurück.",
            [S(8,3,3), S(4,3,3.4f), S(0,1,5), S(-4,-1,3.2f), S(-8,-1,3)],
            [Peg("tire",0,-1.9f,1.05f), Peg("tire",0,1.9f,1.05f), Tile("limiter",0,0,.8f,7.9f)], Par:2),
        new("Tanzmatte", "Links schiebt das Pfeilfeld quer über die Brücke. Rechts federt die schräge Bande dich zurück ins Spiel.",
            [S(9,-4,3), S(5,-4,4), S(2,-3,4.4f,1), S(-2,2,4.4f,1), S(-5,4,3.5f), S(-9,4,3)],
            [Tile("kick",2,-.8f,1.55f,7,1.33f), Rail("paint",-2,2.6f,1.45f,1.05f)], "bridge",2,Par:3),
        new("Zwei Farben, zwei Wege", "Die blaue Abkürzung führt links am Drehkreuz vorbei. Orange spart mehr Strecke, schickt dich aber quer aufs Grün.",
            [S(11,0,3), S(6,0,5.6f), S(2,0,6), S(-2,-2,6), S(-6,-4,5), S(-11,-4,4)],
            [Portal(5,-2,1.3f), Portal(5,2,1.3f,"amber"), Exit(-4,-1.8f,1.25f,.14f),
             Exit(-7,2.8f,1.25f,-.95f,"amber")], Par:3, Mover:new("spin",0,0,3.2f,1.1f)),
        new("Dachkante", "Die kurze Rampe trägt dich über die Plakatwand. Lande auf dem Dach und spiele bergauf zur Fahne.",
            [S(10,0,3), S(6,0,4), S(2,0,5), S(-2,0,5), S(-6,2,4,1), S(-10,2,3,1)],
            [Rail("paint",1,0,2.2f,0), Tile("rough",-4,-1,1.6f,14)], Ramp:new(0,4,2.8f,3.4f,1.4f), Par:3),
        new("Die Geisterbahn", "Links steht der Tunnel offen. Rechts durchstößt du zwei leuchtende Wände und nimmst den Schubpfeil mit.",
            [S(12,1,3), S(7,1,5), S(3,0,5), S(-4,0,5), S(-7,-1,4), S(-12,-2,3)],
            [Ghost(4,1.3f,3.3f), Tile("kick",1,1.3f,1.3f,6,-.27f), Ghost(-2,1.3f,3.3f), Peg("cone",-5,-2.8f,.63f)],
            "tunnel",2,Par:3),
        new("Rückspiegel", "Schicke die Kugel schräg über das violette Feld. Im hellen Moment spiegelt es den Seitendrang zurück zur Fahne.",
            [S(14,-4,3), S(9,-4,4), S(4,0,4), S(0,3,5.2f), S(-4,0,4), S(-9,-4,4), S(-14,-4,3)],
            [Tile("mirror",0,-.8f,2.3f,1,0,1.4f), Peg("brush",-5,-2.6f,.68f,1,1.8f)], Par:3),
        new("Jackpot um Mitternacht", "Spiele durch die Puffer in den Automaten. Wenn der Leuchtpfeil nach vorn zeigt, schießt er direkt ins Loch.",
            [S(16,0,3.3f), S(10,0,5.6f), S(6,0,6.6f), S(0,0,6.8f), S(-6,0,5.6f), S(-10,0,4.5f), S(-16,0,3.5f)],
            [Peg("tire",8,-1.7f,.9f), Peg("tire",8,1.7f,.9f), Ghost(-5,0,3.3f)],
            Par:3, Finale:new("jackpot",0,1,2.2f,new(0,-14),"Triff den Automaten im Takt des goldenen Pfeils."))
    ]);

    internal static Course Expedition() => Circuit("expedition", "Orbit-Express", "lunar", 3.2f, 6.3f,
    [
        new("Startfenster", "Die erste Schleuse zieht hoch. Triff den blauen Ring rechts, um durch den Kontrollturm auf die obere Plattform zu gelangen.",
            [S(28,-5,4), S(19,-5,5), S(11,-4,5.8f), S(3,0,6.5f,1), S(-6,6,6,2), S(-15,8,5.6f,3), S(-28,8,4,3)],
            [Portal(15,1.8f,1.95f), Rail("solar",4,-1,2.4f,.12f), Exit(-15,0,2)], "bridge",3,Par:4,
            Mover:new("gate",-4,10,3.9f,1.5f)),
        new("Schwerelos", "Im hellen Moment hebt die erste Düse den Ball über den Krater. Nimm die zweite Düse für den Sprung ins Tal.",
            [S(32,3,4,4), S(24,3,5,4), S(15,3,6,4), S(6,0,7,3), S(-3,-2,7,2), S(-12,-3,6,2), S(-20,-3,5), S(-32,-3,4)],
            [Tile("hop",20,0,2,4.8f,0,1.2f), Peg("crater",14,0,1.7f), Tile("hop",-7,0,2.2f,3.8f), Peg("crater",-12,-.7f,1.6f)],
            Par:4),
        new("Ionenautobahn", "Ziele auf die Schubspur links und halte die Gerade durch die beiden Plasmawände. Rechts bietet die Rampe einen Überflug.",
            [S(36,0,4), S(27,0,6), S(16,0,7), S(6,0,7), S(-4,0,7), S(-14,0,6), S(-24,-2,6), S(-36,-2,4)],
            [Tile("belt",23,-2,2.7f,16), Ghost(12,0,5.7f,8), Ghost(-5,0,5.7f,8), Tile("limiter",-23,0,2.3f,8)],
            Ramp:new(2.8f,18,3.5f,5.8f,2.1f), Par:4),
        new("Der Asteroidengürtel", "Die ersten zwei Brocken kreuzen gegenläufig. Lege vor der Engstelle ab und ziele durch die Lücke im Eis.",
            [S(40,-8,4), S(32,-8,5), S(21,-5,7), S(12,0,7), S(3,6,7), S(-8,8,5), S(-17,5,6), S(-26,0,5), S(-40,0,4)],
            [Peg("crater",22,0,1.45f,3.6f,1.14f), Peg("crater",12,0,1.55f,3.7f,1.14f,3.14f),
             Rail("crystal",-16,-2.4f,1.8f,.29f), Rail("crystal",-16,2.4f,1.8f,.29f)], "tunnel",4,Par:5),
        new("Wurmloch im Doppelstern", "Triff den blauen Einlass schräg von links. Nimm genug Schwung für den zweiten, orangefarbenen Sprung aus dem Krater mit.",
            [S(44,8,4), S(35,8,5), S(25,4,7), S(15,-4,7,1), S(5,-9,6,2), S(-6,-9,6,2), S(-16,-4,7), S(-25,5,6), S(-32,8,5), S(-44,8,4)],
            [Portal(27,-1,2), Exit(4,0,1.9f), Portal(-5,0,1.9f,"amber"), Exit(-29,1,2,0,"amber"), Peg("dish",-18,-1,1.5f)],
            "bridge",3,Par:4),
        new("Über die Sonnenkante", "Die Rampe trägt dich zur Hochfläche. Triff das türkise Bremsfeld, bevor der Weg steil nach links abknickt.",
            [S(48,-6,4), S(37,-6,5), S(25,-3,6,1), S(12,1,7,3), S(0,5,7,5), S(-10,5,6,5), S(-17,0,6,4), S(-26,-7,7,2), S(-36,-9,5), S(-48,-9,4)],
            [Peg("dish",19,.2f,1.1f), Tile("limiter",-6,0,2,5), Tile("skid",-29,0,2.7f,.45f)],
            "bridge",6,new(-4,28,3.8f,5.5f,1.8f),5),
        new("Am Rand der Milchstraße", "Schneide rechts durch die rosa Wand. Die schrägen Pfeile schleudern dich quer über das breite Tal in die Andockspur.",
            [S(52,-16,4,4), S(42,-16,6,4), S(32,-13,7,3), S(21,-8,8,2), S(10,0,9), S(-2,10,8), S(-13,15,7,1), S(-23,15,6,1), S(-34,9,7), S(-43,2,6), S(-52,2,4)],
            [Ghost(34,2,4.1f), Tile("kick",27,2.2f,2.2f,10,.89f), Tile("belt",11,0,3,14,.77f),
             Tile("guide",-12,0,3,6), Rail("solar",-31,2,2,.75f)], "bridge",4,Par:6),
        new("Nachtflug durch den Reaktor", "Nimm die erste Schikane langsam. Im Reaktortunnel hält dich der Leitstrahl gerade, bevor das letzte Solarsegel schwenkt.",
            [S(58,9,4), S(47,9,6), S(36,4,7), S(26,-2,7), S(15,-7,6), S(4,-7,5), S(-9,-7,5), S(-20,-7,6), S(-32,-1,7), S(-44,5,6), S(-58,5,4)],
            [Tile("rough",36,0,2.9f,13), Peg("dish",24,2.4f,1.15f), Tile("guide",6,0,3.8f,9),
             Tile("kick",0,0,2.7f,6), Rail("solar",-36,-.8f,2.8f,0,1.35f,.86f)], "tunnel",5,Par:6),
        new("Einmal quer durchs All", "Erreiche den Beschleunigerring hinter der Energiewand. Er feuert dich im hohen Bogen über die ganze Schlucht zur Landebahn.",
            [S(64,0,4), S(52,0,6), S(41,0,7), S(29,0,6), S(19,0,7), S(10,0,7), S(1,9,7), S(-9,15,6), S(-19,11,7), S(-30,1,8), S(-39,0,6), S(-50,0,5), S(-64,0,4)],
            [Ghost(42,0,4.6f,7), Peg("dish",30,-3.3f,1.35f), Peg("dish",30,3.3f,1.35f), Tile("limiter",-46,0,3.2f,9.5f)],
            "bridge",6,Par:5, Finale:new("accelerator",0,20,3.2f,new(0,-34),"Durch den Ring überbrückst du mehr als fünfzig Meter."))
    ]);
}

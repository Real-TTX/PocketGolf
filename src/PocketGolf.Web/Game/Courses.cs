namespace PocketGolf.Web.Game;

public readonly record struct GroundPoint(float X, float Z);
public sealed record Obstacle(string Kind, float X, float Z, float Width, float Depth, float Height);
public sealed record Ramp(float X, float Z, float Width, float Depth, float Height);
public sealed record Hole(string Name, int Par, float Width, float Length, GroundPoint Tee,
    GroundPoint Cup, float CupRadius, IReadOnlyList<Obstacle> Obstacles)
{
    public Shortcut? Shortcut { get; init; }
    public Finale? Finale { get; init; }
    public Layout Track { get; init; } = null!;
    public IReadOnlyList<Ramp> Ramps { get; init; } = Array.Empty<Ramp>();
}
public sealed record Course(string Id, string Name, string Theme, IReadOnlyList<Hole> Holes);

public static class Courses
{
    public static IReadOnlyList<Course> All { get; } = Array.AsReadOnly<Course>(
    [
        World("harbor", "Korsarenkai",
            Lane("Am Leuchtturm", 3, 17, 35, new(-4, 13), new(4, -13),
                Post(-3, 4, 2.4f), Post(3, 3, 2.4f), Box(-3, -4, 8, 1.4f), Post(5, -8, 2))
                .WithRamp(-3, 9.5f, 3, 4, 1.5f),
            Lane("Die Hafenschleuse", 3, 13, 36, new(3, 14), new(-3, -14),
                Box(3, 5, 6, 2), Box(-3, -2, 6, 2), Post(2, -8, 2.4f)),
            Lane("Schatzpassage", 4, 19, 40, new(-5, 15), new(5, -16),
                Post(0, 7, 4), Box(-4, 0, 8, 1.8f), Post(4, -4, 3), Box(4, -10, 7, 1.5f))),
        World("lunar", "Mondstation Selene",
            Lane("Landefeld", 2, 16, 29, new(-3, 10), new(3, -11), Post(-2, -1, 3), Post(4, 2, 2)),
            Lane("Kraterkante", 3, 18, 38, new(4, 15), new(-5, -15), Box(2, 5, 9, 1.5f), Post(-4, -3, 4), Box(3, -8, 6, 1.4f))
                .WithRamp(4, 11, 3, 5, 1.7f),
            Lane("Solarfeld", 4, 15, 41, new(-4, 16), new(4, -17), Box(-4, 9, 6, 2), Box(3, 2, 6, 2), Box(-3, -6, 6, 2), Post(3, -12, 2))),
        World("oasis", "Oase der Winde",
            Lane("Karawanentor", 2, 17, 31, new(2, 11), new(-3, -12), Post(-3, 2, 3), Post(3, 2, 3), Post(0, -6, 2)),
            Lane("Dünenkamm", 3, 16, 37, new(-4, 14), new(4, -14), Box(-3, 4, 6, 1.8f), Post(3, -2, 3.5f), Post(-2, -9, 3))
                .WithRamp(-4, 10, 3.4f, 4.5f, 1.8f),
            Lane("Am Basar", 4, 19, 39, new(4, 15), new(-5, -16), Box(3, 8, 9, 1.8f), Post(-4, 2, 3), Box(-3, -5, 9, 2), Post(4, -10, 3))),
        World("comic", "Comic-Kiez",
            Lane("Morgenrunde", 2, 13, 30, new(-3, 10.5f), new(3, -11),
                Box(-2.8f, 0, 5, 1.4f), Post(3.2f, -4, 1.6f)),
            Lane("Zebrastreifen", 3, 14, 33, new(2, 12), new(-3, -12.5f),
                Box(3.5f, 5, 7, 1.3f), Box(-3.8f, -3, 6.4f, 1.3f), Post(2, -8, 1.3f))
                .WithRamp(2.2f, 8.5f, 2.8f, 4, 1.4f),
            Lane("Hinterhofkurve", 4, 15, 36, new(-3.5f, 13), new(-3, -14),
                Box(-3.8f, 6, 7.4f, 1.6f), Box(3.8f, -1.5f, 7.4f, 1.6f),
                Box(-3.9f, -8, 4.8f, 1.8f), Post(3.9f, -10, 1.6f))),
        World("alpine", "Alpengrün",
            Lane("Nadelwald", 2, 14, 30, new(0, 10), new(0, -11),
                Post(-2, 2, 1.9f), Post(2, 2, 1.9f), Post(-3, -5, 2.2f), Post(3.7f, -6.5f, 1.5f)),
            Lane("Felsengasse", 3, 12, 34, new(-2.8f, 12), new(3, -13),
                Post(-2.6f, 5, 3.4f), Post(2.4f, -1, 3.7f), Box(-3.5f, -7, 5, 2.4f, 1.5f)),
            Lane("Gipfelpass", 4, 16, 38, new(3.5f, 14), new(3.8f, -15.5f),
                Box(3.6f, 8, 8.8f, 1.8f, 1.2f), Post(-4.4f, 2, 2.6f),
                Box(-3.7f, -4, 8.6f, 1.6f, 1.2f), Post(2, -10, 2.5f))
                .WithRamp(3.7f, 11.6f, 3.3f, 3.6f, 1.5f)),
        World("castle", "Zinnenburg",
            Lane("Fallgatter", 2, 14, 29, new(-2, 10), new(1, -11),
                Box(-4.5f, 0, 5, 2, 1.9f), Box(4.5f, 0, 5, 2, 1.9f), Post(2.5f, -5, 1.8f, 2.3f)),
            Lane("Zwinger", 3, 15, 35, new(3, 12), new(-4.5f, -13.5f),
                Box(2, 4.5f, 7, 2, 1.6f), Box(-4.9f, -3.2f, 5.2f, 2, 1.6f),
                Post(3.6f, -7.5f, 3, 2.4f))
                .WithRamp(2.5f, 8.6f, 3.4f, 4.3f, 1.8f),
            Lane("Königshof", 4, 17, 38, new(-3.5f, 14), new(0, -15),
                Post(-3.8f, 5, 3, 2.8f), Post(3.8f, 5, 3, 2.8f),
                Box(0, -2, 7, 2, 1.5f), Post(-4.5f, -9, 2, 2.8f), Post(4.5f, -9, 2, 2.8f))
                .WithRamp(0, 2.5f, 3, 4.6f, 1.8f)),
        World("spooky", "Spukmoor",
            Lane("Irrlichter", 2, 13, 31, new(1.5f, 11), new(-2, -12),
                Post(0, 1.5f, 2.4f, 2.1f), Post(-4, -4, 1.5f), Post(3.5f, -8, 2, 2)),
            Lane("Gruftweg", 3, 15, 33, new(-3, 12), new(3.5f, -13),
                Box(-3.8f, 5, 3, 2, 1.6f), Box(.1f, 1.5f, 3, 2, 1.8f),
                Box(4, -2, 3, 2, 1.6f), Post(-2, -8, 2.5f)),
            Lane("Geisterschleuse", 4, 14, 38, new(2.5f, 14), new(-3.5f, -15),
                Box(3.3f, 7, 7.4f, 1.5f), Post(-2, 2, 1.6f),
                Box(-3.4f, -3, 7.2f, 1.5f), Post(2, -9, 2.1f, 2))
                .WithRamp(2.7f, 10.9f, 2.8f, 4.2f, 1.4f)),
        World("kitchen", "Krümelküche",
            Lane("Frühstückstisch", 2, 15, 29, new(-3, 10), new(3, -11),
                Post(-.5f, 1.5f, 3.7f, 2.7f), Box(4.8f, -3, 1.2f, 5, .7f))
                .WithRamp(-1.3f, 6.8f, 3.2f, 4.3f, 1.9f),
            Lane("Keksdose", 3, 16, 34, new(3.5f, 12), new(-4, -13),
                Post(2, 4.5f, 4.4f, 3.1f), Post(-3.1f, -2.5f, 3.2f, 2.7f),
                Box(3.8f, -8, 5.5f, 1.2f, .8f)),
            Lane("Unter dem Regal", 4, 17, 39, new(-4, 14.5f), new(3.5f, -16),
                Box(-4.2f, 8, 8.6f, 2, 2.3f), Post(3.6f, 2, 3.2f, 3.1f),
                Box(2.8f, -4.5f, 8, 1.5f, .9f), Post(-3.7f, -10, 3, 2.6f))
                .WithRamp(-4.1f, 11.9f, 3.4f, 4.2f, 1.7f))
    ]);

    public static Course Get(string id) =>
        All.FirstOrDefault(c => c.Id == id) ?? throw new InvalidOperationException("Unbekannter Kurs.");

    private static Course World(string id, string name, params Hole[] holes)
    {
        var opening = holes.Select((hole, index) => Track.Build(id, index, hole)).ToArray();
        return new(id, name, id, Array.AsReadOnly(opening.Concat(BackNine.Build(id, opening[0].Track)).ToArray()));
    }

    private static Hole Lane(string name, int par, float width, float length, GroundPoint tee,
        GroundPoint cup, params Obstacle[] obstacles) =>
        new(name, par, width, length, tee, cup, .62f, Array.AsReadOnly(obstacles));

    private static Hole WithRamp(this Hole hole, float x, float z, float width, float depth, float height) =>
        hole with { Ramps = Array.AsReadOnly<Ramp>([new Ramp(x, z, width, depth, height)]) };

    private static Obstacle Box(float x, float z, float width, float depth, float height = 1.05f) =>
        new("box", x, z, width, depth, height);

    private static Obstacle Post(float x, float z, float diameter, float height = 1.4f) =>
        new("post", x, z, diameter, diameter, height);
}

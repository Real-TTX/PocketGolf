namespace PocketGolf.Web.Game;

public readonly record struct GroundPoint(float X, float Z);
public sealed record Obstacle(string Kind, float X, float Z, float Width, float Depth, float Height);
public sealed record Ramp(float X, float Z, float Width, float Depth, float Height);
public sealed record ChipProfile(float Speed, float Lift);
public sealed record Hole(string Name, int Par, float Width, float Length, GroundPoint Tee,
    GroundPoint Cup, float CupRadius, IReadOnlyList<Obstacle> Obstacles)
{
    public string? Style { get; init; }
    public IReadOnlyList<TrickPiece> Tricks { get; init; } = [];
    public Shortcut? Shortcut { get; init; }
    public Finale? Finale { get; init; }
    public Layout Track { get; init; } = null!;
    // Shared with the aim guide. Low gravity extends the arc on the moon.
    public ChipProfile Chip => Track.Gravity < 8 ? MoonChip : StandardChip;
    private static readonly ChipProfile MoonChip = new(10.4f, 5.3f);
    private static readonly ChipProfile StandardChip = new(10.8f, 7f);
    public IReadOnlyList<Ramp> Ramps { get; init; } = Array.Empty<Ramp>();
}
public sealed record Course(string Id, string Name, string Theme, IReadOnlyList<Hole> Holes);

public static class Courses
{
    public static IReadOnlyList<Course> All { get; } = Array.AsReadOnly<Course>(
    [
        World("harbor", "Korsarenkai", 4.8f, 12, "sand", 9.5f),
        World("lunar", "Mondstation Selene", 3.3f, 5.3f, "dust", 6.8f),
        World("oasis", "Oase der Winde", 6.2f, 12, "sand", 9.5f),
        World("comic", "Comic-Kiez", 4.7f, 12, "boost", 1.8f),
        World("alpine", "Alpengrün", 4.4f, 12, "ice", 1.2f),
        World("castle", "Zinnenburg", 4.1f, 12, "moss", 8),
        World("spooky", "Spukmoor", 3.6f, 12, "moss", 8),
        World("kitchen", "Krümelküche", 4.5f, 12, "boost", 1.8f),
        TrickHoles.Arcade(),
        TrickHoles.Expedition()
    ]);

    public static Course Get(string id) =>
        All.FirstOrDefault(c => c.Id == id) ?? throw new InvalidOperationException("Unbekannter Kurs.");

    private static Course World(string id, string name, float drag, float gravity, string surface, float patchDrag)
    {
        var regular = TrickHoles.Build(id, drag, gravity, new(surface, 0, 0, 1.8f, 2.6f, patchDrag));
        var home = regular[0].Track;
        Hole[] holes = [regular[0], regular[1], regular[2], regular[3], BackNine.Fifth(id, home),
            regular[4], SignatureHoles.Build(id, false, home), regular[5], SignatureHoles.Build(id, true, home)];
        return new(id, name, id, Array.AsReadOnly(holes));
    }
}

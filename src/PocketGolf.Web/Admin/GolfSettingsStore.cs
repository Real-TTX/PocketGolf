using System.Text.Json;
using PocketGolf.Web.Game;

namespace PocketGolf.Web.Admin;

public sealed record GolfSettings(int MaxPlayers, int MaxBots, string[] EnabledCourses, long Revision = 0, bool AllowEditor = true);

public sealed class GolfSettingsStore
{
    private readonly object gate = new();
    private readonly string path;
    private GolfSettings settings;

    public GolfSettingsStore(string dataDirectory)
    {
        path = Path.Combine(dataDirectory, "settings.json");
        var defaults = new GolfSettings(8, 7, Courses.All.Select(course => course.Id).ToArray());
        if (!File.Exists(path))
        {
            settings = defaults;
            return;
        }

        using var file = File.OpenRead(path);
        settings = JsonSerializer.Deserialize<GolfSettings>(file)
            ?? throw new InvalidDataException("Die PocketGolf-Einstellungen sind leer.");
        if (Validate(settings) is { } problem)
            throw new InvalidDataException(problem);
    }

    public GolfSettings Current
    {
        get
        {
            lock (gate) return settings with { EnabledCourses = [.. settings.EnabledCourses] };
        }
    }

    public static string? Validate(GolfSettings candidate)
    {
        if (candidate.MaxPlayers is < 1 or > 8)
            return "Die Anzahl der Plätze muss zwischen 1 und 8 liegen.";
        if (candidate.MaxBots is < 0 or > 7 || candidate.MaxBots >= candidate.MaxPlayers)
            return "Die Zahl der Bots muss zwischen 0 und 7 liegen. Ein Platz bleibt für die Person, die den Raum eröffnet.";
        if (candidate.EnabledCourses is not { Length: > 0 })
            return "Wähle mindestens eine Spielwelt aus.";
        if (candidate.EnabledCourses.Except(Courses.All.Select(course => course.Id), StringComparer.Ordinal).Any())
            return "Eine der ausgewählten Spielwelten ist unbekannt.";
        return null;
    }

    public string? Save(GolfSettings candidate)
    {
        lock (gate)
        {
            var problem = Validate(candidate);
            if (problem is not null) return problem;
            if (candidate.Revision != settings.Revision)
                return "Die Einstellungen wurden inzwischen geändert. Lade die Seite neu und prüfe die aktuellen Werte.";

            var next = candidate with
            {
                Revision = checked(settings.Revision + 1),
                EnabledCourses = candidate.EnabledCourses.Distinct(StringComparer.Ordinal).ToArray()
            };
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            var temporary = path + ".tmp";
            try
            {
                using (var file = File.Create(temporary)) JsonSerializer.Serialize(file, next);
                File.Move(temporary, path, overwrite: true);
                settings = next;
                return null;
            }
            finally
            {
                File.Delete(temporary);
            }
        }
    }
}

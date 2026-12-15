using MatGame.Sdk;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;

namespace PocketGolf.Web.Pages;

[Authorize(Policy = GameAccounts.AdminPolicy)]
public sealed class GolfAdminModel(GolfSettingsStore? settings = null, RoomRegistry? registry = null) : PageModel
{
    public sealed record LiveRoom(string Code, string Course, string Mode, string Phase, int Players, int Capacity);

    public IReadOnlyList<LiveRoom> Rooms { get; private set; } = [];

    [BindProperty] public int MaxPlayers { get; set; }
    [BindProperty] public int MaxBots { get; set; }
    [BindProperty] public bool AllowEditor { get; set; }
    [BindProperty] public string[] EnabledCourses { get; set; } = [];
    [BindProperty] public long Revision { get; set; }

    public IActionResult OnGet()
    {
        if (settings is null) return NotFound();
        var current = settings.Current;
        MaxPlayers = current.MaxPlayers;
        MaxBots = current.MaxBots;
        AllowEditor = current.AllowEditor;
        Revision = current.Revision;
        EnabledCourses = current.EnabledCourses;
        LoadRooms();
        return Page();
    }

    public IActionResult OnPost()
    {
        if (settings is null) return NotFound();
        if (ModelState.IsValid)
        {
            try
            {
                var problem = settings.Save(new GolfSettings(MaxPlayers, MaxBots, EnabledCourses, Revision, AllowEditor));
                if (problem is null)
                {
                    TempData["Flash"] = "Die Regeln für neue Räume wurden gespeichert.";
                    return RedirectToPage();
                }
                ModelState.AddModelError(string.Empty, problem);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                ModelState.AddModelError(string.Empty, "Die Einstellungen konnten nicht im Datenverzeichnis gespeichert werden.");
            }
        }
        LoadRooms();
        return Page();
    }

    private void LoadRooms()
    {
        if (registry is null) return;
        Rooms = registry.Overview().Select(room => new LiveRoom(room.Code,
            room.CustomName ?? Courses.All.FirstOrDefault(course => course.Id == room.CourseId)?.Name ?? room.CourseId,
            room.Mode switch { "turns" => "Nacheinander", "duel" => "Duell", _ => "Gleichzeitig" },
            room.Phase switch { "lobby" => "Lobby", "finished" => "Beendet", _ => "Auf der Bahn" },
            room.Players, room.MaxPlayers)).ToArray();
    }
}

using System.Reflection;
using MatGame.Sdk;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;

namespace PocketGolf.Web;

public sealed class PocketGolfModule : IGameModule
{
    public GameInfo Info { get; } = new("pocketgolf", "PocketGolf",
        "3D-Minigolf für bis zu acht Kugeln. Spielt reihum, gleichzeitig oder Loch für Loch im Duell.",
        typeof(PocketGolfModule).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion,
        1, null, "#16805b", "img/cover.webp", "img/mark.svg");

    public IReadOnlyList<AdminLink> Admin { get; } = [new("Spielbetrieb", "/Admin/PocketGolf", "dashboard")];

    public void AddServices(IServiceCollection services, GameEnvironment environment)
    {
        services.AddSingleton(new GolfSettingsStore(environment.DataDirectory));
        services.AddSingleton(_ => new ResultStore(environment.ConnectionString));
        services.AddSingleton<RoomRegistry>();
        services.AddHostedService<RoomTicker>();
        services.AddHostedService<ResultWriter>();
    }

    public void MapGame(IEndpointRouteBuilder game, GameEnvironment environment)
    {
        game.MapGet("/", (HttpContext http, IWebHostEnvironment host) =>
        {
            if (!http.Request.Path.Value!.EndsWith('/'))
                return Results.Redirect(http.Request.PathBase + environment.BasePath + "/" + http.Request.QueryString);
            var file = host.WebRootFileProvider.GetFileInfo("pocketgolf/index.html");
            if (!file.Exists) return Results.NotFound();
            http.Response.Headers.CacheControl = "no-cache";
            return Results.Stream(file.CreateReadStream(), "text/html; charset=utf-8");
        }).AllowAnonymous();
        game.MapGroup("/api").ForGame(Info).MapGet("/catalog", (GolfSettingsStore store) =>
        {
            var settings = store.Current;
            return Results.Ok(new
            {
                courses = Courses.All.Where(c => settings.EnabledCourses.Contains(c.Id)),
                settings.MaxPlayers, settings.MaxBots, settings.AllowEditor, skins = GameRoom.Skins, clubs = GameRoom.Clubs
            });
        }).AllowAnonymous();
        game.MapHub<GolfHub>("/hub").RequireAuthorization(GameAccounts.AnyScheme)
            .RequireCors(MatGameProtocol.AppCorsPolicy);
    }

    public Task StartAsync(IServiceProvider services, CancellationToken ct) =>
        services.GetRequiredService<ResultStore>().InitializeAsync(ct);

    public Task<GameStats> StatsAsync(IServiceProvider services, CancellationToken ct) =>
        Task.FromResult(services.GetRequiredService<RoomRegistry>().Stats());

    public Task<GameProfile?> ProfileAsync(IServiceProvider services, long accountId, CancellationToken ct) =>
        services.GetRequiredService<ResultStore>().ProfileAsync(accountId, ct);

    public async Task AccountDeletedAsync(IServiceProvider services, long accountId, CancellationToken ct)
    {
        services.GetRequiredService<RoomRegistry>().RemoveAccount(accountId);
        await services.GetRequiredService<ResultStore>().DeleteAsync(accountId, ct);
    }
}

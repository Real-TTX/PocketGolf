using MatGame.Sdk;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using PocketGolf.Web.Game;

namespace PocketGolf.Web;

public sealed partial class GolfHub(RoomRegistry rooms) : Hub
{
    private GameAccount Me => Context.User?.ToAccount() ?? throw new HubException("Bitte in MatGame anmelden.");
    private bool Motion => Context.GetHttpContext()?.Request.Query["frames"].ToString() == "motion1";
    public RoomListing[] List() => rooms.List();
    public RoomSnapshot Create(string courseId, string mode, int botCount, string skin) =>
        Run(() => rooms.Create(Me, Context.ConnectionId, courseId, mode, botCount, skin, Motion));
    public RoomSnapshot Join(string code, string skin) => Run(() => rooms.Join(Me, Context.ConnectionId, code, skin, Motion));
    public RoomSnapshot CreateRound(string courseId, string mode, int bots, string skin, string club) =>
        Run(() => rooms.Create(Me, Context.ConnectionId, courseId, mode, bots, skin, Motion, club));
    public RoomSnapshot CreateCustom(CourseDraft draft, string mode, int bots, string skin, string club, bool practice) =>
        Run(() => rooms.CreateCustom(Me, Context.ConnectionId, draft, mode, bots, skin, club, practice, Motion));
    public RoomSnapshot JoinRound(string code, string skin, string club) =>
        Run(() => rooms.Join(Me, Context.ConnectionId, code, skin, Motion, club));
    public RoomSnapshot Equip(string skin, string club) =>
        Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.SetGear(id, skin, club)));
    public RoomSnapshot Resume(string code) => Run(() => rooms.Resume(Me, Context.ConnectionId, code, Motion));
    public RoomSnapshot Start() => Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.Start(id)));
    public RoomSnapshot Shoot(double angle, double power) =>
        Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.Shoot(id, angle, power)));
    public RoomSnapshot Chip(double angle, double power) =>
        Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.Shoot(id, angle, power, chip: true)));
    public RoomSnapshot Jump() => Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.Jump(id)));
    public RoomSnapshot SetSkin(string skin) =>
        Run(() => rooms.Act(Context.ConnectionId, (room, id) => room.SetSkin(id, skin)));
    public void Leave() => rooms.Leave(Context.ConnectionId);

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        rooms.Disconnect(Context.ConnectionId);
        return base.OnDisconnectedAsync(exception);
    }

    private static RoomSnapshot Run(Func<RoomSnapshot> action)
    {
        try { return action(); }
        catch (InvalidOperationException e) { throw new HubException(e.Message); }
    }
}

internal sealed class RoomTicker(RoomRegistry rooms, IHubContext<GolfHub> hub, ILogger<RoomTicker> log)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(50));
        var clock = System.Diagnostics.Stopwatch.StartNew();
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            var dt = clock.Elapsed.TotalSeconds;
            clock.Restart();
            var frames = rooms.Advance(dt, DateTimeOffset.UtcNow);
            try
            {
                await Task.WhenAll(frames.Select(frame =>
                {
                    var clients = hub.Clients.Clients(frame.Connections);
                    return frame.Motion
                        ? clients.SendAsync("Motion", MotionFrame.From(frame.State), stoppingToken)
                        : clients.SendAsync("Frame", frame.State, stoppingToken);
                }));
            }
            catch (Exception e) when (!stoppingToken.IsCancellationRequested)
            {
                log.LogDebug(e, "A PocketGolf frame could not be delivered.");
            }
        }
    }
}

using MatGame.Sdk;
using PocketGolf.Web;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class SpectatorTests
{
    private static readonly GameAccount Host = new(12, "Ada", false, false);
    private static readonly GameAccount Guest = new(13, "Ben", false, true);

    [Theory]
    [InlineData("turns")]
    [InlineData("duel")]
    public void OnlyCurrentSeatCanPublishAimAndOnlyTheShotCanCauseContact(string mode)
    {
        var rooms = new RoomRegistry(new GolfSettingsStore(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"))));
        var lobby = rooms.Create(Host, "left", "harbor", mode, 0, "classic", motion: true, club: "volt");
        rooms.Join(Guest, "right", lobby.Code, "ember", motion: true);
        rooms.Act("left", (room, id) => room.Start(id));
        Frame Next() => Assert.Single(rooms.Advance(.05, DateTimeOffset.UtcNow));
        var start = Next();
        PutterPose pose = new(-1.6f, .8f, true);
        rooms.Aim("right", 0, 0, pose);
        rooms.Aim("left", 1, 0, pose);
        rooms.Aim("left", 0, 1, pose);
        rooms.Aim("left", 0, 0, pose with { Pull = 1.1f });
        rooms.Aim("left", 0, 0, pose with { Angle = float.NaN });
        rooms.Aim("left", 0, 0, pose with { Strike = .9f });
        Assert.Null(Next().State.Putter);

        for (int i = 0; i < 100; i++) rooms.Aim("left", 0, 0, pose with { Pull = i / 100f });
        rooms.Aim("left", 0, 0, pose);
        var aim = Next();
        Assert.True(aim.Motion);
        Assert.Equal(start.State.Revision + 2, aim.State.Revision);
        Assert.Equal(pose, MotionFrame.From(aim.State).Putter);
        Assert.Equal("volt", aim.State.Players[0].Club);
        Assert.Equal(start.State.Players[0].X, aim.State.Players[0].X);
        Assert.Equal(0, aim.State.Players[0].Strokes);
        rooms.Disconnect("left");
        rooms.Aim("left", 0, 0, pose);
        Assert.Null(Next().State.Putter);
        rooms.Resume(Host, "new", lobby.Code, motion: true);
        rooms.Aim("left", 0, 0, pose);
        Assert.Null(Next().State.Putter);

        rooms.Aim("new", 0, 0, pose);
        rooms.Act("new", (room, id) => room.Shoot(id, -Math.PI / 2, .4, chip: true));
        rooms.Aim("new", 0, 1, new(0, 0));
        var hit = Next().State;
        var release = Assert.IsType<PutterPose>(hit.Putter);
        Assert.Equal(.4f, release.Strike, 4);
        Assert.Equal(-MathF.PI / 2, release.Angle, 4);
        Assert.Equal(pose.Pull, release.Pull);
        Assert.True(release.Chip);
        for (int i = 0; i < 150 && hit.ActivePlayerId == "12"; i++) hit = Next().State;
        Assert.Equal("13", hit.ActivePlayerId);
        Assert.Null(hit.Putter);
    }

    [Fact]
    public void BotDrawsBackBeforeTakingThePreviewedShot()
    {
        var room = new GameRoom("room", "harbor", "turns", 1);
        room.Join("host", "Ada");
        room.Start("host");
        var frame = room.Shoot("host", -Math.PI / 2, .15);
        PutterPose? aimed = null;
        for (int i = 0; i < 160; i++)
        {
            frame = room.Tick(.05);
            if (frame.ActivePlayerId != "bot:1" || frame.Putter is not { } pose) continue;
            if (pose.Strike > 0)
            {
                Assert.True(aimed?.Pull > .05f);
                Assert.Equal(aimed.Value.Angle, pose.Angle);
                return;
            }
            aimed = pose;
        }
        Assert.Fail("Bot did not take a visible shot.");
    }

    [Fact]
    public void SimultaneousPlayNeverSharesOrConsumesAnotherPlayersPutter()
    {
        var room = new GameRoom("room", "harbor", "simultaneous", 1);
        room.Join("host", "Ada");
        room.Start("host");
        room.Aim("host", 0, 0, new(0, .8f));
        Assert.Null(room.Tick(.05).Putter);
        Assert.Null(room.Shoot("host", -Math.PI / 2, .5).Putter);
        for (int i = 0; i < 40; i++) Assert.Null(room.Tick(.05).Putter);
    }
}

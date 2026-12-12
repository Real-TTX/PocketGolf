using MatGame.Sdk;
using PocketGolf.Web;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class RoomTests
{
    [Fact]
    public void TurnBelongsToOnePlayerUntilTheBallsSettle()
    {
        var room = new GameRoom("TEST", "alpine", "turns", 0);
        room.Join("1", "Ada");
        room.Join("2", "Ben");
        Assert.Throws<InvalidOperationException>(() => room.Start("2"));
        var start = room.Start("1");
        var first = start.ActivePlayerId!;
        var second = first == "1" ? "2" : "1";
        Assert.Throws<InvalidOperationException>(() => room.Shoot(second, 0, .35));
        room.Shoot(first, 0, .35);
        Assert.Throws<InvalidOperationException>(() => room.Shoot(first, 0, .35));
        for (var i = 0; i < 600 && room.Snapshot().ActivePlayerId != second; i++) room.Tick(.05);
        Assert.Equal(second, room.Snapshot().ActivePlayerId);
        Assert.Equal(1, room.Snapshot().Players.Single(p => p.Id == first).Strokes);
    }

    [Fact]
    public void SimultaneousPlayAllowsTwoShotsInOneTick()
    {
        var room = new GameRoom("TEST", "kitchen", "simultaneous", 0);
        room.Join("1", "Ada", "ember");
        room.Join("2", "Ben", "neon");
        room.Start("1");
        room.Shoot("1", -.2, .5);
        var shot = room.Shoot("2", .2, .6);
        Assert.All(shot.Players, p => Assert.Equal(1, p.Strokes));
        Assert.Throws<InvalidOperationException>(() => room.Join("3", "Eva"));
    }

    [Fact]
    public void RoomLimitsIncludeBotsAndReconnectRequiresTheSameAccount()
    {
        var settings = new GolfSettingsStore(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N")));
        var rooms = new RoomRegistry(settings);
        var ada = new GameAccount(12, "Ada", false, false);
        var ben = new GameAccount(13, "Ben", false, true);
        var lobby = rooms.Create(ada, "a", "castle", "duel", 1, "eightball");
        Assert.Empty(rooms.List());
        Assert.Throws<InvalidOperationException>(() => rooms.Join(ben, "b", lobby.Code, "classic"));
        Assert.Throws<InvalidOperationException>(() => rooms.Resume(ben, "b", lobby.Code));
        Assert.Equal(lobby.Code, rooms.Resume(ada, "replacement", lobby.Code).Code);
        Assert.Equal(1, rooms.Stats().PlayersOnline);
    }

    [Fact]
    public void EveryCourseCanStartWithAndWithoutABot()
    {
        foreach (var course in Courses.All)
        {
            Assert.True(course.Holes.Count >= 3);
            foreach (var bots in new[] { 0, 1 })
            {
                var room = new GameRoom("TEST", course.Id, "turns", bots);
                room.Join("1", "Ada");
                var playing = room.Start("1");
                Assert.Equal("playing", playing.Phase);
                Assert.Equal(bots, playing.Players.Count(p => p.IsBot));
            }
        }
    }
}

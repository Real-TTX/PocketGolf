using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class MatchTests
{
    public static IEnumerable<object[]> Matches() =>
        from course in Courses.All
        from mode in new[] { "turns", "duel", "simultaneous" }
        select new object[] { course.Id, mode };

    [Theory]
    [MemberData(nameof(Matches))]
    public void FullRoomCanCompleteEveryHole(string courseId, string mode)
    {
        var room = new GameRoom("TEST", courseId, mode, mode == "duel" ? 1 : 7);
        room.Join("host", "Ada");
        var state = room.Start("host");
        // Drive the host through the same public shot command as a browser. The room drives the bot seats.
        for (var tick = 0; tick < 15_000 * state.HoleCount && state.Phase == "playing"; tick++)
        {
            var host = state.Players.Single(p => !p.IsBot);
            bool atRest = !Moving(host);
            bool hasTurn = mode == "simultaneous" || state.ActivePlayerId == host.Id && !state.Players.Any(Moving);
            if (!host.Holed && atRest && hasTurn)
            {
                var caddie = new Golfer(host.Id, host.Name, host.Skin, false)
                {
                    Position = new Vector2(host.X, host.Z)
                };
                var velocity = BotCaddie.Putt(state.Hole, caddie);
                room.Shoot(host.Id, Math.Atan2(velocity.Y, velocity.X), Math.Min(1, velocity.Length() / BallPhysics.MaxSpeed));
            }
            state = room.Tick(.05);
        }

        Assert.Equal("finished", state.Phase);
        Assert.NotEmpty(state.WinnerIds);
        Assert.All(state.Players, p =>
        {
            Assert.Equal(state.HoleCount, p.Scores.Count);
            Assert.Equal(p.Scores.Sum(), p.Total);
        });
    }

    [Fact]
    public void AnotherPlayersBallReceivesMomentum()
    {
        var room = new GameRoom("TEST", "alpine", "simultaneous", 0);
        room.Join("first", "Ada");
        room.Join("second", "Ben");
        room.Start("first");
        room.Shoot("first", 0, .45);
        var second = room.Tick(.06).Players.Single(p => p.Id == "second");
        Assert.True(second.Vx > 0);
        Assert.Equal(0, second.Strokes);
    }

    private static bool Moving(PlayerSnapshot p) => p.Vx != 0 || p.Vz != 0 || p.Vy != 0;
}

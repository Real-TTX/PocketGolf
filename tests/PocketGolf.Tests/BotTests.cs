using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class BotTests
{
    public static IEnumerable<object[]> CoursesToPlay() => Courses.All.Select(c => new object[] { c.Id });

    [Theory]
    [MemberData(nameof(CoursesToPlay))]
    public void BotCanHoleOutOnEveryCourseWithoutTheStrokeCap(string id)
    {
        foreach (var hole in Courses.Get(id).Holes)
        {
            var bot = new Golfer("bot:1", "Chip", "classic", true) { Position = new(hole.Tee.X, hole.Tee.Z) };
            bot.Height = ShortcutPhysics.Surface(hole.Shortcut, bot.Position, 0) ?? Track.Floor(hole, hole.Tee.Z);
            List<Golfer> players = [bot];
            var time = 0f;
            while (bot.Strokes < GameRoom.StrokeLimit && !bot.Holed)
            {
                time += bot.Strokes == 0 ? .9f : 1.05f;
                bot.Velocity = BotCaddie.Putt(hole, bot);
                bot.RememberLie();
                bot.Strokes++;
                for (var tick = 0; tick < 3000 && !bot.Holed && Moving(bot); tick++)
                {
                    time += .01f;
                    BallPhysics.Step(hole, players, .01f, time);
                }
                Assert.False(Moving(bot), $"Ball did not settle on {hole.Name}");
            }
            Assert.True(bot.Holed, $"Bot did not reach the cup on {hole.Name}");
        }

        static bool Moving(Golfer p) => p.Airborne || p.RouteProgress >= 0 || p.Velocity != Vector2.Zero;
    }

    [Fact]
    public void AfterAnOutOfBoundsLaunchBotCanTakeTheGroundRoute()
    {
        var hole = Courses.Get("comic").Holes[4];
        var bot = new Golfer("bot:1", "Chip", "classic", true) { Position = new(hole.Tee.X, hole.Tee.Z) };
        var first = BotCaddie.Putt(hole, bot);
        bot.Strokes++;
        bot.Mark("reset", 1);
        var retry = BotCaddie.Putt(hole, bot);
        var gate = hole.Shortcut!;
        var crossing = bot.Position.X + retry.X * (gate.NearZ - bot.Position.Y) / retry.Y;
        Assert.NotEqual(first, retry);
        Assert.True(Math.Abs(crossing - gate.X) > gate.Width * .5f);
    }
}

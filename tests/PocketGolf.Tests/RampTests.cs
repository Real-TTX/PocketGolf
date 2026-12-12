using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class RampTests
{
    [Fact]
    public void ChargedKitchenShotClearsTheLipAndLands()
    {
        var room = new GameRoom("TEST", "kitchen", "simultaneous", 0);
        room.Join("1", "Ada");
        var start = room.Start("1");
        var ramp = Assert.Single(start.Hole.Ramps);
        var lipZ = ramp.Z - ramp.Depth / 2;
        var tee = start.Hole.Tee;
        room.Shoot("1", Math.Atan2(lipZ - tee.Z, ramp.X - tee.X), .9);
        var roseAboveLip = false;
        var descending = false;
        PlayerSnapshot ball = start.Players[0];
        for (var i = 0; i < 900; i++)
        {
            ball = room.Tick(.01).Players[0];
            roseAboveLip |= ball.Z < lipZ && ball.Y > ramp.Height && ball.Vy > 0;
            descending |= roseAboveLip && ball.Vy < 0;
            if (descending && ball.Y == 0) break;
        }
        Assert.True(roseAboveLip);
        Assert.True(descending);
        Assert.Equal(0f, ball.Y);
        Assert.Equal(0f, ball.Vy);
    }
}

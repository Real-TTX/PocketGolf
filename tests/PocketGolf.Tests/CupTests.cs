using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class CupTests
{
    private static readonly Hole Green = new("Green", 3, 16, 60, new(0, 20), new(0, 0), .62f, [])
    {
        Track = new([new(30, 0, 8, 0), new(-30, 0, 8, 0)], new("none", 0, 1),
            new("none", 0, 0, 0, 0), new("sand", 6, 25, 1, 1, 9.5f), 4.5f, 12, "")
    };

    private static Golfer Putt(float offset, float speed) =>
        new("a", "Ada", "classic", false) { Position = new(offset, 1), Velocity = new(0, -speed), Strokes = 1 };

    private static void Tick(Golfer ball, int ticks)
    {
        for (int i = 0; i < ticks; i++) BallPhysics.Step(Green, [ball], .01f, ball.Clock + .01f);
    }

    [Fact]
    public void SamePaceCanDropInTheMiddleOrSkipOffTheEdge()
    {
        var flush = Putt(0, 6);
        var left = Putt(-.57f, 6);
        var right = Putt(.57f, 6);
        foreach (var b in new[] { flush, left, right }) Tick(b, 18);
        Assert.True(flush.Holed);
        Assert.False(flush.Airborne);
        Assert.Equal(Vector2.Zero, flush.Velocity);
        Assert.True(left.Airborne && right.Airborne);
        Assert.Equal("rim", left.Impact?.Kind);
        Assert.Equal(-left.Velocity.X, right.Velocity.X, 4);
        Assert.True(left.Velocity.X < -.5f && right.Velocity.X > .5f);
        Assert.True(right.Height > .05f);
        Tick(right, 180);
        Assert.False(right.Holed || right.Airborne);
        Assert.Equal(Vector2.Zero, right.Velocity);
        Assert.Equal(1, right.Strokes);
    }

    [Theory]
    [InlineData(7.5f)]
    [InlineData(12)]
    [InlineData(23)]
    [InlineData(30)]
    public void FastCentralPuttDipsThenReboundsFromTheFarEdge(float speed)
    {
        var ball = Putt(0, speed);
        float bottom = 0, apex = 0;
        BallImpact? rim = null;
        for (int i = 0; i < 52; i++)
        {
            Tick(ball, 1);
            if (ball.Impact?.Kind == "rim") rim = ball.Impact;
            bottom = Math.Min(bottom, ball.Height);
            apex = Math.Max(apex, ball.Height);
        }
        Assert.False(ball.Holed);
        Assert.True(bottom < -.001f);
        Assert.InRange(apex, .075f, .28f);
        Assert.NotNull(rim);
        Assert.InRange(rim.Z, -Green.CupRadius - BallPhysics.Radius, -.2f);
        Assert.True(rim.Time > 0 && rim.Strength > .25f);
        Assert.True(ball.Velocity.LengthSquared() + ball.VerticalSpeed * ball.VerticalSpeed < speed * speed);
        Tick(ball, 1500);
        Assert.False(ball.Airborne);
        Assert.True(ball.Holed || ball.Velocity == Vector2.Zero);
    }

    [Fact]
    public void OnlyTheBevelClipsANearMissAndOnlyOnce()
    {
        var nick = Putt(.66f, 4.5f);
        var clear = Putt(.76f, 4.5f);
        Tick(nick, 40);
        Tick(clear, 40);
        Assert.Equal("rim", nick.Impact?.Kind);
        Assert.Equal(1, nick.Impact!.Seq);
        Assert.True(nick.Velocity.X > 0);
        Assert.Null(clear.Impact);
        Assert.Equal(0, clear.Velocity.X);
        var retreat = Putt(.65f, 0);
        retreat.Position.Y = 0;
        retreat.Velocity = new(4, 0);
        Tick(retreat, 10);
        Assert.Null(retreat.Impact);
    }

    [Fact]
    public void ChipCanLandInTheOpeningOrFlyClearAboveIt()
    {
        var chip = Putt(0, 0);
        chip.Position = Vector2.Zero;
        chip.Height = .6f;
        chip.Airborne = true;
        chip.VerticalSpeed = -5;
        Tick(chip, 18);
        Assert.True(chip.Holed);
        Assert.Equal(0, chip.VerticalSpeed);
        var high = Putt(0, 9);
        high.Height = 1.4f;
        high.Airborne = true;
        Tick(high, 24);
        Assert.False(high.Holed);
        Assert.True(high.Airborne);
        Assert.Null(high.Impact);
    }

    [Fact]
    public void RestingBallCanStillBeKnockedInByAnotherPlayer()
    {
        var target = Putt(0, 0);
        target.Position.Y = .81f;
        var incoming = Putt(0, 3.5f);
        incoming.Position.Y = 1.62f;
        for (int i = 0; i < 32; i++) BallPhysics.Step(Green, [incoming, target], .01f, i * .01f);
        Assert.True(target.Holed);
        Assert.False(incoming.Holed);
    }
}

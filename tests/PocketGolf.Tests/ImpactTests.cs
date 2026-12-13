using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class ImpactTests
{
    private static readonly Hole Flat = new("Green", 3, 16, 60, new(0, 20), new(6, -26), .62f, [])
    {
        Track = new([new(30, 0, 8, 0), new(-30, 0, 8, 0)], new("none", 0, 1),
            new("none", 0, 0, 0, 0), new("sand", 6, 25, 1, 1, 9.5f), 4.5f, 12, "")
    };

    private static Golfer Ball(float x, float z, float vx = 0, float vz = 0) =>
        new("a", "Ada", "classic", false) { Position = new(x, z), Velocity = new(vx, vz) };

    [Fact]
    public void AFullHitSkipsTheTargetAndBothPlayersSeeTheContact()
    {
        var room = new GameRoom("TEST", "harbor", "turns", 0);
        room.Join("1", "Ada");
        room.Join("2", "Ben");
        room.Start("1");
        room.Shoot("1", 0, 1);
        var hit = room.Tick(.04);
        var a = hit.Players[0];
        var b = hit.Players[1];
        Assert.InRange(a.Vx, 0, 1);
        Assert.True(b.Vx > 21 && b.Vy > 1 && b.Airborne);
        Assert.Equal(0, b.Strokes);
        Assert.Equal("ball", a.Impact?.Kind);
        Assert.Equal("ball", b.Impact?.Kind);
        Assert.Equal(a.Impact!.Time, b.Impact!.Time);
        Assert.Equal(2 * BallPhysics.Radius, b.Impact.X - a.Impact.X, 3);
        Assert.Equal("1", hit.ActivePlayerId);
        Assert.Throws<InvalidOperationException>(() => room.Shoot("1", 0, 1, chip: true));
        Assert.Equal(b.Impact, room.Tick(.02).Players[1].Impact);
        for (int i = 0; i < 200 && room.Snapshot().ActivePlayerId == "1"; i++) room.Tick(.05);
        Assert.Equal("2", room.Snapshot().ActivePlayerId);
    }

    [Fact]
    public void OpposingShotsGiveTheSameResultInEitherJoinOrder()
    {
        static (Vector2, float) Strike(bool reverse)
        {
            var a = Ball(-.4f, 0, 20);
            var b = Ball(.4f, 0, -20);
            BallPhysics.Step(Flat, reverse ? [b, a] : [a, b], .01f, .01f);
            Assert.True(a.Airborne && b.Airborne);
            Assert.True(a.Velocity.X < -18 && b.Velocity.X > 18);
            return (a.Velocity, a.VerticalSpeed);
        }
        Assert.Equal(Strike(false), Strike(true));
    }

    [Fact]
    public void GrazingShotsCollideEvenIfBothEndpointsMiss()
    {
        // The centers pass within .60 during the step but both endpoints are .642 apart.
        var a = Ball(-.11f, .60f, 23);
        var b = Ball(.11f, 0, -23);
        BallPhysics.Step(Flat, [a, b], .01f, .01f);
        Assert.True(a.Velocity.Y > 5 && b.Velocity.Y < -5);
        Assert.Equal(Vector2.Zero, a.Velocity + b.Velocity);
        Assert.True(a.Velocity.LengthSquared() + b.Velocity.LengthSquared() < 2 * 23 * 23);
    }

    [Fact]
    public void CutAngleIsIndependentOfTickAlignment()
    {
        static Vector2 Strike(float offset)
        {
            var a = Ball(-offset, .3f, 20);
            var b = Ball(0, 0);
            BallPhysics.Step(Flat, [a, b], .01f, .01f);
            return b.Velocity;
        }
        var first = Strike(.56f);
        var late = Strike(.73f);
        Assert.True(first.X > 12 && first.Y < -7);
        Assert.True(Vector2.Distance(first, late) < .001f);
    }

    [Fact]
    public void VerticalContactReboundsUpThenRollsOffTheOtherBall()
    {
        var a = Ball(0, 0);
        var b = Ball(0, 0);
        a.Height = 1;
        a.Airborne = true;
        a.VerticalSpeed = -8;
        List<Golfer> players = [a, b];
        for (int i = 1; i <= 5; i++) BallPhysics.Step(Flat, players, .01f, i * .01f);
        Assert.True(a.VerticalSpeed > 3 && a.Height >= .62f);
        Assert.Equal(Vector2.Zero, b.Velocity);
        Assert.Equal(Vector2.Zero, b.Position);
        for (int i = 6; i <= 600; i++) BallPhysics.Step(Flat, players, .01f, i * .01f);
        Assert.All(players, p => Assert.True(!p.Airborne && p.Height == 0 && p.Velocity == Vector2.Zero));
        Assert.True(Vector2.Distance(a.Position, b.Position) > .615f);
    }

    [Fact]
    public void AHighChipClearsAStationaryBallWithoutPhantomContact()
    {
        var a = Ball(-5, 0, Flat.Chip.Speed);
        var b = Ball(0, 0);
        BallPhysics.Launch(a, Flat.Chip.Lift);
        for (int i = 1; i <= 70; i++) BallPhysics.Step(Flat, [a, b], .01f, i * .01f);
        Assert.True(a.Position.X > 1 && a.Height > 1);
        Assert.Equal(Vector2.Zero, b.Velocity);
        Assert.Null(b.Impact);
    }

    [Fact]
    public void FirmBanksKeepSpeedAndFeatheredTouchesDie()
    {
        var soft = Ball(7.69f, 0, 1, 2);
        var hard = Ball(7.69f, 0, 14, 2);
        BallPhysics.Step(Flat, [soft], .01f, .01f);
        BallPhysics.Step(Flat, [hard], .01f, .01f);
        Assert.InRange(-soft.Velocity.X, .5f, .7f);
        Assert.InRange(-hard.Velocity.X, 12.4f, 12.7f);
        Assert.Equal(2, hard.Velocity.Y, 1);
        Assert.Equal("rail", hard.Impact?.Kind);
    }

    [Fact]
    public void IceBouncesHigherThanGrassAndSandCatchesTheLanding()
    {
        static float Drop(float drag)
        {
            var lie = Flat.Track.Lie with { Drag = drag };
            var h = Flat with { Track = Flat.Track with { Lie = lie } };
            var a = Ball(6, 25);
            a.Height = .04f;
            a.Airborne = true;
            a.VerticalSpeed = -7;
            BallPhysics.Step(h, [a], .01f, .01f);
            Assert.Equal("land", a.Impact?.Kind);
            return a.VerticalSpeed;
        }
        Assert.True(Drop(1.2f) > Drop(4.5f));
        Assert.True(Drop(4.5f) > 2);
        Assert.Equal(0, Drop(9.5f));
    }

    [Fact]
    public void ChipUsesNormalShotRulesAndReturnsAnOutOfBoundsBallToItsLie()
    {
        var room = new GameRoom("TEST", "harbor", "turns", 0);
        room.Join("1", "Ada");
        room.Join("2", "Ben");
        var tee = room.Start("1").Players[0];
        Assert.Throws<InvalidOperationException>(() => room.Shoot("2", 0, .8, chip: true));
        Assert.Throws<InvalidOperationException>(() => room.Shoot("1", double.NaN, 1, chip: true));
        Assert.Throws<InvalidOperationException>(() => room.Shoot("1", 0, 1.1, chip: true));
        var shot = room.Shoot("1", Math.PI, 1, chip: true);
        Assert.True(shot.Players[0].Airborne);
        Assert.Equal("launch", shot.Players[0].Impact?.Kind);
        Assert.Throws<InvalidOperationException>(() => room.Shoot("1", 0, .5));
        Assert.True(room.Tick(.5).Players[0].Y > 1.6f);
        room.Tick(.5);
        var state = room.Tick(.4);
        var returned = state.Players[0];
        Assert.Equal("reset", returned.Impact?.Kind);
        Assert.Equal((tee.X, tee.Y, tee.Z), (returned.X, returned.Y, returned.Z));
        Assert.False(returned.Airborne);
        Assert.Equal(1, returned.Strokes);
        Assert.Equal("2", state.ActivePlayerId);
    }
}

using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class PortalTests
{
    [Fact]
    public void TheTwoCircuitsHaveDifferentScalesAndClearApproaches()
    {
        var shortHoles = Courses.Get("arcade").Holes;
        var longHoles = Courses.Get("expedition").Holes;
        Assert.All(shortHoles, h => Assert.InRange(h.Length, 12, 32));
        Assert.All(longHoles, h => Assert.InRange(h.Length, 56, 128));
        Assert.Equal(128, longHoles.Max(h => h.Length));
        var all = shortHoles.Concat(longHoles).ToArray();
        Assert.Equal(18, all.Select(h => h.Length).Distinct().Count());
        foreach (var h in all)
        {
            foreach (var piece in h.Tricks)
            {
                var lane = Track.At(h.Track, piece.Z);
                Assert.InRange(Math.Abs(piece.X - lane.X) + piece.Radius, 0, lane.Half);
            }
            Assert.True(h.Track.Sections.Zip(h.Track.Sections.Skip(1), (a, b) => a.Z > b.Z).All(x => x));
        }
    }

    [Fact]
    public void EachPortalPairsByColourAndPreservesSpeedButNotHeading()
    {
        var hole = Courses.Get("arcade").Holes[4];
        foreach (var inlet in hole.Tricks.Where(p => p.Kind == "portal"))
        {
            var outlet = hole.Tricks.Single(p => p.Kind == "exit" && p.Skin == inlet.Skin);
            var ball = new Golfer("a", "Ada", "classic", false)
            {
                Position = new(inlet.X, inlet.Z + inlet.Radius + .01f),
                Velocity = new(0, -11)
            };
            BallPhysics.Step(hole, [ball], .01f);
            Assert.Equal(new Vector2(outlet.X, outlet.Z), ball.Position);
            Assert.Equal(ball.Center, ball.Previous);
            Assert.Equal(11 - .01f * hole.Track.Drag, ball.Velocity.Length(), 3);
            Assert.Equal(outlet.Angle, MathF.Atan2(ball.Velocity.X, -ball.Velocity.Y), 3);
            Assert.Equal("portal", ball.Impact?.Kind);
        }
    }

    [Fact]
    public void AFullHitPassesThroughTheMembraneButSoftAndGlancingHitsBounce()
    {
        var hole = Courses.Get("arcade").Holes[1];
        var wall = hole.Tricks.Single();
        Golfer Roll(float vx, float vz)
        {
            var ball = new Golfer("a", "Ada", "classic", false)
            {
                Position = new(wall.X, wall.Z + .54f), Velocity = new(vx, vz)
            };
            for (int i = 0; i < 13; i++) BallPhysics.Step(hole, [ball], .01f, i * .01f);
            return ball;
        }
        var fast = Roll(0, -10);
        Assert.True(fast.Position.Y < wall.Z - .53f);
        Assert.True(fast.PhaseSeconds > 0);
        Assert.Equal("phase", fast.Impact?.Kind);
        Assert.True(Roll(0, -5).Velocity.Y > 0);
        Assert.True(Roll(7, -4).Velocity.Y > 0);
    }

    [Fact]
    public void TheAcceleratorClearsFiftyMetresOfBendsAndLandsOnTheLowerStraight()
    {
        var hole = Courses.Get("expedition").Holes[8];
        var f = hole.Finale!;
        var ball = new Golfer("a", "Ada", "classic", false)
        {
            Position = new(f.X, f.Z + f.Radius + .01f), Velocity = new(0, -8)
        };
        for (int i = 0; i < 246; i++) BallPhysics.Step(hole, [ball], .01f, i * .01f);
        Assert.InRange(ball.Position.Y, f.Exit.Z - .5f, f.Exit.Z + .5f);
        Assert.InRange(ball.Height, 0, .1f);
        Assert.NotEqual("reset", ball.Impact?.Kind);
    }
}

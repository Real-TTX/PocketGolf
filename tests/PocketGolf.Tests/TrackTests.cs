using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class TrackTests
{
    [Fact]
    public void FallingGateBlocksTheBallOnlyWhileLowered()
    {
        var hole = Courses.Get("castle").Holes[8];
        var gate = hole.Track.Mover;
        var ball = new Golfer("a", "Ada", "classic", false)
        {
            Position = new(gate.X, gate.Z + .4f),
            Velocity = new(0, -4),
            Height = Track.Floor(hole, gate.Z)
        };
        Track.MovingBarrier(hole, ball, MathF.PI / (2 * gate.Speed));
        Assert.Equal(-4f, ball.Velocity.Y);
        Track.MovingBarrier(hole, ball, 3 * MathF.PI / (2 * gate.Speed));
        Assert.True(ball.Velocity.Y > 0);
    }

    [Fact]
    public void DiagonalRailReflectsAShotAlongTheBank()
    {
        var hole = Courses.Get("harbor").Holes[0];
        var left = hole.Track.Sections[hole.Track.Span.First];
        var right = hole.Track.Sections[hole.Track.Span.Last];
        var edgeStart = new Vector2(left.X + left.Half, left.Z);
        var edgeEnd = new Vector2(right.X + right.Half, right.Z);
        var tangent = Vector2.Normalize(edgeEnd - edgeStart);
        var inward = new Vector2(tangent.Y, -tangent.X);
        var ball = new Golfer("a", "Ada", "classic", false)
        {
            Position = (edgeStart + edgeEnd) / 2 + inward * .15f,
            Velocity = tangent - 3 * inward
        };
        Track.Rails(hole, ball);
        Assert.True(Vector2.Dot(inward, ball.Velocity) > 0);
        Assert.InRange(Vector2.Dot(tangent, ball.Velocity), .99f, 1.01f);
    }

    [Fact]
    public void BallOverlappingTheNextRailBeforeTheBendStillBounces()
    {
        var hole = Courses.Get("harbor").Holes[0];
        hole = hole with
        {
            Track = hole.Track with { Sections = [new(4, 0, 2, 0), new(0, 0, 2, 0), new(-4, -4, 2, 0)] }
        };
        // The ball clears the straight rail at X=2 but touches the diagonal
        // just beyond the joint at Z=0, before its centre crosses the joint.
        var ball = new Golfer("a", "Ada", "classic", false)
        {
            Position = new(1.65f, .03f),
            Velocity = new(3, -3)
        };
        Track.Rails(hole, ball);
        Assert.True(ball.Velocity.X < 0 && ball.Velocity.Y > 0);
    }

    [Fact]
    public void SamePuttRollsFasterDownhillThanUphill()
    {
        var hole = Courses.Get("alpine").Holes[0];
        var sections = hole.Track.Sections;
        var index = hole.Track.Span.First;
        var slope = Track.At(hole.Track, (sections[index].Z + sections[index - 1].Z) / 2);
        Golfer Roll(float vz)
        {
            var ball = new Golfer("a", "Ada", "classic", false)
            {
                Position = new(slope.X, slope.Z),
                Height = slope.Y,
                Velocity = new(0, vz)
            };
            BallPhysics.Step(hole, [ball], .01f);
            return ball;
        }
        Assert.True(Roll(4).Velocity.Length() > Roll(-4).Velocity.Length());
    }

    [Fact]
    public void BallBouncesOffTheTunnelCeiling()
    {
        var hole = Courses.Get("lunar").Holes[0];
        var span = hole.Track.Span;
        var s = Track.At(hole.Track, (hole.Track.Sections[span.First].Z + hole.Track.Sections[span.Last].Z) / 2);
        var ball = new Golfer("a", "Ada", "classic", false)
        {
            Position = new(s.X, s.Z),
            Height = s.Y + 1.37f,
            VerticalSpeed = 5,
            Airborne = true
        };
        BallPhysics.Step(hole, [ball], .01f);
        Assert.True(ball.VerticalSpeed < 0);
        Assert.InRange(ball.Height + 2 * BallPhysics.Radius, s.Y + 1.99f, s.Y + 2.001f);
    }
}

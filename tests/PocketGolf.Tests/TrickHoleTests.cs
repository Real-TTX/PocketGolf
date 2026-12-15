using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class TrickHoleTests
{
    private static readonly int[] Numbers = [1, 2, 3, 4, 6, 8];

    public static IEnumerable<object[]> Holes() =>
        from course in Courses.All
        from number in course.Id is "arcade" or "expedition" ? Enumerable.Range(1, 9) : Numbers
        select new object[] { course.Id, number };

    [Theory]
    [MemberData(nameof(Holes))]
    public void EveryTrickChangesARealShot(string world, int number)
    {
        var h = Courses.Get(world).Holes[number - 1];
        Assert.NotEmpty(h.Tricks);
        Assert.NotEqual(h.Name, h.Track.Tip);
        foreach (var piece in h.Tricks.Where(p => p.Kind is not ("outlet" or "exit")))
        {
            // Compare against the same floor, approach and neighbours with just this piece removed.
            var control = h with { Tricks = h.Tricks.Where(p => p != piece).ToArray() };
            Assert.True(Probe(h, control, piece), $"{world} {number}: {piece.Kind}/{piece.Skin}");
        }
    }

    private static bool Probe(Hole h, Hole control, TrickPiece p)
    {
        foreach (float time in new[] { .12f, 1.3f, 3.2f })
        {
            var phase = MathF.Sin(time * p.Rate + p.Phase);
            var center = new Vector2(p.X, p.Z);
            var axis = Vector2.UnitY;
            float radius = p.Radius;
            switch (p.Kind)
            {
                case "peg": center.X += phase * p.Travel; radius += BallPhysics.Radius; break;
                case "ram": center.Y += phase * p.Travel; radius += BallPhysics.Radius; break;
                case "ghost":
                case "rail":
                    float angle = p.Angle + phase * p.Travel;
                    axis = new(-MathF.Sin(angle), MathF.Cos(angle));
                    if (p.Skin == "turnstile") axis *= -1;
                    radius = .22f + BallPhysics.Radius;
                    break;
            }
            foreach (float speed in new[] { 5f, 12f })
            {
                var start = center + axis * (radius + .02f);
                Golfer Ball() => new("guest", "Test", "classic", false)
                {
                    Position = start, Height = Track.Floor(h, start.Y),
                    Velocity = -axis * speed + new Vector2(.8f, 0)
                };
                var played = Ball();
                var reference = Ball();
                for (int step = 0; step < 14; step++)
                {
                    BallPhysics.Step(h, [played], .01f, time + step * .01f);
                    BallPhysics.Step(control, [reference], .01f, time + step * .01f);
                    if (Vector2.Distance(played.Position, reference.Position) > .012f ||
                        Vector2.Distance(played.Velocity, reference.Velocity) > .03f ||
                        played.Airborne != reference.Airborne) return true;
                }
            }
        }
        return false;
    }

    [Fact]
    public void SpoonDirectionFollowsTheClockAndCanReachBothSides()
    {
        var h = Courses.Get("kitchen").Holes[5];
        var p = h.Tricks.Single(q => q.Kind == "scoop");
        float Cross(float time)
        {
            var b = new Golfer("guest", "Test", "classic", false)
            {
                Position = new(p.X, p.Z + p.Radius + .03f),
                Height = Track.Floor(h, p.Z + p.Radius), Velocity = new(0, -7)
            };
            BallPhysics.Step(h, [b], .01f, time);
            return b.Velocity.X;
        }
        Assert.True(Cross(MathF.PI / (2 * p.Rate)) > 8);
        Assert.True(Cross(3 * MathF.PI / (2 * p.Rate)) < -8);
    }

    [Fact]
    public void SpringTransportsGentleApproachAndReflectsFastApproach()
    {
        var h = Courses.Get("oasis").Holes[7];
        var p = h.Tricks[0];
        Golfer Cross(float speed)
        {
            var b = new Golfer("guest", "Test", "classic", false)
            {
                Position = new(p.X, p.Z + p.Radius + .01f),
                Height = Track.Floor(h, p.Z + p.Radius), Velocity = new(0, -speed)
            };
            BallPhysics.Step(h, [b], .01f);
            return b;
        }
        Assert.Equal(h.Tricks[1].Z, Cross(5).Position.Y, 2);
        Assert.True(Cross(15).Velocity.Y > 0);
    }
}

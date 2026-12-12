using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class UpperRouteTests
{
    public static IEnumerable<object[]> JumpHoles() =>
        from course in Courses.All from hole in course.Holes where hole.Deck != null select new object[] { course.Id, hole.Name };

    [Theory]
    [MemberData(nameof(JumpHoles))]
    public void TeeShotCanLandAndPassBothChicanesOnTheDeck(string courseId, string name)
    {
        var hole = Courses.Get(courseId).Holes.Single(h => h.Name == name);
        var deck = hole.Deck!;
        int successfulCharges = 0;
        var lastChicane = hole.Obstacles.Where(o => o.Kind == "box" && o.Z > deck.FarZ && o.Z < deck.NearZ).Min(o => o.Z);
        // Aim down the takeoff lane. Sweep ordinary charge levels directly from the tee.
        for (int power = 35; power <= 98 && successfulCharges < 3; power++)
        {
            var ball = new Golfer("p", "P", "classic", false)
            {
                Position = new(hole.Tee.X, hole.Tee.Z),
                Velocity = new(0, -BallPhysics.MaxSpeed * power / 100)
            };
            bool launched = false, landed = false;
            for (int i = 0; i < 650; i++)
            {
                BallPhysics.Step(hole, [ball], .01f, i * .01f);
                launched |= ball.Airborne && ball.VerticalSpeed > 0;
                landed |= launched && !ball.Airborne && Math.Abs(ball.Height - deck.Y) < .005f;
                if (landed && ball.Position.Y < lastChicane && ball.Height >= deck.Y - .01f)
                {
                    successfulCharges++;
                    break;
                }
                if (!ball.Airborne && ball.Velocity == Vector2.Zero) break;
            }
        }
        Assert.True(successfulCharges >= 3, name);
    }

    [Theory]
    [MemberData(nameof(JumpHoles))]
    public void LowerRouteRemainsOpenBelowTheDeck(string courseId, string name)
    {
        var hole = Courses.Get(courseId).Holes.Single(h => h.Name == name);
        var deck = hole.Deck!;
        var ball = new Golfer("p", "P", "classic", false)
        {
            Position = new(deck.X, deck.NearZ + .3f),
            Velocity = new(0, -4)
        };
        for (int i = 0; i < 15; i++) BallPhysics.Step(hole, [ball], .01f);
        Assert.True(ball.Position.Y < deck.NearZ);
        Assert.Equal(0f, ball.Height);
    }

    [Theory]
    [InlineData("harbor")]
    [InlineData("alpine")]
    [InlineData("lunar")]
    [InlineData("comic")]
    [InlineData("oasis")]
    [InlineData("spooky")]
    [InlineData("kitchen")]
    public void PlayingIntoTheFinalFeatureChangesTheShot(string world)
    {
        var hole = Courses.Get(world).Holes[8];
        var f = hole.Finale!;
        var start = new Vector2(f.X, f.Z + f.Radius + .025f);
        Golfer Ball() => new("p", "P", "classic", false)
        {
            Position = start,
            Height = Track.Floor(hole, start.Y),
            Velocity = new(0, -6)
        };
        var played = Ball();
        var control = Ball();
        BallPhysics.Step(hole, [played], .01f, 1);
        BallPhysics.Step(hole with { Finale = null }, [control], .01f, 1);
        Assert.True(Vector2.Distance(played.Position, control.Position) > 1 ||
            Vector2.Distance(played.Velocity, control.Velocity) > 1 || played.Airborne && !control.Airborne);
    }

    [Fact]
    public void ClockGateClosesOnAnIndependentBeat()
    {
        var hole = Courses.Get("castle").Holes[8];
        var f = hole.Finale!;
        float time = 1.5f * MathF.PI / FinalePhysics.ClockGate(f).Speed;
        var ball = new Golfer("p", "P", "classic", false)
        {
            Position = new(f.X, f.Z + .39f),
            Height = Track.Floor(hole, f.Z),
            Velocity = new(0, -3)
        };
        BallPhysics.Step(hole, [ball], .01f, time);
        Assert.True(ball.Velocity.Y > 0);
        Assert.True(MathF.Sin(hole.Track.Mover.Speed * time) > -0.8f);
    }
    [Fact]
    public void AllFinalesHaveDistinctMechanicsAndAllHolesHaveUniqueNames()
    {
        Assert.Equal(72, Courses.All.SelectMany(c => c.Holes).Select(h => h.Name).Distinct().Count());
        Assert.Equal(8, Courses.All.Select(c => c.Holes[8].Finale!.Kind).Distinct().Count());
    }
}

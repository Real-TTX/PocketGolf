using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class UpperRouteTests
{
    public static IEnumerable<object[]> Shortcuts() =>
        from c in Courses.All from h in c.Holes where h.Shortcut != null select new object[] { c.Id, h.Name };

    [Theory]
    [MemberData(nameof(Shortcuts))]
    public void ThemedRouteClearsTheChicaneFromTheTee(string courseId, string name)
    {
        var hole = Courses.Get(courseId).Holes.Single(h => h.Name == name);
        var s = hole.Shortcut!;
        int charges = 0;
        var target = new Vector2(s.X, s.NearZ);
        var start = new Vector2(hole.Tee.X, hole.Tee.Z);
        for (int power = 32; power <= 100 && charges < 3; power++)
        {
            var ball = new Golfer("p", "P", "classic", false) { Position = start, Velocity = Vector2.Normalize(target - start) * BallPhysics.MaxSpeed * power / 100 };
            bool used = false;
            for (int i = 1; i < 650; i++)
            {
                var prev = ball.Velocity;
                float time = i * .01f + 3.45f / s.Rate;
                BallPhysics.Step(hole, [ball], .01f, time);
                used |= s.Kind switch
                {
                    "ship" or "drawbridge" => ball.Position.Y < s.NearZ - .1f && !ball.Airborne &&
                        ShortcutPhysics.Surface(s, ball.Position, time) is float top && Math.Abs(ball.Height - top) < .02f,
                    "drain" or "sand" => ball.RouteProgress >= 0,
                    "phase" => ball.PhaseSeconds > 0,
                    "ring" => prev.Y != -12 && Math.Abs(ball.Velocity.Y + 12) < .001f && Math.Abs(ball.VerticalSpeed - 3.75f) < .001f,
                    "ski" => ball.Airborne && ball.Position.Y < s.NearZ && ball.VerticalSpeed >= 5.6f && ball.Velocity.Y <= -15,
                    "plunger" => ball.Velocity.Y == -19,
                    _ => false
                };
                if (used && ball.Position.Y <= s.FarZ + .1f) { charges++; break; }
                if (ball.RouteProgress < 0 && !ball.Airborne && ball.Velocity == Vector2.Zero) break;
            }
        }
        Assert.True(charges >= 3, name);
    }

    [Theory]
    [MemberData(nameof(Shortcuts))]
    public void MissingTheEntryKeepsTheGroundRoutePlayable(string courseId, string name)
    {
        var hole = Courses.Get(courseId).Holes.Single(h => h.Name == name);
        var s = hole.Shortcut!;
        var ground = Track.At(hole.Track, s.NearZ);
        var side = Math.Sign(s.X - ground.X);
        var b = new Golfer("p", "P", "classic", false) { Position = new(ground.X - side * (ground.Half - 1), s.NearZ + .3f), Velocity = new(0, -5) };
        for (int i = 1; i <= 13; i++) BallPhysics.Step(hole, [b], .01f, i * .01f);
        Assert.True(b.Position.Y < s.NearZ, name);
        Assert.Equal(-1f, b.RouteProgress);
        Assert.Equal(0f, b.PhaseSeconds);
        Assert.Equal(0f, b.Height);
    }

    [Fact]
    public void RaisedDrawbridgeOpensAGapAtTheApproach()
    {
        var s = Courses.Get("castle").Holes[4].Shortcut!;
        var approach = new Vector2(s.X, s.NearZ - .2f);
        Assert.Equal(s.Y, ShortcutPhysics.Surface(s, approach, 0));
        Assert.Null(ShortcutPhysics.Surface(s, approach, MathF.PI / (2 * s.Rate)));
        Assert.True(ShortcutPhysics.Surface(s, new(s.X, s.FarZ + 2), MathF.PI / (2 * s.Rate)) > s.Y + 2);
    }
    [Fact]
    public void ShipHasAPlayableTaperedBowAndASolidHull()
    {
        var h = Courses.Get("harbor").Holes[4];
        var r = h.Shortcut!;
        var side = r.X + r.Width * .37f;
        Assert.NotNull(ShortcutPhysics.Surface(r, new(side, (r.FarZ + r.NearZ) / 2), 0));
        Assert.Null(ShortcutPhysics.Surface(r, new(side, r.FarZ + .1f), 0));
        var b = new Golfer("p", "P", "classic", false) { Position = new(r.X, r.NearZ + .6f), Velocity = new(0, -7) };
        for (int i = 1; i <= 12; i++) BallPhysics.Step(h, [b], .01f);
        Assert.True(b.Velocity.Y > 0);
    }

    [Theory]
    [InlineData(4)]
    [InlineData(6)]
    [InlineData(8)]
    public void KitchenPipeCarriesBallThroughItsBendsAndReleasesIt(int holeIndex)
    {
        var h = Courses.Get("kitchen").Holes[holeIndex];
        var r = h.Shortcut!;
        var b = new Golfer("p", "P", "classic", false) { Position = new(r.X, r.NearZ + .04f), Velocity = new(0, -10) };
        BallPhysics.Step(h, [b], .01f);
        Assert.Equal(0f, b.RouteProgress);
        float peak = 0;
        for (int i = 0; i < 500 && b.RouteProgress >= 0; i++)
        {
            BallPhysics.Step(h, [b], .01f);
            peak = Math.Max(peak, b.Height);
            if (b.RouteProgress >= 0) Assert.Equal(ShortcutPhysics.PipeX(r, b.RouteProgress), b.Position.X, 3);
        }
        Assert.True(peak > 2.4f);
        Assert.Equal(-1f, b.RouteProgress);
        Assert.Equal(r.FarZ, b.Position.Y, 3);
        Assert.True(b.Velocity.Y < 0);
    }

    [Fact]
    public void LiftingBridgeCarriesARestingBallOnItsLeaf()
    {
        var h = Courses.Get("castle").Holes[4];
        var r = h.Shortcut!;
        var b = new Golfer("p", "P", "classic", false) { Position = new(r.X, (r.NearZ + r.FarZ) / 2), Height = r.Y };
        for (int i = 1; i <= 65; i++) BallPhysics.Step(h, [b], .01f, i * .01f);
        Assert.True(b.Height > r.Y + .75f);
        Assert.Equal(ShortcutPhysics.Surface(r, b.Position, .65f)!.Value, b.Height, 2);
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

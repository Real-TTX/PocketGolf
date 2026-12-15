using System.Numerics;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class SignatureHoleTests
{
    [Fact]
    public void FeaturedHolesHaveThirtyDistinctObjectives()
    {
        static string Objective(Hole hole) => hole.Finale?.Kind ?? hole.Shortcut?.Kind ??
            string.Join("+", hole.Tricks.Select(t => t.Kind));
        var ids = Courses.All.SelectMany(c => new[] { Objective(c.Holes[4]), Objective(c.Holes[6]), Objective(c.Holes[8]) });
        Assert.Equal(30, ids.Distinct().Count());
        Assert.Equal(16, Courses.All.SelectMany(c => new[] { c.Holes[4].Shortcut, c.Holes[6].Shortcut })
            .OfType<Shortcut>().Select(s => s.Kind).Distinct().Count());
        foreach (var c in Courses.All)
            Assert.NotEqual(c.Holes[6].Track.Sections, c.Holes[8].Track.Sections);
    }

    private static Golfer Ball(float x, float z, float vx, float vz) =>
        new("a", "Ada", "classic", false) { Position = new(x, z), Velocity = new(vx, vz) };

    [Fact]
    public void TheSamePuttClearsRaisedCargoAndReboundsFromLoweredCargo()
    {
        var h = Courses.Get("harbor").Holes[6]; var r = h.Shortcut!;
        var clear = Ball(r.X, r.NearZ + 2.25f, 0, -8);
        var blocked = Ball(r.X, r.NearZ + 2.25f, 0, -8);
        for (int i = 0; i < 52; i++)
        {
            BallPhysics.Step(h, [clear], .01f, (MathF.PI * .5f / r.Rate) - .25f + i * .01f);
            BallPhysics.Step(h, [blocked], .01f, (MathF.PI * 1.5f / r.Rate) - .25f + i * .01f);
        }
        Assert.True(clear.Position.Y < r.NearZ - 1);
        Assert.True(blocked.Position.Y > r.NearZ + 1 && blocked.Velocity.Y > 0);
    }

    [Fact]
    public void BowShotLeavesTheDeckClearsTheKrakenAndLandsBeyondIt()
    {
        var h = Courses.Get("harbor").Holes[8]; var r = h.Shortcut!; var k = h.Finale!;
        int successes = 0;
        for (int charge = 48; charge <= 97; charge += 2)
        {
            var b = Ball(h.Tee.X, h.Tee.Z, 0, -BallPhysics.MaxSpeed * charge / 100);
            b.Height = ShortcutPhysics.Surface(r, b.Position, 0)!.Value;
            bool launched = false, above = false;
            for (int i = 0; i < 500; i++)
            {
                BallPhysics.Step(h, [b], .01f, i * .01f);
                launched |= b.Position.Y < r.FarZ && b.Airborne && b.VerticalSpeed > 0;
                above |= launched && Math.Abs(b.Position.Y - k.Z) < .15f && Math.Abs(b.Position.X - k.X) < .2f && b.Height > 3.75f;
                if (above && !b.Airborne && b.Position.Y < k.Z - 2) { successes++; break; }
            }
        }
        Assert.True(successes >= 3);
        var low = Ball(k.X, k.Z + 2.1f, 0, -4);
        for (int i = 0; i < 20; i++) BallPhysics.Step(h, [low], .01f);
        Assert.True(low.Velocity.Y > 0);
    }

    [Fact]
    public void IceLaneRetainsSpeedAndTheMagnetBendsARollingShot()
    {
        var h = Courses.Get("alpine").Holes[6]; var r = h.Shortcut!;
        var p = Track.At(h.Track, r.NearZ - 2);
        var ice = Ball(p.X, p.Z, 0, -5); ice.Height = p.Y;
        var rough = Ball(p.X, p.Z, 0, -5); rough.Height = p.Y;
        for (int i = 0; i < 16; i++)
        {
            BallPhysics.Step(h, [ice], .01f);
            BallPhysics.Step(h with { Shortcut = null }, [rough], .01f);
        }
        Assert.True(ice.Velocity.Length() > rough.Velocity.Length() + .4f);
        h = Courses.Get("lunar").Holes[6]; r = h.Shortcut!;
        var bent = Ball(r.X - 2.8f, r.NearZ + 1.5f, 0, -4);
        for (int i = 0; i < 18; i++) BallPhysics.Step(h, [bent], .01f);
        Assert.True(bent.Velocity.X > .6f);
    }

    [Fact]
    public void BankSendsAForwardPuttIntoTheSideAlley()
    {
        var h = Courses.Get("comic").Holes[6]; var r = h.Shortcut!;
        var b = Ball(r.X, r.NearZ + 1.2f, 0, -7);
        for (int i = 0; i < 25; i++) BallPhysics.Step(h, [b], .01f);
        Assert.True(b.Velocity.X > 3 && Math.Abs(b.Velocity.Y) < 2);
    }

    [Fact]
    public void WindZonesDeflectInOppositeDirections()
    {
        var h = Courses.Get("oasis").Holes[6]; var r = h.Shortcut!;
        var first = Ball(r.X, r.NearZ, 0, -4);
        var second = Ball(r.X, r.FarZ, 0, -4);
        for (int i = 0; i < 12; i++)
        {
            BallPhysics.Step(h, [first], .01f, i * .01f);
            BallPhysics.Step(h, [second], .01f, i * .01f);
        }
        Assert.True(first.Velocity.X > .3f && second.Velocity.X < -.3f);
    }

    [Fact]
    public void OnePrecisionPuttThreadsAllThreeCastleWindows()
    {
        var h = Courses.Get("castle").Holes[6]; var r = h.Shortcut!;
        var v = Vector2.Normalize(new Vector2(1.35f, -5)) * 16;
        var b = Ball(h.Tee.X, h.Tee.Z, v.X, v.Y);
        for (int i = 0; i < 220 && b.Position.Y > r.NearZ - 11; i++) BallPhysics.Step(h, [b], .01f);
        Assert.True(b.Position.Y <= r.NearZ - 11);
    }

    [Fact]
    public void PendulumAndBothWhisksCanDeflectABall()
    {
        var h = Courses.Get("spooky").Holes[6]; var r = h.Shortcut!;
        var b = Ball(r.X, r.NearZ + .55f, 0, -3);
        SeventhHolePhysics.Contact(h, b, 0);
        Assert.True(b.Velocity.Y > 0);
        h = Courses.Get("kitchen").Holes[6]; r = h.Shortcut!;
        foreach (var (dx, dz) in new[] { (-1.6f, 0f), (1.6f, -3.4f) })
        {
            b = Ball(r.X + dx + .5f, r.NearZ + dz + .4f, 0, -5);
            SeventhHolePhysics.Contact(h, b, 0);
            Assert.True(b.Velocity.Y > 0);
        }
    }
}

using MatGame.Sdk;
using PocketGolf.Web;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class JumpTests
{
    private static GameRoom Start(string mode = "simultaneous", string course = "harbor")
    {
        var room = new GameRoom("TEST", course, mode, 0);
        room.Join("1", "Ada");
        room.Join("2", "Ben");
        room.Start("1");
        return room;
    }

    [Theory]
    [InlineData("simultaneous")]
    [InlineData("turns")]
    [InlineData("duel")]
    public void JumpChangesOnlyTheCurrentRollAndConsumesNoStroke(string mode)
    {
        var room = Start(mode);
        room.Shoot("1", -1.4, .45);
        var before = room.Tick(.12);
        var rolling = before.Players[0];
        Assert.True(rolling.CanJump);
        Assert.False(before.Players[1].CanJump);

        var after = room.Jump("1");
        var jumping = after.Players[0];
        Assert.Equal(before.Revision + 1, after.Revision);
        Assert.Equal(before.ActivePlayerId, after.ActivePlayerId);
        Assert.Equal((rolling.X, rolling.Y, rolling.Z), (jumping.X, jumping.Y, jumping.Z));
        Assert.Equal((1, 1), (jumping.Strokes, jumping.Total));
        Assert.Equal("launch", jumping.Impact?.Kind);
        Assert.Equal(after.TrackTime, jumping.Impact!.Time);
        Assert.True(jumping.Airborne && jumping.Vy > 0 && !jumping.CanJump);
        Assert.Equal(rolling.Vx / rolling.Vz, jumping.Vx / jumping.Vz, 4);
        Assert.InRange(jumping.Vz / rolling.Vz, .5f, .99f);
        Assert.Same(after, room.Jump("1"));
        Assert.Throws<InvalidOperationException>(() => room.Shoot("1", 0, .6));
        Assert.True(room.Tick(.2).Players[0].Y > .55f);
    }

    [Theory]
    [InlineData("simultaneous", true)]
    [InlineData("turns", false)]
    [InlineData("duel", false)]
    public void OnlySimultaneousPlayAllowsAPlayerHitByAnotherBallToJump(string mode, bool canJump)
    {
        var room = Start(mode);
        room.Shoot("1", 0, .3);
        var hit = room.Tick(.08);
        var target = hit.Players[1];
        Assert.True(target.Vx > 4 && !target.Airborne);
        Assert.Equal(canJump, target.CanJump);
        var after = room.Jump("2");
        Assert.Equal(canJump, after.Players[1].Airborne);
        Assert.Equal(0, after.Players[1].Strokes);
        Assert.Equal(hit.ActivePlayerId, after.ActivePlayerId);
        if (!canJump) Assert.Same(hit, after);
    }

    [Fact]
    public void RepeatedPressesNeedGroundContactAndEventuallyReturnTheTurn()
    {
        var room = Start("turns");
        var state = room.Shoot("1", -Math.PI / 2, .30);
        var hops = 0;
        for (int i = 0; i < 300 && state.ActivePlayerId == "1"; i++)
        {
            var result = room.Jump("1");
            if (state.Players[0].CanJump)
            {
                hops++;
                Assert.True(result.Players[0].Airborne);
            }
            else Assert.Same(state, result);
            state = room.Tick(.05);
        }
        Assert.True(hops > 1);
        Assert.Equal("2", state.ActivePlayerId);
        Assert.Equal(1, state.Players[0].Strokes);
        Assert.Same(state, room.Jump("1"));
    }

    [Fact]
    public void LateOrDuplicatePressesNeverCreateAnExtraLaunch()
    {
        var room = new GameRoom("TEST", "harbor", "simultaneous", 1);
        var lobby = room.Join("1", "Ada");
        Assert.Same(lobby, room.Jump("1"));
        Assert.Throws<InvalidOperationException>(() => room.Jump("bot:1"));
        Assert.Throws<InvalidOperationException>(() => room.Jump("stranger"));
        var tee = room.Start("1");
        Assert.Same(tee, room.Jump("1"));
        var chip = room.Shoot("1", -Math.PI / 2, .7, chip: true);
        Assert.Same(chip, room.Jump("1"));
        var air = room.Tick(.3);
        Assert.True(air.Players[0].Airborne);
        Assert.Same(air, room.Jump("1"));

        var duel = Start("duel");
        duel.Shoot("1", 0, .6);
        var finished = duel.Leave("2");
        Assert.Equal("finished", finished.Phase);
        Assert.Same(finished, duel.Jump("1"));
    }

    [Theory]
    [InlineData("kitchen")]
    [InlineData("oasis")]
    public void APlayerCannotJumpInsideThePipeOrSandShortcut(string course)
    {
        var room = new GameRoom("TEST", course, "simultaneous", 0);
        room.Join("1", "Ada");
        var state = room.Start("1");
        // Drive the first four holes through the normal room API up to the stroke cap.
        for (int i = 0; i < 200 && state.HoleIndex < 4; i++)
        {
            if (!state.Players[0].Holed) room.Shoot("1", -Math.PI / 2, .005);
            else Assert.Same(state, room.Jump("1"));
            state = room.Tick(.25);
        }
        Assert.Equal(4, state.HoleIndex);
        var route = state.Hole.Shortcut!;
        var tee = state.Hole.Tee;
        room.Shoot("1", Math.Atan2(route.NearZ - tee.Z, route.X - tee.X), .65);
        for (int i = 0; i < 60 && state.Players[0].Z > route.NearZ - 1; i++)
            state = room.Tick(.04);
        var ball = state.Players[0];
        Assert.InRange(ball.Z, route.FarZ, route.NearZ - 1);
        Assert.True(ball.Vz < 0 && !ball.Airborne && !ball.CanJump);
        Assert.Same(state, room.Jump("1"));
    }

    [Fact]
    public void JumpStillSignalsTakeoffImmediatelyAfterAHardContact()
    {
        var ball = new Golfer("1", "Ada", "classic", false) { Velocity = new(0, -8), Clock = 1 };
        ball.Mark("rail", 1);
        BallPhysics.Jump(Courses.Get("harbor").Holes[0], ball);
        Assert.Equal("launch", ball.Impact?.Kind);
        Assert.Equal(2, ball.Impact!.Seq);
    }

    [Fact]
    public void AWellTimedHopCanClearALowRail()
    {
        var h = Courses.Get("harbor").Holes[0];
        h = h with { Tricks = [new("rail", "timber", 9, -3, 1.8f)] };
        Golfer Ball() => new("1", "Ada", "classic", false) { Position = new(-3, 12.2f), Velocity = new(0, -9.5f) };
        var roll = Ball();
        var hop = Ball();
        BallPhysics.Jump(h, hop);
        for (var i = 1; i <= 56; i++)
        {
            BallPhysics.Step(h, [roll], .01f, i * .01f);
            BallPhysics.Step(h, [hop], .01f, i * .01f);
        }
        Assert.True(roll.Velocity.Y > 0);
        Assert.True(hop.Position.Y < 9 && hop.Velocity.Y < 0);
    }

    [Fact]
    public void RoomBroadcastsTheJumpToBothSeatsAndKeepsItThroughReconnect()
    {
        var settings = new GolfSettingsStore(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N")));
        var rooms = new RoomRegistry(settings);
        var ada = new GameAccount(12, "Ada", false, false);
        var ben = new GameAccount(13, "Ben", false, true);
        var lobby = rooms.Create(ada, "a", "harbor", "simultaneous", 0, "classic");
        rooms.Join(ben, "b", lobby.Code, "classic");
        rooms.Act("a", (room, id) => room.Start(id));
        rooms.Act("a", (room, id) => room.Shoot(id, -Math.PI / 2, .42));
        var leap = rooms.Act("a", (room, id) => room.Jump(id));
        var frame = Assert.Single(rooms.Advance(.05, DateTimeOffset.UtcNow));
        Assert.Contains("a", frame.Connections);
        Assert.Contains("b", frame.Connections);
        Assert.Equal(leap.Players[0].Impact, frame.State.Players[0].Impact);
        Assert.True(frame.State.Players[0].Airborne && frame.State.Players[0].Y > 0);
        Assert.False(frame.State.Players[1].Airborne);
        rooms.Disconnect("a");
        Assert.Same(frame.State, rooms.Resume(ada, "replacement", lobby.Code));
        Assert.Throws<InvalidOperationException>(() => rooms.Act("a", (room, id) => room.Jump(id)));
        Assert.Same(frame.State, rooms.Act("replacement", (room, id) => room.Jump(id)));
    }
}

using System.Text.Json;
using MatGame.Sdk;
using Microsoft.AspNetCore.SignalR.Protocol;
using PocketGolf.Web;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class MotionFrameTests
{
    private static readonly GameAccount Host = new(12, "Ada", false, false);
    private static readonly GameAccount Guest = new(13, "Ben", false, true);
    private static RoomRegistry Rooms() =>
        new(new GolfSettingsStore(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"))));
    private static Frame Next(RoomRegistry rooms) => Assert.Single(rooms.Advance(.05, DateTimeOffset.UtcNow));

    [Fact]
    public void MixedClientsKeepFullSnapshotsAndRebindingRenegotiates()
    {
        var rooms = Rooms();
        var lobby = rooms.Create(Host, "a", "harbor", "simultaneous", 0, "classic", motion: true);
        rooms.Join(Guest, "b", lobby.Code, "ember");
        rooms.Act("a", (room, id) => room.Start(id));
        Assert.False(Next(rooms).Motion);
        Assert.False(Next(rooms).Motion);
        rooms.Disconnect("b");
        var current = Next(rooms);
        Assert.True(current.Motion);
        Assert.Same(current.State, rooms.Resume(Guest, "c", lobby.Code, motion: true));
        Assert.False(Next(rooms).Motion);
        var both = Next(rooms);
        Assert.True(both.Motion);
        Assert.Contains("c", both.Connections);
        rooms.Resume(Host, "d", lobby.Code);
        Assert.False(Next(rooms).Motion);
        Assert.False(Next(rooms).Motion);
    }

    [Fact]
    public void FullFrameResetsOnMetadataChangesHoleResultsAndPeriodically()
    {
        var rooms = Rooms();
        var lobby = rooms.Create(Host, "a", "castle", "simultaneous", 0, "classic", motion: true);
        rooms.Join(Guest, "b", lobby.Code, "ember", motion: true);
        Assert.False(Next(rooms).Motion);
        rooms.Act("a", (room, id) => room.Start(id));
        Assert.False(Next(rooms).Motion);
        Assert.True(Next(rooms).Motion);
        rooms.Act("b", (room, id) => room.SetSkin(id, "neon"));
        Assert.False(Next(rooms).Motion);
        Assert.True(Next(rooms).Motion);
        rooms.Leave("a");
        var alone = Next(rooms);
        Assert.False(alone.Motion);
        for (int i = 1; i < 40; i++) Assert.True(Next(rooms).Motion);
        Assert.False(Next(rooms).Motion);

        var s = alone.State;
        var scored = s.Players[0] with { Holed = true, Scores = [1] };
        Assert.False(MotionFrame.CanReuse(s, s with { Players = [scored] }));
        Assert.False(MotionFrame.CanReuse(s, s with { HoleIndex = 1 }));
        Assert.False(MotionFrame.CanReuse(s, s with { Phase = "finished" }));
    }

    [Fact]
    public void MotionKeepsJumpAndImpactWithoutRepeatingTheCourseOrScorecard()
    {
        var rooms = Rooms();
        rooms.Create(Host, "a", "harbor", "simultaneous", 7, "classic", motion: true);
        rooms.Act("a", (room, id) => room.Start(id));
        Assert.False(Next(rooms).Motion);
        rooms.Act("a", (room, id) => room.Shoot(id, -Math.PI / 2, .5));
        rooms.Act("a", (room, id) => room.Jump(id));
        var frame = Next(rooms);
        Assert.True(frame.Motion);
        var protocol = new JsonHubProtocol();
        var full = protocol.GetMessageBytes(new InvocationMessage("Frame", [frame.State]));
        var small = protocol.GetMessageBytes(new InvocationMessage("Motion", [MotionFrame.From(frame.State)]));
        Assert.True(small.Length < full.Length / 2);
        using var doc = JsonDocument.Parse(small[..^1]); // SignalR record separator
        var packet = doc.RootElement.GetProperty("arguments")[0];
        Assert.False(packet.TryGetProperty("hole", out _));
        Assert.Equal(frame.State.Revision, packet.GetProperty("revision").GetInt64());
        var golfer = frame.State.Players[0];
        var ball = packet.GetProperty("players")[0];
        Assert.False(ball.TryGetProperty("scores", out _));
        Assert.True(ball.GetProperty("airborne").GetBoolean());
        Assert.Equal(golfer.Y, ball.GetProperty("y").GetSingle());
        Assert.Equal(golfer.Impact!.Seq, ball.GetProperty("impact").GetProperty("seq").GetInt32());
    }
}

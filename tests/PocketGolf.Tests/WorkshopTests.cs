using MatGame.Sdk;
using PocketGolf.Web;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;
using Xunit;

namespace PocketGolf.Tests;

public sealed class WorkshopTests
{
    private static readonly GameAccount Host = new(101, "Ada", false, false);
    private static readonly GameAccount Guest = new(102, "Ben", false, true);
    private static GolfSettingsStore Settings() => new(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N")));
    private static DraftHole Hole(int length = 36) => new(length, 8, "bridge",
        [new(0,0), new(-.6f,0), new(.4f,.8f), new(.75f,0), new(.1f,0)],
        [new("portal",.1f,0), new("ghost",.45f,0), new("exit",.9f,0)]);
    private static CourseDraft Draft(params DraftHole[] holes) => new("Höhenflug", "lunar", holes);

    [Fact]
    public void RoomsShareImmutableGeometryAndGearAcrossResumes()
    {
        var rooms = new RoomRegistry(Settings());
        var draft = Draft(Hole(128), Hole(18));
        var state = rooms.CreateCustom(Host, "a", draft, "turns", 1, "cosmic", "blossom", false, true);
        Assert.Equal("Höhenflug", Assert.Single(rooms.List()).CustomName);
        draft.Holes[0].Nodes[1] = new(1,1);
        var joined = rooms.Join(Guest, "b", state.Code, "honey", true, "glacier");
        Assert.Same(state.Hole, joined.Hole);
        Assert.Equal(-6, joined.Hole.Track.Sections[2].X, 3);
        Assert.Equal("lunar", joined.CustomTheme);
        Assert.Equal(2, joined.HoleCount);
        Assert.Equal(128, joined.Hole.Length);
        Assert.Equal(3, joined.Players.Count);
        Assert.Single(joined.Players, p => p.Club == "glacier" && p.Skin == "honey");
        var playing = rooms.Act("a", (g,id) => g.Start(id));
        Assert.Empty(rooms.List());
        rooms.Disconnect("b");
        Assert.Same(playing, rooms.Resume(Guest, "c", state.Code, true));
        Assert.Throws<InvalidOperationException>(() => rooms.Act("a", (g,id) => g.SetGear(id, "classic", "forged")));
        Assert.Equal("blossom", rooms.Act("a", (g,id) => g.SetSkin(id,"koi")).Players[0].Club);
    }

    [Fact]
    public void PracticeIsPrivateAndCustomScoresDoNotEarnWins()
    {
        var rooms = new RoomRegistry(Settings());
        var hole = Hole(18) with { Nodes = new DraftNode[5], Items = [] };
        var state = rooms.CreateCustom(Host, "a", Draft(hole), "turns", 4, "classic", "classic", true);
        Assert.Empty(rooms.List());
        Assert.Equal("playing", state.Phase);
        Assert.Single(state.Players);
        Assert.Throws<InvalidOperationException>(() => rooms.Join(Guest, "b", state.Code, "classic"));
        for (int i = 0; i < GameRoom.StrokeLimit; i++)
        {
            rooms.Act("a", (g,id) => g.Shoot(id, -Math.PI / 2, .01));
            rooms.Advance(.25, DateTimeOffset.UtcNow);
        }
        Assert.Equal("finished", Assert.Single(rooms.Overview()).Phase);
        Assert.Null(rooms.NextResult());
        rooms.Leave("a");
        Assert.Empty(rooms.Overview());
    }

    [Fact]
    public void RejectsMalformedOrUnboundedEditorInputsBeforeOpeningAnySeat()
    {
        var h = Hole();
        CourseDraft[] bad =
        [
            Draft(), Draft(Enumerable.Repeat(h, 10).ToArray()), Draft((DraftHole)null!),
            Draft(h) with { Theme = "unknown" }, Draft(h) with { Name = "\t" },
            Draft(h with { Length = 129 }), Draft(h with { Width = 4 }), Draft(h with { Nodes = [] }),
            Draft(h with { Nodes = Enumerable.Repeat(new DraftNode(float.NaN, 0), 5).ToArray() }),
            Draft(h with { Items = [new("exit", .3f, 0)] }),
            Draft(h with { Items = [new("anything", .3f, 0)] }),
            Draft(h with { Items = [new("hop", .3f, 0), new("spin", .3f, 0)] }),
            Draft(h with { Items = [new("hop", float.NaN, 0)] }),
            Draft(h with { Items = [null!] }), Draft(h with { Items = new DraftItem[13] })
        ];
        var rooms = new RoomRegistry(Settings());
        foreach (var draft in bad)
            Assert.Throws<InvalidOperationException>(() =>
                rooms.CreateCustom(Host, "a", draft, "simultaneous", 0, "classic", "classic", false));
        Assert.Empty(rooms.Overview());
        Assert.Equal(0, rooms.Stats().PlayersOnline);
    }

    [Fact]
    public void EditorRespectsWorldAndRoomSettingsEvenForDirectHubCalls()
    {
        var storePath = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"));
        var store = new GolfSettingsStore(storePath);
        try
        {
            var rooms = new RoomRegistry(store);
            void Create(string theme, int bots = 0) =>
                rooms.CreateCustom(Host, "a", Draft(Hole()) with {Theme = theme}, "turns", bots, "neon", "volt", false);
            Assert.Null(store.Save(store.Current with { EnabledCourses = ["castle"], MaxBots = 0 }));
            Assert.Throws<InvalidOperationException>(() => Create("lunar"));
            Assert.Throws<InvalidOperationException>(() => Create("castle",1));
            Assert.Null(store.Save(store.Current with { AllowEditor = false }));
            Assert.Throws<InvalidOperationException>(() => Create("castle"));
        }
        finally
        {
            // The settings store writes into the per-test directory.
            File.Delete(Path.Combine(storePath, "settings.json"));
            if (Directory.Exists(storePath)) Directory.Delete(storePath);
        }
    }
}

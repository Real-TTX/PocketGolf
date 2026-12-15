using System.Globalization;
using System.Security.Cryptography;
using MatGame.Sdk;
using PocketGolf.Web.Admin;
using PocketGolf.Web.Game;

namespace PocketGolf.Web;

public sealed record RoomListing(string Code, string CourseId, string Mode, int Players, int MaxPlayers, string Phase,
    string? CustomName = null);
internal sealed record Frame(string[] Connections, RoomSnapshot State, bool Motion);
internal sealed record Score(long AccountId, int Strokes, bool Won);
internal sealed record RoundResult(Guid Round, string Course, Score[] Scores);

/// <summary>Connection ownership and room mutations share one lock. Reconnecting replaces the old transport
/// without duplicating a seat, and expired seats leave through the same transition as an explicit departure.</summary>
public sealed partial class RoomRegistry(GolfSettingsStore settings)
{
    private sealed class Table(GameRoom room)
    {
        public readonly GameRoom Game = room;
        public RoomSnapshot State = room.Snapshot();
        public readonly Dictionary<long, Seat> Seats = [];
        public long SentRevision = -1;
        public RoomSnapshot? LastFull;
    }

    private sealed class Seat(long accountId, Table table)
    {
        public readonly Table Table = table;
        public readonly long AccountId = accountId;
        public string Id => AccountId.ToString(CultureInfo.InvariantCulture);
        public string? Connection;
        public bool Motion;
        public DateTimeOffset? Expires;
    }

    private readonly object gate = new();
    private readonly Dictionary<string, Table> tables = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<long, Seat> accounts = [];
    private readonly Dictionary<string, Seat> connections = [];
    private readonly Queue<RoundResult> results = [];

    public RoomListing[] List()
    {
        lock (gate) return tables.Values.Select(Describe)
            .Where(r => r.Phase == "lobby" && r.Players < r.MaxPlayers).ToArray();
    }

    public RoomListing[] Overview()
    {
        lock (gate) return tables.Values.Select(Describe).ToArray();
    }

    public GameStats Stats()
    {
        lock (gate) return new(connections.Count, tables.Values.Count(t => t.State.Phase == "playing"));
    }

    public RoomSnapshot Create(GameAccount me, string connection, string course, string mode, int bots, string skin,
        bool motion = false, string club = "classic") =>
        Open(me, connection, Courses.Get(course), mode, bots, skin, club, false, motion);

    public RoomSnapshot CreateCustom(GameAccount me, string connection, CourseDraft draft, string mode, int bots,
        string skin, string club, bool practice, bool motion = false) =>
        Open(me, connection, Workshop.Build(draft), practice ? "simultaneous" : mode, practice ? 0 : bots,
            skin, club, practice, motion);

    private RoomSnapshot Open(GameAccount me, string connection, Course course, string mode, int bots,
        string skin, string club, bool practice, bool motion)
    {
        lock (gate)
        {
            CheckFree(me.Id);
            var limits = settings.Current;
            var custom = course.Id == Workshop.Id;
            if (custom && !limits.AllowEditor) throw new InvalidOperationException("Der Bahneditor ist deaktiviert.");
            if (custom ? !limits.EnabledCourses.Any(id => Courses.Get(id).Theme == course.Theme)
                       : !limits.EnabledCourses.Contains(course.Id))
                throw new InvalidOperationException("Dieser Kurs ist nicht freigegeben.");
            if (bots < 0 || bots > limits.MaxBots || bots >= limits.MaxPlayers)
                throw new InvalidOperationException("Die Botanzahl überschreitet das Raumlimit.");
            if (mode == "duel" && limits.MaxPlayers < 2)
                throw new InvalidOperationException("Für ein Duell müssen zwei Plätze freigegeben sein.");
            string code;
            do { code = RandomNumberGenerator.GetString("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6); }
            while (tables.ContainsKey(code));
            var table = new Table(new GameRoom(code, course, mode, bots, practice ? 1 : limits.MaxPlayers));
            AddPlayer(table, me, connection, skin, motion, club);
            if (practice) table.State = table.Game.Start(accounts[me.Id].Id);
            tables.Add(code, table);
            return table.State;
        }
    }

    public RoomSnapshot Join(GameAccount me, string connection, string code, string skin, bool motion = false,
        string club = "classic")
    {
        lock (gate)
        {
            CheckFree(me.Id);
            if (!tables.TryGetValue(code?.Trim() ?? "", out var table))
                throw new InvalidOperationException("Diesen Raum gibt es nicht mehr.");
            return AddPlayer(table, me, connection, skin, motion, club);
        }
    }

    public RoomSnapshot Resume(GameAccount me, string connection, string code, bool motion = false)
    {
        lock (gate)
        {
            if (!accounts.TryGetValue(me.Id, out var seat)
                || !string.Equals(seat.Table.State.Code, code?.Trim(), StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Dein Platz in diesem Raum ist abgelaufen.");
            Bind(seat, connection, motion);
            return seat.Table.State;
        }
    }

    internal RoomSnapshot Act(string connection, Func<GameRoom, string, RoomSnapshot> action)
    {
        lock (gate)
        {
            if (!connections.TryGetValue(connection, out var seat)) throw new InvalidOperationException("Bitte zuerst einem Raum beitreten.");
            return Update(seat.Table, action(seat.Table.Game, seat.Id));
        }
    }

    internal void Disconnect(string connection)
    {
        lock (gate)
        {
            if (!connections.Remove(connection, out var seat)) return;
            seat.Table.Game.StopAiming(seat.Id);
            seat.Connection = null;
            seat.Expires = DateTimeOffset.UtcNow.AddSeconds(60);
        }
    }

    internal void Leave(string connection)
    {
        lock (gate) { if (connections.TryGetValue(connection, out var seat)) Remove(seat); }
    }

    internal void RemoveAccount(long account)
    {
        lock (gate) { if (accounts.TryGetValue(account, out var seat)) Remove(seat); }
    }

    internal List<Frame> Advance(double dt, DateTimeOffset now)
    {
        lock (gate)
        {
            foreach (var seat in accounts.Values.Where(s => s.Expires <= now).ToArray()) Remove(seat);
            List<Frame> frames = [];
            foreach (var table in tables.Values)
            {
                if (table.State.Phase == "playing") Update(table, table.Game.Tick(Math.Min(dt, .25)));
                if (table.State.Revision == table.SentRevision) continue;
                table.SentRevision = table.State.Revision;
                var targets = table.Seats.Values.Select(s => s.Connection).OfType<string>().ToArray();
                if (targets.Length == 0) continue;
                // Broadcast once for the room. One connected legacy player keeps
                // everyone on full frames, including after a transport replacement.
                bool motion = MotionFrame.CanReuse(table.LastFull, table.State)
                    && table.Seats.Values.All(seat => seat.Connection == null || seat.Motion);
                if (!motion) table.LastFull = table.State;
                frames.Add(new(targets, table.State, motion));
            }
            return frames;
        }
    }

    internal RoundResult? NextResult() { lock (gate) return results.TryPeek(out var result) ? result : null; }
    internal void Acknowledge(Guid round)
    {
        lock (gate) { if (results.TryPeek(out var result) && result.Round == round) results.Dequeue(); }
    }

    private static RoomListing Describe(Table t) =>
        new(t.State.Code, t.State.CourseId, t.State.Mode, t.State.Players.Count, t.State.MaxPlayers, t.State.Phase,
            t.State.CustomName);

    private void CheckFree(long account)
    {
        if (accounts.ContainsKey(account)) throw new InvalidOperationException("Du hast bereits einen Platz. Verlasse zuerst den anderen Raum.");
    }

    private RoomSnapshot AddPlayer(Table table, GameAccount me, string connection, string skin, bool motion, string club)
    {
        var seat = new Seat(me.Id, table);
        table.State = table.Game.Join(seat.Id, me.Name, skin, club);
        table.Seats.Add(me.Id, seat);
        accounts.Add(me.Id, seat);
        Bind(seat, connection, motion);
        return table.State;
    }

    private void Bind(Seat seat, string connection, bool motion)
    {
        if (seat.Connection is not null) connections.Remove(seat.Connection);
        seat.Connection = connection;
        seat.Motion = motion;
        seat.Table.LastFull = null;
        seat.Expires = null;
        connections[connection] = seat;
    }

    private void Remove(Seat seat)
    {
        var table = seat.Table;
        if (seat.Connection is not null) connections.Remove(seat.Connection);
        accounts.Remove(seat.AccountId);
        table.Seats.Remove(seat.AccountId);
        if (table.Seats.Count == 0) tables.Remove(table.State.Code);
        else Update(table, table.Game.Leave(seat.Id));
    }

    private RoomSnapshot Update(Table table, RoomSnapshot next)
    {
        // Player-built holes can be arbitrarily easy and must not farm profile wins.
        if (table.State.Phase == "playing" && next.Phase == "finished" && next.CourseId != Workshop.Id)
        {
            var scores = next.Players.Where(p => !p.IsBot)
                .Select(p => new Score(long.Parse(p.Id, CultureInfo.InvariantCulture), p.Total, next.WinnerIds.Contains(p.Id))).ToArray();
            if (scores.Length > 0) results.Enqueue(new(Guid.NewGuid(), next.CourseId, scores));
        }
        return table.State = next;
    }
}

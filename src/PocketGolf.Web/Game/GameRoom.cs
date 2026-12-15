using System.Numerics;

namespace PocketGolf.Web.Game;

public sealed record BallImpact(int Seq, string Kind, float Strength, float X, float Y, float Z, float Time);

public sealed record PlayerSnapshot(string Id, string Name, string Skin, bool IsBot, float X, float Z,
    float Vx, float Vz, int Strokes, int Total, bool Holed, IReadOnlyList<int> Scores, int Wins, bool Capped,
    float Y, float Vy, bool Phased, bool Airborne, BallImpact? Impact, bool CanJump, string Club = "classic");

public sealed record RoomSnapshot(string Code, string CourseId, string Mode, string Phase, string? HostId,
    string? ActivePlayerId, int HoleIndex, int HoleCount, Hole Hole, int MaxPlayers,
    IReadOnlyList<PlayerSnapshot> Players, IReadOnlyList<string> WinnerIds, long Revision, float TrackTime)
{
    public string? CustomName { get; init; }
    public string? CustomTheme { get; init; }
    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    public PutterPose? Putter { get; init; }
}

public sealed partial class GameRoom
{
    public const int StrokeLimit = 12;
    public static IReadOnlyList<string> Skins { get; } =
        Array.AsReadOnly<string>(["classic", "comet", "ember", "neon", "star", "eightball",
            "frost", "plasma", "honey", "koi", "cosmic", "pulse"]);
    public static IReadOnlyList<string> Clubs { get; } =
        Array.AsReadOnly<string>(["classic", "tidal", "inferno", "glacier", "blossom", "volt", "eclipse"]);

    private static readonly string[] BotNames = ["Bogey", "Chip", "Mulligan", "Birdie", "Caddie", "Divot", "Eagle"];
    private const double StepSize = .01;
    private readonly object _gate = new();
    private readonly List<Golfer> _players = [];
    private readonly string _code;
    private readonly Course _course;
    private readonly string _mode;
    private readonly int _maxPlayers;
    private string _phase = "lobby";
    private string? _hostId;
    private string? _activeId;
    private IReadOnlyList<string> _winnerIds = Array.Empty<string>();
    private int _holeIndex;
    private bool _turnInFlight;
    private bool _holeScored;
    private double _advanceDelay;
    private double _accumulator;
    private long _revision;
    private float _trackTime;
    private RoomSnapshot? _snapshot;

    public GameRoom(string code, string courseId, string mode, int bots, int maxPlayers = 8)
        : this(code, Courses.Get(courseId), mode, bots, maxPlayers) { }

    internal GameRoom(string code, Course course, string mode, int bots, int maxPlayers)
    {
        if (mode is not ("turns" or "simultaneous" or "duel"))
            throw new InvalidOperationException("Unbekannter Spielmodus.");
        if (maxPlayers is < 1 or > 8 || mode == "duel" && maxPlayers < 2)
            throw new InvalidOperationException("Ungültige Raumgröße.");
        _maxPlayers = mode == "duel" ? 2 : maxPlayers;
        if (bots < 0 || bots >= _maxPlayers)
            throw new InvalidOperationException("Für so viele Bots ist kein Platz.");
        _code = code;
        _mode = mode;
        _course = course;
        for (var i = 0; i < bots; i++)
            _players.Add(new Golfer($"bot:{i + 1}", BotNames[i], Skins[(i + 1) % Skins.Count], true)
                { Club = Clubs[(i + 1) % Clubs.Count] });
        ArrangeTee();
    }

    public RoomSnapshot Join(string playerId, string name, string skin = "classic", string club = "classic")
    {
        lock (_gate)
        {
            if (string.IsNullOrWhiteSpace(playerId) || playerId.StartsWith("bot:", StringComparison.Ordinal))
                throw new InvalidOperationException("Ungültige Spielerkennung.");
            if (_players.Any(p => p.Id == playerId)) return Read();
            if (_phase != "lobby") throw new InvalidOperationException("Die Runde läuft bereits.");
            if (_players.Count >= _maxPlayers) throw new InvalidOperationException("Der Raum ist voll.");
            ValidateGear(skin, club);
            name = string.IsNullOrWhiteSpace(name) ? "Gast" : name.Trim();
            // Humans tee off first. Keep each group's join order for turn rotation.
            var botIndex = _players.FindIndex(p => p.IsBot);
            _players.Insert(botIndex < 0 ? _players.Count : botIndex,
                new Golfer(playerId, name, skin, false) { Club = club });
            _hostId ??= playerId;
            ArrangeTee();
            return Changed();
        }
    }

    public RoomSnapshot Leave(string playerId)
    {
        lock (_gate)
        {
            var index = _players.FindIndex(p => p.Id == playerId && !p.IsBot);
            if (index < 0) return Read();
            _players.RemoveAt(index);
            if (_hostId == playerId) _hostId = _players.FirstOrDefault(p => !p.IsBot)?.Id;
            if (_phase == "lobby") ArrangeTee();
            if (_phase == "playing")
            {
                if (_mode == "duel" && _players.Count == 1)
                    Finish([_players[0].Id]);
                else if (_hostId == null)
                    Finish([]);
                else if (_activeId == playerId)
                {
                    _turnInFlight = false;
                    NextTurn(index - 1);
                }
                if (_phase == "playing" && !_holeScored && _players.All(p => p.Holed)) ScoreHole();
            }
            return Changed();
        }
    }

    public RoomSnapshot Start(string playerId)
    {
        lock (_gate)
        {
            if (_hostId == null || _hostId != playerId)
                throw new InvalidOperationException("Nur der Gastgeber kann die Runde starten.");
            if (_phase != "lobby") throw new InvalidOperationException("Die Runde wurde bereits gestartet.");
            if (_mode == "duel" && _players.Count != 2)
                throw new InvalidOperationException("Ein Duell braucht zwei Spieler.");
            _phase = "playing";
            BeginHole();
            return Changed();
        }
    }

    public RoomSnapshot SetSkin(string playerId, string skin) => SetGear(playerId, skin, null);

    public RoomSnapshot SetGear(string playerId, string skin, string? club)
    {
        lock (_gate)
        {
            var p = Human(playerId);
            club ??= p.Club;
            ValidateGear(skin, club);
            if (p.Skin == skin && p.Club == club) return Read();
            p.Skin = skin;
            p.Club = club;
            return Changed();
        }
    }

    public RoomSnapshot Shoot(string playerId, double angle, double power, bool chip = false)
    {
        lock (_gate)
        {
            var p = Human(playerId);
            if (!double.IsFinite(angle) || !double.IsFinite(power) || power <= 0 || power > 1)
                throw new InvalidOperationException("Ungültiger Schlag.");
            if (_phase != "playing" || _holeScored || p.Holed)
                throw new InvalidOperationException("Hier ist gerade kein Schlag möglich.");
            if (_mode != "simultaneous" && _activeId != playerId)
                throw new InvalidOperationException("Ein anderer Spieler ist am Zug.");
            if (!CanHit(p)) throw new InvalidOperationException("Die Kugel rollt noch.");
            var direction = new Vector2((float)Math.Cos(angle), (float)Math.Sin(angle));
            var speed = chip ? Hole.Chip.Speed : BallPhysics.MaxSpeed;
            Hit(p, direction * Math.Max(.15f, (float)power * speed), chip);
            if (chip) BallPhysics.Launch(p, Hole.Chip.Lift * (float)power);
            return Changed();
        }
    }

    public RoomSnapshot Jump(string playerId)
    {
        lock (_gate)
        {
            var p = Human(playerId);
            // A 50 ms snapshot can still show a rolling ball after it has left a ramp,
            // stopped or been holed. Never queue a late press for the next landing.
            if (!CanJump(p)) return Read();
            BallPhysics.Jump(Hole, p);
            return Changed();
        }
    }

    public RoomSnapshot Tick(double elapsedSeconds)
    {
        lock (_gate)
        {
            if (_phase != "playing" || !double.IsFinite(elapsedSeconds) || elapsedSeconds <= 0)
                return Read();
            // A stalled worker must not simulate an unbounded backlog while holding the room lock.
            _accumulator += Math.Min(elapsedSeconds, .5);
            bool dirty = false;
            while (_accumulator >= StepSize && _phase == "playing")
            {
                _accumulator -= StepSize;
                dirty |= Step();
            }
            return dirty ? Changed() : Read();
        }
    }

    public RoomSnapshot Snapshot()
    {
        lock (_gate) return Read();
    }

    private Hole Hole => _course.Holes[_holeIndex];

    private Golfer Human(string playerId) =>
        _players.FirstOrDefault(p => p.Id == playerId && !p.IsBot)
        ?? throw new InvalidOperationException("Du bist nicht in diesem Raum.");

    private static void ValidateGear(string skin, string club)
    {
        if (!Skins.Contains(skin))
            throw new InvalidOperationException("Diese Kugel ist unbekannt.");
        if (!Clubs.Contains(club))
            throw new InvalidOperationException("Dieser Schläger ist unbekannt.");
    }

    private void ArrangeTee()
    {
        var columns = Math.Min(4, _players.Count);
        for (var i = 0; i < _players.Count; i++)
        {
            var column = i % columns;
            var row = i / columns;
            _players[i].Position = new Vector2(Hole.Tee.X + (column - (columns - 1) * .5f) * .95f,
                Hole.Tee.Z + row * .95f);
            _players[i].Height = Hole.Shortcut is { Kind: "bow" } bow ? ShortcutPhysics.Surface(bow, _players[i].Position, 0) ?? 0 : Track.Floor(Hole, _players[i].Position.Y);
        }
    }

    private void BeginHole()
    {
        ResetPutter();
        _trackTime = 0;
        _holeScored = false;
        _turnInFlight = false;
        ArrangeTee();
        for (var i = 0; i < _players.Count; i++)
        {
            var p = _players[i];
            p.Velocity = Vector2.Zero;
            p.VerticalSpeed = 0;
            p.Airborne = false;
            p.Impact = null;
            p.Clock = 0;
            p.RememberLie();
            p.RouteProgress = -1; p.PhaseSeconds = 0;
            p.Strokes = 0;
            p.Holed = p.Capped = false;
            p.BotDelay = .9 + .32 * i;
        }
        _activeId = _mode == "simultaneous" ? null : _players[_holeIndex % _players.Count].Id;
    }

    private void Hit(Golfer p, Vector2 velocity, bool chip = false)
    {
        p.RememberLie();
        p.Clock = _trackTime;
        p.Velocity = velocity;
        p.Strokes++;
        p.BotDelay = 1.05;
        if (_mode != "simultaneous")
        {
            _turnInFlight = true;
            ShowStrike(velocity, chip);
        }
    }

    private bool CanHit(Golfer p) => !p.Holed && !IsMoving(p) &&
        (_mode == "simultaneous" || _activeId == p.Id && !_turnInFlight && !_players.Any(IsMoving));

    private bool CanJump(Golfer p) =>
        _phase == "playing" && !_holeScored && !p.IsBot && !p.Holed &&
        !p.Airborne && p.RouteProgress < 0 && p.Velocity != Vector2.Zero &&
        (_mode == "simultaneous" || _activeId == p.Id && _turnInFlight);

    private static bool IsMoving(Golfer p) => p.RouteProgress >= 0 || p.Airborne || p.Velocity != Vector2.Zero;

    private bool Step()
    {
        if (_holeScored)
        {
            _advanceDelay -= StepSize;
            if (_advanceDelay > 0) return false;
            _holeIndex++;
            BeginHole();
            return true;
        }

        foreach (var p in _players)
        {
            if (!p.IsBot || !CanHit(p)) continue;
            p.BotDelay -= StepSize;
            if (_mode != "simultaneous") ShowBotAim(p);
            if (p.BotDelay > 0) continue;
            Hit(p, _botLine ?? BotCaddie.Putt(Hole, p));
        }
        _trackTime += (float)StepSize;
        if (_turnInFlight && _trackTime - _strikeTime > .25f) _putter = null;
        BallPhysics.Step(Hole, _players, (float)StepSize, _trackTime);
        foreach (var p in _players)
        {
            // A custom course has one portal pair. A backward exit and a booster
            // can form a loop. Also bound continuous motion from other combinations.
            if (_course.Id == Workshop.Id && !p.Holed && IsMoving(p) &&
                (p.PortalPasses > 3 || ++p.MovingSteps >= 20 / StepSize))
                BallPhysics.Recover(Hole, p, _trackTime);
            if (!p.Holed && p.Strokes >= StrokeLimit && !IsMoving(p))
            {
                p.Holed = p.Capped = true;
            }
        }
        if (_players.All(p => p.Holed))
        {
            ScoreHole();
            return true;
        }
        // The current player may leave during a collision. Their successor can be knocked
        // into the cup while the other balls are still settling.
        if (_mode != "simultaneous" && !_players.Any(IsMoving) &&
            (_turnInFlight || _players.Any(p => p.Id == _activeId && p.Holed)))
        {
            _turnInFlight = false;
            NextTurn(_players.FindIndex(p => p.Id == _activeId));
            return true;
        }
        return true;
    }

    private void NextTurn(int after)
    {
        ResetPutter();
        _activeId = null;
        for (var count = 1; count <= _players.Count; count++)
        {
            var p = _players[(after + count) % _players.Count];
            if (p.Holed) continue;
            _activeId = p.Id;
            p.BotDelay = .9;
            return;
        }
    }

    private void ScoreHole()
    {
        ResetPutter();
        _holeScored = true;
        _activeId = null;
        foreach (var p in _players) p.Scores.Add(p.Strokes);
        if (_mode == "duel")
        {
            var best = _players.Min(p => p.Strokes);
            var leaders = _players.Where(p => p.Strokes == best).ToArray();
            if (leaders.Length == 1) leaders[0].Wins++;
        }
        if (_holeIndex < _course.Holes.Count - 1)
        {
            _advanceDelay = 2;
            return;
        }
        var bestScore = _players.Min(Rank);
        Finish(_players.Where(p => Rank(p) == bestScore).Select(p => p.Id).ToArray());
    }

    private int Rank(Golfer p) => _mode == "duel" ? -p.Wins : p.Scores.Sum();

    private void Finish(string[] winners)
    {
        ResetPutter();
        _winnerIds = Array.AsReadOnly(winners);
        _activeId = null;
        _phase = "finished";
        foreach (var p in _players)
        {
            p.Velocity = Vector2.Zero;
            p.VerticalSpeed = 0;
            p.Airborne = false;
        }
    }

    private RoomSnapshot Changed()
    {
        _revision++;
        _snapshot = null;
        return Read();
    }

    private RoomSnapshot Read() => _snapshot ??= new RoomSnapshot(_code, _course.Id, _mode, _phase,
        _hostId, _activeId, _holeIndex, _course.Holes.Count, Hole, _maxPlayers,
        Array.AsReadOnly(_players.Select(p => new PlayerSnapshot(p.Id, p.Name, p.Skin, p.IsBot,
            p.Position.X, p.Position.Y, p.Velocity.X, p.Velocity.Y, p.Strokes,
            p.Scores.Sum() + (_holeScored ? 0 : p.Strokes), p.Holed,
            Array.AsReadOnly(p.Scores.ToArray()), p.Wins, p.Capped, p.Height, p.VerticalSpeed, p.PhaseSeconds > 0,
            p.Airborne, p.Impact, CanJump(p), p.Club)).ToArray()), _winnerIds, _revision, _trackTime)
    {
        CustomName = _course.Id == Workshop.Id ? _course.Name : null,
        CustomTheme = _course.Id == Workshop.Id ? _course.Theme : null,
        Putter = _putter
    };
}

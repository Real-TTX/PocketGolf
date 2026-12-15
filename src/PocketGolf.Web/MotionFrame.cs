using System.Text.Json.Serialization;
using PocketGolf.Web.Game;

namespace PocketGolf.Web;

// Send an absolute pose for every ball, never a delta against another motion
// packet. Only the hole, roster, cosmetics and previous scores are reused.
internal sealed record MotionFrame(string Code, string Phase, int HoleIndex, long Revision,
    float TrackTime, string? ActivePlayerId, BallMotion[] Players)
{
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public PutterPose? Putter { get; init; }

    public static bool CanReuse(RoomSnapshot? last, RoomSnapshot next)
    {
        // Bound the refresh interval to two seconds at 20 Hz. A new hole,
        // roster change or completed scorecard always gets a full broadcast.
        if (last?.Phase != "playing" || next.Phase != "playing" || last.HoleIndex != next.HoleIndex ||
            last.Players.Count != next.Players.Count || next.Revision - last.Revision >= 40) return false;
        for (int i = 0; i < next.Players.Count; i++)
        {
            var a = last.Players[i];
            var b = next.Players[i];
            if (a.Id != b.Id || a.Skin != b.Skin || a.Club != b.Club || a.Scores.Count != b.Scores.Count) return false;
        }
        return true;
    }

    public static MotionFrame From(RoomSnapshot state)
    {
        var balls = new BallMotion[state.Players.Count];
        for (int i = 0; i < balls.Length; i++)
        {
            var p = state.Players[i];
            balls[i] = new(p.Id, p.X, p.Z, p.Vx, p.Vz, p.Strokes, p.Total, p.Y, p.Vy, p.Holed,
                p.Capped, p.Phased, p.Airborne, p.CanJump, p.Impact);
        }
        return new(state.Code, state.Phase, state.HoleIndex, state.Revision, state.TrackTime, state.ActivePlayerId, balls)
            { Putter = state.Putter };
    }
}

internal readonly record struct BallMotion(string Id, float X, float Z, float Vx, float Vz, int Strokes, int Total,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] float Y,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] float Vy,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Holed,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Capped,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Phased,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Airborne,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool CanJump,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] BallImpact? Impact);

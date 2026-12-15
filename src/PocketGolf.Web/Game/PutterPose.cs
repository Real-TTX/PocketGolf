using System.Numerics;
using System.Text.Json.Serialization;

namespace PocketGolf.Web.Game;

// Coordinates and the owner already travel in the active player's ball snapshot.
// The pull is the club's position, not the strength of the eventual stroke.
public readonly record struct PutterPose(float Angle, float Pull,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool Chip = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] float Strike = 0);

public sealed partial class GameRoom
{
    private PutterPose? _putter;
    private Vector2? _botLine;
    private float _strikeTime;

    // Replace the previous sample. Only the normal 20 Hz simulation broadcast can
    // publish it. No new snapshots, revisions, or broadcasts per pointer event.
    internal void Aim(string id, int hole, int strokes, PutterPose pose)
    {
        lock (_gate)
        {
            if (_phase != "playing" || _activeId != id || _holeIndex != hole || _holeScored || _turnInFlight ||
                !float.IsFinite(pose.Angle) || Math.Abs(pose.Angle) > MathF.PI ||
                !float.IsFinite(pose.Pull) || pose.Pull is < 0 or > 1 || pose.Strike != 0) return;
            var p = Human(id);
            if (p.Strokes == strokes && CanHit(p)) _putter = pose;
        }
    }

    internal void StopAiming(string id)
    {
        lock (_gate)
        {
            if (_activeId == id && !_turnInFlight) _putter = null;
        }
    }

    private void ResetPutter()
    {
        _botLine = null;
        _putter = null;
    }

    private void ShowBotAim(Golfer p)
    {
        // The caddie is expensive. Compute once while preparing the shot, then use
        // that very vector to make the putt instead of planning it again.
        var velocity = _botLine ??= BotCaddie.Putt(Hole, p);
        float progress = Math.Clamp(1 - (float)p.BotDelay / .65f, 0, 1);
        float pull = Math.Min(1, velocity.Length() / BallPhysics.MaxSpeed) * progress * progress;
        _putter = new(MathF.Atan2(velocity.Y, velocity.X), pull);
    }

    private void ShowStrike(Vector2 velocity, bool chip)
    {
        float power = Math.Min(1, velocity.Length() / (chip ? Hole.Chip.Speed : BallPhysics.MaxSpeed));
        _strikeTime = _trackTime;
        _putter = new(MathF.Atan2(velocity.Y, velocity.X), _putter?.Pull ?? 0, chip, power);
    }
}

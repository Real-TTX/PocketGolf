using PocketGolf.Web.Game;

namespace PocketGolf.Web;

public sealed partial class GolfHub
{
    // No target player or room on the wire. Shot authority stays with Shoot/Chip.
    public void Aim(int hole, int strokes, float angle, float pull, bool chip) =>
        rooms.Aim(Context.ConnectionId, hole, strokes, new(angle, pull, chip));
}

public sealed partial class RoomRegistry
{
    internal void Aim(string connection, int hole, int strokes, PutterPose pose)
    {
        lock (gate)
        {
            if (connections.TryGetValue(connection, out var seat) && seat.Table.State.ActivePlayerId == seat.Id)
                seat.Table.Game.Aim(seat.Id, hole, strokes, pose);
        }
    }
}

using System.Numerics;

namespace PocketGolf.Web.Game;

public sealed record Shortcut(string Kind, float X, float NearZ, float FarZ, float Width, float Y, float Bend, float Rate, int Variant, string Tip);

internal static class ShortcutPhysics
{
    internal static Shortcut Design(string world, float lane, float near, float far, float width, float level, int index)
    {
        var (kind, tip) = world switch
        {
            "harbor" => ("ship", "Spring auf den Frachter. Mittschiffs ist das Deck breit, am Bug läuft es spitz zu."),
            "kitchen" => ("drain", "Ziele flach ins offene Abflussrohr. Der Auslauf setzt dich hinter der Schikane ab."),
            "castle" => ("drawbridge", "Rolle über die Steinauffahrt, wenn die Zugbrücke unten ist. Die Ketten kündigen den Hub an."),
            "alpine" => ("ski", "Spring von der Schneeschanze. An der roten Kante gibt es Auftrieb für den Flug ins Tal."),
            "lunar" => ("ring", "Triff den blauen Transitring im Flug. Er richtet die Kugel aus und trägt sie über das Trümmerfeld."),
            "comic" => ("plunger", "Triff den gelben Flipperstößel flach. Er schießt dich außen an der Baustelle vorbei."),
            "oasis" => ("sand", "Loche in den kleinen Sandtrichter ein. Die Kugel taucht an der zweiten Quelle wieder auf."),
            "spooky" => ("phase", "Rolle durch das Runentor. Solange die Kugel leuchtet, kann sie die Grabsteine durchqueren."),
            _ => throw new ArgumentOutOfRangeException(nameof(world))
        };
        return new(kind, kind == "plunger" ? Math.Sign(lane) * 3.25f : lane, near, far, width, level,
            Math.Sign(lane) * (index == 1 ? 1.2f : index == 3 ? 2.45f : 1.75f), .85f + index * .055f, (index + 1) / 2, tip);
    }

    // The bridge dwells at each end of its travel, giving a clear window to cross.
    internal static float Angle(Shortcut s, float t)
    {
        float a = Math.Clamp(2 * MathF.Sin(t * s.Rate) - .25f, 0, 1);
        return 1.05f * a * a * (3 - 2 * a);
    }

    internal static float TipZ(Shortcut s, float t) => s.Kind == "drawbridge"
        ? s.FarZ + (s.NearZ - s.FarZ) * MathF.Cos(Angle(s, t)) : s.NearZ;

    internal static float HalfWidth(Shortcut s, float z)
    {
        if (s.Kind != "ship") return s.Width / 2;
        float u = Math.Clamp((s.NearZ - z) / (s.NearZ - s.FarZ), 0, 1);
        return s.Width * .5f * (1 - .76f * Math.Clamp((u - .68f) / .32f, 0, 1));
    }

    internal static float? Surface(Shortcut? s, Vector2 p, float t)
    {
        if (s is not { Kind: "ship" or "drawbridge" } || p.Y < s.FarZ || p.Y > TipZ(s, t) ||
            Math.Abs(p.X - s.X) > HalfWidth(s, p.Y)) return null;
        return s.Kind == "ship" ? s.Y : s.Y + (p.Y - s.FarZ) * MathF.Tan(Angle(s, t));
    }

    internal static bool RideBridge(Shortcut? s, Golfer b, float time, float dt)
    {
        if (s is not { Kind: "drawbridge" } || b.Airborne) return false;
        var support = Surface(s, b.Position, time - dt);
        if (support == null || Math.Abs(support.Value - b.Height) > .025f) return false;
        var arm = (b.Position.Y - s.FarZ) / MathF.Cos(Angle(s, time - dt));
        var angle = Angle(s, time);
        b.Position.Y = s.FarZ + arm * MathF.Cos(angle);
        b.Height = s.Y + arm * MathF.Sin(angle);
        return true;
    }

    internal static void Enter(Hole h, Golfer b, Vector2 before)
    {
        var s = h.Shortcut;
        if (s == null || before.Y < s.NearZ || b.Position.Y >= s.NearZ || b.Velocity.Y >= 0) return;
        float cross = float.Lerp(before.X, b.Position.X, (s.NearZ - before.Y) / (b.Position.Y - before.Y));
        float half = s.Kind is "sand" or "drain" ? .79f : s.Width * .45f;
        if (Math.Abs(cross - s.X) > half) return;
        switch (s.Kind)
        {
            case "drain" or "sand" when !b.Airborne && b.Height < .24f:
                b.RouteProgress = 0;
                b.RouteSpeed = Math.Clamp(-b.Velocity.Y, 7, 17);
                b.Position = new(s.X, s.NearZ);
                b.Velocity = new(0, -b.RouteSpeed);
                break;
            case "phase" when !b.Airborne:
                b.PhaseSeconds = 2.4f;
                break;
            case "plunger" when !b.Airborne:
                b.Velocity = new(b.Velocity.X * .12f, -19);
                break;
            case "ring" when b.Airborne && Math.Abs(b.Height + .31f - s.Y) < .95f:
                b.Velocity = new(0, -12);
                b.VerticalSpeed = 3.75f;
                break;
            case "ski" when b.Airborne && b.VerticalSpeed > 0:
                b.VerticalSpeed = Math.Max(b.VerticalSpeed, 5.6f);
                b.Velocity.Y = Math.Min(b.Velocity.Y, -15);
                break;
        }
    }

    // Advance the ball along the actual pipe centerline or the spiral below the sand.
    internal static float PipeX(Shortcut s, float u) =>
        s.X + s.Bend * MathF.Sin(MathF.PI * u * (s.Variant == 2 ? 2 : 1)) + (s.Variant == 3 ? s.Bend * .6f * u : 0);

    // At ground level the outside of the pipe is solid; shots can pass below the high bend.
    internal static void PipeWall(Hole hole, Golfer ball, Vector2 previous)
    {
        if (hole.Shortcut is not { Kind: "drain" } pipe || ball.Airborne ||
            previous.Y >= pipe.NearZ || ball.Position.Y <= pipe.FarZ || ball.Position.Y >= pipe.NearZ) return;
        float u = (pipe.NearZ - ball.Position.Y) / (pipe.NearZ - pipe.FarZ);
        float wave = MathF.Sin(MathF.PI * u);
        float separation = ball.Height - Track.Floor(hole, ball.Position.Y) - 2.45f * wave * wave;
        float radius = .92f + BallPhysics.Radius;
        if (Math.Abs(separation) >= radius) return;
        float x = PipeX(pipe, u);
        float half = MathF.Sqrt(radius * radius - separation * separation);
        if (Math.Abs(ball.Position.X - x) >= half) return;
        float side = previous.X < x ? -1 : 1;
        ball.Position.X = x + side * half;
        BallPhysics.Reflect(ball, new Vector2(side, 0));
    }

    internal static void Transit(Hole h, Golfer b, float dt)
    {
        var s = h.Shortcut!;
        var prev = b.Position;
        float u = Math.Min(1, b.RouteProgress + dt * b.RouteSpeed / (s.NearZ - s.FarZ));
        float wave = MathF.Sin(MathF.PI * u);
        float x = s.Kind == "drain" ? PipeX(s, u) : s.X + s.Bend * wave;
        float z = float.Lerp(s.NearZ, s.FarZ, u);
        if (s.Kind == "sand") x += wave * MathF.Cos(u * 4 * MathF.PI) * .65f;
        b.Position = new(x, z);
        b.Height = Track.Floor(h, z) + (s.Kind == "drain" ? 2.45f : -1.6f) * wave * wave;
        b.Velocity = (b.Position - prev) / dt;
        b.RouteProgress = u;
        if (u >= 1)
        {
            b.RouteProgress = -1;
            float speed = Math.Clamp(b.RouteSpeed * .63f, 4, 9);
            float heading = s.Kind == "drain" ? (PipeX(s, 1) - PipeX(s, .99f)) / (.01f * (s.NearZ - s.FarZ)) : 0;
            b.Velocity = Vector2.Normalize(new Vector2(heading, -1)) * speed;
            b.Height = Track.Floor(h, z);
        }
    }
}

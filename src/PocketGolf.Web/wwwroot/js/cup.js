// The server decides when a putt counts. Use real time for the finish because
// the course clock stops as soon as the last golfer scores.
export const ballRadius = 0.31;
export const cupDepth = 0.76;
export const dropMs = 510;
export const suctionMs = 760;
export const finishEndMs = dropMs + 1030;
export const sinkEndMs = dropMs + 330;
const insideMs = 355;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Keep the chime and score banner on the frame where the ball disappears.
export function scoreDelay(skin, reduced) {
  return skin === 'cosmic' && !reduced ? suctionMs : dropMs;
}

// Rejoining an already scored hole and reaching the stroke cap also produce
// holed balls, but neither should trigger a celebration.
export function justScored(previous, current) {
  return Boolean(previous && !previous.holed && current?.holed && !current.capped);
}

export function startSink(cup, position, previous, cosmic = false) {
  // A delayed frame can leave the rendered ball well behind its last sample.
  const source = Math.hypot(position.x - cup.x, position.z - cup.z) > 2 ? previous : position;
  const dx = source.x - cup.x,
    dz = source.z - cup.z;
  const distance = Math.hypot(dx, dz);
  const speed = Math.hypot(previous.vx, previous.vz);
  // A glancing shot carries its tangential motion around the lip. A putt
  // aimed straight at the centre should continue along the same line.
  const tangent = (dx * previous.vz - dz * previous.vx) / Math.max(0.01, distance * speed);
  const gap = Math.max(0, distance - cup.radius);
  const height = (source.y ?? cup.y) - cup.y - cup.slope * dz;
  return {
    cup,
    cosmic,
    radius: Math.min(distance, cup.radius + 1.1),
    angle: Math.atan2(dz, dx),
    sweep: tangent * Math.min(2.55, speed * 0.76),
    height,
    // A faster approach clicks up off the brass edge. A chip that's already
    // falling through the opening, or a putt barely reaching it, just drops.
    hop:
      distance >= cup.radius - 0.04 && Math.abs(height) < 0.045
        ? clamp((speed - 0.65) / 4.4) * (0.17 + 0.045 * Math.abs(tangent))
        : 0,
    approachMs: Math.min(180, (1000 * gap) / Math.max(1.3, speed)),
  };
}

export function sampleSink(sink, elapsedMs) {
  const { cup, radius, angle, sweep, height, hop, approachMs } = sink;
  if (sink.cosmic) {
    // Keep the handedness of the incoming shot. The orbit tightens as the
    // planet shrinks, without sending a vertical chip back out to the rim.
    const t = clamp(elapsedMs / suctionMs);
    const spin = t * t * (1.45 - 0.45 * t);
    const heading = angle + (sweep < 0 ? -1 : 1) * (Math.PI * 2.26 * spin + 0.28 * t);
    const r = radius * (1 - t) * (1 + 0.38 * t);
    const dz = r * Math.sin(heading);
    const exit = clamp((t - 0.42) / 0.58);
    const scale = 1 - exit * exit * (3 - 2 * exit);
    return {
      x: cup.x + r * Math.cos(heading),
      y: cup.y + cup.slope * dz + height * (1 - t) ** 3 + 0.24 * Math.sin(t * Math.PI),
      z: cup.z + dz,
      scale,
      visible: t < 1,
    };
  }
  const approach = approachMs ? clamp(elapsedMs / approachMs) : 1;
  const roll = clamp((elapsedMs - approachMs) / (insideMs - approachMs));
  const fall = clamp((elapsedMs - insideMs) / (dropMs - insideMs));
  const turn = clamp(elapsedMs / dropMs);
  const heading = angle + sweep * turn * (1.55 - 0.55 * turn);

  // Roll the sphere around the lip until its full diameter fits inside.
  // Chip shots landing inside the opening never get pulled back to the rim.
  const edge = Math.min(radius, cup.radius);
  const inner = Math.min(edge, cup.radius - ballRadius);
  const phi = (Math.PI / 2) * roll * (0.53 + 0.47 * roll);
  const drift = 1 - 0.92 * clamp((elapsedMs - insideMs) / 360);
  const r = (edge + (radius - edge) * (1 - approach) - (edge - inner) * Math.sin(phi)) * drift;
  const dz = r * Math.sin(heading);
  const descent = ballRadius * (1 - Math.cos(phi)) + (cupDepth - ballRadius) * fall * (0.78 + 0.22 * fall);
  const skip = clamp(roll / 0.76);
  const bounce = clamp((elapsedMs - dropMs) / 155);
  const settle = clamp((elapsedMs - dropMs - 155) / 85);
  const y =
    cup.y +
    (1 - fall) * cup.slope * dz +
    height * (1 - turn) ** 2 -
    descent +
    4 * hop * skip * (1 - skip) +
    0.42 * bounce * (1 - bounce) +
    0.09 * settle * (1 - settle);
  return { x: cup.x + r * Math.cos(heading), y, z: cup.z + dz, visible: elapsedMs < sinkEndMs };
}

import { sample } from './track.js';

const radius = 0.31;

// Flight is free until it meets a permanent solid. Moving hazards, kicks,
// portals and the rest of the roll intentionally aren't predicted.
export function blocked(h, x, y, z) {
  const { span, sections } = h.track;
  if (
    span.kind === 'tunnel' &&
    z <= sections[span.first].z &&
    z >= sections[span.last].z &&
    y + 2 * radius > sections[span.first].y + 2
  )
    return true;
  for (const o of h.obstacles) {
    if (y >= sample(h.track, o.z).y + o.height - 0.012) continue;
    const dx = Math.abs(x - o.x),
      dz = Math.abs(z - o.z);
    if (
      o.kind === 'post'
        ? Math.hypot(dx, dz) < o.width * 0.5 + radius
        : Math.hypot(Math.max(0, dx - o.width * 0.5), Math.max(0, dz - o.depth * 0.5)) < radius
    )
      return true;
  }
  for (const p of h.tricks || []) {
    if (p.kind !== 'peg' || p.travel !== 0 || Math.hypot(x - p.x, z - p.z) >= p.radius + radius) continue;
    const height = { pancake: 0.77, crater: 0.68, tire: 0.95 }[p.skin] ?? 1.65;
    if (y < sample(h.track, p.z).y + height) return true;
  }
  return false;
}

// Intersect the aim ray with the inside of each cushion, offset by one radius.
// For a stationary opponent the direction of transfer is the line of centers.
export function firstContact(view, pos, dx, dz, range) {
  let nearest = range,
    result;
  const h = view.h;
  function edge(x, z, ex, ez, nx, nz) {
    const dot = dx * nx + dz * nz;
    if (dot >= -0.001) return;
    const distance = ((x - pos.x) * nx + (z - pos.z) * nz + radius) / dot;
    if (distance < -0.005 || distance >= nearest) return;
    const bx = pos.x + dx * distance,
      bz = pos.z + dz * distance;
    const along = (bx - x) * (ex - x) + (bz - z) * (ez - z);
    if (along < 0 || along > (ex - x) ** 2 + (ez - z) ** 2) return;
    const speed = Math.sqrt(Math.max(0, ((view.charge || 0.65) * 23) ** 2 - 2 * h.track.drag * distance));
    if (speed <= 0) return;
    const bounce = 0.56 + 0.34 * Math.min(1, (-dot * speed) / 8);
    const vx = dx - (1 + bounce) * dot * nx,
      vz = dz - (1 + bounce) * dot * nz;
    const length = Math.hypot(vx, vz);
    nearest = Math.max(0, distance);
    result = { distance: nearest, x: bx, z: bz, dx: vx / length, dz: vz / length };
  }
  const sections = h.track.sections;
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];
    for (const side of [-1, 1]) {
      const x = a.x + side * a.half,
        ex = b.x + side * b.half;
      const scale = side / Math.hypot(b.z - a.z, ex - x);
      edge(x, a.z, ex, b.z, (b.z - a.z) * scale, (x - ex) * scale);
    }
  }
  for (const s of [sections[0], sections.at(-1)])
    edge(s.x - s.half, s.z, s.x + s.half, s.z, 0, -Math.sign(s.z));
  for (const b of view.balls.values()) {
    const p = b.player;
    if (p.id === view.id || p.holed || p.airborne || p.vx || p.vz) continue;
    const x = p.x - pos.x,
      z = p.z - pos.z;
    const along = x * dx + z * dz;
    const chordSq = (2 * radius) ** 2 - (x * dz - z * dx) ** 2;
    if (along <= 0 || chordSq <= 0) continue;
    const d = Math.max(0, along - Math.sqrt(chordSq));
    const height = sample(h.track, pos.z + dz * d).y;
    if (d >= nearest || (Math.abs((p.y || 0) - height) > 0.6 && Math.abs((p.y || 0) - pos.y) > 0.6)) continue;
    nearest = d;
    result = {
      distance: d,
      x: p.x,
      z: p.z,
      dx: (x - d * dx) / (2 * radius),
      dz: (z - d * dz) / (2 * radius),
      ball: true,
    };
  }
  return result;
}

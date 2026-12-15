import { TrailPath } from './trail-path.js';
import { TrailMesh } from './trail-mesh.js';
import { natureMark } from './trail-nature.js';
import { arcadeMark } from './trail-arcade.js';

const { sin, cos } = Math;
// Half width, core, edge, opacity. Keep the two unlit balls more restrained.
const paint = {
  classic: [0.105, 0xffffff, 0xbcfdeb, 0.44],
  comet: [0.225, 0xffeb78, 0xff4b37, 0.9],
  neon: [0.26, 0xd4ff5b, 0x06604e, 0.88],
  star: [0.16, 0xfffdcc, 0xffab0d, 0.86],
  eightball: [0.17, 0xc0c7ec, 0x18152c, 0.64],
  pulse: [0.23, 0xa0ffe3, 0x008bb4, 0.84],
  frost: [0.27, 0xcaffff, 0x418cff, 0.83, 0.038],
  plasma: [0.21, 0xffc1ff, 0x9706ff, 0.74, 0.07],
  honey: [0.19, 0xffea65, 0xf68b08, 0.8, 0.025],
  koi: [0.23, 0xbdfff9, 0x0ccacc, 0.82, 0.045],
};

function stitch(ink, start, width, stride = width) {
  for (let i = start + 1; i < start + width; i++) ink.face(i - 1 - stride, i - stride, i, i - 1);
}

function ribbon(ink, p, link, style) {
  const width = style[0] * (0.25 + 0.75 * p.fade);
  const ground = p.grounded && style[4] != null;
  const row = ink.vertices;
  for (let j = -2; j <= 2; j++) {
    const side = (width * j) / 2;
    const height = ground ? p.floor + style[4] - p.dx * side * p.slope : p.y + 0.275;
    ink.point(
      p.x + p.dz * side,
      height,
      p.z - p.dx * side,
      j === 0 ? style[1] : style[2],
      p.fade * style[3] * (j === 0 ? 1 : Math.abs(j) === 1 ? 0.7 : 0),
    );
  }
  if (link) stitch(ink, row, 5);
}

// Stamp a hot seam on the actual playing surface. The edge follows the
// cross-slope on bank shots. A brief dark scorch outlasts the bright core.
function coals(ink, p, link, end) {
  if (!p.grounded) return;
  const row = ink.vertices;
  const heat = Math.min(1, p.fade * 1.6);
  const taper = end || !link ? 0.16 : 1;
  const width = (0.21 + 0.24 * heat) * (1 + 0.14 * sin(17 * p.index)) * taper;
  for (let j = -4; j <= 4; j++) {
    const k = Math.abs(j);
    const side = j * width * 0.25;
    const x = p.x + p.dz * side,
      z = p.z - p.dx * side;
    const color =
      k === 4
        ? 0xff8622
        : k === 3
          ? 0xaa2d09
          : k === 2
            ? 0x401527
            : k === 1
              ? 0xff4404
              : p.fade > 0.54
                ? 0xffde33
                : 0xff6008;
    const opacity = k === 4 ? 0 : k === 3 ? heat * 0.5 : k === 2 ? heat * 0.88 : heat * heat;
    ink.point(x, p.floor + 0.026 + (z - p.z) * p.slope, z, color, opacity * taper);
  }
  if (link) stitch(ink, row, 9);
}

function flame(ink, p, seconds, detail) {
  const { index, fade, age } = p;
  const seed = index * 2.39996;
  const wind = seed + seconds * 14;
  const glow = Math.min(1, fade * 1.55);
  const heat = fade * glow;
  const lateral = sin(seed) * 0.132;
  const x = p.x + p.dz * lateral,
    z = p.z - p.dx * lateral;
  const base = p.floor + 0.027 + (z - p.z) * p.slope;
  if (p.grounded && heat > 0.045 && (detail || index % 2 === 0)) {
    const height = heat * (0.59 + 0.22 * sin(wind) + 0.185 * cos(seed * 7)) * Math.min(1, age * 15);
    const width = (detail ? 0.16 : 0.21) * glow * (1 + 0.18 * cos(wind * 1.8));
    const { right } = ink;
    // Two twisting edges meet in a point above the hot white centre.
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      const sway = u * 0.185 * heat * sin(wind - u * 5);
      const bend = u * u * (0.065 + 0.07 * cos(wind));
      const w = width * (1 - u * u) * (1 - 0.18 * sin(u * 6 + wind));
      const cx = x + right.x * sway - p.dx * bend,
        cz = z + right.z * sway - p.dz * bend;
      const y = base + u * height;
      const row = ink.vertices;
      for (let j = -2; j <= 2; j++) {
        const side = j * w * 0.5;
        const edge = Math.abs(j);
        const tint =
          edge === 2
            ? 0xff1900
            : edge === 1
              ? i < 3
                ? 0xff9209
                : 0xff3603
              : i < 3
                ? 0xfff89b
                : i === 3
                  ? 0xffc321
                  : 0xff5404;
        ink.point(
          cx + right.x * side,
          y + right.z * side * p.slope * (1 - u),
          cz + right.z * side,
          tint,
          edge === 2 || i === 0 ? 0 : glow * (1 - u ** 4 * 0.78),
        );
      }
      if (i) stitch(ink, row, 5);
    }
  }
  // Jumping carries embers along the arc without setting the turf below it alight.
  if (!detail && index % 3 !== 0) return;
  const height = p.grounded ? base + 0.07 : p.y + 0.29;
  const spread = sin(seed * 6) * (0.28 + age * 0.49);
  const lift = age * (0.77 + 0.46 * cos(7 * seed));
  ink.spark(
    p.x + spread * p.dz,
    height + lift,
    p.z - spread * p.dx,
    glow * (0.021 + 0.021 * (1 + sin(wind))),
    index % 2 ? 0xff4c00 : 0xffc219,
    glow,
  );
}

// Two orbiting strands slip in and out of a wide, translucent nebula.
function nebula(ink, p, link, seconds) {
  const { x, y, z, fade, age, index, dx, dz } = p;
  const row = ink.vertices;
  const width = 0.45 + 0.33 * age;
  const a = index * 0.37 - seconds * 3.2;
  const drift = 0.09 * sin(index * 0.53 + age * 4);
  for (let i = -3; i <= 3; i++) {
    const side = drift + (i * width) / 3;
    const tint = i < 0 ? 0x4a36ff : i === 0 ? 0xcd98ff : 0x650fb3;
    ink.point(
      x + dz * side,
      y + 0.29 + age * 0.24 + side * 0.17 * cos(a),
      z - dx * side,
      tint,
      fade * (1 - Math.abs(i) / 3) * 0.86,
    );
  }
  if (link) stitch(ink, row, 7);
}

function streams(ink, p, link, seconds) {
  const { x, y, z, fade, age, index, dx, dz } = p;
  const a = index * 0.37 - seconds * 3.2;
  for (let j = -1; j <= 1; j++) {
    const offset = j * cos(a) * (0.235 + 0.11 * age);
    const height = j * sin(a) * 0.135;
    const tint = j < 0 ? 0xff56b6 : j === 0 ? 0xffdf8b : 0x42ebff;
    for (let i = -2; i <= 2; i++) {
      const side = offset + i * (j ? 0.068 : 0.032) * fade;
      ink.point(
        x + dz * side,
        y + 0.32 + 0.23 * age + height,
        z - dx * side,
        i === 0 ? 0xfffaff : tint,
        fade * (i === 0 ? 0.97 : Math.abs(i) === 1 ? 0.81 : 0),
      );
    }
    if (link) stitch(ink, ink.vertices - 5, 5, 15);
  }
}

function stardust(ink, p, seconds, detail) {
  const { index, age, fade } = p;
  for (let i = 0; i < (detail ? 3 : 1); i++) {
    const phase = index * 2.39996 + i * 2.1;
    const a = phase + age * 1.76;
    const offset = cos(a) * (0.29 + age * 0.54 + 0.13 * i);
    const y = p.y + 0.35 + 0.38 * age + sin(a) * (0.22 + age * 0.29);
    const glint = 0.72 + 0.28 * sin(phase * 6 + seconds * 11);
    const radius = glint * Math.sqrt(fade) * (i === 0 && index % 3 === 0 ? 0.185 : i === 1 ? 0.053 : 0.088);
    ink.spark(
      p.x + p.dz * offset,
      y,
      p.z - p.dx * offset,
      radius,
      i === 1 ? 0x81dfff : i === 2 ? 0xff84e5 : 0xffd566,
      Math.min(1, fade * 1.8),
    );
  }
}

export class BallTrail extends TrailPath {
  constructor(scene, id) {
    super(id);
    this.id = id;
    this.ink = new TrailMesh(scene, id === 'classic' ? 8 : 80);
  }
  draw(camera, now, detail) {
    const { id, ink, points } = this;
    if (points.length < 2) {
      ink.mesh.visible = false;
      return;
    }
    const seconds = now * 0.001;
    ink.begin(camera);
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        link = i > 0 && p.link;
      if (id === 'ember') coals(ink, p, link, !points[i + 1]?.link);
      else if (id === 'cosmic') nebula(ink, p, link, seconds);
      else ribbon(ink, p, link, paint[id] || paint.classic);
    }
    if (id === 'cosmic') {
      for (let i = 0; i < points.length; i++) streams(ink, points[i], i > 0 && points[i].link, seconds);
    }
    for (const p of points) {
      if (id === 'ember') flame(ink, p, seconds, detail);
      else if (id === 'cosmic') stardust(ink, p, seconds, detail);
      else if (id === 'frost' || id === 'plasma' || id === 'honey' || id === 'koi')
        natureMark(ink, id, p, seconds, detail);
      else if (id !== 'classic') arcadeMark(ink, id, p, seconds, detail);
    }
    ink.end();
  }
  dispose() {
    this.ink.dispose();
  }
}

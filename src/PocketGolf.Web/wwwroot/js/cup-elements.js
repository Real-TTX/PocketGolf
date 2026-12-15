import * as T from '../lib/three/three.module.js';
import { finishEndMs, suctionMs } from './cup.js';

const tau = Math.PI * 2;
const { sin, cos } = Math;
const ease = T.MathUtils.smoothstep;

// All ribbons, embers and glints belonging to one finish share a draw. The
// first pass counts the vertices and stitches adjacent cross-sections.
function ribbons(draw) {
  const group = new T.Group();
  const indices = [];
  const palette = new Map();
  let position,
    rgba,
    cursor = 0;
  function point(x, y, z, hex, alpha = 1) {
    if (!position) {
      if (!palette.has(hex)) palette.set(hex, new T.Color(hex));
    } else {
      const tint = palette.get(hex);
      position.setXYZ(cursor, x, y, z);
      rgba.setXYZW(cursor, tint.r, tint.g, tint.b, alpha);
    }
    cursor++;
  }
  function join(width) {
    if (position) return;
    for (let i = cursor - 2 * width; i < cursor - width - 1; i++) {
      const j = i + width;
      indices.push(i, j, j + 1, i, j + 1, i + 1);
    }
  }
  draw(0, point, join);
  const geometry = new T.BufferGeometry();
  position = new T.BufferAttribute(new Float32Array(cursor * 3), 3).setUsage(T.DynamicDrawUsage);
  rgba = new T.BufferAttribute(new Float32Array(cursor * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', rgba);
  geometry.setIndex(indices);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  mesh.frustumCulled = false;
  group.add(mesh);
  group.userData.animate = (t) => {
    cursor = 0;
    draw(t, point, join);
    position.needsUpdate = rgba.needsUpdate = true;
  };
  return group;
}

function wave(point, join, radius, width, tint, alpha) {
  for (let i = 0; i <= 80; i++) {
    const theta = (i * tau) / 80,
      x = cos(theta),
      z = sin(theta);
    point(x * (radius - width), 0.015, z * (radius - width), tint, 0);
    point(x * radius, 0.018, z * radius, tint, alpha);
    point(x * (radius + width * 0.4), 0.015, z * (radius + width * 0.4), tint, 0);
    if (i) join(3);
  }
}

export function blackHole() {
  return ribbons((t, point, join) => {
    const open = ease(t, 0, 0.17) * (1 - ease(t, 0.52, 0.87));
    const pull = ease(t, 0.04, suctionMs / finishEndMs);
    const horizon = (0.32 + pull * 0.23) * open;
    // The central void, a hot photon ring and the diffuse violet fringe.
    for (let i = 0; i <= 96; i++) {
      const a = (i * tau) / 96,
        x = cos(a) * horizon,
        z = sin(a) * horizon;
      const flare = 1.49 + 0.07 * sin(7 * a + 13 * t);
      point(0, 0.022, 0, 0x02010b);
      point(x * 0.92, 0.024, z * 0.92, 0x040418);
      point(x * 0.98, 0.055, z * 0.98, 0x5721b5);
      point(x, 0.066, z, 0xfffaff);
      point(x * 1.07, 0.05, z * 1.07, 0xffb869);
      point(x * 1.24, 0.033, z * 1.24, 0xb538ff, 0.84);
      point(x * flare, 0.016, z * flare, 0x5045ff, 0);
      if (i) join(7);
    }
    // Differential rotation makes the inner ends of the streams move faster.
    for (let i = 0; i < 9; i++) {
      const tint = i % 3 === 0 ? 0x56faff : i % 3 === 1 ? 0xff8e47 : 0xcc62ff;
      for (let j = 0; j <= 38; j++) {
        const u = j / 38;
        const a = (i * tau) / 9 + t * (8 + u * 6) + 2.85 * u;
        const x = cos(a),
          z = sin(a);
        const r = horizon + open * (0.023 + (1 - u) ** 1.5 * (0.74 + (i % 3) * 0.119));
        const w = open * (0.063 + 0.049 * (i % 2)) * sin(Math.PI * u);
        const y = 0.05 + open * (1 - u) * (0.115 + 0.092 * sin(a + i));
        point(x * (r - w), y, z * (r - w), tint, 0);
        point(x * (r - 0.27 * w), y, z * (r - 0.27 * w), tint, 0.95);
        point(x * r, y + w * 0.26, z * r, 0xfff4ff, 0.85);
        point(x * (r + 0.35 * w), y, z * (r + 0.35 * w), tint, 0.79);
        point(x * (r + 1.23 * w), y, z * (r + 1.23 * w), 0x7f59ff, 0);
        if (j) join(5);
      }
    }
    for (let i = 0; i < 48; i++) {
      const life = (i * 0.618 + t * 1.72) % 1;
      const a = i * 2.4 + t * 4.1 + life * life * 4;
      const x = cos(a),
        z = sin(a);
      const r = horizon + open * (1 - life) * 1.17;
      const y = 0.058 + open * (1 - life) * (0.18 + (i % 7) * 0.076);
      const w = open * sin(life * Math.PI) * (i % 6 ? 0.018 : 0.043);
      const tail = w * (1.4 + 8 * life);
      point(x * r + z * tail, y, z * r - x * tail, 0x815bff, 0);
      point(x * r, y - w, z * r, 0x95fbff);
      point(x * r, y + w, z * r, 0xffde9d);
      point(x * r - w * z, y, z * r + w * x, 0xffffff);
      join(2);
    }
    const collapse = ease(t, 0.69, 1);
    wave(point, join, 0.06 + 1.36 * collapse, 0.081, 0x8ddfff, 4 * collapse * (1 - collapse));
  });
}

export function fireColumn() {
  return ribbons((t, point, join) => {
    const burn = ease(t, 0, 0.17) * (1 - ease(t, 0.48, 0.94));
    const radius = 0.46 * burn;
    const height = burn * (1.77 + 0.12 * sin(t * 36));
    const shock = ease(t, 0, 0.5);
    wave(point, join, 0.54 + 0.92 * shock, 0.19, 0xff9a22, (1 - shock) * burn);
    // Light up the lining first, then let the column recede into the cup.
    for (let i = 0; i <= 64; i++) {
      const a = (i * tau) / 64,
        x = cos(a),
        z = sin(a);
      point(0, -0.34, 0, 0xffdd38, burn);
      point(x * 0.59, -0.16, z * 0.59, 0xff4606, burn * 0.95);
      point(x * 0.68, 0.035, z * 0.68, 0xffb52c, burn * 0.52);
      point(x * 1.11, 0.012, z * 1.11, 0xff7011, 0);
      if (i) join(4);
    }
    // A continuous column rises through the opening. Overlapping, twisted
    // tongues spiral off the core and break into separate tips.
    for (let strand = 0; strand < 17; strand++) {
      const core = strand === 0;
      const phase = strand * 2.4;
      const heightFactor = core ? 0.94 : 0.61 + 0.25 * sin(phase + 20 * t) + 0.12 * cos(phase * 2);
      const steps = core ? 48 : 5;
      for (let j = 0; j <= 10; j++) {
        const v = j / 10;
        const y = height * heightFactor * v - 0.38 * (1 - v) ** 4 - 0.36 * (1 - burn);
        const sway = burn * v;
        const dx = sway * (0.094 * sin(17 * t - 7 * v) + 0.12 * sin(phase + t * 4));
        const dz = sway * 0.131 * cos(19 * t + phase - 6 * v);
        const width = (1 - v ** 1.6) * (1 + sin(10 * v - t * 33 + phase) * 0.12);
        for (let k = 0; k <= steps; k++) {
          const across = (2 * k) / steps - 1;
          const a = core ? (k * tau) / steps : phase + 1.7 * v - 4.1 * t + across * (0.69 - v * 0.45);
          const r = radius * width * (core ? 0.7 : 1.02 - 0.16 * across * across);
          const edge = Math.abs(across) === 1;
          const tint = core
            ? v < 0.53
              ? 0xfff8a5
              : v < 0.76
                ? 0xffbd18
                : 0xff5609
            : edge
              ? 0xff320c
              : v < 0.32
                ? 0xffea4a
                : v < 0.56
                  ? 0xff9b0e
                  : 0xff440c;
          point(dx + cos(a) * r, y - 0.045, dz + sin(a) * r, tint, core ? 1 : edge ? 0 : 0.88);
        }
        if (j) join(steps + 1);
      }
    }
    for (let i = 0; i < 62; i++) {
      const a = i * 2.4;
      const x = cos(a),
        z = sin(a);
      const life = Math.min(1, Math.max(0, (t - (i % 6) * 0.054) * (1.43 + (i % 3) * 0.16)));
      const r = 0.13 + life * (0.65 + 0.1 * (i % 8));
      const w = sin(life * Math.PI) * (0.023 + 0.008 * (i % 5));
      const y = 0.05 + 4 * life * (1 - life) * (0.49 + 0.162 * (i % 10));
      const trail = w * 4 * (1 - 2 * life);
      point(x * (r - w * 2), y - trail, z * (r - w * 2), 0xff3211, 0.21);
      point(x * r - z * w, y, z * r + x * w, 0xff7814);
      point(x * r + z * w, y, z * r - x * w, 0xffdf2b);
      point(x * (r + w), y + trail * 0.49, z * (r + w), 0xfff9ac);
      join(2);
    }
  });
}

export function confetti() {
  const colors = [0xffce3e, 0x70edff, 0xff567a, 0xfffcee, 0xc3ff50];
  return ribbons((t, point, join) => {
    for (let i = 0; i < 56; i++) {
      const life = Math.min(1, t * (1 + 0.049 * (i % 7)));
      const a = i * 2.4;
      const r = 0.18 + life * (0.72 + (i % 9) * 0.095);
      const x = cos(a) * r,
        z = sin(a) * r;
      const y = 4 * life * (1 - life) * (0.8 + (i % 7) * 0.19);
      const size = 0.053 * (1 - ease(life, 0.64, 1));
      for (let j = 0; j < 4; j++) {
        const dx = j & 1 ? size : -size,
          dy = j & 2 ? size * 1.6 : -size * 1.6;
        const spin = t * 11 + i;
        point(
          x + dx * cos(spin),
          y + dy * cos(a + 8 * t),
          z + dx * sin(spin) + dy * sin(a + 8 * t),
          colors[i % 5],
        );
      }
      join(2);
    }
  });
}

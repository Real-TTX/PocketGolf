import * as T from '../lib/three/three.module.js';

const tau = Math.PI * 2;
const { sin, cos } = Math;

// Each pair describes the foam edge and underside of a curling wave.
const curl = [
  [-0.56, 0, 0.06, 0],
  [-0.46, 0.29, -0.035, 0.14],
  [-0.35, 0.66, -0.068, 0.33],
  [-0.22, 0.9, -0.035, 0.52],
  [-0.075, 1, 0.03, 0.64],
  [0.062, 0.98, 0.102, 0.69],
  [0.17, 0.88, 0.158, 0.68],
  [0.224, 0.72, 0.191, 0.62],
  [0.218, 0.58, 0.198, 0.55],
  [0.16, 0.49, 0.16, 0.49],
];
const surf = [0, 0.076, 0.19, 0.36, 0.43, 0.75, 1];
const sea = [0xffffff, 0xdfffff, 0x14e4e0, 0x09a7fa, 0x68fff4, 0x0789e3, 0x1354bd];
const ice = [0xa7fbff, 0x49c7fa, 0x5391fa, 0x96aaff, 0x6aeaff];
const peaks = [0.28, 0.49, 0.38, 0.57, 0.36, 0.51, 0.29];
// A slightly cupped, notched cherry petal, running from the stem outwards.
const petal = [
  [0, 0],
  [-0.34, 0.25],
  [-0.52, 0.66],
  [-0.37, 0.94],
  [-0.14, 1],
  [0, 0.84],
  [0.2, 1],
  [0.38, 0.91],
  [0.49, 0.62],
  [0.29, 0.25],
];

export function natureAura(id) {
  // Bake the topology and gradients once. Only the positions change on a swing.
  const indices = [],
    colors = [],
    tint = new T.Color();
  let positions,
    cursor = 0;
  function point(x, y, z, color, alpha = 1) {
    if (positions) positions.setXYZ(cursor, x, y, z);
    else {
      tint.setHex(color);
      colors.push(tint.r, tint.g, tint.b, alpha);
    }
    return cursor++;
  }
  function quad(a, b, c, d) {
    if (!positions) indices.push(a, b, c, a, c, d);
  }
  function jewel(x, y, z, size, height, color) {
    const top = point(x, y + height, z, 0xffffff);
    const base = point(x, y - size, z, color);
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4;
      const p = point(x + cos(a) * size, y, z + sin(a) * size, k === 1 ? 0xfffce9 : color);
      quad(top, p, base, k === 3 ? top + 2 : p + 1);
    }
  }
  function twinkle(x, y, z, r) {
    const center = point(x, y, z, 0xffffff);
    for (let i = 0; i < 8; i++) {
      const angle = (i * tau) / 8;
      const d = i % 2 ? r * 0.24 : r;
      const p = point(x + cos(angle) * d, y + sin(angle) * d, z - sin(angle) * d * 0.43, 0xcaffff);
      if (!positions) indices.push(center, p, i === 7 ? center + 1 : p + 1);
    }
  }

  function tidal(t, e) {
    for (let side = 0; side < 2; side++) {
      const phase = t * 3.8 + side * 2.7;
      const height = (0.176 + e * 0.377) * (1 + sin(phase) * 0.072) * (side ? 0.62 : 1);
      for (let i = 0; i < curl.length; i++) {
        const row = curl[i];
        const tilt = sin(phase + i * 0.38) * 0.044;
        const foam = 0.014 * sin(phase * 2 - i * 2);
        for (let k = 0; k < surf.length; k++) {
          const v = surf[k];
          const h = row[1] + (row[3] - row[1]) * v;
          const u = row[0] + (row[2] - row[0]) * v + h * tilt;
          const x = side ? 0.197 - u * 0.65 : u;
          const y = 0.331 + h * height + foam * (1 - v);
          const z = (side ? 0.18 : 0.035) + 0.053 * sin(v * Math.PI) + h * (e * 0.1 - 0.05 + i * 0.012);
          const p = point(x, y, z, sea[k], k === 6 ? 0.64 : 0.98);
          if (i && k) quad(p - surf.length - 1, p - 1, p, p - surf.length);
        }
      }
    }
    for (let i = 0; i < 15; i++) {
      const age = (t * 0.94 + i * 0.618) % 1;
      const lift = sin(age * Math.PI);
      const side = i % 3 === 0;
      const x = (side ? 0.23 : -0.07) + (side ? 1 : -1) * (age * 0.27 + 0.076 * sin(i * 3.2));
      const y = 0.33 + (side ? 0.71 : 1) * (0.16 + 0.42 * e) * (0.87 - age * 0.67 + 0.5 * lift);
      const r = (0.012 + (i % 5) * 0.004) * lift * (0.74 + 0.45 * e);
      jewel(x, y, 0.153 + 0.12 * sin(i * 2.4 + age), r, r * 1.4, i % 2 ? 0x41e7ff : 0x218bff);
    }
  }

  function glacier(t, e) {
    for (let i = 0; i < peaks.length; i++) {
      const lean = (i - 3) / 3;
      const x = lean * 0.415,
        z = i % 2 ? 0.034 : 0.166;
      const h = peaks[i] * (0.28 + 0.72 * e) * (1 + 0.05 * sin(t * 3 + i * 2.5));
      const r = (0.049 + e * 0.028) * (i % 2 ? 1.12 : 0.81);
      const dx = lean * h * 0.38;
      const dz = h * 0.12 * (i % 2 ? -1 : 1);
      const tip = point(x + dx, 0.33 + h, z + dz, 0xffffff);
      for (let j = 0; j < 5; j++) {
        const angle = (j * tau) / 5 + t * 0.37 + i * 1.74;
        const sx = r * cos(angle),
          sz = r * sin(angle);
        const p = point(x + sx * 0.61, 0.316, z + sz * 0.61, 0x244abc);
        const k = 0.63 + 0.088 * sin(angle + i);
        point(x + sx + dx * k, 0.33 + k * h, z + sz + dz * k, ice[j]);
        const next = j === 4 ? tip + 1 : p + 2;
        quad(p, next, next + 1, p + 1);
        if (!positions) indices.push(p + 1, next + 1, tip);
      }
      const pulse = Math.max(0, sin(t * 4 + i * 2.4));
      twinkle(x + dx, 0.33 + h, z + dz, (0.039 + 0.032 * e) * pulse * pulse);
      const phase = (t * 0.69 + i * 0.382) % 1;
      const size = sin(phase * Math.PI) * (0.014 + e * 0.011);
      jewel(x + 0.08 * cos(i + t), 0.36 + phase * h, 0.23, size, size * 2, 0x50cfff);
    }
  }

  function petalFan(x, y, z, angle, size, tilt, cup) {
    const c = cos(angle),
      s = sin(angle),
      ct = cos(tilt),
      st = sin(tilt);
    const mid = point(x + s * size * 0.5, y + c * ct * size * 0.5, z - c * st * size * 0.5, 0xff72ab);
    for (let i = 0; i < petal.length; i++) {
      const u = petal[i][0] * size,
        v = petal[i][1] * size;
      const rise = cup * v + Math.abs(u) * 0.43;
      const across = s * v + c * u,
        up = c * v - s * u;
      const p = point(
        x + across,
        y + up * ct + rise * st,
        z - up * st + rise * ct,
        i === 0 ? 0xcd145e : i < 3 || i > 7 ? 0xffb0bc : 0xfff4f3,
      );
      if (!positions) indices.push(mid, p, i === petal.length - 1 ? mid + 1 : p + 1);
    }
  }

  function blossom(t, e) {
    for (let i = 0; i < 3; i++) {
      const phase = t * 1.84 + i * 2.1;
      const size = (i === 1 ? 1 : 0.77) * (0.077 + 0.082 * e + 0.006 * cos(phase));
      const x = (i - 1) * 0.348,
        y = 0.334 + 0.57 * size,
        z = i === 1 ? 0.22 : 0.086;
      for (let j = 0; j < 5; j++) {
        const a = (j * tau) / 5 + sin(phase) * 0.31 + i;
        petalFan(x, y, z, a, size, 0.68 + 0.14 * cos(phase), 0.39 - 0.32 * e);
      }
      jewel(x, y + size * 0.12, z + size * 0.16, size * 0.26, size * 0.29, 0xffb120);
    }
    for (let i = 0; i < 11; i++) {
      const life = (t * 0.56 + i * 0.618) % 1;
      const phase = i * 1.21 + life * tau;
      const x = ((i % 3) - 1) * 0.33 + 0.13 * sin(phase);
      const y = 0.36 + (0.12 + 0.43 * e) * sin(life * 2.41);
      const z = 0.139 + 0.16 * cos(phase);
      const size = (0.053 + 0.05 * e) * sin(life * Math.PI);
      petalFan(x, y, z, phase, size, 0.82 * cos(phase * 1.78), 0.11);
    }
  }

  const draw = { tidal, glacier, blossom }[id];
  draw(0, 0);
  const geometry = new T.BufferGeometry();
  positions = new T.BufferAttribute(new Float32Array(cursor * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData.animate = (seconds, energy) => {
    cursor = 0;
    draw(seconds, energy);
    positions.needsUpdate = true;
  };
  mesh.userData.animate(0, 0);
  return mesh;
}

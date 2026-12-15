import * as T from '../lib/three/three.module.js';

const tau = 2 * Math.PI;
const white = new T.Color('#fffef3'),
  lime = new T.Color('#d7ff32'),
  mint = new T.Color('#53ff98');
const voidColor = new T.Color('#120b33'),
  indigo = new T.Color('#531595'),
  violet = new T.Color('#9345ff');
const pink = new T.Color('#ff48cc'),
  gold = new T.Color('#ffcc7c');

// Each aura uses one transparent draw. The first pass counts the vertices and
// stitches adjacent rows. Every subsequent pose writes into the same buffers.
export function energyAura(id) {
  const indices = [];
  let position,
    color,
    count = 0;
  function point(x, y, z, tint, alpha = 1) {
    if (position) {
      position.setXYZ(count, x, y, z);
      color.setXYZW(count, tint.r, tint.g, tint.b, alpha);
    }
    count++;
  }
  function stitch(width) {
    if (position) return;
    for (let a = count - 2 * width; a < count - width - 1; a++) {
      const b = a + width;
      indices.push(a, b, b + 1, b + 1, a + 1, a);
    }
  }
  function glint(x, y, z, size, tint) {
    for (let i = 0; i <= 8; i++) {
      const angle = (i * Math.PI) / 4;
      const r = i % 2 ? size * 0.27 : size;
      const dx = Math.cos(angle) * r,
        dy = Math.sin(angle) * r;
      point(x, y, z, white);
      point(x + dx, y + dy, z - dy * 0.45, tint, 0.88);
      point(x + dx * 1.8, y + dy * 1.8, z - dy * 0.81, tint, 0);
      if (i) stitch(3);
    }
  }
  // Soft fringe, green channel and a hot white core. The fork tapers to zero.
  function wire(x, y, z, w, dx, dy) {
    dx *= w;
    dy *= w;
    point(x - dx * 4, y - dy * 4, z + dy * 2, lime, 0);
    point(x - dx, y - dy, z + dy * 0.5, mint, 0.8);
    point(x - dx * 0.51, y - dy * 0.51, z + dy * 0.255, white);
    point(x + dx * 0.51, y + dy * 0.51, z - dy * 0.255, white);
    point(x + dx, y + dy, z - dy * 0.5, lime, 0.95);
    point(x + dx * 4, y + dy * 4, z - dy * 2, lime, 0);
  }
  const forks = new Float32Array(9);
  function lightning(t, power) {
    const height = 0.09 + power * 0.27;
    const width = 0.009 + power * 0.012;
    // Both ends are fixed on the metal contacts. A second arc curves out
    // over the back of the blade, visible even from a steep camera angle.
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const span = Math.sin(u * Math.PI);
        const jitter = Math.sin(17 * t + i * 7.24 + layer);
        const zig = (i % 2 ? 1 : -1) * (0.25 + jitter * 0.21);
        const x = (u - 0.5) * 0.78 + span * 0.029 * Math.cos(i * 5 + t * 9);
        const y = 0.365 + span * height * (layer ? 0.36 + 0.48 * zig : 1 + zig);
        const z = 0.051 + span * (layer ? 0.17 + 0.11 * Math.sin(t * 3 + u * tau) : 0.046 * jitter);
        const slope = layer ? 0 : -height * 3.2 * Math.cos(u * Math.PI);
        wire(x, y, z, width * (layer ? 0.45 : 1), slope, 1);
        if (!layer && (i === 3 || i === 6 || i === 9)) {
          forks[i - 3] = x;
          forks[i - 2] = y;
          forks[i - 1] = z;
        }
        if (i) stitch(6);
      }
    }
    for (let i = 0; i < forks.length; i += 3) {
      // Start each branch exactly on a joint in the main arc.
      const x = forks[i],
        y = forks[i + 1],
        z = forks[i + 2];
      const dx = (i === 0 ? -1 : 1) * (0.035 + power * 0.12);
      const dy = (0.08 + 0.103 * power) * (0.82 + 0.26 * Math.sin(t * 11 + i));
      wire(x, y, z, width * 0.7, 1, 0);
      wire(x + dx * 0.61, y + dy * 0.3, z - 0.013, width * 0.5, 1, 0);
      stitch(6);
      wire(x + dx * 0.4, y + dy * 0.53, z + 0.032, width * 0.45, 1, 0);
      stitch(6);
      wire(x + dx, y + dy, z, 0, 1, 0);
      stitch(6);
    }
    // Spiral around the shaft. Its chrome hides the far side of the helix.
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      const d = 0.11 + u * (0.17 + power * 0.79);
      const a = u * tau * 2.3 - t * 7 + (i % 2 ? 0.31 : -0.31);
      const r = 0.076 + 0.013 * Math.sin(i * 2 + t * 13);
      const s = r * Math.sin(a);
      wire(
        0.474 + d * 0.81 - s * 0.57,
        0.26 + d * 0.57 + s * 0.82,
        0.014 + d * 0.118 + r * Math.cos(a),
        width * 0.71 * Math.sin(u * Math.PI),
        -0.56,
        0.83,
      );
      if (i) stitch(6);
    }
    const size = 0.038 + power * 0.031 + 0.007 * Math.sin(15 * t);
    glint(-0.39, 0.372, 0.08, size, lime);
    glint(0.39, 0.372, 0.08, size, mint);
    for (let i = 0; i < 9; i++) {
      const life = (t * 1.15 + i * 0.618) % 1;
      glint(
        0.427 * Math.sin(3.83 * i + life * 0.5),
        0.38 + life * (0.18 + 0.39 * power),
        0.17 + 0.14 * Math.cos(i * 4.3),
        (0.011 + power * 0.021) * Math.sin(Math.PI * life),
        lime,
      );
    }
  }

  function orbit(t, phase, y, radius, slope) {
    for (let i = 0; i <= 28; i++) {
      const a = phase + (i * Math.PI) / 28;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const dy = dx * slope + dz * 0.155;
      const shine = 0.81 + Math.cos(a * 3 - t * 3) * 0.17;
      point(dx * radius * 0.68, y + dy * radius * 0.68, 0.16 + dz * radius * 0.68, violet, 0);
      point(dx * radius * 0.8, y + dy * radius * 0.8, 0.16 + dz * radius * 0.8, pink, 0.76);
      point(dx * radius * 0.86, y + dy * radius * 0.86, 0.16 + dz * radius * 0.86, white, shine);
      point(dx * radius * 0.92, y + dy * radius * 0.92, 0.16 + dz * radius * 0.92, pink, shine);
      point(dx * radius * 1.08, y + dy * radius * 1.08, 0.16 + dz * radius * 1.08, violet, 0);
      if (i) stitch(5);
    }
  }
  function eclipse(t, power) {
    const y = 0.493 + power * 0.157 + 0.008 * Math.sin(t * 2);
    const r = 0.078 + power * 0.089;
    const radius = 0.183 + power * 0.225;
    const slope = 0.29 + Math.sin(t * 1.1) * 0.079;
    // Paint the far half of the orbit first, then the dark occulting disc,
    // the corona and the near half. No separate transparent objects to sort.
    orbit(t, Math.PI, y, radius, slope);
    for (let i = 0; i <= 64; i++) {
      const angle = (i * tau) / 64;
      const x = r * Math.cos(angle),
        dy = r * Math.sin(angle) * 0.87,
        z = -dy * 0.56;
      const glow = 1.4 + (i % 2) * 0.24 + Math.sin(angle * 7 + t * 2) * 0.11;
      point(0, y, 0.16, voidColor);
      point(x * 0.82, y + dy * 0.82, 0.16 + z * 0.82, voidColor);
      point(x * 0.96, y + dy * 0.96, 0.16 + z * 0.96, indigo);
      point(x, y + dy, 0.16 + z, white);
      point(x * 1.08, y + dy * 1.08, 0.16 + z * 1.08, pink);
      point(x * 1.2, y + dy * 1.2, 0.16 + z * 1.2, violet, 0.75);
      point(x * glow, y + dy * glow, 0.16 + z * glow, violet, 0);
      if (i) stitch(7);
    }
    orbit(t, 0, y, radius, slope);
    const a = t * 0.87;
    glint(Math.cos(a) * r, y + Math.sin(a) * r * 0.87, 0.16 - Math.sin(a) * r * 0.49, r * 0.42, gold);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4 + t * (i % 2 ? 0.73 : -0.54);
      const ring = radius * (1.11 + 0.078 * Math.sin(i * 4 + t));
      const size = (0.02 + power * 0.026) * (0.66 + 0.34 * Math.sin(t * 4 + i));
      glint(
        Math.cos(angle) * ring,
        y + ring * 0.54 * Math.sin(angle),
        0.16 + ring * 0.41 * Math.cos(angle + 0.42),
        size,
        i % 3 ? pink : gold,
      );
    }
  }
  const animate = id === 'volt' ? lightning : eclipse;
  animate(0, 0);
  const geometry = new T.BufferGeometry();
  position = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  color = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(indices);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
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
  mesh.userData.animate = (seconds, energy) => {
    count = 0;
    animate(seconds, energy);
    position.needsUpdate = color.needsUpdate = true;
  };
  mesh.userData.animate(0, 0);
  return mesh;
}

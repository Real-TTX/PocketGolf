import * as T from '../lib/three/three.module.js';

const tau = Math.PI * 2;

// Paint latitude bands onto the sphere itself. Whole periods keep the clouds
// continuous across the wrap of the ball's 512 x 256 texture.
export function paintPlanet(ctx) {
  const bands = [
    [0, '#131c58'],
    [26, '#224ac3'],
    [44, '#22cfea'],
    [51, '#aaffef'],
    [54, '#38d6e5'],
    [65, '#377bec'],
    [70, '#8178ff'],
    [76, '#473eac'],
    [80, '#31236f'],
    [88, '#724ace'],
    [98, '#ca7ef9'],
    [104, '#ffd4bf'],
    [109, '#ff926b'],
    [117, '#eb547d'],
    [121, '#ffbb99'],
    [124, '#d44788'],
    [130, '#9225a6'],
    [139, '#6d43cd'],
    [151, '#302176'],
    [157, '#4937a3'],
    [167, '#4154cf'],
    [177, '#23cddd'],
    [182, '#98fff1'],
    [186, '#45daee'],
    [197, '#3185d3'],
    [203, '#584ed5'],
    [218, '#33277a'],
    [237, '#141744'],
  ];
  for (const [y, color] of bands) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 2) {
      const u = (x * tau) / 512;
      ctx.lineTo(x, y + Math.sin(u * 3 + y / 30) * 5 + Math.cos(u * 7 - y / 13) * 2 + Math.sin(u * 12) * 0.9);
    }
    ctx.lineTo(512, 256);
    ctx.lineTo(0, 256);
    ctx.fill();
  }
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = i % 2 ? '#f5ffff50' : '#1a1b683b';
    ctx.beginPath();
    ctx.ellipse(17 + ((i * 193) % 478), 32 + ((i * 37) % 189), 4 + (i % 13), 0.9, Math.sin(i) * 0.15, 0, tau);
    ctx.fill();
  }
  for (const x of [88, 356]) {
    for (const [offset, r, color] of [
      [0, 27, '#ffcad0'],
      [2, 22, '#ff796d'],
      [4, 15, '#cf3a83'],
      [6, 8, '#ffb57e'],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x + offset, 103, r, r * 0.39, 0.13, 0, tau);
      ctx.fill();
    }
  }
}

// Several translucent bands with dark divisions and a diffuse outer fringe.
// The opaque sphere hides the far arc. All colours and gaps share one draw.
function makeBelt() {
  const rings = [
    [0.35, '#ff9595', 0],
    [0.377, '#ff9d87', 0.66],
    [0.383, '#ffe697', 1],
    [0.39, '#ffbc71', 0.12],
    [0.406, '#ff8b67', 0.65],
    [0.411, '#ff9e54', 1],
    [0.449, '#ffdc85', 1],
    [0.461, '#fffae5', 1],
    [0.47, '#fdc484', 0.88],
    [0.474, '#ff9684', 0],
    [0.489, '#ff9684', 0],
    [0.493, '#ffa7df', 1],
    [0.51, '#c2a2ff', 0.92],
    [0.528, '#7358fb', 0.63],
    [0.536, '#ac8aff', 0.08],
    [0.543, '#b8fcff', 1],
    [0.551, '#4aedff', 0.88],
    [0.557, '#61dcff', 0.14],
    [0.581, '#80c5ff', 0],
  ];
  const position = [],
    colors = [],
    indices = [];
  const color = new T.Color();
  for (let i = 0; i <= 96; i++) {
    const theta = (i * tau) / 96;
    const x = Math.cos(theta),
      z = Math.sin(theta);
    for (let j = 0; j < rings.length; j++) {
      const [r, hex, alpha] = rings[j];
      position.push(x * r, 0, z * r);
      color.set(hex).multiplyScalar(0.84 + 0.16 * Math.sin(theta * 2));
      colors.push(color.r, color.g, color.b, alpha);
      if (!i || !j) continue;
      const a = i * rings.length + j,
        b = a - rings.length;
      indices.push(a, b, b - 1, b - 1, a - 1, a);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    }),
  );
}

// One texture for the icy moon, two kinds of glint and the stardust wake.
function spaceMap() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  function disc(x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }
  const moon = ctx.createRadialGradient(36, 34, 3, 54, 57, 57);
  moon.addColorStop(0, '#ffffff');
  moon.addColorStop(0.55, '#ccf5ff');
  moon.addColorStop(0.77, '#9cb2ff');
  moon.addColorStop(0.82, '#7360bf');
  moon.addColorStop(1, '#422f91');
  disc(64, 64, 58, '#aeffff');
  disc(64, 64, 54, moon);
  for (const [x, y, r] of [
    [40, 42, 11],
    [58, 28, 5],
    [75, 79, 14],
    [30, 72, 7],
    [76, 52, 4],
  ]) {
    disc(x, y + 3, r, '#ffffff63');
    disc(x, y, r, '#484c9d88');
  }
  for (const [i, color] of ['#90efff', '#ffbc64', '#b69bff'].entries()) {
    const x = 192 + i * 128;
    const glow = ctx.createRadialGradient(x, 64, 1, x, 64, 62);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.23, color + 'e0');
    glow.addColorStop(0.55, color + '4a');
    glow.addColorStop(1, color + '00');
    disc(x, 64, 62, glow);
    if (i === 2) disc(x, 64, 23, '#fcffff');
    else {
      ctx.fillStyle = '#fffef5';
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.quadraticCurveTo(x + 6, 58, x + 47, 64);
      ctx.quadraticCurveTo(x + 6, 70, x, 124);
      ctx.quadraticCurveTo(x - 6, 70, x - 47, 64);
      ctx.quadraticCurveTo(x - 6, 58, x, 4);
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

let belt, spaceMaterial;
const right = new T.Vector3(),
  up = new T.Vector3();
const stars = 26,
  wake = 18;

export function planetSystem(map) {
  belt ??= makeBelt();
  spaceMaterial ??= new T.MeshBasicMaterial({ map: map ?? spaceMap(), transparent: true, depthWrite: false });
  const system = new T.Group();
  const rings = belt.clone();
  rings.renderOrder = 1;
  system.add(rings);
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array((stars + wake) * 12), 3);
  geometry.setAttribute('position', positions.setUsage(T.DynamicDrawUsage));
  const uv = [],
    indices = [];
  for (let i = 0; i < stars + wake; i++) {
    const k = i * 4;
    const tile = i === 0 ? 0 : i % 3 === 1 ? 1 + (i % 2) : 3;
    const u = tile / 4;
    uv.push(u, 1, u, 0, u + 0.25, 1, u + 0.25, 0);
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const sky = new T.Mesh(geometry, spaceMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = 2;
  system.add(sky);
  system.position.y = 0.32;

  function sprite(i, x, y, z, size) {
    for (let j = 0; j < 4; j++) {
      const a = j & 2 ? size : -size,
        b = j & 1 ? -size : size;
      positions.setXYZ(
        i * 4 + j,
        x + right.x * a + up.x * b,
        y + right.y * a + up.y * b,
        z + right.z * a + up.z * b,
      );
    }
  }
  function update(camera, seconds, visibility, detail, origin, path) {
    system.visible = visibility > 0.04;
    if (!system.visible) return;
    // Contract the orbit under the surface as the planet enters the cup.
    system.scale.setScalar(0.45 + visibility * 0.55);
    rings.rotation.set(-0.094 + Math.sin(seconds * 0.58) * 0.035, 0, 0.33 + Math.sin(seconds * 0.41) * 0.04);
    sky.visible = detail;
    if (!detail) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const phase = seconds * 0.83 + 2.63;
    sprite(0, Math.cos(phase) * 0.582, 0.12 + Math.sin(phase) * 0.255, Math.sin(phase) * 0.505, 0.058);
    for (let i = 1; i < stars; i++) {
      const a = i * 2.4 + seconds * (0.32 + (i % 7) * 0.062);
      const r = 0.4 + 0.038 * (i % 7);
      const glow = 0.5 + 0.5 * Math.sin(i * 9.7 + seconds * (2.1 + (i % 4) * 0.67));
      const height = 0.094 + 0.34 * Math.sin(a * 1.24 + i * 1.91);
      sprite(
        i,
        r * Math.cos(a),
        height,
        r * Math.sin(a),
        (i % 3 === 1 ? 0.072 : 0.031) * (0.25 + 0.83 * glow),
      );
    }
    // Keep fine orbital dust near the planet. The wider trail stays in
    // world space and continues fading after the planet has disappeared.
    const tail = (path?.length || 0) - 1;
    let segments = 0;
    while (segments < 7 && segments < tail && path[tail - segments].link !== false) segments++;
    const count = segments ? wake : 0;
    for (let i = 0; i < count; i++) {
      const age = (seconds * 3.8 + i / wake) % 1;
      const sample = age * segments;
      const j = Math.floor(sample),
        t = sample - j;
      const from = path[tail - j],
        to = path[tail - j - 1];
      const a = age * 5 + i * 2.4;
      const spread = 0.17 + age * 0.19;
      sprite(
        stars + i,
        T.MathUtils.lerp(from.x, to.x, t) - origin.x + Math.sin(a) * spread,
        T.MathUtils.lerp(from.y, to.y, t) - origin.y + Math.cos(a) * spread + age * 0.17,
        T.MathUtils.lerp(from.z, to.z, t) - origin.z + Math.cos(a) * spread,
        0.079 * (1 - age),
      );
    }
    geometry.setDrawRange(0, (stars + count) * 6);
    positions.needsUpdate = true;
  }
  return { system, update, dispose: () => geometry.dispose() };
}

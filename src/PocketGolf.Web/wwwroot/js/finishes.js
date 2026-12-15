import * as T from '../lib/three/three.module.js';
import { paintPlanet } from './planet.js';

// The trail colour is independent of the paint, particularly on dark and pearlescent finishes.
export const skins = {
  classic: { label: 'Clubweiß', color: '#fffbdf', mark: '', effect: '' },
  comet: { label: 'Komet', color: '#ff9d67', mark: '☄', effect: 'glow', motif: 'meteor', trail: '#ffac50' },
  ember: { label: 'Feuerball', color: '#ff783a', mark: '', effect: 'fire', trail: '#ff6026' },
  neon: { label: 'Neon', color: '#bafb57', mark: '', effect: 'glow', motif: 'arrows', trail: '#c4ff60' },
  star: { label: 'Sternchen', color: '#fad663', mark: '★', effect: '', motif: 'sparkle', trail: '#ffdc56' },
  eightball: { label: 'Achter', color: '#373c48', mark: '8', effect: '' },
  frost: { label: 'Polareis', color: '#6be6ff', mark: '❄', effect: 'shards', trail: '#b2ffff' },
  plasma: { label: 'Plasma', color: '#d660ff', mark: 'ϟ', effect: 'bolts', trail: '#f67eff' },
  honey: { label: 'Honigwabe', color: '#ffbb23', mark: '⬡', effect: 'honey', trail: '#ffcb45' },
  koi: { label: 'Koi', color: '#ff6747', mark: '●', effect: 'petals', trail: '#ff9878' },
  cosmic: { label: 'Galaxie', color: '#665bea', mark: '✦', effect: 'stars', trail: '#a791ff' },
  pulse: { label: 'Puls', color: '#1be7c4', mark: '♫', effect: 'bars', trail: '#28eed9' },
};

const tau = Math.PI * 2;
export function paint(ctx, id) {
  function grad(...colors) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 256);
  }
  function disk(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    ctx.fill();
  }
  if (id === 'ember') {
    grad('#ff8426', '#fff484', '#ff8b21', '#fa3518');
    // Glowing seams between irregular, cooling plates of lava.
    const corner = (i, j) => [
      i * 32 + Math.sin(j * 4.3 + (i * tau * 5) / 16) * 11,
      j * 32 + Math.cos(j * 2.2 + (i * tau * 7) / 16) * 10,
    ];
    for (let i = -1; i < 17; i++)
      for (let j = -1; j <= 8; j++) {
        const a = corner(i, j),
          b = corner(i + 1, j),
          c = corner(i + 1, j + 1),
          d = corner(i, j + 1);
        const plates =
          (i + j) & 1
            ? [[a, b, c, d]]
            : [
                [a, b, d],
                [b, c, d],
              ];
        for (const plate of plates) {
          const cx = plate.reduce((n, p) => n + p[0], 0) / plate.length;
          const cy = plate.reduce((n, p) => n + p[1], 0) / plate.length;
          for (const [scale, color] of [
            [0.92, '#ff6310'],
            [0.8, '#d42c18'],
            [0.64, '#581c2b'],
          ]) {
            ctx.fillStyle = color;
            ctx.beginPath();
            for (const [x, y] of plate)
              ctx.lineTo(x * scale + (1 - scale) * cx, y * scale + (1 - scale) * cy);
            ctx.fill();
          }
        }
      }
  } else if (id === 'frost') {
    grad('#dbffff', '#51ceff', '#2f76ce');
    for (let i = 0; i < 16; i++) {
      const x = i * 32;
      ctx.fillStyle = i % 2 ? '#f3ffff88' : '#2d87c783';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 32, 0);
      ctx.lineTo(x + 12, 72 + Math.sin(i * 5) * 40);
      ctx.fill();
      ctx.fillRect(x, 208, 23, 3);
    }
  } else if (id === 'plasma') {
    grad('#2e175f', '#c837fd', '#8305bb', '#352563');
    for (let i = 0; i < 8; i++) {
      const x = i * 64;
      ctx.fillStyle = i % 2 ? '#70fff3' : '#ffebfc';
      ctx.beginPath();
      for (const [dx, y] of [
        [60, 31],
        [8, 131],
        [29, 128],
        [3, 215],
        [56, 106],
        [33, 108],
      ])
        ctx.lineTo(x + dx, y);
      ctx.fill();
    }
  } else if (id === 'honey') {
    grad('#ffdf61', '#f79804', '#a54809');
    for (let i = -1; i < 17; i++)
      for (let j = 0; j < 8; j++) {
        const x = i * 32,
          y = (j + (i & 1) * 0.5) * 37;
        ctx.fillStyle = (i + j) % 4 === 1 ? '#fff275' : '#ffbf18';
        ctx.beginPath();
        for (let k = 0; k < 6; k++)
          ctx.lineTo(x + Math.cos((k * tau) / 6) * 18.5, y + Math.sin((k * tau) / 6) * 18.5);
        ctx.fill();
      }
  } else if (id === 'koi') {
    grad('#fff7e7', '#fffef3', '#ffe8d9');
    for (const x of [128, 384]) {
      for (const [dx, dy, r] of [
        [24, 53, 38],
        [-56, 68, 34],
        [-42, 91, 28],
        [5, 144, 43],
        [14, 182, 32],
        [66, 131, 22],
      ])
        disk(x + dx, dy, r, '#ff4227');
      disk(x - 64, 162, 15, '#1b2633');
      disk(x + 23, 131, 18, '#1b2633');
      disk(x + 90, 92, 12, '#1b2633');
      disk(x + 25, 122, 7, '#fffdf8');
    }
  } else if (id === 'cosmic') {
    paintPlanet(ctx);
  } else if (id === 'pulse') {
    grad('#004146', '#08202e', '#284063');
    for (let i = 0; i < 64; i++) {
      const h = 26 + Math.sin((i * tau) / 8) * 12 + Math.cos((i * tau) / 16) * 9;
      ctx.fillStyle = i % 8 < 6 ? '#33ffd6' : '#e5ff59';
      ctx.fillRect(i * 8, 130 - h, 5, h * 2);
    }
    for (const y of [65, 189]) {
      ctx.fillStyle = '#6bfff1';
      ctx.fillRect(0, y, 512, 4);
    }
  }
}

// Colour the facets once. Unlit gradients keep the silhouettes distinct in shadow,
// and an entire set of sparks, petals or bars takes one draw per ball.
function shape(kind) {
  const positions = [],
    colors = [],
    color = new T.Color();
  function point([x, y, z, tint]) {
    positions.push(x, y, z);
    color.set(tint);
    colors.push(color.r, color.g, color.b);
  }
  function face(a, b, c, d) {
    point(a);
    point(b);
    point(c);
    if (d) {
      point(c);
      point(d);
      point(a);
    }
  }
  const white = '#fffefa';
  if (kind === 'fire') {
    let prev;
    for (const [y, lean, w, edge, core] of [
      [0, 0, 0.66, '#ff5514', '#ffeb38'],
      [0.27, 0.06, 1, '#ff6a17', '#ffffa9'],
      [0.51, -0.26, 0.64, '#ff3b0f', '#ffea3a'],
      [0.72, 0.05, 0.39, '#ff4817', '#ff8b12'],
      [1, 0.47, 0, '#ff3810', '#ff4816'],
    ]) {
      const row = [
        [lean - w, y, 0, edge],
        [lean, y, w * 0.48, core],
        [lean + w, y, 0, edge],
      ];
      if (prev) {
        face(prev[0], row[0], row[1], prev[1]);
        face(prev[1], row[1], row[2], prev[2]);
      }
      prev = row;
    }
  } else if (kind === 'bolts') {
    // Trace an angular discharge around the sphere with a bright core.
    let prev;
    for (const [a, y, w] of [
      [-0.8, 0.03, 0],
      [-0.42, 0.09, 0.019],
      [-0.13, -0.04, 0.02],
      [-0.12, 0.08, 0.019],
      [0.17, -0.065, 0.017],
      [0.44, 0.015, 0.022],
      [0.47, -0.08, 0.015],
      [0.8, 0.02, 0],
    ]) {
      const x = 0.38 * Math.sin(a),
        z = 0.38 * Math.cos(a);
      const next = [
        [x, y - w, z, '#da42ff'],
        [x, y, z + 0.004, white],
        [x, y + w, z, '#87efff'],
      ];
      if (prev) {
        face(prev[0], prev[1], next[1], next[0]);
        face(prev[1], prev[2], next[2], next[1]);
      }
      prev = next;
    }
  } else if (kind === 'bars') {
    for (let i = 0; i < 4; i++) {
      const y = i * 0.25;
      const base = i === 3 ? '#caff23' : '#05baa6',
        top = i === 3 ? '#f5ff89' : '#8efffa';
      for (let j = 0; j < 4; j++) {
        const a = (j * tau) / 4,
          b = ((j + 1) * tau) / 4;
        const x = Math.cos(a),
          z = Math.sin(a),
          u = Math.cos(b),
          v = Math.sin(b);
        face([x, y, z, base], [u, y, v, base], [u, y + 0.205, v, top], [x, y + 0.205, z, top]);
        if (i === 3) face([x, 0.955, z, top], [u, 0.955, v, top], [0, 0.955, 0, white]);
      }
    }
  } else if (kind === 'arrows') {
    // Twin speed chevrons. The tips are brighter than the swept tails.
    for (const x of [-0.65, 0.23])
      for (const side of [-1, 1]) {
        face(
          [x - 0.48, side * 0.78, 0, '#2fd55b'],
          [x + 0.06, side * 0.78, 0, '#adff4b'],
          [x + 0.83, 0, 0, white],
          [x + 0.26, 0, 0, '#caff25'],
        );
      }
  } else if (kind === 'petals') {
    const points = [
      [0, -1],
      [-0.53, -0.42],
      [-0.74, 0.33],
      [-0.54, 0.87],
      [-0.24, 1],
      [0, 0.63],
      [0.3, 0.99],
      [0.62, 0.78],
      [0.71, 0.19],
      [0.44, -0.58],
    ];
    const rim = points.map(([x, y]) => [x, y, x * x * 0.62 + y * 0.18, y < 0 ? '#fc445a' : '#fff1ec']);
    for (let i = 0; i < rim.length; i++) face([0, -0.17, 0, '#ff99ae'], rim[i], rim[(i + 1) % rim.length]);
  } else {
    const n = kind === 'sparkle' ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        b = ((i + 1) * tau) / n;
      const x = Math.sin(a),
        y = Math.cos(a),
        u = Math.sin(b),
        v = Math.cos(b);
      if (kind === 'honey') {
        const inner = '#ff990b';
        face(
          [x, y, 0, '#ffcf15'],
          [u, v, 0, '#ffe664'],
          [u * 0.64, v * 0.64, 0, white],
          [x * 0.64, y * 0.64, 0, white],
        );
        face([x * 0.64, y * 0.64, 0, inner], [u * 0.64, v * 0.64, 0, inner], [0, 0, 0.24, '#ffde47']);
      } else if (kind === 'sparkle') {
        const l = i % 2 ? 0.46 : 1,
          r = i % 2 ? 1 : 0.46;
        face([x * l, y * l, 0, '#ffbd13'], [u * r, v * r, 0, '#ffed51'], [0, 0, 0.37, white]);
      } else {
        const ice = kind === 'shards';
        const tint = ice ? (i % 2 ? '#4ed9fe' : '#94faff') : '#fff190';
        const p = [x, 0, y, tint],
          q = [u, 0, v, tint];
        face(p, q, [0, ice ? 2.45 : 1.04, 0, white]);
        face(q, p, [0, ice ? -1.35 : -4, 0, ice ? '#1e70d4' : '#ff5420']);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

const counts = {
  fire: 20,
  shards: 9,
  bolts: 3,
  bars: 18,
  honey: 7,
  petals: 10,
  arrows: 6,
  meteor: 9,
  sparkle: 8,
};
const particle = new T.Object3D();
export function flecks(style) {
  const kind = style.motif || style.effect;
  if (!counts[kind]) return;
  const mesh = new T.InstancedMesh(
    shape(kind),
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    counts[kind],
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export function animateFlecks(mesh, style, seconds, vx, vz, strength) {
  if (!mesh) return;
  mesh.visible = true;
  const kind = style.motif || style.effect;
  const motion = vx || vz ? strength : 0;
  const count = mesh.count;
  for (let i = 0; i < count; i++) {
    // Keep an evenly spaced orbit at rest. In a shot, stagger shedding the
    // particles so that a new one always appears next to the moving ball.
    const age = (seconds * 1.52 + i * 0.618) % 1;
    const wave = Math.sin(seconds * 2.7 + i * 2.4);
    const angle = (i * tau) / count + seconds * (kind === 'arrows' ? 2.55 : 0.77);
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    const fade = 1 - motion + motion * 4 * age * (1 - age);
    const drift = 0.098 * age * motion;
    let size;
    switch (kind) {
      case 'fire': {
        const flicker = Math.sin(seconds * 10 + i * 2.71) * 0.055 + wave * 0.045;
        const ember = i % 2;
        const radius = ember ? 0.31 + age * 0.065 : 0.24 + 0.04 * wave;
        const rise = ember ? age * 0.45 : 0;
        const lag = ember ? age * 0.055 : 0.004;
        particle.position.set(sin * radius - vx * lag, 0.32 + rise, cos * radius - vz * lag);
        particle.quaternion.setFromUnitVectors(up, heading.set(-vx * 0.073, 1, -vz * 0.073).normalize());
        particle.rotateY(angle);
        size = ember ? 0.024 * (1 - age) : 0.096;
        particle.scale.set(size, ember ? size * 3 : 0.394 + flicker + 0.22 * motion, size);
        break;
      }
      case 'bars': {
        const beat = 0.5 + 0.5 * Math.cos(seconds * 12.56 - i * 1.04);
        const height = 0.05 + 0.067 * (1 + wave) + 0.066 * beat + 0.056 * motion;
        particle.position.set(sin * 0.39, 0.105, cos * 0.39);
        particle.rotation.set(0, angle, 0, 'XYZ');
        particle.scale.set(0.026, height, 0.026);
        break;
      }
      case 'bolts': {
        const tilt = 0.54 * Math.sin(seconds * 2.8);
        const spark = 1 + 0.082 * Math.sin(seconds * 13 + i * 2.4);
        particle.position.set(0, 0.32, 0);
        particle.rotation.set(tilt, angle + seconds * 1.37, 0.19 * wave, 'XYZ');
        particle.scale.set(spark, 1 + 0.28 * wave + 0.33 * motion, spark);
        break;
      }
      case 'arrows':
        particle.position.set(sin * 0.4, 0.32 + 0.1 * wave, cos * 0.4);
        particle.rotation.set(0, angle, 0.15 * wave, 'YXZ');
        particle.scale.set(0.071 + 0.019 * motion, 0.071, 0.071);
        break;
      case 'shards':
        size = (i % 2 ? 0.033 : 0.047) * fade;
        particle.position.set(
          sin * 0.39 - vx * drift,
          0.235 + wave * 0.107 + age * motion * 0.39,
          cos * 0.39 - vz * drift,
        );
        particle.rotation.set(0.44 * cos, angle * 2, -0.44 * sin, 'XYZ');
        particle.scale.setScalar(size);
        break;
      case 'meteor':
        size = (0.037 + wave * 0.009) * fade;
        particle.position.set(
          sin * 0.375 - vx * drift,
          0.38 + 0.24 * wave + 0.12 * motion * age,
          cos * 0.375 - vz * drift,
        );
        particle.quaternion.setFromUnitVectors(
          up,
          heading.set(0.65 * cos + vx, 1.3, -0.65 * sin + vz).normalize(),
        );
        particle.scale.set(size, size * (1 + motion * 1.3), size);
        break;
      case 'honey':
        size = (0.066 + 0.009 * wave) * fade;
        particle.position.set(
          sin * 0.41 - vx * drift,
          0.3 + 0.163 * wave + age * motion * 0.18,
          cos * 0.41 - vz * drift,
        );
        particle.rotation.set(-0.27, angle, wave * 0.37, 'YXZ');
        particle.scale.setScalar(size);
        break;
      case 'petals': {
        const life = (seconds * 0.51 + i * 0.618) % 1;
        size = 0.074 * Math.sin(life * Math.PI);
        particle.position.set(
          sin * 0.412 - vx * life * motion * 0.112,
          0.69 - life * 0.575 + 0.065 * wave,
          cos * 0.412 - vz * life * motion * 0.112,
        );
        particle.rotation.set(0.68 * wave, angle + life * 3, seconds * 1.9 + i, 'XYZ');
        particle.scale.setScalar(size);
        break;
      }
      case 'sparkle':
        size = (0.057 + 0.026 * wave) * fade;
        particle.position.set(
          sin * 0.413 - vx * drift,
          0.39 + 0.245 * Math.cos(i * 2.34 + seconds * 0.85),
          cos * 0.413 - vz * drift,
        );
        particle.rotation.set(-0.28, angle, seconds * 1.4 + i, 'YXZ');
        particle.scale.setScalar(size);
        break;
    }
    particle.updateMatrix();
    mesh.setMatrixAt(i, particle.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

const up = new T.Vector3(0, 1, 0),
  heading = new T.Vector3();

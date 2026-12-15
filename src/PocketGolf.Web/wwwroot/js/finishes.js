import * as T from '../lib/three/three.module.js';

// The trail colour is independent of the paint, particularly on dark and pearlescent finishes.
export const skins = {
  classic: { label: 'Clubweiß', color: '#fffbdf', mark: '', effect: '' },
  comet: { label: 'Komet', color: '#ff9d67', mark: '☄', effect: 'glow' },
  ember: { label: 'Feuerball', color: '#ff783a', mark: '', effect: 'fire' },
  neon: { label: 'Neon', color: '#bafb57', mark: '', effect: 'glow' },
  star: { label: 'Sternchen', color: '#fad663', mark: '★', effect: '' },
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
  if (id === 'frost') {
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
    grad('#100f3e', '#5655d2', '#392980', '#100f3e');
    for (let i = 0; i < 125; i++) disk((i * 239) % 512, (i * 63.6) % 256, 1 + (i % 3), '#defaff');
    for (const x of [128, 384]) {
      disk(x, 126, 45, '#ef94ff');
      disk(x - 12, 112, 23, '#ffd3a6');
      ctx.strokeStyle = '#ffdc7f';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(x, 126, 75, 15, -0.4, -0.7, Math.PI + 0.7);
      ctx.stroke();
    }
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

// A single instanced draw per moving ball. No effect geometry on resting balls.
const particle = new T.Object3D();
export function flecks(style) {
  if (!style.trail) return;
  const kind = style.effect;
  const geometry =
    kind === 'honey'
      ? new T.CylinderGeometry(1, 1, 0.5, 6)
      : kind === 'petals'
        ? new T.SphereGeometry(1, 6, 4)
        : kind === 'bars'
          ? new T.BoxGeometry()
          : new T.OctahedronGeometry();
  const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial(), 8);
  mesh.frustumCulled = false;
  mesh.visible = false;
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, new T.Color(i % 3 ? style.trail : '#fffce1'));
  return mesh;
}

export function animateFlecks(mesh, style, seconds, vx, vz, strength) {
  if (!mesh) return;
  mesh.visible = strength > 0.05;
  if (!mesh.visible) return;
  const kind = style.effect;
  for (let i = 0; i < mesh.count; i++) {
    const age = (seconds * 1.65 + i / mesh.count) % 1;
    const theta = seconds * 2 + i * 2.4 + (kind === 'stars' ? 5 * age : 0);
    const radius = 0.28 + 0.32 * age;
    const size = (1 - age) * 0.08 * strength;
    const drop = kind === 'petals' ? 0.7 * Math.sin(age * Math.PI) : age * 0.65;
    particle.position.set(
      Math.sin(theta) * radius - vx * age * 0.115,
      0.32 + drop,
      Math.cos(theta) * radius - vz * age * 0.115,
    );
    particle.rotation.set(theta, 4 * age, kind === 'bars' ? 0 : theta * 0.42);
    particle.scale.set(
      size,
      size * (kind === 'bolts' || kind === 'bars' ? 3 : 1.3),
      size * (kind === 'petals' ? 0.22 : 0.86),
    );
    particle.updateMatrix();
    mesh.setMatrixAt(i, particle.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

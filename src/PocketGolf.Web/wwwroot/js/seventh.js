import * as T from '../lib/three/three.module.js';
import { sample } from './track.js';

export const cargoBottom = (r, t) => 0.08 + 2.9 * (0.5 + 0.5 * Math.sin(t * r.rate));
const pendulumAngle = (r, t) => 0.93 * Math.sin(t * r.rate);

// Models use the same centers, extents and clock as the authoritative contact surfaces.
export function seventhActor(h, r, { rig, box, beam, hoop, mesh, face, bake }) {
  const x = r.x,
    z = r.nearZ,
    y = sample(h.track, z).y;
  const group = (px, py, pz) => {
    const g = new T.Group();
    g.position.set(px, py, pz);
    rig.add(g);
    return g;
  };
  const silver = '#aab5ac',
    steel = '#3e555b',
    gold = '#ecb34b',
    ivory = '#fff1ca';
  if (r.kind === 'crane') {
    for (const side of [-1, 1]) {
      const foot = x + side * 3.9;
      for (const depth of [-1.4, 1.4]) {
        const zz = z + depth;
        box(steel, foot, 0.16, zz, 1, 0.32, 0.96);
        box(gold, foot, 3.55, zz, 0.36, 7.1, 0.38);
        for (let i = 0; i < 4; i++) box(steel, foot, 1 + i * 0.36, zz, 0.37, 0.14, 0.4);
      }
      for (let i = 0; i < 3; i++) {
        beam(gold, [foot, i * 2.15 + 0.4, z - 1.4], [foot, (i + 1) * 2.15 + 0.35, z + 1.4], 0.17);
        beam(gold, [foot, i * 2.15 + 0.4, z + 1.4], [foot, (i + 1) * 2.15 + 0.35, z - 1.4], 0.17);
      }
    }
    for (const depth of [-0.9, 0.9]) {
      box(gold, x, 7.0, z + depth, 9.5, 0.65, 0.38);
      box(steel, x, 7.35, z + depth, 9.5, 0.11, 0.44);
    }
    box('#cb763d', x + 3.1, 6.1, z, 1.55, 1.4, 1.6);
    box('#8bc5c6', x + 3.1, 6.26, z + 0.83, 1.19, 0.67, 0.06);
    const load = group(x, 0, z),
      ropes = [];
    box('#ac5640', 0, 0.825, 0, r.width, 1.65, 2.1, load);
    for (let i = 0; i <= 12; i++)
      box(
        i % 2 ? '#c16e4b' : '#9b503d',
        (i / 12 - 0.5) * (r.width - 0.18),
        0.825,
        1.08,
        0.085,
        1.45,
        0.09,
        load,
      );
    for (const side of [-1, 1]) {
      box(ivory, side * (r.width * 0.5 - 0.09), 0.83, 1.13, 0.14, 1.56, 0.075, load);
      const xx = x + side * (r.width * 0.5 - 0.35);
      hoop(steel, xx, 6.92, z, 0.27, 0.11);
      const rope = box(steel, xx, 4, z, 0.075, 1, 0.075);
      rope.userData.animated = true;
      ropes.push(rope);
    }
    return (t) => {
      const bottom = cargoBottom(r, t);
      load.position.y = bottom;
      for (const rope of ropes) {
        rope.scale.y = 6.9 - bottom - 1.65;
        rope.position.y = 6.9 - rope.scale.y / 2;
      }
    };
  }
  if (r.kind === 'ice') {
    const top = z + 3,
      bottom = r.farZ - 4;
    for (let i = 0; i < 32; i++) {
      const a = sample(h.track, top + ((bottom - top) * i) / 32),
        b = sample(h.track, top + ((bottom - top) * (i + 1)) / 32);
      const pt = (s, side) => [s.x + side * 2.45, s.y + 0.031, s.z];
      face(i % 5 ? '#b7e5ef' : '#a2d4e5', pt(a, -1), pt(a, 1), pt(b, 1), pt(b, -1));
    }
    bake(rig);
    for (const [i, o] of h.obstacles.entries()) {
      const yy = sample(h.track, o.z).y;
      const flag = group(0, 0, 0);
      box('#dfd1af', 0, 1.55, 0, 0.105, 3.1, 0.105, flag);
      box(i % 2 ? '#4774bd' : '#d94c4d', 0.37, 2.45, 0, 0.75, 0.52, 0.06, flag);
      bake(flag);
      flag.position.set(o.x, yy, o.z);
    }
    return;
  }
  if (r.kind === 'magnet') {
    const ring = hoop('#865cb1', x, y + 1, z, 1.25, 0.25);
    for (let j = 1; j <= 3; j++)
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI) / 9,
          rad = j * 1.65;
        const xx = x + rad * Math.cos(a),
          zz = z + rad * Math.sin(a);
        box(j % 2 ? '#b796de' : '#82cbd0', xx, sample(h.track, zz).y + 0.04, zz, 0.18, 0.065, 0.18);
      }
    return (t) => {
      ring.rotation.y = t * 0.85;
    };
  }
  if (r.kind === 'bank') {
    const board = group(x, y, z);
    board.rotation.y = Math.PI / 4;
    box('#3a4055', 0, 0.6, 0, 5.55, 1.2, 0.46, board);
    for (let i = -2; i <= 2; i++) {
      box(i % 2 ? '#f9767b' : '#f6d650', i, 0.61, 0.255, 0.88, 0.79, 0.055, board);
      box('#463452', i, 0.6, 0.3, 0.15, 0.55, 0.045, board).rotation.z = -0.49;
    }
    box('#f3eee1', 0, 1.24, 0, 5.65, 0.12, 0.48, board);
    bake(rig);
    return;
  }
  if (r.kind === 'wind') {
    const socks = [];
    for (const [i, zz] of [z + 1, r.farZ + 2].entries()) {
      const side = i ? 1 : -1,
        s = sample(h.track, zz),
        xx = s.x + side * (s.half + 0.7);
      box('#c99163', xx, 1.8, zz, 1.38, 3.8, 1.4);
      box('#edca98', xx, 3.82, zz, 1.75, 0.32, 1.75);
      for (const dx of [-0.53, 0.53]) box('#8d6650', xx + dx, 4.35, zz, 0.18, 0.94, 0.18);
      box('#d7a672', xx, 4.89, zz, 1.7, 0.22, 1.7);
      const sock = group(xx, 3.58, zz);
      for (let j = 0; j < 4; j++)
        mesh(
          new T.CylinderGeometry(0.28 - j * 0.04, 0.32 - j * 0.04, 0.35, 8),
          j % 2 ? ivory : '#c5684a',
          -side * (j + 0.5) * 0.34,
          0,
          0,
          sock,
        ).rotation.z = (side * Math.PI) / 2;
      socks.push(sock);
    }
    return (t) =>
      socks.forEach((s, i) => {
        s.rotation.z = (i ? 1 : -1) * (0.18 + 0.13 * Math.sin(t * r.rate));
      });
  }
  if (r.kind === 'slits') {
    for (let i = 0; i < 3; i++) {
      const zz = z - i * 5,
        xx = x - 1.3 + i * 1.35;
      const gate = group(0, 0, 0);
      box('#b99665', 0, 1.72, 0, 2.15, 0.33, 0.68, gate);
      for (const s of [-1, 1]) box('#ddc597', s * 0.91, 0.78, 0, 0.14, 1.55, 0.6, gate);
      box(gold, 0, 0.044, 0, 0.55, 0.065, 0.65, gate);
      bake(gate);
      gate.position.set(xx, 0, zz);
    }
    return;
  }
  if (r.kind === 'pendulum') {
    for (const side of [-1, 1]) {
      box('#615368', x + 3.32 * side, 2.2, z, 0.49, 4.4, 0.74);
      box('#8f7e91', x + 3.32 * side, 0.25, z, 0.85, 0.5, 1.1);
    }
    box('#827187', x, 4.18, z, 7.15, 0.46, 0.74);
    const arm = group(x, 3.83, z);
    box('#907c65', 0, -1.55, 0, 0.105, 3.1, 0.105, arm);
    mesh(new T.IcosahedronGeometry(0.85, 1), '#68547e', 0, -3.1, 0, arm);
    box('#c6e8aa', 0, -3.1, 0.81, 0.45, 0.12, 0.06, arm);
    return (t) => {
      arm.rotation.z = pendulumAngle(r, t);
    };
  }
  if (r.kind === 'whisks') {
    const rotors = [];
    for (const [xx, zz] of [
      [x - 1.6, z],
      [x + 1.6, z - 3.4],
    ]) {
      const rotor = group(xx, 0.03, zz);
      box(silver, 0, 0.42, 0, 3.9, 0.78, 0.46, rotor);
      box(steel, 0, 1.8, 0, 0.19, 2.8, 0.19, rotor);
      for (const side of [-1, 1]) {
        beam(silver, [side * 1.92, 0.52, 0], [side * 0.61, 1.48, 0.21], 0.12, rotor);
        beam(silver, [side * 0.61, 1.48, 0.21], [0, 1.6, 0], 0.12, rotor);
      }
      rotors.push(rotor);
    }
    beam('#9ab7a8', [x - 1.6, 3.35, z], [x + 1.6, 3.35, z - 3.4], 0.64);
    return (t) => {
      rotors[0].rotation.y = -1.6 * t;
      rotors[1].rotation.y = 1.25 * t;
    };
  }
}

export function paintSeventh(ctx, r, t) {
  const x = r.x,
    z = r.nearZ;
  ctx.save();
  ctx.translate(x, z);
  switch (r.kind) {
    case 'crane':
      ctx.globalAlpha = cargoBottom(r, t) > 0.62 ? 0.35 : 1;
      ctx.fillStyle = '#bd6543';
      ctx.fillRect(-r.width / 2, -1.05, r.width, 2.1);
      break;
    case 'pendulum':
      ctx.fillStyle = '#80658d';
      ctx.beginPath();
      ctx.arc(3.1 * Math.sin(pendulumAngle(r, t)), 0, 0.85, 0, 2 * Math.PI);
      ctx.fill();
      break;
    case 'bank':
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#f8b956';
      ctx.fillRect(-2.7, -0.25, 5.4, 0.5);
      break;
    case 'whisks':
      for (const [dx, dz, rate] of [
        [-1.6, 0, 1.6],
        [1.6, -3.4, -1.25],
      ]) {
        ctx.save();
        ctx.translate(dx, dz);
        ctx.rotate(rate * t);
        ctx.fillStyle = '#536b70';
        ctx.fillRect(-1.95, -0.24, 3.9, 0.48);
        ctx.restore();
      }
      break;
    case 'magnet':
      ctx.strokeStyle = '#a884c8';
      ctx.beginPath();
      ctx.arc(0, 0, 5.4, 0, 2 * Math.PI);
      ctx.stroke();
      break;
    case 'wind':
      ctx.fillStyle = '#e7c186';
      ctx.globalAlpha = 0.5;
      ctx.fillRect(-2.5, -11, 5, 13);
      break;
    case 'slits':
      ctx.fillStyle = '#e3ba69';
      for (let i = 0; i < 3; i++) ctx.fillRect(-1.5 + i * 1.35, -i * 5, 0.45, 0.6);
      break;
  }
  ctx.restore();
}

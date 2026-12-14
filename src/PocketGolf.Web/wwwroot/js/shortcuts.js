import { seventhActor, paintSeventh } from './seventh.js';
import * as T from '../lib/three/three.module.js';
import { sample } from './track.js';

export function bridgeAngle(r, t) {
  const a = Math.max(0, Math.min(1, 2 * Math.sin(t * r.rate) - 0.25));
  return 1.05 * a * a * (3 - 2 * a);
}
const pipeX = (r, u) => r.x + r.bend * Math.sin(Math.PI * u);
const mix = (a, b, t) => a + (b - a) * t;
const shipHalf = (r, u) => r.width * 0.5 * (1 - 0.76 * Math.max(0, Math.min(1, (u - 0.68) / 0.32)));

export function shortcutActor(root, h, batch) {
  const r = h.shortcut;
  if (!r) return;
  const rig = new T.Group();
  root.add(rig);
  function bake(group) {
    const combined = batch(group);
    combined.material.side = T.DoubleSide;
    group.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    group.clear();
    group.add(combined);
    return combined;
  }
  const mid = (r.nearZ + r.farZ) / 2,
    length = r.nearZ - r.farZ;
  function mesh(geo, color, x = 0, y = 0, z = 0, parent = rig) {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.72, flatShading: true, side: T.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (c, x, y, z, w, a, b, parent) => mesh(new T.BoxGeometry(w, a, b), c, x, y, z, parent);
  const hoop = (c, x, y, z, rad, w = 0.095) => mesh(new T.TorusGeometry(rad, w, 8, 32), c, x, y, z);
  function beam(c, a, b, width, parent = rig) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      v = end.clone().sub(start);
    const m = box(c, ...start.clone().lerp(end, 0.5).toArray(), width, width, v.length(), parent);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v.normalize());
    return m;
  }
  function face(color, a, b, c, d, parent = rig) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    geo.computeVertexNormals();
    return mesh(geo, color, 0, 0, 0, parent);
  }
  const yAt = (z) => sample(h.track, z).y;
  if (r.variant === 2) return seventhActor(h, r, { rig, box, beam, hoop, mesh, face, bake });
  const p = (u, x, y) => {
    const z = mix(r.nearZ, r.farZ, u);
    const rise = r.kind === 'bow' && y > 0.3 ? 1.8 * Math.max(0, Math.min(1, (r.farZ + 3.4 - z) / 3.4)) : 0;
    return [r.x + x, y + rise, z];
  };
  if (r.kind === 'ship' || r.kind === 'bow') {
    const timber = '#925735',
      varnish = '#d4a36a',
      navy = '#244657',
      ivory = '#fff1cf';
    // The full-size hull tapers from a square stern to a narrow playable bow.
    const berth = r.width + 2;
    box('#318f9b', r.x, 0.016, mid, berth, 0.035, length + 0.8);
    for (const side of [-1, 1]) {
      const x = r.x + side * (berth / 2 + 0.24);
      box('#96734e', x, 0.04, mid, 0.48, 0.08, length + 0.8);
      for (let j = 0; j < 4; j++) {
        const z = mix(r.nearZ - 0.5, r.farZ + 0.6, j / 3);
        box('#d4c387', x, 0.1, z, 0.54, 0.11, 0.14);
        box('#acdcd0', r.x + side * (r.width * 0.5 + 0.5), 0.05, z, 0.12, 0.02, 0.57);
      }
    }
    const boards = Math.ceil(length / 0.55);
    for (let i = 0; i < boards; i++) {
      const a = i / boards,
        b = (i + 1) / boards,
        wa = shipHalf(r, a),
        wb = shipHalf(r, b);
      face(i % 2 ? varnish : '#bf905a', p(a, -wa, r.y), p(a, wa, r.y), p(b, wb, r.y), p(b, -wb, r.y));
      for (const side of [-1, 1]) {
        const gun = (u, w, y) => p(u, side * w, y);
        face('#e8d4a3', gun(a, wa, r.y), gun(b, wb, r.y), gun(b, wb, r.y - 0.22), gun(a, wa, r.y - 0.22));
        face(
          navy,
          gun(a, wa, r.y - 0.22),
          gun(b, wb, r.y - 0.22),
          gun(b, wb * 0.52, 0.24),
          gun(a, wa * 0.52, 0.24),
        );
        if (i % 3 === 0)
          mesh(
            new T.SphereGeometry(0.12, 8, 6),
            '#edbf78',
            r.x + side * (wa - 0.12),
            r.y + 0.1,
            mix(r.nearZ, r.farZ, a),
          );
      }
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const u = 0.1 + j * 0.115,
          z = mix(r.nearZ, r.farZ, u);
        const port = hoop('#e2bd77', r.x + side * (shipHalf(r, u) * 0.905), r.y - 0.6, z, 0.15, 0.046);
        port.rotation.y = Math.PI / 2;
      }
    }
    for (const u of [0, 1]) {
      const w = shipHalf(r, u);
      face(navy, p(u, -w, r.y - 0.02), p(u, w, r.y - 0.02), p(u, w * 0.52, 0.24), p(u, -w * 0.52, 0.24));
    }
    // Looking through a sail should not also fade the deck under the ball.
    const sail = new T.Group();
    const mastX = r.x + r.width * 0.5,
      mastZ = r.kind === 'bow' ? r.nearZ - 0.5 : mid;
    beam(timber, [mastX, r.y, mastZ], [mastX, r.y + 5.9, mastZ], 0.18, sail);
    beam(timber, [r.x - r.width * 0.57, r.y + 5.3, mastZ], [mastX + 0.35, r.y + 5.3, mastZ], 0.15, sail);
    for (let i = 0; i < 5; i++) {
      const a = r.x - r.width * 0.55 + i * r.width * 0.22,
        b = a + r.width * 0.22;
      face(
        i % 2 ? '#b65042' : ivory,
        [a, r.y + 5.16, mastZ],
        [b, r.y + 5.16, mastZ],
        [b, r.y + 2.55, mastZ + 0.46],
        [a, r.y + 2.55, mastZ + 0.46],
        sail,
      );
    }
    if (r.kind === 'bow') {
      for (const u of [0.8, 0.88, 0.96]) {
        const left = p(u, -0.28, r.y + 0.035),
          right = p(u, 0.28, r.y + 0.035),
          tip = p(u + 0.035, 0, r.y + 0.035);
        beam(ivory, left, tip, 0.095);
        beam(ivory, right, tip, 0.095);
      }
    }
    bake(rig);
    bake(sail);
    rig.add(sail);
    return;
  }
  if (r.kind === 'drawbridge') {
    const pivot = new T.Group();
    rig.add(pivot);

    const n = Math.ceil(length / 0.55);
    for (let i = 0; i < n; i++)
      box(
        i % 2 ? '#936647' : '#ad805b',
        0,
        -0.115,
        ((i + 0.5) * length) / n,
        r.width,
        0.23,
        length / n - 0.022,
        pivot,
      );
    const chains = [];
    for (const sign of [-1, 1]) {
      const x = r.x + sign * (r.width * 0.5 + 0.35);
      box('#767581', x, r.y + 1.4, r.farZ, 1, 4.6, 1.3);
      box('#a2a3a8', x, r.y + 3.76, r.farZ, 1.2, 0.35, 1.5);
      for (const dz of [-0.49, 0.49]) box('#9294a1', x, r.y + 4.12, r.farZ + dz, 1.12, 0.54, 0.4);
      const wheel = hoop('#ab8859', x, r.y + 3.45, r.farZ, 0.45, 0.12);
      wheel.rotation.y = Math.PI / 2;
      box('#434751', sign * (r.width * 0.5 - 0.13), -0.04, length * 0.5, 0.14, 0.12, length, pivot);
      const chain = box('#42434a', x, 0, 0, 0.13, 0.13, 1);
      chain.userData.animated = true;
      chains.push({ chain, x });
    }
    const leaf = bake(pivot);
    pivot.position.set(r.x, r.y, r.farZ);
    leaf.material.transparent = true;
    return (t, player) => {
      const a = bridgeAngle(r, t);
      const below =
        player &&
        Math.abs(player.x - r.x) < r.width / 2 + 0.5 &&
        player.z >= r.farZ &&
        player.z <= r.farZ + length * Math.cos(a) &&
        player.y < r.y + (player.z - r.farZ) * Math.tan(a) - 0.45;
      leaf.material.opacity = below ? 0.28 : 1;
      leaf.material.depthWrite = !below;
      pivot.rotation.x = -a;
      for (const { chain, x } of chains) {
        const top = new T.Vector3(x, r.y + 3.65, r.farZ);
        const tip = new T.Vector3(x, r.y + length * Math.sin(a), r.farZ + length * Math.cos(a));
        const v = tip.clone().sub(top);
        chain.position.copy(top).lerp(tip, 0.5);
        chain.scale.z = v.length();
        chain.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v.normalize());
      }
    };
  }
  if (r.kind === 'drain') {
    // A cutaway along the upper side reveals the travelling ball in the siphon.
    const center = (u) => {
      const wave = Math.sin(Math.PI * u),
        z = mix(r.nearZ, r.farZ, u);
      return new T.Vector3(pipeX(r, u), yAt(z) + 0.31 + 2.45 * wave * wave, z);
    };
    const vertices = [],
      ids = [];
    for (let i = 0; i <= 36; i++) {
      const u = i / 36,
        c = center(u),
        dir = center(Math.min(1, u + 0.001))
          .sub(center(Math.max(0, u - 0.001)))
          .normalize();
      const right = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize();
      const up = new T.Vector3().crossVectors(right, dir);
      for (let j = 0; j <= 16; j++) {
        const angle = (0.26 + (j / 16) * 1.48) * Math.PI;
        vertices.push(
          ...c
            .clone()
            .addScaledVector(right, Math.sin(angle) * 0.92)
            .addScaledVector(up, Math.cos(angle) * 0.92)
            .toArray(),
        );
        if (i && j) {
          let k = i * 17 + j;
          ids.push(k - 18, k - 1, k, k - 18, k, k - 17);
        }
      }
      if (i % 6 === 0) {
        const collar = hoop('#567d79', c.x, c.y, c.z, 0.99, 0.09);
        collar.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), dir);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(ids);
    geo.computeVertexNormals();
    mesh(geo, '#9cc9bc');
    for (const u of [0, 1]) {
      const c = center(u);
      hoop('#d9e8d8', c.x, c.y, c.z, 0.93, 0.14);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        mesh(
          new T.CylinderGeometry(0.085, 0.085, 0.12, 6),
          '#546c6c',
          c.x + 0.98 * Math.cos(a),
          c.y + 0.98 * Math.sin(a),
          c.z + (u === 0 ? 0.12 : -0.12),
        ).rotation.x = Math.PI / 2;
      }
    }
    bake(rig);
    return;
  }
  if (r.kind === 'ski') {
    for (let i = 0; i < 5; i++) {
      const z = mix(r.nearZ, r.farZ, i / 4);
      for (const sign of [-1, 1]) {
        const x = r.x + sign * (1.55 + i * 0.24),
          y = yAt(z);
        box(i % 2 ? '#446eb0' : '#d24d46', x, y + 0.77, z, 0.1, 1.55, 0.1);
        box('#f3fcff', x + sign * 0.24, y + 1.36, z, 0.54, 0.35, 0.06);
      }
      if (i > 2) box('#acdce8', r.x, yAt(z) + 0.025, z, 3.8, 0.05, 0.22);
    }
    bake(rig);
    return;
  }
  if (r.kind === 'ring') {
    for (const u of [0, 0.48, 1]) {
      const z = mix(r.nearZ, r.farZ, u),
        rad = u === 0 ? 1.45 : 1.75;
      const y = u === 0 ? r.y : r.y + 0.7 * Math.sin(Math.PI * u);
      hoop('#485b81', r.x, y, z, rad, 0.19);
      hoop('#72ffe0', r.x, y, z + 0.13, rad, 0.065);
    }
    bake(rig);
    return;
  }
  if (r.kind === 'plunger') {
    const pad = '#f4bf4d';
    box(pad, r.x, 0.05, r.nearZ, 1.5, 0.1, 1.65);
    for (let i = 0; i < 4; i++) {
      const z = r.nearZ - i * 0.4;
      for (const sign of [-1, 1]) box('#c94253', r.x + sign * 0.86, 0.31, z, 0.24, 0.63, 0.24);
    }
    for (let i = 0; i < 5; i++)
      for (const sign of [-1, 1]) {
        const z = mix(r.nearZ - 1.6, r.farZ, i / 5);
        beam(pad, [r.x + sign * 0.48, yAt(z) + 0.07, z + 0.38], [r.x, yAt(z) + 0.07, z - 0.16], 0.11);
      }
    const piston = box('#eb574b', r.x, 0.2, r.nearZ + 0.72, 1.25, 0.4, 0.27);
    piston.userData.animated = true;
    return (t) => {
      piston.position.z = r.nearZ + 0.72 + 0.25 * Math.sin(t * 5);
    };
  }
  if (r.kind === 'sand') {
    for (const [z, color] of [
      [r.nearZ, '#ca9659'],
      [r.farZ, '#67c8b7'],
    ]) {
      mesh(new T.CylinderGeometry(1.12, 1.12, 0.06, 28), color, r.x, yAt(z) + 0.035, z);
      for (let i = 0; i < 3; i++)
        hoop(i % 2 ? '#a16d47' : '#edd09a', r.x, yAt(z) + 0.075, z, 0.48 + i * 0.34, 0.065).rotation.x =
          Math.PI / 2;
    }
    const bead = mesh(new T.SphereGeometry(0.16, 8, 6), '#f8e2ab');
    return (t) => {
      bead.position.set(r.x + 0.77 * Math.cos(t * 2.7), 0.16, r.nearZ + 0.77 * Math.sin(t * 2.7));
    };
  }
  if (r.kind === 'phase') {
    const arch = hoop('#916dc3', r.x, 1.12, r.nearZ, 1.35, 0.17);
    for (const sign of [-1, 1]) {
      box('#625773', r.x + sign * 1.3, 0.77, r.nearZ, 0.45, 1.55, 0.46);
      for (let i = 0; i < 5; i++) {
        const z = mix(r.nearZ, r.farZ, i / 5);
        box('#a0ead1', r.x + sign * 0.95, yAt(z) + 0.034, z, 0.17, 0.07, 0.45);
      }
    }
    return (t) => {
      arch.material.emissive.setHex(0x5d338d);
      arch.material.emissiveIntensity = 0.65 + 0.35 * Math.sin(2 * t);
    };
  }
}

export function paintShortcut(ctx, r, time) {
  if (r.variant === 2) return paintSeventh(ctx, r, time);
  ctx.save();
  const colors = {
    ship: '#9e704d',
    bow: '#bb8352',
    drain: '#75a79c',
    drawbridge: '#ae8059',
    ski: '#c5eafb',
    ring: '#78e6d5',
    plunger: '#e7b747',
    sand: '#c79360',
    phase: '#a48ac9',
  };
  ctx.strokeStyle = colors[r.kind];
  ctx.fillStyle = colors[r.kind];
  ctx.lineWidth = 0.25;
  if (r.kind === 'ship' || r.kind === 'bow') {
    ctx.beginPath();
    for (const [i, side] of [
      [0, -1],
      [0.68, -1],
      [1, -1],
      [1, 1],
      [0.68, 1],
      [0, 1],
    ])
      ctx.lineTo(r.x + shipHalf(r, i) * side, mix(r.nearZ, r.farZ, i));
    ctx.closePath();
    ctx.fill();
  } else if (r.kind === 'drawbridge') {
    ctx.fillRect(r.x - r.width / 2, r.farZ, r.width, (r.nearZ - r.farZ) * Math.cos(bridgeAngle(r, time)));
  } else {
    ctx.setLineDash([0.46, 0.34]);
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      ctx.lineTo(
        r.kind === 'drain' ? pipeX(r, u) : r.x + (r.kind === 'sand' ? r.bend * Math.sin(Math.PI * u) : 0),
        mix(r.nearZ, r.farZ, u),
      );
    }
    ctx.stroke();
    ctx.setLineDash([]);
    for (const z of [r.nearZ, r.farZ]) {
      ctx.beginPath();
      ctx.arc(r.kind === 'drain' && z === r.farZ ? pipeX(r, 1) : r.x, z, 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

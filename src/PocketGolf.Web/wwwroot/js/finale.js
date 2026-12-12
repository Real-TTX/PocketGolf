import * as T from '../lib/three/three.module.js';
import { hazardPose, sample } from './track.js';

const finishes = {
  tide: ['#f68c61', '#493357'],
  avalanche: ['#a7f3ff', '#335882'],
  orbit: ['#81ffde', '#59517c'],
  bumper: ['#f74a72', '#ffdd71'],
  vortex: ['#ffe093', '#b76f48'],
  clock: ['#dbab61', '#505363'],
  portal: ['#d498ff', '#5b3e80'],
  toaster: ['#ff7848', '#777f85'],
};

// Each centerpiece has one timing function fed by the room clock.
export function finaleActor(root, h) {
  const f = h.finale;
  if (!f) return;
  const [light, dark] = finishes[f.kind];
  const rig = new T.Group();
  rig.position.set(f.x, sample(h.track, f.z).y, f.z);
  root.add(rig);
  const piece = (geo, color, x, y, z, parent = rig) => {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.58, flatShading: true }));
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const box = (color, x, y, z, w, a, b, parent) => piece(new T.BoxGeometry(w, a, b), color, x, y, z, parent);
  const sphere = (color, x, y, z, w, a, b, parent) => {
    const m = piece(new T.SphereGeometry(1, 14, 9), color, x, y, z, parent);
    m.scale.set(w, a, b);
    return m;
  };
  const hoop = (color, x, y, z, r, thickness, parent) =>
    piece(new T.TorusGeometry(r, thickness, 8, 36), color, x, y, z, parent);
  const pivot = new T.Group();
  rig.add(pivot);
  const radius = f.radius;
  // Studs follow the real floor over the full activation area, even on an incline.
  for (let i = 0; i < 20; i++) {
    const a = (2 * Math.PI * i) / 20,
      x = Math.cos(a) * radius,
      z = Math.sin(a) * radius;
    const stud = box(
      i % 2 ? light : dark,
      x,
      sample(h.track, f.z + z).y - rig.position.y + 0.04,
      z,
      0.42,
      0.085,
      0.14,
    );
    stud.rotation.y = Math.PI / 2 - a;
  }
  switch (f.kind) {
    case 'tide': {
      // The kraken leans over the rail, and its arms indicate the incoming surge.
      const side = Math.sign(f.x);
      pivot.position.x = side * 5.7;
      sphere(dark, 0, 1.9, 0, 1.55, 1.85, 1.35, pivot);
      for (const sign of [-1, 1]) {
        sphere('#fff1d1', sign * 0.54, 2.1, 1.13, 0.37, 0.45, 0.25, pivot);
        sphere('#263542', sign * 0.54, 2.09, 1.37, 0.15, 0.23, 0.09, pivot);
      }
      for (let arm = 0; arm < 6; arm++) {
        const a = (arm * Math.PI) / 3;
        for (let k = 0; k < 5; k++) {
          const r = 1 + k * 0.39,
            y = 0.8 + Math.sin(k * 1.35) * 0.48;
          sphere(
            k % 2 ? dark : light,
            Math.cos(a + k * 0.2) * r,
            y,
            Math.sin(a + k * 0.2) * r,
            0.47 - k * 0.052,
            0.4 - k * 0.04,
            0.45 - k * 0.045,
            pivot,
          );
        }
      }
      return (t) => {
        pivot.rotation.z = 0.14 * Math.sin(t * 1.6);
      };
    }
    case 'avalanche':
      for (let i = 0; i < 6; i++) {
        const x = (i % 2 ? 1 : -1) * (2.6 + i * 0.24);
        const stake = box(i % 2 ? '#d95851' : '#4279af', x, 1.1, i * 0.37, 0.12, 2.25, 0.12);
        box('#fff6de', x + 0.27, 1.8, stake.position.z, 0.63, 0.36, 0.07);
      }
      pivot.position.x = Math.sign(f.x) * 5.85;
      for (let i = 0; i < 5; i++)
        sphere(
          i % 2 ? '#c5deeb' : '#f8fffa',
          (i % 2) * 0.75,
          0.3 + (i % 3) * 0.51,
          i * 0.85 - 2,
          0.94,
          0.85,
          0.96,
          pivot,
        );
      return (t) => {
        pivot.position.z = Math.sin(t * 1.15) * 1.6;
        pivot.rotation.x = 0.18 * Math.sin(t * 1.15);
      };
    case 'orbit':
      hoop(dark, 0, 2.65, 0, 2.65, 0.23);
      hoop(light, 0, 2.65, 0, 2.45, 0.075);
      pivot.position.y = 2.65;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        sphere(light, 2.65 * Math.cos(a), 2.65 * Math.sin(a), 0, 0.28, 0.28, 0.28, pivot);
      }
      return (t) => {
        pivot.rotation.z = t * 0.84;
      };
    case 'bumper':
      piece(new T.CylinderGeometry(1.7, 1.97, 0.46, 24), dark, 0, 0.24, 0);
      piece(new T.CylinderGeometry(2.07, 1.65, 0.41, 24), light, 0, 0.62, 0, pivot);
      sphere('#ffefd1', 0, 0.82, 0, 1.63, 0.32, 1.63, pivot);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        sphere(light, 1.03 * Math.cos(a), 1.08, 1.03 * Math.sin(a), 0.16, 0.09, 0.16, pivot);
      }
      return (t) => {
        pivot.rotation.y = t * 1.5;
      };
    case 'vortex':
      for (let i = 0; i < 19; i++) {
        const a = i * 0.74,
          r = 0.45 + i * 0.073;
        sphere(
          i % 3 ? light : dark,
          r * Math.cos(a),
          0.25 + i * 0.12,
          r * Math.sin(a),
          0.18 + i * 0.008,
          0.09,
          0.17,
          pivot,
        );
      }
      return (t) => {
        pivot.rotation.y = -t * 1.9;
      };
    case 'clock': {
      // A second independent portcullis and a working clock face.
      for (const sign of [-1, 1]) box(dark, sign * 2.35, 2.1, 0, 0.43, 4.2, 0.7);
      box(dark, 0, 4.1, 0, 5.25, 0.57, 0.85);
      hoop(light, 0, 4.36, 0.5, 0.81, 0.12);
      const hand = box(light, 0, 4.36, 0.55, 0.09, 1.2, 0.08);
      for (let i = -3; i <= 3; i++) box(light, i * 0.64, 0.55, 0, 0.2, 1.1, 0.38, pivot);
      for (const y of [0.22, 0.85]) box(dark, 0, y, 0, 4.2, 0.18, 0.43, pivot);
      return (t) => {
        pivot.position.y = hazardPose({ kind: 'gate', speed: 1.85, reach: f.radius, x: 0 }, t).bottom;
        hand.rotation.z = -t * 1.85;
      };
    }
    case 'portal': {
      hoop(dark, 0, 1.7, 0, 1.8, 0.22);
      const rim = hoop(light, 0, 1.7, 0, 1.66, 0.08);
      const exit = hoop(
        '#8af8b9',
        f.exit.x - f.x,
        sample(h.track, f.exit.z).y - rig.position.y + 1.55,
        f.exit.z - f.z,
        1.5,
        0.15,
      );
      for (let i = 0; i < 6; i++)
        sphere(
          light,
          Math.cos((i * Math.PI) / 3) * 1.78,
          1.7 + Math.sin((i * Math.PI) / 3) * 1.78,
          0,
          0.18,
          0.18,
          0.18,
        );
      return (t) => {
        rim.scale.setScalar(1 + 0.045 * Math.sin(t * 3));
        exit.scale.setScalar(1 - 0.04 * Math.sin(t * 3));
      };
    }
    case 'toaster':
      for (const side of [-1, 1]) {
        box(dark, side * 1.8, 0.45, 0, 0.48, 0.9, 3.8);
        box('#c9dfdb', side * 1.8, 0.93, 0, 0.5, 0.13, 3.86);
        box(light, side * 1.5, 0.63, 0, 0.08, 0.19, 3.3);
      }
      pivot.position.set(Math.sign(f.x) * 5.5, 0, 0);
      box('#87a9a5', 0, 1.05, 0, 3.75, 2.1, 2.2, pivot);
      const toast = box('#d99b59', 0, 2.5, 0, 2.65, 1.9, 0.42, pivot);
      box('#784a35', 0, 2.13, 0, 2.95, 0.12, 0.65, pivot);
      return (t) => {
        toast.position.y = 2.1 + 1.45 * Math.pow(Math.max(0, Math.sin(t * 2.2)), 3);
      };
  }
}

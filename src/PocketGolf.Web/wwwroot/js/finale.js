import * as T from '../lib/three/three.module.js';
import { hazardPose, sample } from './track.js';

const finishes = {
  kraken: ['#f68c61', '#493357'],
  avalanche: ['#a7f3ff', '#335882'],
  orbit: ['#81ffde', '#59517c'],
  bumper: ['#f74a72', '#ffdd71'],
  vortex: ['#ffe093', '#b76f48'],
  clock: ['#dbab61', '#505363'],
  portal: ['#d498ff', '#5b3e80'],
  toaster: ['#ff7848', '#777f85'],
  jackpot: ['#ffda45', '#672366'],
  accelerator: ['#66fff0', '#29305c'],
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
    case 'jackpot': {
      // The moving gold pointer is also the firing direction on the server.
      for (const sign of [-1, 1]) {
        const x = sign * (radius + .5);
        box(dark, x, 1.83, 0, .66, 3.66, .72);
        box('#ee2183', x, 1.86, .37, .44, 3.42, .08);
        for (let i = 0; i < 7; i++) sphere(light, x, .42 + i * .47, .44, .12, .12, .1);
      }
      box(dark, 0, 4, 0, radius * 2 + 1.95, 1.25, .79);
      for (let i = -1; i <= 1; i++) {
        const x = i * 1.33;
        box('#fcf3d9', x, 4, .45, 1.12, 1.06, .17);
        box('#ca1161', x, 4.31, .55, .66, .18, .07);
        box('#ca1161', x + .08, 3.96, .55, .2, .8, .07).rotation.z = -.45;
      }
      hoop(light, 0, .07, 0, radius * .84, .065).rotation.x = -Math.PI / 2;
      box(light, 0, .14, -.31, .21, .08, 1.86, pivot);
      for (const sign of [-1, 1])
        box(light, sign * .32, .14, -1.02, .19, .08, 1.09, pivot).rotation.y = sign * .74;
      return (t) => { pivot.rotation.y = -.5 * Math.sin(2 * t); };
    }
    case 'accelerator': {
      pivot.position.y = radius;
      for (let i = 0; i < 3; i++)
        hoop(i === 1 ? light : dark, 0, radius, .54 - i * .54, radius, i === 1 ? .29 : .21);
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const d = radius + .27;
        const vane = box(i % 2 ? light : '#ff824b', Math.sin(a) * d, Math.cos(a) * d, 0, .4, .48, 1.57, pivot);
        vane.rotation.z = -a;
      }
      // The exit deck is a physical landing point. Three strips mark the approach.
      const y = sample(h.track, f.exit.z).y - rig.position.y;
      for (const side of [-1, 1])
        for (let j = 0; j < 3; j++)
          box(light, f.exit.x - f.x + side * 2.3, y + .05, f.exit.z - f.z - j * 2, .24, .085, 1.32);
      return (t) => { pivot.rotation.z = t * 1.7; };
    }
    case 'kraken':
      return kraken(pivot, piece);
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
      hand.userData.animated = true;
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
    case 'toaster': {
      const tomato = '#f64931',
        chrome = '#d3e0e0',
        ink = '#392637',
        cream = '#fff0c1';
      const coils = [];
      for (const side of [-1, 1]) {
        box(ink, side * 1.78, 0.41, 0, 0.45, 0.82, 3.8);
        box(tomato, side * 1.78, 0.84, 0, 0.53, 0.15, 3.88);
        box(chrome, side * 1.78, 0.94, 0, 0.54, 0.07, 3.91);
        for (let i = 0; i < 5; i++) {
          const coil = box(light, side * 1.54, 0.46, i * 0.71 - 1.42, 0.09, 0.16, 0.51);
          coil.material.emissive.set('#ff5c0b');
          coils.push(coil);
        }
      }
      pivot.position.set(Math.sign(f.x) * 7.6, 0, 0);
      // A chopping board lifts the feet from the counter to the level of the spring.
      box('#a45533', 0, -0.55, 0, 4.85, 0.78, 3.18, pivot);
      box('#e69c56', 0, -0.08, 0, 4.97, 0.16, 3.26, pivot);
      // A bevel on both ends keeps highlights continuous around the enamel and crusts.
      function molded(shape, depth, bevel, color, y, z, parent = pivot) {
        const part = piece(
          new T.ExtrudeGeometry(shape, {
            depth,
            bevelSegments: 4,
            bevelThickness: bevel,
            bevelSize: bevel,
            curveSegments: 8,
          }),
          color,
          0,
          y,
          z - depth / 2,
          parent,
        );
        part.material.flatShading = false;
        part.material.roughness = 0.3;
        return part;
      }
      const shell = new T.Shape();
      shell.moveTo(-1.77, 0.44);
      shell.lineTo(-1.77, 1.52);
      shell.quadraticCurveTo(-1.77, 2.2, -1.05, 2.2);
      shell.lineTo(1.05, 2.2);
      shell.quadraticCurveTo(1.77, 2.2, 1.77, 1.52);
      shell.lineTo(1.77, 0.44);
      shell.closePath();
      molded(shell, 1.68, 0.22, tomato, 0, 0);
      for (const side of [-1, 1]) {
        sphere(ink, side * 1.35, 0.17, 0, 0.27, 0.2, 1.08, pivot);
        sphere(chrome, side * 1.35, 0.27, 0, 0.28, 0.08, 1.02, pivot);
      }
      box(chrome, 0, 0.44, 0, 3.7, 0.1, 2.15, pivot);
      box(ink, 0, 2.42, 0, 2.81, 0.06, 1.54, pivot);
      for (const z of [-0.78, 0, 0.78]) box(chrome, 0, 2.46, z, 2.91, 0.068, 0.071, pivot);
      sphere(chrome, 0, 1.49, 1.065, 0.81, 0.41, 0.09, pivot);
      sphere(cream, 0, 1.49, 1.1, 0.71, 0.31, 0.08, pivot);
      for (const x of [-0.24, 0.24]) sphere(ink, x, 1.53, 1.18, 0.065, 0.09, 0.033, pivot);
      piece(new T.TorusGeometry(0.098, 0.027, 6, 12, Math.PI), ink, 0, 1.45, 1.185, pivot).rotation.z =
        Math.PI;
      sphere(chrome, 1.24, 0.91, 1.08, 0.29, 0.29, 0.105, pivot);
      sphere(ink, 1.24, 0.91, 1.16, 0.22, 0.22, 0.143, pivot);
      box(cream, 1.24, 1, 1.29, 0.04, 0.16, 0.04, pivot).rotation.z = -0.22;
      box(ink, 2, 1.26, 0, 0.05, 1.3, 0.16, pivot);
      const lever = sphere(chrome, 2.15, 1.31, 0, 0.38, 0.12, 0.38, pivot);
      lever.userData.animated = true;
      const bread = new T.Shape();
      bread.moveTo(-1, -0.82);
      bread.lineTo(-1, 0.35);
      bread.bezierCurveTo(-1.73, 1.15, -0.31, 1.32, 0, 1.12);
      bread.bezierCurveTo(0.31, 1.32, 1.73, 1.15, 1, 0.35);
      bread.lineTo(1, -0.82);
      bread.closePath();
      const slices = [-0.39, 0.39].map((z) => {
        const slice = new T.Group();
        pivot.add(slice);
        slice.position.z = z;
        molded(bread, 0.21, 0.076, '#bd5e24', 0, 0, slice);
        const center = molded(bread, 0.28, 0.042, '#ffd185', 0.015, 0, slice);
        center.scale.set(0.9, 0.89, 1.08);
        for (const [x, y, r] of [
          [-0.62, 0.8, 0.087],
          [0.62, -0.1, 0.096],
          [0.42, 0.72, 0.066],
          [-0.34, 0.4, 0.055],
          [-0.68, -0.1, 0.067],
        ])
          sphere('#eaaa58', x, y, 0.193, r, r * 0.79, 0.01, slice);
        return slice;
      });
      return (t) => {
        const beat = t * 2.2;
        slices.forEach((slice, i) => {
          const height = Math.pow(Math.max(0, Math.sin(beat - i * 0.4)), 3);
          slice.position.y = 2 + height * (2.5 - i * 0.76);
          slice.rotation.z = (i ? -0.15 : 0.24) * height;
        });
        lever.position.y = 0.79 + 0.89 * Math.max(0, Math.sin(beat));
        for (const coil of coils) coil.material.emissiveIntensity = 1.1 + 0.6 * Math.cos(beat);
      };
    }
  }
}

// The head fits the server's 3.75-unit clearance. The low arms frame the landing.
function kraken(pivot, piece) {
  const plum = '#854bb4',
    coral = '#ff876a',
    navy = '#27324e',
    pearl = '#fff6df';
  const head = new T.Group();
  pivot.add(head);
  function oval(parent, color, x, y, z, w, h, d) {
    const m = piece(new T.SphereGeometry(1, 24, 16), color, x, y, z, parent);
    m.material.flatShading = false;
    m.material.roughness = 0.42;
    m.scale.set(w, h, d);
    return m;
  }
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const arm = new T.Group();
    arm.rotation.y = (i * Math.PI) / 4 + 0.2;
    pivot.add(arm);
    const bend = new T.Group();
    bend.position.set(0, 0.61, 0.8);
    arm.add(bend);
    // A curled tip and taper along the spine keep the silhouettes connected at every angle.
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.18, 0),
      new T.Vector3(0.13, -0.09, 0.46),
      new T.Vector3(0.24, -0.26, 0.98),
      new T.Vector3(0.02, -0.26, 1.56),
      new T.Vector3(-0.32, -0.02, 1.74),
      new T.Vector3(-0.48, 0.29, 1.57),
      new T.Vector3(-0.43, 0.34, 1.31),
    ]);
    const tube = new T.TubeGeometry(curve, 24, 1, 10, false);
    const positions = tube.attributes.position;
    const edge = new T.Vector3();
    const colors = [];
    for (let row = 0; row <= 24; row++) {
      const u = row / 24,
        spine = curve.getPointAt(u);
      for (let j = 0; j <= 10; j++) {
        const index = row * 11 + j;
        edge.fromBufferAttribute(positions, index).sub(spine);
        const color = new T.Color(edge.y < -0.31 ? coral : plum);
        colors.push(color.r, color.g, color.b);
        edge.multiplyScalar(0.442 - 0.36 * u).add(spine);
        positions.setXYZ(index, edge.x, edge.y, edge.z);
      }
    }
    tube.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    tube.computeVertexNormals();
    const skin = piece(tube, '#ffffff', 0, 0, 0, bend);
    skin.material.vertexColors = true;
    skin.material.flatShading = false;
    const tip = curve.getPointAt(1);
    oval(bend, plum, tip.x, tip.y, tip.z, 0.084, 0.085, 0.085);
    for (const t of [0.18, 0.31, 0.44]) {
      const pt = curve.getPointAt(t);
      const spot = oval(bend, '#b771cd', pt.x, pt.y + 0.424 - 0.36 * t, pt.z, 0.08, 0.031, 0.111);
      spot.rotation.y = -0.22;
    }
    arms.push(bend);
  }
  oval(head, plum, 0, 1.96, 0, 1.54, 1.61, 1.44);
  oval(head, '#e17fa7', 0, 1.31, 0.53, 1.15, 0.84, 0.96);
  const eyes = [];
  for (const sign of [-1, 1]) {
    const eye = new T.Group();
    head.add(eye);
    eye.position.set(sign * 0.57, 2.1, 1.29);
    oval(eye, '#592e79', 0, 0, -0.045, 0.486, 0.566, 0.22);
    oval(eye, pearl, 0, 0, 0.013, 0.45, 0.51, 0.245);
    oval(eye, navy, -sign * 0.04, 0.009, 0.221, 0.245, 0.31, 0.121);
    oval(eye, '#ffffff', -0.098, 0.158, 0.326, 0.081, 0.099, 0.042);
    oval(eye, '#b7fff8', 0.063, -0.112, 0.331, 0.033, 0.031, 0.022);
    eyes.push(eye);
    oval(head, '#ff8792', sign * 0.97, 1.61, 1.055, 0.208, 0.083, 0.073).rotation.y = sign * 0.59;
    for (let k = 0; k < 3; k++) {
      const angle = 0.76 + 0.23 * k;
      const mark = oval(
        head,
        '#be7dce',
        sign * 1.41 * Math.sin(angle),
        2.52 + 0.08 * (k % 2),
        1.33 * Math.cos(angle),
        0.081,
        0.109,
        0.072,
      );
      mark.rotation.y = sign * angle;
    }
  }
  const grin = new T.QuadraticBezierCurve3(
    new T.Vector3(-0.22, 1.6, 1.456),
    new T.Vector3(0, 1.34, 1.56),
    new T.Vector3(0.22, 1.6, 1.456),
  );
  piece(new T.TubeGeometry(grin, 14, 0.034, 8, false), navy, 0, 0, 0, head);
  const cap = new T.Group();
  cap.position.set(-0.42, 3.32, 0);
  cap.rotation.z = 0.24;
  head.add(cap);
  oval(cap, navy, 0, 0.02, 0.3, 0.875, 0.097, 0.87);
  oval(cap, pearl, 0, 0.14, 0, 0.795, 0.315, 0.79);
  piece(new T.CylinderGeometry(0.76, 0.77, 0.13, 32), navy, 0, 0.087, 0, cap);
  const badge = piece(new T.TorusGeometry(0.117, 0.031, 7, 18), '#fada72', 0, 0.22, 0.77, cap);
  badge.rotation.x = -0.14;
  return (time) => {
    const wave = time * 1.45;
    head.position.y = 0.054 * Math.sin(wave);
    head.rotation.z = 0.056 * Math.sin(wave + 0.5);
    head.rotation.y = 0.14 + 0.25 * Math.sin(time * 0.7);
    head.rotation.x = -0.085;
    const blink = Math.abs(((time + 1.1) % 4.7) - 2.2);
    for (const eye of eyes) eye.scale.y = 0.06 + 0.94 * T.MathUtils.smoothstep(blink, 0.014, 0.134);
    arms.forEach((arm, i) => {
      arm.rotation.x = -0.11 - 0.12 * Math.sin(wave + i * 2);
      arm.rotation.y = 0.12 * Math.sin(wave + i);
    });
  };
}

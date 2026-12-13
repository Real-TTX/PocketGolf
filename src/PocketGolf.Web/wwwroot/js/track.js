import * as T from '../lib/three/three.module.js';

export function sample(track, z) {
  const sections = track.sections;
  let i = 1;
  while (i < sections.length - 1 && z < sections[i].z) i++;
  const a = sections[i - 1],
    b = sections[i],
    t = Math.max(0, Math.min(1, (z - a.z) / (b.z - a.z)));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, half: a.half + (b.half - a.half) * t, z };
}

// Build every floor, skirt and rail from the same section endpoints the server collides with.
export function ribbon(g, h, p, kit) {
  const { block, shape, round } = kit,
    tr = h.track,
    sections = tr.sections;
  function beam(a, b, color, width, height = width) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      mid = from.clone().lerp(to, 0.5);
    const m = block(g, color, mid.x, mid.y, mid.z, width, height, from.distanceTo(to));
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), to.sub(from).normalize());
    return m;
  }
  function quad(a, b, c, d, color) {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [...a, ...b, ...c, ...a, ...c, ...d, ...c, ...b, ...a, ...d, ...c, ...a],
        3,
      ),
    );
    geo.computeVertexNormals();
    shape(g, geo, color, 0, 0, 0, 1, 1, 1);
  }
  const point = (s, side, dy = 0) => [s.x + side * s.half, s.y + dy, s.z];
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i],
      bridge = tr.span.kind === 'bridge' && i === tr.span.last,
      tunnel = tr.span.kind === 'tunnel' && i === tr.span.last;
    const steps = Math.max(2, Math.ceil((a.z - b.z) / (bridge ? 0.53 : 1.55)));
    for (let n = 0; n < steps; n++) {
      const s = sample(tr, a.z + ((b.z - a.z) * n) / steps),
        e = sample(tr, a.z + ((b.z - a.z) * (n + 1)) / steps);
      quad(
        point(s, -1),
        point(s, 1),
        point(e, 1),
        point(e, -1),
        bridge ? (n % 2 ? '#b18d61' : '#c8a378') : n % 2 ? p.grass : p.stripe,
      );
      for (const side of [-1, 1]) {
        const bottom = bridge ? 0.38 : s.y + 0.93,
          endBottom = bridge ? 0.38 : e.y + 0.93;
        quad(point(s, side), point(e, side), point(e, side, -endBottom), point(s, side, -bottom), p.edge);
        if (bridge) {
          if (n % 2 === 0) {
            const x = s.x + side * s.half;
            block(g, p.edge, x, s.y + 0.49, s.z, 0.17, 1.05, 0.17);
          }
          beam(point(s, side, 0.94), point(e, side, 0.94), '#dbbd85', 0.09);
        }
      }
    }
    for (const side of [-1, 1]) beam(point(a, side, 0.18), point(b, side, 0.18), p.rail, 0.21, 0.38);
    if (bridge) {
      for (const side of [-1, 1]) {
        for (const s of [a, b]) {
          let x = s.x + side * (s.half - 0.27);
          block(g, p.edge, x, (s.y - 0.98) / 2, s.z, 0.55, s.y + 0.98, 0.6);
        }
        beam(point(a, side, -0.22), point(b, side, -1.65), p.edge, 0.18);
        beam(point(b, side, -0.22), point(a, side, -1.65), p.edge, 0.18);
      }
    }
    if (tunnel) {
      for (const side of [-1, 1]) {
        quad(point(a, side), point(a, side, 2.52), point(b, side, 2.52), point(b, side), p.edge);
        beam(point(a, side, 1.52), point(b, side, 1.52), '#ffdf95', 0.12);
      }
      for (let j = 0; j <= 4; j++) {
        const s = sample(tr, a.z + ((b.z - a.z) * j) / 4);
        for (const side of [-1, 1]) block(g, p.rail, s.x + side * s.half, s.y + 1.15, s.z, 0.32, 2.3, 0.28);
        beam(point(s, -1, 2.13), point(s, 1, 2.13), p.rail, 0.24, 0.25);
      }
    }
  }
  for (const s of [sections[0], sections.at(-1)]) {
    beam(point(s, -1, 0.18), point(s, 1, 0.18), p.rail, 0.21, 0.38);
    quad(point(s, -1), point(s, 1), point(s, 1, -s.y - 0.93), point(s, -1, -s.y - 0.93), p.edge);
  }
  if (h.tricks?.length) return;
  const lie = tr.lie,
    colors = { sand: '#efce86', moss: '#447957', boost: '#75d2b5', dust: '#a89aa8', ice: '#a6e6f4' };
  const mark = (x, z) => [x, sample(tr, z).y + 0.024, z];
  for (let i = 0; i < 8; i++) {
    const z = lie.z + lie.depth * (i / 8 - 0.5),
      end = z + lie.depth / 8;
    quad(
      mark(lie.x - lie.width / 2, z),
      mark(lie.x + lie.width / 2, z),
      mark(lie.x + lie.width / 2, end),
      mark(lie.x - lie.width / 2, end),
      colors[lie.kind],
    );
    if (i % 3 === 0)
      for (const side of [-1, 1])
        beam(mark(lie.x, z), mark(lie.x + side * lie.width * 0.29, end), '#f8eab9', 0.055);
  }
}

export function hazardPose(m, time) {
  const phase = time * m.speed;
  return {
    x: m.x + (m.kind === 'slide' ? Math.sin(phase) * m.reach : 0),
    angle: m.kind === 'spin' ? phase : m.kind === 'swing' ? Math.sin(phase) * 1.12 : 0,
    bottom: m.kind === 'gate' ? (1 + Math.sin(phase)) * 1.15 : 0,
    half: m.kind === 'slide' ? 0.65 : m.reach,
  };
}

export function movingKit(root, h, p, theme) {
  const tr = h.track,
    m = tr.mover,
    pivot = new T.Group();
  root.add(pivot);
  pivot.visible = m.kind !== 'none';
  const piece = (parent, geometry, color, x, y, z) => {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true }),
    );
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const half = hazardPose(m, 0).half,
    height = m.kind === 'gate' ? 1.1 : 0.88;
  let roller;
  if (m.kind === 'none') {
    // The tunnel roof below still follows the camera on trick holes.
  } else if (theme === 'kitchen' && m.kind === 'slide') {
    roller = piece(pivot, new T.CylinderGeometry(0.33, 0.33, 1.28, 16), '#ca945f', 0, 0.35, 0);
    roller.rotation.z = Math.PI / 2;
    for (const side of [-1, 1])
      piece(pivot, new T.CylinderGeometry(0.12, 0.12, 0.27, 12), '#925739', side * 0.73, 0.35, 0).rotation.z =
        Math.PI / 2;
    piece(roller, new T.BoxGeometry(0.04, 1.23, 0.12), '#98673e', 0.31, 0, 0);
  } else if (theme === 'harbor' && m.kind === 'slide') {
    for (const side of [-1, 1]) {
      piece(pivot, new T.CylinderGeometry(0.19, 0.28, 0.7, 12), '#b94443', side * 0.48, 0.44, 0);
      piece(pivot, new T.CylinderGeometry(0.22, 0.24, 0.17, 12), '#fff2cd', side * 0.48, 0.48, 0);
      piece(pivot, new T.SphereGeometry(0.12, 12, 8), '#f8ce79', side * 0.48, 0.89, 0);
    }
    piece(pivot, new T.BoxGeometry(1.25, 0.25, 0.38), p.edge, 0, 0.19, 0);
  } else if (theme === 'castle' && m.kind === 'gate') {
    for (let i = -3; i <= 3; i++) {
      piece(pivot, new T.BoxGeometry(0.135, 0.9, 0.32), '#755c48', i * half * 0.3, 0.63, 0);
      piece(pivot, new T.ConeGeometry(0.15, 0.26, 4), '#584f52', i * half * 0.3, 0.15, 0).rotation.z =
        Math.PI;
    }
    for (const y of [0.42, 0.91]) piece(pivot, new T.BoxGeometry(half * 2, 0.14, 0.42), '#595258', 0, y, 0);
  } else {
    piece(pivot, new T.BoxGeometry(half * 2, height, 0.48), p.accent, 0, height / 2, 0);
    for (const side of [-1, 1])
      piece(pivot, new T.CylinderGeometry(0.24, 0.24, height, 12), p.rail, side * half, height / 2, 0);
    for (let k = -2; k <= 2; k++)
      piece(pivot, new T.BoxGeometry(0.13, height * 0.79, 0.5), '#fff2cd', k * half * 0.33, height / 2, 0);
  }
  const y = sample(tr, m.z).y;
  if (m.kind === 'gate')
    for (const side of [-1, 1])
      piece(root, new T.BoxGeometry(0.3, 3.8, 0.4), p.edge, m.x + side * (half + 0.36), y + 1.9, m.z);
  let roof;
  if (tr.span.kind === 'tunnel') {
    const a = tr.sections[tr.span.first],
      b = tr.sections[tr.span.last],
      geo = new T.BufferGeometry();
    const vertices = [
      a.x - a.half,
      a.y + 2.32,
      a.z,
      a.x + a.half,
      a.y + 2.32,
      a.z,
      b.x + b.half,
      b.y + 2.32,
      b.z,
      b.x - b.half,
      b.y + 2.32,
      b.z,
    ];
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    roof = piece(root, geo, p.edge, 0, 0, 0);
    roof.material.side = T.DoubleSide;
  }
  return (time, subjectZ) => {
    const pose = hazardPose(m, time);
    pivot.position.set(pose.x, y + pose.bottom, m.z);
    pivot.rotation.y = -pose.angle;
    if (roller) roller.rotation.x = (pose.x - m.x) / 0.33;
    if (roof) {
      const a = tr.sections[tr.span.first],
        b = tr.sections[tr.span.last];
      roof.visible = !(
        (subjectZ < b.z + 12 && subjectZ > b.z - 8) ||
        (subjectZ <= a.z + 5 && subjectZ >= b.z)
      );
    }
  };
}

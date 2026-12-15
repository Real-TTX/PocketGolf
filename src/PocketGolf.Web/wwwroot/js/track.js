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

// The lip follows the green, including the uphill finishes. The shaft stays vertical.
export function cupPlacement(h) {
  const { x, z } = h.cup;
  const y = sample(h.track, z).y;
  const slope = (sample(h.track, z + 0.1).y - sample(h.track, z - 0.1).y) / 0.2;
  return { x, y, z, slope, radius: h.cupRadius };
}

// Follow each bend with a mitred profile. The inner face stays on the server's collision line.
function edging(sections, p, quad, block, occluder) {
  const rim = [
    ...sections.map((s) => new T.Vector3(s.x + s.half, s.y, s.z)),
    ...[...sections].reverse().map((s) => new T.Vector3(s.x - s.half, s.y, s.z)),
  ];
  const normals = rim.map((v, i) => {
    const next = rim[(i + 1) % rim.length];
    return new T.Vector3(v.z - next.z, 0, next.x - v.x).normalize();
  });
  const miters = normals.map((v, i) => {
    const bisector = v
      .clone()
      .add(normals[(i + normals.length - 1) % normals.length])
      .normalize();
    return bisector.multiplyScalar(1 / Math.max(0.45, v.dot(bisector)));
  });
  // Recessed plinth, replaceable cushion, brass reveal, bevel and cap.
  const profile = [
    [0, -0.045],
    [0, 0.068],
    [0.008, 0.095],
    [0.008, 0.252],
    [0.002, 0.269],
    [0.002, 0.308],
    [0.046, 0.354],
    [0.24, 0.354],
    [0.28, 0.315],
    [0.28, -0.04],
  ];
  const lacquer = new T.Color(p.rail).lerp(new T.Color(p.edge), 0.46).getHex();
  const shade = new T.Color(p.edge).multiplyScalar(0.53).getHex();
  const glint = new T.Color(p.rail).lerp(new T.Color('#fff6de'), 0.46).getHex();
  const colors = [shade, p.edge, lacquer, shade, p.rail, glint, p.rail, lacquer, p.edge];
  const rings = rim.map((v, i) =>
    profile.map(([offset, y]) => {
      const point = v.clone().addScaledVector(miters[i], offset);
      return [point.x, point.y + y, point.z];
    }),
  );
  for (let i = 0; i < rim.length; i++) {
    const rail = occluder(),
      start = rings[i],
      end = rings[(i + 1) % rim.length];
    for (let k = 0; k < colors.length; k++) quad(rail, start[k], start[k + 1], end[k + 1], end[k], colors[k]);
    const a = rim[i],
      b = rim[(i + 1) % rim.length];
    const count = Math.max(1, Math.round(a.distanceTo(b) / 3.4));
    for (let j = 0; j < count; j++) {
      const point = a
        .clone()
        .lerp(b, (j + 0.5) / count)
        .addScaledVector(normals[i], 0.14);
      const strap = block(rail, p.edge, point.x, point.y + 0.343, point.z, 0.253, 0.046, 0.2);
      strap.rotation.y = Math.atan2(-normals[i].z, normals[i].x);
      block(rail, glint, point.x, point.y + 0.371, point.z, 0.075, 0.016, 0.075, strap.rotation.y);
    }
  }
}

// Build every floor, skirt and rail from the same section endpoints the server collides with.
export function ribbon(g, h, p, kit) {
  const { block, shape, group, round, occluders } = kit,
    tr = h.track,
    sections = tr.sections;
  // Keep the parts of each obstruction consecutive when the course is baked.
  // Floors, skirts and supporting beams remain opaque behind them.
  function occluder() {
    const owner = group(g, 0, 0, 0);
    occluders.push(owner);
    return owner;
  }
  function beam(parent, a, b, color, width, height = width) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      mid = from.clone().lerp(to, 0.5);
    const m = block(parent, color, mid.x, mid.y, mid.z, width, height, from.distanceTo(to));
    m.quaternion ??= new T.Quaternion();
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), to.sub(from).normalize());
    return m;
  }
  // Store every ribbon face in one geometry, including the reverse winding
  // used on tunnel walls. Each source span retains its color and fade owner.
  const faces = new T.BufferGeometry();
  const quads = [];
  function quad(parent, a, b, c, d, color, surface) {
    const part = shape(parent, faces, color, 0, 0, 0, 1, 1, 1);
    part.firstVertex = quads.length * 12;
    part.vertexCount = 12;
    quads.push({ points: [a, b, c, d], surface });
  }
  function finish() {
    const positions = new T.BufferAttribute(new Float32Array(36 * quads.length), 3);
    const surfaces = new T.BufferAttribute(new Float32Array(36 * quads.length), 3);
    const corners = [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0];
    let index = 0;
    for (const { points, surface } of quads) {
      for (const corner of corners) {
        const [x, y, z] = points[corner];
        positions.setXYZ(index, x, y, z);
        // Keep both distances to the rails so the shader follows every bend.
        if (surface) {
          const width = corner < 2 ? surface[1] : surface[2];
          const left = corner === 0 || corner === 3;
          surfaces.setXYZ(index, surface[0], left ? 0 : width, left ? width : 0);
        }
        index++;
      }
    }
    faces.setAttribute('position', positions);
    faces.setAttribute('surface', surfaces);
    faces.computeVertexNormals();
  }
  edging(sections, p, quad, block, occluder);
  const point = (s, side, dy = 0) => [s.x + side * s.half, s.y + dy, s.z];
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i],
      bridge = tr.span.kind === 'bridge' && i === tr.span.last,
      tunnel = tr.span.kind === 'tunnel' && i === tr.span.last;
    const handrails = bridge ? [occluder(), occluder()] : null;
    const steps = Math.max(2, Math.ceil((a.z - b.z) / (bridge ? 0.53 : 1.55)));
    for (let n = 0; n < steps; n++) {
      const s = sample(tr, a.z + ((b.z - a.z) * n) / steps),
        e = sample(tr, a.z + ((b.z - a.z) * (n + 1)) / steps);
      quad(
        g,
        point(s, -1),
        point(s, 1),
        point(e, 1),
        point(e, -1),
        bridge ? (n % 2 ? '#a9794d' : '#bb895b') : p.grass,
        [bridge ? 2 : 1, s.half * 2, e.half * 2],
      );
      if (bridge) {
        // These inlays are part of the floor, never foreground obstructions.
        const seam = (side, dz) => [s.x + side * s.half, s.y + 0.012, s.z + dz];
        quad(g, seam(-1, 0.015), seam(1, 0.015), seam(1, -0.015), seam(-1, -0.015), '#624135', [-1, 0, 0]);
        for (const side of [-1, 1]) {
          const pin = sample(tr, (s.z + e.z) / 2);
          shape(
            g,
            round,
            '#514842',
            pin.x + side * (pin.half - 0.27),
            pin.y + 0.009,
            pin.z,
            0.045,
            0.02,
            0.045,
          );
        }
      }
      for (const side of [-1, 1]) {
        const bottom = bridge ? 0.38 : s.y + 0.93,
          endBottom = bridge ? 0.38 : e.y + 0.93;
        quad(g, point(s, side), point(e, side), point(e, side, -endBottom), point(s, side, -bottom), p.edge);
        if (bridge) {
          const handrail = handrails[side < 0 ? 0 : 1];
          if (n % 2 === 0) {
            const x = s.x + side * s.half;
            block(handrail, p.edge, x, s.y + 0.49, s.z, 0.17, 1.05, 0.17);
          }
          beam(handrail, point(s, side, 0.94), point(e, side, 0.94), '#dbbd85', 0.09);
        }
      }
    }
    if (bridge) {
      for (const side of [-1, 1]) {
        for (const s of [a, b]) {
          let x = s.x + side * (s.half - 0.27);
          block(g, p.edge, x, (s.y - 0.98) / 2, s.z, 0.55, s.y + 0.98, 0.6);
        }
        beam(g, point(a, side, -0.22), point(b, side, -1.65), p.edge, 0.18);
        beam(g, point(b, side, -0.22), point(a, side, -1.65), p.edge, 0.18);
      }
    }
    if (tunnel) {
      const frames = Array.from({ length: 5 }, (_, j) => sample(tr, a.z + ((b.z - a.z) * j) / 4));
      for (const side of [-1, 1]) {
        const wall = occluder();
        quad(wall, point(a, side), point(a, side, 2.52), point(b, side, 2.52), point(b, side), p.edge);
        beam(wall, point(a, side, 1.52), point(b, side, 1.52), '#ffdf95', 0.12);
        for (const s of frames) block(wall, p.rail, s.x + side * s.half, s.y + 1.15, s.z, 0.32, 2.3, 0.28);
      }
      for (const s of frames)
        occluders.push(beam(g, point(s, -1, 2.13), point(s, 1, 2.13), p.rail, 0.24, 0.25));
    }
  }
  for (const s of [sections[0], sections.at(-1)]) {
    quad(g, point(s, -1), point(s, 1), point(s, 1, -s.y - 0.93), point(s, -1, -s.y - 0.93), p.edge);
  }
  if (h.tricks?.length || !tr.lie.width) return finish();
  const lie = tr.lie,
    colors = { sand: '#efce86', moss: '#447957', boost: '#75d2b5', dust: '#a89aa8', ice: '#a6e6f4' };
  const mark = (x, z) => [x, sample(tr, z).y + 0.024, z];
  for (let i = 0; i < 8; i++) {
    const z = lie.z + lie.depth * (i / 8 - 0.5),
      end = z + lie.depth / 8;
    quad(
      g,
      mark(lie.x - lie.width / 2, z),
      mark(lie.x + lie.width / 2, z),
      mark(lie.x + lie.width / 2, end),
      mark(lie.x - lie.width / 2, end),
      colors[lie.kind],
    );
    if (i % 3 === 0)
      for (const side of [-1, 1])
        beam(g, mark(lie.x, z), mark(lie.x + side * lie.width * 0.29, end), '#f8eab9', 0.055);
  }
  finish();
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
    m = tr.mover;
  if (m.kind === 'none' && tr.span.kind !== 'tunnel') return () => {};
  const pivot = new T.Group();
  if (m.kind !== 'none') root.add(pivot);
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
  if (theme === 'kitchen' && m.kind === 'slide') {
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
  } else if (m.kind !== 'none') {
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
    const roof = piece(root, geo, p.edge, 0, 0, 0);
    roof.material.side = T.DoubleSide;
  }
  return (time) => {
    if (m.kind !== 'none') {
      const pose = hazardPose(m, time);
      pivot.position.set(pose.x, y + pose.bottom, m.z);
      pivot.rotation.y = -pose.angle;
      if (roller) roller.rotation.x = (pose.x - m.x) / 0.33;
    }
  };
}

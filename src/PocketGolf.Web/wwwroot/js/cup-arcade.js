import * as T from '../lib/three/three.module.js';

const tau = Math.PI * 2;
const { sin, cos } = Math;
const { smoothstep } = T.MathUtils;
const dummy = new T.Object3D(),
  facing = new T.Quaternion(),
  inverse = new T.Quaternion();
const offset = new T.Vector3();
const tint = new T.Color();

// Bake each ornament into a single set of triangles with painted facets.
function painted(shape, paint) {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const p = geometry.attributes.position;
  const color = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  for (let i = 0; i < p.count; i++) {
    tint.set(typeof paint === 'function' ? paint(p.getX(i), p.getY(i), p.getZ(i)) : paint);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', color);
  return geometry;
}

function combine(...parts) {
  const geometry = new T.BufferGeometry();
  for (const key of ['position', 'color']) {
    const data = [];
    for (const part of parts) data.push(...part.attributes[key].array);
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3));
  }
  return geometry;
}

function cut(points, depth, bevel) {
  const outline = new T.Shape();
  outline.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) outline.lineTo(points[i][0], points[i][1]);
  outline.closePath();
  return new T.ExtrudeGeometry(outline, {
    depth,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  }).translate(0, 0, -depth / 2);
}

function batch(group, geometry, count) {
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    count,
  );
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}

function place(mesh, i, x, y, z, width, height, depth, angle, billboard = false) {
  dummy.position.set(x, y, z);
  dummy.scale.set(width, height, depth);
  dummy.rotation.set(0, billboard ? 0 : angle, billboard ? angle : 0);
  if (billboard) dummy.quaternion.premultiply(facing);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function starShape(count, inner) {
  const path = [];
  for (let j = 0; j < count * 2; j++) {
    const a = (j * Math.PI) / count;
    const r = j % 2 ? inner : 1;
    path.push([sin(a) * r, cos(a) * r]);
  }
  return path;
}

function prize(eight) {
  if (!eight) {
    const points = starShape(5, 0.506);
    const rim = painted(cut(points, 0.19, 0.092), (x, y, z) => (z > 0.1 ? 0xfffcab : 0xeb7416));
    const face = painted(cut(points, 0.025, 0.016), (x, y) =>
      y - x * 0.5 > 0.18 ? 0xfff76a : y > -0.55 ? 0xffbf14 : 0xf58a0e,
    );
    return combine(rim, face.translate(0, 0, 0.196));
  }
  // The number and its white inset ride the same sphere and turn with it.
  const ball = painted(new T.SphereGeometry(1, 32, 24), (x, y, z) =>
    z < 0.28 ? 0x556689 : y - x * 0.35 > 0.25 ? 0x202442 : 0x090b1a,
  );
  const inset = painted(new T.SphereGeometry(0.55, 24, 16).scale(1, 1, 0.42), 0xfff7dc).translate(
    0,
    0,
    0.837,
  );
  const top = painted(new T.TorusGeometry(0.14, 0.057, 6, 24), 0x11142a).translate(0, 0.15, 1.065);
  const bottom = painted(new T.TorusGeometry(0.168, 0.059, 6, 24), 0x11142a).translate(0, -0.135, 1.065);
  const shine = painted(new T.SphereGeometry(0.13, 10, 8), 0xd9fbff)
    .scale(1.48, 0.61, 0.57)
    .rotateZ(0.67)
    .translate(-0.49, 0.55, 0.68);
  return combine(ball, inset, top, bottom, shine);
}

function trophy(group, eight) {
  const center = batch(group, prize(eight), 1);
  const glint = painted(cut(starShape(4, 0.26), 0.03, 0.01), (x, y) => (y > 0 ? 0xffffff : 0xffdf63));
  const spark = batch(group, glint, 13);
  const balls =
    eight &&
    batch(
      group,
      painted(new T.SphereGeometry(1, 14, 10), (x, y) =>
        y - x * 0.3 > 0.34 ? 0xffffff : y < -0.4 ? 0x867eb2 : 0xe7e6f4,
      ),
      7,
    );
  if (balls) {
    [0xffce2f, 0x4583ff, 0xff343e, 0xb557ff, 0xff8a15, 0x18dfac, 0xe0316a].forEach((color, i) =>
      balls.setColorAt(i, tint.set(color)),
    );
  }
  return (t, size) => {
    const rise = 1 - (1 - smoothstep(t, 0, 0.52)) ** 2;
    const h = 0.08 + 1.12 * rise - 0.91 * smoothstep(t, 0.62, 1);
    const scale = size * (eight ? 0.442 : 0.54) * (1 + 0.1 * sin(15 * t - 3));
    place(center, 0, 0, h, 0, scale, scale, scale, (1 - rise) * -2.85 + 0.16 * sin(t * 12), true);
    const distance = (0.25 + 0.87 * smoothstep(t, 0, 0.71)) * size;
    if (balls)
      for (let i = 0; i < balls.count; i++) {
        const a = (tau * i) / balls.count + t * 1.83;
        const s = 0.122 * size;
        const y = 0.12 + (0.49 + 0.046 * i) * 4 * t * (1 - t);
        place(balls, i, sin(a) * distance, y, cos(a) * distance, s, s, s, 0, true);
      }
    for (let i = 0; i < spark.count; i++) {
      const a = i * 2.4 + t * 2.71;
      const r = size * (0.716 + (i % 5) * 0.089);
      const s = size * (0.079 + 0.048 * cos(t * 21 + i * 3));
      // Orbit around the silhouette in the viewer's plane to keep the 8 clear.
      offset.set(r * sin(a), r * cos(a) * 0.82, r * 0.16 * sin(i * 3 + t * 4)).applyQuaternion(facing);
      place(spark, i, offset.x, h + offset.y, offset.z, s, s * 1.34, s, t * 1.6 + i * 0.4, true);
    }
  };
}

function rhythm(group) {
  const segments = [];
  for (let i = 0; i < 6; i++)
    segments.push(
      painted(new T.BoxGeometry(1, 0.135, 1), i === 5 ? 0xe6ff61 : i < 2 ? 0x1183ac : 0x1afed0).translate(
        0,
        i / 6 + 0.072,
        0,
      ),
    );
  const bars = batch(group, combine(...segments), 30);
  const beam = painted(
    cut(
      [
        [-0.22, -0.27],
        [-0.22, 0.355],
        [0.44, 0.5],
        [0.44, -0.16],
        [0.35, -0.16],
        [0.35, 0.26],
        [-0.13, 0.15],
        [-0.13, -0.27],
      ],
      0.066,
      0.02,
    ),
    (x, y, z) => (z > 0.04 ? 0x80fff2 : 0x184879),
  );
  const dot = painted(new T.SphereGeometry(0.184, 14, 9), (x, y) => (y > 0 ? 0xd4ff66 : 0x48ffd9))
    .scale(1.17, 0.79, 0.55)
    .rotateZ(0.28);
  const notes = batch(
    group,
    combine(beam, dot.clone().translate(-0.32, -0.3, 0), dot.translate(0.24, -0.19, 0)),
    3,
  );
  return (t, size) => {
    for (let i = 0; i < bars.count; i++) {
      const a = (i * tau) / bars.count;
      const amplitude = 0.14 + 0.33 * (1 + sin(a * 4 + t * 19)) + 0.18 * (1 + cos(a * 7 - t * 24));
      place(bars, i, 0.745 * sin(a), 0.032, 0.745 * cos(a), 0.107 * size, amplitude * size, 0.118 * size, a);
    }
    for (let i = 0; i < notes.count; i++) {
      const a = t * 4 + (i * tau) / 3;
      const s = size * (i === 0 ? 0.57 : 0.36);
      const y = size * (i === 0 ? 1.47 : 1.03 + 0.18 * cos(13 * t + i));
      const r = i === 0 ? 0.09 : 0.79;
      place(notes, i, sin(a) * r, y, cos(a) * r, s, s, s, 0.21 * sin(a * 4), true);
    }
  };
}

function racing(group) {
  const rings = batch(group, painted(new T.TorusGeometry(1, 0.022, 5, 64).rotateX(Math.PI / 2), 0x91ff61), 3);
  const arrow = painted(
    cut(
      [
        [-0.5, -0.28],
        [0, 0.04],
        [0.5, -0.28],
        [0.5, -0.04],
        [0, 0.28],
        [-0.5, -0.04],
      ],
      0.04,
      0.025,
    ),
    (x, y, z) => (Math.abs(z) > 0.032 ? (y > 0 ? 0xecff6c : 0xaaff29) : 0x12c673),
  );
  const arrows = batch(group, combine(arrow, arrow.clone().translate(0, 0.39, 0)), 10);
  return (t, size) => {
    for (let i = 0; i < rings.count; i++) {
      const age = (t * 1.92 + i / 3) % 1;
      const r = size * (0.41 + 0.9 * age);
      place(rings, i, 0, 0.045 + age * 0.08, 0, r, Math.sin(age * Math.PI) * size, r, 0);
    }
    for (let i = 0; i < arrows.count; i++) {
      const age = (t * 1.55 + (i % 2) * 0.5) % 1;
      const a = (tau * i) / arrows.count + t * 1.54;
      const radius = 0.46 + age * 0.44;
      const s = 0.51 * size * Math.sin(Math.PI * age);
      place(arrows, i, radius * sin(a), 0.11 + 1.57 * age, radius * cos(a), s, s, s, 0, true);
    }
  };
}

// Parabolic flights sampled backwards for a continuous curved tail, independent
// of the render frame rate. Each meteor has a hot core and a translucent wake.
function shower(group) {
  const heads = batch(
    group,
    painted(new T.IcosahedronGeometry(1, 1), (x, y) => (y > 0 ? 0xfffcdc : 0xffaf3d)),
    16,
  );
  const count = heads.count,
    steps = 11;
  const indices = [],
    colors = [];
  for (let i = 0; i < count; i++)
    for (let j = 0; j <= steps; j++) {
      const f = j / steps;
      for (let k = 0; k < 5; k++) {
        const n = colors.length / 4;
        colors.push(
          1,
          (k === 2 ? 0.86 : 0.24) * (1 - f),
          k === 2 ? 0.21 : 0.015,
          k === 0 || k === 4 ? 0 : 1 - f,
        );
        if (j && k) indices.push(n - 6, n - 5, n, n - 6, n, n - 1);
      }
    }
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array((colors.length / 4) * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setIndex(indices);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('position', position);
  const trails = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  trails.frustumCulled = false;
  group.add(trails);
  return (t, size) => {
    let n = 0;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4;
      const peak = 0.76 + 0.142 * (i % 8);
      const reach = 0.72 + 0.095 * (i % 7);
      const age = Math.max(0, (t - (i % 4) * 0.041) * (1.02 + 0.063 * (i % 3)));
      const s = size * (0.051 + (i % 4) * 0.017) * smoothstep(age, 0, 0.13);
      for (let j = 0; j <= steps; j++) {
        const f = j / steps;
        const u = Math.max(0, age - 0.31 * f);
        const a = angle + u * 0.45;
        const x = reach * u * sin(a),
          z = reach * u * cos(a),
          y = peak * 4 * u * (1 - u);
        if (!j) place(heads, i, x, y, z, s, s, s, angle);
        const w = s * (1 - f);
        for (let k = 0; k < 5; k++) {
          const dx = k - 2;
          const offset = w * dx * (Math.abs(dx) === 2 ? 0.91 : 0.43);
          position.setXYZ(n++, x + cos(a) * offset, y, z - sin(a) * offset);
        }
      }
    }
    position.needsUpdate = true;
    trails.material.opacity = size;
  };
}

export function arcadeFinish(id) {
  const group = new T.Group();
  const draw =
    id === 'comet'
      ? shower(group)
      : id === 'pulse'
        ? rhythm(group)
        : id === 'neon'
          ? racing(group)
          : trophy(group, id === 'eightball');
  group.userData.animate = (t, camera) => {
    const size = smoothstep(t, 0, 0.26) * (1 - smoothstep(t, 0.64, 1));
    if (camera) facing.copy(inverse.copy(group.quaternion).invert()).multiply(camera.quaternion);
    else facing.identity();
    draw(t, size);
    for (let i = 0; i < group.children.length; i++) {
      const mesh = group.children[i];
      mesh.visible = size > 0.001;
      if (mesh.isInstancedMesh) mesh.instanceMatrix.needsUpdate = true;
    }
  };
  group.userData.animate(0);
  return group;
}

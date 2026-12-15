import * as T from '../lib/three/three.module.js';

// Position, size and flight time are cosmetic. The server still determines
// the launch velocity, collision and score.
const impacts = {
  classic: [10, 190, '#d7ff70', '#ffffed'],
  tidal: [30, 385, '#159ce8', '#e3ffff'],
  inferno: [54, 435, '#ff430b', '#fffca1'],
  glacier: [25, 260, '#5395ff', '#e6ffff'],
  blossom: [24, 490, '#ff589a', '#fff4f3'],
  volt: [18, 245, '#77d305', '#fdffc5'],
  eclipse: [29, 390, '#9434ff', '#ffe8ff'],
};

function debris(id, tail, tip) {
  const positions = [],
    colors = [];
  const color = new T.Color();
  const vertex = ([x, y, z, tint]) => {
    positions.push(x, y, z);
    color.set(tint);
    colors.push(color.r, color.g, color.b);
  };
  function face(a, b, c) {
    vertex(a);
    vertex(b);
    vertex(c);
  }
  if (id === 'volt') {
    const bolt = [
      [-0.8, -1],
      [0.11, 0.13],
      [-0.38, 0.08],
      [0.61, 1],
      [0.04, 0.29],
      [0.51, 0.32],
    ];
    const p = bolt.map(([x, y], i) => [x, y, 0, i < 2 ? tail : tip]);
    face(p[0], p[1], p[5]);
    face(p[2], p[1], p[4]);
    face(p[1], p[4], p[5]);
    face(p[2], p[3], p[4]);
  } else if (id === 'blossom') {
    const edge = [
      [0, -1],
      [0.61, -0.36],
      [0.82, 0.42],
      [0.43, 1],
      [0, 0.72],
      [-0.4, 1],
      [-0.8, 0.42],
      [-0.63, -0.26],
    ];
    const rim = edge.map(([x, y]) => [x, y, x * x * 0.67, y < 0 ? tail : tip]);
    for (let i = 0; i < rim.length; i++) face([0, 0, 0, '#ffb1b8'], rim[i], rim[(i + 1) % rim.length]);
  } else {
    const star = id === 'eclipse';
    const n = star ? 8 : id === 'tidal' ? 8 : 5;
    const ring = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const r = star && i % 2 ? 0.24 : 1;
      ring.push([
        r * Math.cos(a),
        star ? r * Math.sin(a) : id === 'tidal' ? 0.16 : 0.37,
        star ? 0 : r * Math.sin(a),
        i % 2 ? tip : tail,
      ]);
    }
    for (let i = 0; i < n; i++) {
      const p = ring[i],
        q = ring[(i + 1) % n];
      face(p, q, star ? [0, 0, 0.17, '#ffffff'] : [0, 1, 0, tip]);
      if (!star) face(q, p, [0, -1, 0, tail]);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

const marker = new T.Object3D(),
  up = new T.Vector3(0, 1, 0),
  velocity = new T.Vector3();
export function makeImpact(id) {
  const [count, duration, tail, tip] = impacts[id];
  const mesh = new T.InstancedMesh(
    debris(id, tail, tip),
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
    }),
    count,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = mesh.visible = false;
  mesh.renderOrder = 3;
  mesh.userData.animate = (elapsed, power) => {
    const t = elapsed / duration;
    mesh.visible = t >= 0 && t < 1;
    if (!mesh.visible) return;
    mesh.material.opacity = 1 - T.MathUtils.smoothstep(t, 0.48, 1);
    const spread = 0.51 + 0.68 * power;
    mesh.count = Math.round(count * (0.46 + 0.54 * power));
    for (let i = 0; i < mesh.count; i++) {
      const a = 2.4 * i;
      const cos = Math.cos(a),
        sin = Math.sin(a);
      const life = Math.min(1, t * (1 + (i % 7) * 0.066));
      const distance = life * (1.55 - 0.55 * life);
      const radius = (0.061 + distance * (0.59 + 0.118 * (i % 8))) * spread;
      const lift = (0.36 + 0.081 * (i % 9)) * spread;
      const drop = life * life;
      const y = 0.27 + lift * (2 * life - drop) - 0.53 * drop;
      const z = 0.205 + radius * (cos * 0.72 - 0.36);
      const size = (1 - life * life) * (0.74 + power * 0.36);
      marker.position.set(sin * radius, y, z);
      marker.rotation.set(life * 7, a + life * 4, i);
      if (id === 'inferno') {
        // Hot cores, a fan of long sparks and a shower of smaller cinders.
        const spark = i % 3 !== 0;
        const length = (spark ? 0.059 + (i % 5) * 0.022 : 0.032) * size;
        marker.quaternion.setFromUnitVectors(
          up,
          velocity.set(sin, lift * (2 - life * 2) - life, cos * 0.72 - 0.36).normalize(),
        );
        marker.scale.set(0.019 * size, length, 0.018 * size);
      } else if (id === 'blossom') {
        marker.position.x += 0.17 * Math.sin(life * 7 + a) * life;
        marker.scale.set(0.074 * size, 0.09 * size, 0.07 * size);
      } else if (id === 'eclipse') {
        const orbit = a + life * 1.65;
        marker.position.set(
          Math.sin(orbit) * radius,
          0.3 + radius * (0.46 + 0.38 * sin),
          Math.cos(orbit) * radius,
        );
        marker.rotation.set(-0.4, 0, life * 2);
        marker.scale.setScalar(size * (0.06 + 0.014 * (i % 4)));
      } else if (id === 'volt') {
        marker.rotation.set(-0.38, cos, -sin * 1.35);
        marker.scale.set(0.086 * size, 0.18 * size, 0.08 * size);
      } else {
        const width = id === 'classic' ? 0.016 : 0.041;
        marker.scale.set(width * size, size * (id === 'glacier' ? 0.111 : 0.073), width * size);
      }
      marker.updateMatrix();
      mesh.setMatrixAt(i, marker.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  return mesh;
}

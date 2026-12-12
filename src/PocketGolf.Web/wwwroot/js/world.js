import { finaleActor } from './finale.js';
import { sample, ribbon, movingKit } from './track.js';
import * as T from '../lib/three/three.module.js';
import { landmarks } from './landmarks.js';

export const looks = {
  harbor: {
    label: 'Piratenhafen',
    sky: '#80cada',
    land: '#46a9ae',
    grass: '#58b49a',
    stripe: '#69c1a8',
    rail: '#f7cc85',
    edge: '#8d6050',
    accent: '#fa7056',
  },
  lunar: {
    label: 'Raumfahrt',
    sky: '#242445',
    land: '#696780',
    grass: '#63869b',
    stripe: '#7497a6',
    rail: '#b9dde5',
    edge: '#475875',
    accent: '#ffa967',
  },
  oasis: {
    label: 'Wüste',
    sky: '#f6c2a3',
    land: '#ddad71',
    grass: '#81b497',
    stripe: '#91bfa0',
    rail: '#f9ce87',
    edge: '#ab7761',
    accent: '#eb6651',
  },
  alpine: {
    label: 'Low Poly',
    sky: '#b5e5e3',
    land: '#70b88c',
    grass: '#67bd7a',
    stripe: '#74c782',
    rail: '#ffe6ad',
    edge: '#aa7358',
    accent: '#e56542',
  },
  comic: {
    label: 'Comic',
    sky: '#83d7ed',
    land: '#7fc86b',
    grass: '#a3cf56',
    stripe: '#acd75b',
    rail: '#f9c86b',
    edge: '#e88e65',
    accent: '#f55586',
  },
  castle: {
    label: 'Mittelalter',
    sky: '#dbd6bc',
    land: '#94aa75',
    grass: '#88b75b',
    stripe: '#91bd63',
    rail: '#e4ceb0',
    edge: '#897e7d',
    accent: '#a03e48',
  },
  spooky: {
    label: 'Grusel',
    sky: '#68648c',
    land: '#595877',
    grass: '#687e75',
    stripe: '#70867a',
    rail: '#b699a8',
    edge: '#665567',
    accent: '#fbaa4d',
  },
  kitchen: {
    label: 'Riesenwelt',
    sky: '#f8ddb7',
    land: '#dfa777',
    grass: '#69ab98',
    stripe: '#76b4a1',
    rail: '#f2d594',
    edge: '#a96640',
    accent: '#e84e50',
  },
};

const box = new T.BoxGeometry();
const ring = new T.TorusGeometry(1, 0.24, 7, 24);
const pyramid = new T.ConeGeometry(1, 1, 4);
const ball = new T.SphereGeometry(1, 16, 10);
const rock = new T.DodecahedronGeometry(1, 0);
const cylinder = (n) => new T.CylinderGeometry(1, 1, 1, n);
const cone = (n) => new T.ConeGeometry(1, 1, n);
const tube = cylinder(12),
  round = cylinder(32),
  taper = cone(8),
  peak = cone(5);
const materials = new Map();
function substance(color) {
  if (!materials.has(color))
    materials.set(color, new T.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true }));
  return materials.get(color);
}
function shape(parent, geometry, color, x, y, z, w, h, d, yaw = 0) {
  const obj = new T.Mesh(geometry, substance(color));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.rotation.y = yaw;
  parent.add(obj);
  return obj;
}
function block(g, c, x, y, z, w, h, d, yaw = 0) {
  return shape(g, box, c, x, y, z, w, h, d, yaw);
}
function group(g, x, y, z, scale = 1, yaw = 0) {
  const p = new T.Group();
  g.add(p);
  p.position.set(x, y, z);
  p.scale.setScalar(scale);
  p.rotation.y = yaw;
  return p;
}
function pine(g, x, z, s, shaded = false) {
  const p = group(g, x, 0, z, s, x * 0.19);
  block(p, '#9b7958', 0, 0.86, 0, 0.4, 1.8, 0.4);
  shape(p, peak, shaded ? '#305b58' : '#36745a', 0, 2.1, 0, 1.6, 2.9, 1.6);
  shape(p, peak, shaded ? '#386d60' : '#48946b', 0, 3.15, 0, 1.26, 2.45, 1.26);
  shape(p, peak, shaded ? '#4a7b69' : '#5aa478', 0, 4.12, 0, 0.87, 2.12, 0.87);
}
function boulder(g, x, z, size, color) {
  return shape(g, rock, color, x, size * 0.28, z, size, size * 0.8, size * 0.85, z);
}
function mountain(g, x, z, s) {
  const p = group(g, x, -0.4, z, s, x * 0.03);
  shape(p, peak, '#79a69c', 0, 2.5, 0, 6.6, 5.8, 6.6);
  shape(p, peak, '#eaf0dc', 0, 4.38, 0, 2.32, 2.05, 2.32);
}
function cloud(g, x, y, z, s) {
  for (const [dx, dy, scale] of [
    [-1.6, 0, 1],
    [0, 0.5, 1.4],
    [1.5, 0, 1.1],
  ]) {
    shape(g, rock, '#fff6dc', x + dx * s, y + dy * s, z, scale * s, scale * s * 0.78, scale * s);
  }
}
function house(g, x, z, s, color, angle) {
  const p = group(g, x, 0, z, s, angle);
  block(p, color, 0, 1.35, 0, 3.9, 2.8, 3);
  for (const side of [-1, 1]) {
    const roof = block(p, '#c45b50', side * 0.99, 3.15, 0, 2.6, 0.33, 3.7);
    roof.rotation.z = -side * 0.44;
    block(p, '#493f63', side * 1.1, 1.7, 1.52, 1, 1, 0.1);
    block(p, '#a0e3e1', side * 1.1, 1.7, 1.6, 0.76, 0.76, 0.08);
  }
  block(p, '#77577d', 0, 0.75, 1.55, 0.65, 1.5, 0.1);
  block(p, '#f7d99a', 1.25, 3, 0, 0.55, 2, 0.52);
}
function windmill(g, x, z, s) {
  const p = group(g, x, 0, z, s, -0.25);
  shape(p, new T.CylinderGeometry(0.8, 1.4, 4, 8), '#f4dfae', 0, 2, 0, 1, 1, 1);
  shape(p, taper, '#b7674c', 0, 4.35, 0, 1.3, 1.2, 1.3);
  for (let i = 0; i < 4; i++) {
    const blade = group(p, 0, 3.55, 1.02);
    blade.rotation.z = 0.42 + (i * Math.PI) / 2;
    block(blade, '#795d49', 0, 1.2, 0, 0.13, 2.6, 0.15);
    block(blade, '#f9edcd', 0.24, 1.6, 0, 0.46, 1.58, 0.13);
  }
}
function tower(g, x, z, s) {
  const p = group(g, x, 0, z, s);
  shape(p, tube, '#9a92a1', 0, 2.5, 0, 1.7, 5, 1.7);
  shape(p, tube, '#b3a5ab', 0, 4.75, 0, 1.9, 0.65, 1.9);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    block(p, '#b6a8ad', Math.sin(a) * 1.57, 5.37, Math.cos(a) * 1.57, 0.72, 0.72, 0.56, a);
  }
  block(p, '#514f65', 0, 3.5, 1.58, 0.36, 0.95, 0.18);
  shape(p, round, '#7b695d', 0, 6.3, 0, 0.07, 3, 0.07);
  block(p, '#a84051', 0.63, 7.35, 0, 1.23, 0.73, 0.11);
}
function deadTree(g, x, z, s) {
  const p = group(g, x, 0, z, s, x * 0.26);
  shape(p, taper, '#514057', 0, 1.75, 0, 0.68, 3.6, 0.65);
  for (const side of [-1, 1]) {
    const branch = block(p, '#56405b', side * 0.55, 2, 0, 0.32, 1.7, 0.3);
    branch.rotation.z = -side * 0.7;
    shape(p, peak, '#56405b', side * 1.04, 2.9, 0, 0.22, 1.4, 0.22);
  }
}
function mug(g, x, z, s) {
  const p = group(g, x, 0, z, s, -0.15);
  shape(p, round, '#db685a', 0, 2.3, 0, 2.2, 4.6, 2.2);
  shape(p, round, '#ffecce', 0, 4.63, 0, 2.2, 0.12, 2.2);
  shape(p, round, '#61463b', 0, 4.71, 0, 1.86, 0.06, 1.86);
  shape(p, new T.TorusGeometry(1, 0.26, 7, 18), '#d46255', 2.24, 2.55, 0, 1.15, 1.36, 1);
}
function cheese(g, x, z, s) {
  const p = group(g, x, 0, z, s, -0.3);
  block(p, '#f7bf4d', 0, 0.84, 0, 3, 1.7, 2.4);
  for (const [dx, dz, r] of [
    [-0.8, 0.6, 0.35],
    [0.62, -0.52, 0.25],
    [0.5, 0.55, 0.42],
  ]) {
    shape(p, round, '#d99b3b', dx, 1.71, dz, r, 0.055, r);
  }
}
function scenery(g, theme, h) {
  const w = h.width / 2,
    l = h.length / 2,
    p = looks[theme] || looks.alpine;
  block(g, p.land, 0, -1.7, 0, 210, 1.5, 210);
  g = group(g, 0, -0.93, 0);
  landmarks(g, theme, h, { block, shape, group, rock, round, peak, taper, ball, ring, pyramid });
  if (theme === 'alpine') {
    for (let i = 0; i < 8; i++) mountain(g, -41 + i * 10, -l - 14 - (i % 3) * 3, 1.4 + (i % 3) * 0.51);
    for (const [x, z, s] of [
      [-w - 3, -l + 2, 1.2],
      [-w - 5, -l + 6, 0.86],
      [w + 3, -l - 0.5, 1.05],
      [w + 5, l - 3, 1.1],
      [-w - 4, l - 2, 0.94],
      [-w - 7, 1, 1.4],
      [w + 8, -l + 5, 1.43],
      [-w - 10, -l - 4, 1.05],
    ])
      pine(g, x, z, s);
    for (let i = 0; i < 12; i++)
      boulder(
        g,
        (i % 2 ? 1 : -1) * (w + 2 + (i % 4)),
        -l + 2 + ((i * 4.8) % h.length),
        0.45 + (i % 3) * 0.2,
        '#b7bbaa',
      );
    windmill(g, -w - 3, -l - 3, 1.2);
    for (let i = 0; i < 4; i++) cloud(g, -23 + i * 15, 11 + (i % 2) * 4, -l - 21, 1.3);
  } else if (theme === 'comic') {
    for (let i = 0; i < 5; i++)
      house(
        g,
        (i - 2) * 6.8,
        -l - 6,
        1.25,
        ['#efd980', '#e997a2', '#83bdd3', '#a0d4ab', '#dec0dd'][i],
        0.08 * ((i % 3) - 1),
      );
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * (w + 3.4),
        z = -l + 3 + i * 5;
      block(g, '#ae7757', x, 1.3, z, 0.6, 3, 0.6);
      shape(g, rock, '#55ac6d', x, 3.4, z, 1.8, 1.95, 1.8);
    }
    for (let i = 0; i < 14; i++) block(g, '#fff1c8', i * 1.16 - 8, 0.64, -l - 2, 0.68, 1.76, 0.23);
    block(g, '#f0cf9c', 0, 0.8, -l - 2.2, 17, 0.22, 0.2);
    for (let i = 0; i < 4; i++) cloud(g, -25 + i * 14, 9 + (i % 2) * 2, -l - 18, 1.35);
  } else if (theme === 'castle') {
    block(g, '#938c9a', 0, 2.4, -l - 4, w * 2 + 10, 5, 1.1);
    for (let i = 0; i < (w + 5) * 1.4; i++) block(g, '#a89ba7', -w - 4 + i * 1.4, 5.3, -l - 4, 0.82, 1, 1.25);
    for (const side of [-1, 1]) {
      tower(g, side * (w + 3), -l - 3, 1.28);
      tower(g, side * (w + 4.4), l - 3, 0.9);
    }
    block(g, '#564e60', 0, 1.9, -l - 3.38, 4, 4, 0.32);
    for (let i = 0; i < 8; i++) block(g, '#b28b62', 0, 0.12, -l - 3 + i * 0.37, 3, 0.18, 0.34);
    pine(g, -w - 7, 0, 1);
    pine(g, w + 8, -2, 1.1);
    for (let i = 0; i < 5; i++) mountain(g, -35 + i * 16, -l - 25, 2 + (i % 2));
  } else if (theme === 'spooky') {
    for (let i = 0; i < 9; i++)
      deadTree(
        g,
        (i % 2 ? 1 : -1) * (w + 2.7 + (i % 3) * 1.5),
        -l + 3 + ((i * 5.7) % h.length),
        0.9 + (i % 3) * 0.3,
      );
    for (let i = 0; i < 8; i++) {
      const x = (i % 2 ? 1 : -1) * (w + 2.5 + (i % 3)),
        z = -l + ((i * 4.8) % h.length);
      const stone = block(g, '#8e849a', x, 0.68, z, 0.82, 1.7, 0.42);
      stone.rotation.z = ((i % 3) - 1) * 0.12;
      block(g, '#665b79', x, 0.8, z + 0.23, 0.08, 0.56, 0.05);
      block(g, '#665b79', x, 0.86, z + 0.23, 0.38, 0.09, 0.05);
    }
    for (const side of [-1, 1]) tower(g, side * (w + 5), -l - 6, 1.28);
    shape(g, ball, '#ffe9b7', -w - 12, 13, -l - 16, 3, 3, 3);
  } else if (theme === 'kitchen') {
    for (let i = 0; i < 26; i++) block(g, '#cb9668', 0, 0.01, -63 + i * 5, 170, 0.06, 0.12);
    mug(g, -w - 5, -l + 1, 1.78);
    cheese(g, w + 3.4, l - 3, 1.6);
    block(g, '#f5d3b3', 0, 7, -l - 12, 75, 18, 0.8);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 3; j++)
        block(g, (i + j) % 2 ? '#8dc6bd' : '#f2dfbe', -23 + i * 5.2, j * 4.1, -l - 11.45, 5.07, 3.97, 0.28);
    for (let i = 0; i < 3; i++) {
      const c = ['#d35c53', '#e4bc4e', '#8dc5b8'][i];
      shape(g, round, c, w + 4 + i * 2.7, 1.8, -l - 4, 1.2, 3.5 + i * 0.4, 1.2);
      shape(g, round, '#9e7a63', w + 4 + i * 2.7, 3.72 + i * 0.2, -l - 4, 1.28, 0.35, 1.28);
    }
    const spoon = group(g, -w - 3, 0, l - 3, 1, -0.28);
    block(spoon, '#a9b5b6', 0, 0, 0, 0.53, 0.2, 6);
    shape(spoon, ball, '#bac6c5', 0, 0.12, -3.3, 1.2, 0.22, 1.6);
  }
}

// Bake fixed scenery into one colored mesh. The live game only moves balls and the aim indicator.
function batch(root) {
  root.updateMatrixWorld(true);
  const pos = [],
    norm = [],
    col = [],
    v = new T.Vector3(),
    n = new T.Vector3(),
    normalMatrix = new T.Matrix3();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes,
      ix = o.geometry.index,
      count = ix ? ix.count : a.position.count;
    normalMatrix.getNormalMatrix(o.matrixWorld);
    const color = o.material.color;
    for (let i = 0; i < count; i++) {
      const j = ix ? ix.getX(i) : i;
      v.fromBufferAttribute(a.position, j).applyMatrix4(o.matrixWorld);
      n.fromBufferAttribute(a.normal, j).applyMatrix3(normalMatrix).normalize();
      pos.push(v.x, v.y, v.z);
      norm.push(n.x, n.y, n.z);
      col.push(color.r, color.g, color.b);
    }
  });
  const geo = new T.BufferGeometry();
  for (const [attr, data] of [
    ['position', pos],
    ['normal', norm],
    ['color', col],
  ])
    geo.setAttribute(attr, new T.Float32BufferAttribute(data, 3));
  geo.computeBoundingSphere();
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
// Dress the exact server collision shape. Details sit on its surface, so a bank shot
// still hits the edge the player sees from ball height.
function courseObstacle(g, theme, o) {
  const { x, z, width, depth, height } = o;
  const radius = width / 2;
  if (o.kind === 'post') {
    const body = (color, y, h, r = radius) => shape(g, round, color, x, y, z, r, h, r);
    if (theme === 'kitchen') {
      // Stacked chocolate sandwich cookies, large enough to putt around.
      const count = Math.max(2, Math.round(height / 0.45));
      const layer = height / count;
      for (let i = 0; i < count; i++) {
        body('#714634', layer * (i + 0.22), layer * 0.44);
        body('#fff1cd', layer * (i + 0.53), layer * 0.18, radius * 0.97);
        body('#945d3d', layer * (i + 0.83), layer * 0.4);
      }
      for (let i = 0; i < 10; i++) {
        const a = i * 2.4,
          r = radius * (0.21 + (0.53 * i) / 10);
        shape(
          g,
          rock,
          '#593724',
          x + r * Math.cos(a),
          height + 0.014,
          z + r * Math.sin(a),
          0.12,
          0.045,
          0.099,
          a,
        );
      }
    } else if (theme === 'comic') {
      body('#e75e39', height / 2, height);
      body('#fff1b7', height * 0.26, height * 0.14);
      body('#fff1b7', height * 0.69, height * 0.14);
      body('#e85f38', height - 0.04, 0.08);
      body('#775070', height + 0.002, 0.025, radius * 0.44);
    } else if (theme === 'castle') {
      body('#7a7585', height / 2, height);
      for (const f of [0.15, 0.54, 0.87]) body('#a29aa5', height * f, 0.1);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        block(
          g,
          '#b4acb5',
          x + Math.cos(a) * radius * 0.76,
          height + 0.12,
          z + Math.sin(a) * radius * 0.76,
          radius * 0.37,
          0.24,
          radius * 0.38,
          -a,
        );
      }
    } else if (theme === 'harbor') {
      body('#ae7449', height / 2, height);
      for (const f of [0.14, 0.78]) body('#50585a', height * f, height * 0.13);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        block(
          g,
          '#845334',
          x + Math.cos(a) * radius * 0.99,
          height / 2,
          z + Math.sin(a) * radius * 0.99,
          0.03,
          height * 0.93,
          0.04,
        );
      }
      body('#d7a564', height + 0.012, 0.025, 0.92 * radius);
    } else if (theme === 'lunar') {
      body('#536784', height / 2, height);
      body('#abcbd0', height * 0.83, height * 0.25);
      body('#72ead5', height + 0.015, 0.03, radius * 0.7);
      for (let i = 0; i < 6; i++) {
        let a = (i * Math.PI) / 3;
        shape(
          g,
          rock,
          '#e3ce91',
          x + radius * 0.8 * Math.cos(a),
          height + 0.03,
          z + radius * 0.8 * Math.sin(a),
          0.08,
          0.06,
          0.08,
        );
      }
    } else if (theme === 'oasis') {
      body('#d09c64', height / 2, height);
      for (const f of [0.15, 0.52, 0.9]) body('#f0c68e', height * f, height * 0.12);
      body('#75a9a0', height + 0.01, 0.03, radius * 0.63);
    } else if (theme === 'spooky') {
      body('#4f4a61', height / 2, height);
      body('#726c82', height * 0.83, height * 0.2);
      body('#43505e', height + 0.02, 0.05, radius * 0.74);
      shape(g, rock, '#98edcc', x, height + 0.31, z, radius * 0.35, 0.49, radius * 0.35, 0.8);
    } else {
      body('#896448', height / 2, height);
      body('#c39865', height - 0.025, 0.05);
      // Concentric rings on a cut log.
      for (const [f, color] of [
        [0.72, '#af8756'],
        [0.6, '#d7ad74'],
        [0.39, '#b68c60'],
        [0.25, '#d7ad74'],
      ]) {
        body(color, height + 0.014 * (1 - f), 0.025, radius * f);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * Math.PI) / 7;
        block(
          g,
          '#715541',
          x + 0.985 * radius * Math.cos(a),
          height * 0.48,
          z + 0.985 * radius * Math.sin(a),
          0.035,
          height * 0.8,
          0.065,
          -a,
        );
      }
    }
    return;
  }
  const boxAt = (color, y, w, h, d) => block(g, color, x, y, z, w, h, d);
  if (theme === 'kitchen') {
    boxAt('#edb046', height / 2, width, height, depth);
    for (let i = 0; i < 7; i++) {
      const dx = (((i * 0.377) % 1) - 0.5) * width * 0.8,
        dz = (((i * 0.717) % 1) - 0.5) * depth * 0.65;
      const r = Math.min(width, depth) * (0.075 + 0.03 * (i % 3));
      shape(g, round, '#c68b38', x + dx, height + 0.009, z + dz, r, 0.014, r);
    }
  } else if (theme === 'lunar' || theme === 'oasis' || theme === 'harbor') {
    const p = looks[theme];
    boxAt(p.edge, height / 2, width, height, depth);
    for (let i = 0; i < Math.ceil(width); i++) {
      const step = width / Math.ceil(width),
        dx = x - width / 2 + (i + 0.5) * step;
      block(g, p.rail, dx, height + 0.015, z, step - 0.04, 0.08, depth + 0.025);
      if (i % 2 === 0) block(g, p.accent, dx, height * 0.6, z, step * 0.57, height * 0.17, depth + 0.04);
    }
  } else if (theme === 'comic') {
    boxAt('#ec7751', height / 2, width, height, depth);
    const panels = Math.max(2, Math.floor(width / 0.86));
    for (let i = 0; i < panels; i++) {
      const dx = ((i + 0.5) * width) / panels - width / 2;
      for (const side of [-1, 1]) {
        const stripe = block(
          g,
          '#fff2c4',
          x + dx,
          height * 0.51,
          z + side * (depth / 2 + 0.011),
          (width / panels) * 0.42,
          height * 0.76,
          0.022,
        );
        stripe.rotation.z = -0.32;
      }
    }
    boxAt('#6c5870', height * 0.94, width, 0.12, depth);
  } else if (theme === 'castle' || theme === 'spooky') {
    const haunted = theme === 'spooky';
    boxAt(haunted ? '#4c465a' : '#777281', height / 2, width, height, depth);
    const stones = haunted ? ['#6c647a', '#746f7d', '#635e70'] : ['#a79dac', '#928b99', '#aba1aa'];
    const columns = Math.max(2, Math.round(width / 1.1));
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col <= columns; col++) {
        const offset = (row % 2) * 0.5,
          left = Math.max(0, (col - offset) / columns),
          right = Math.min(1, (col + 1 - offset) / columns);
        if (right <= left) continue;
        block(
          g,
          stones[(col + 2 * row) % 3],
          x + ((left + right) / 2 - 0.5) * width,
          ((row + 0.5) * height) / 3,
          z,
          (right - left) * width - 0.045,
          height / 3 - 0.04,
          depth + 0.045,
        );
      }
    }
    boxAt(haunted ? '#7b877c' : '#bcb0ad', height + 0.015, width, 0.09, depth + 0.06);
  } else {
    boxAt('#846449', height / 2, width, height, depth);
    boxAt('#bf9a6e', height - 0.04, width, 0.08, depth);
    for (const dx of [-0.34, 0.34])
      block(g, '#596a65', x + dx * width, height / 2, z, 0.17, height + 0.065, depth + 0.05);
    for (const f of [0.31, 0.64]) boxAt('#ac895f', height * f, width - 0.04, 0.035, depth + 0.018);
  }
}

export function courseMesh(theme, h) {
  const g = new T.Group(),
    p = looks[theme] || looks.alpine,
    w = h.width,
    l = h.length;
  scenery(g, theme, h);
  ribbon(g, h, p, { block, shape, round });
  for (const obstacle of h.obstacles)
    courseObstacle(group(g, 0, sample(h.track, obstacle.z).y, 0), theme, obstacle);
  for (const r of h.ramps || []) {
    const a = -r.width / 2,
      b = -a,
      f = r.depth / 2,
      k = -f,
      u = r.height;
    const geo = new T.BufferGeometry();
    const faces = [
      a,
      0,
      f,
      b,
      u,
      k,
      a,
      u,
      k,
      a,
      0,
      f,
      b,
      0,
      f,
      b,
      u,
      k,
      a,
      0,
      k,
      a,
      0,
      f,
      a,
      u,
      k,
      b,
      0,
      f,
      b,
      0,
      k,
      b,
      u,
      k,
      a,
      u,
      k,
      b,
      u,
      k,
      b,
      0,
      k,
      a,
      u,
      k,
      b,
      0,
      k,
      a,
      0,
      k,
    ];
    for (let i = 1; i < faces.length; i += 3) faces[i] += sample(h.track, r.z + faces[i + 1]).y;
    geo.setAttribute('position', new T.Float32BufferAttribute(faces, 3));
    geo.computeVertexNormals();
    shape(g, geo, p.rail, r.x, 0.01, r.z, 1, 1, 1);
    for (let i = 1; i <= 3; i++) {
      const t = i / 4,
        bar = block(
          g,
          p.edge,
          r.x,
          sample(h.track, r.z + f - t * r.depth).y + t * u + 0.031,
          r.z + f - t * r.depth,
          r.width * 0.84,
          0.03,
          0.13,
        );
      bar.rotation.x = Math.atan2(u, r.depth);
    }
  }
  const { x, z } = h.cup;
  const green = group(g, 0, sample(h.track, z).y, 0);
  shape(green, round, '#e5e2bd', x, 0.023, z, h.cupRadius + 0.08, 0.025, h.cupRadius + 0.08);
  shape(green, round, '#253f41', x, 0.044, z, h.cupRadius, 0.023, h.cupRadius);
  shape(green, tube, '#faedcd', x, 1.75, z, 0.055, 3.5, 0.055);
  for (let i = 0; i < 3; i++) shape(green, tube, '#c65f4c', x, 0.7 + i * 0.83, z, 0.057, 0.36, 0.057);
  for (const dx of [-0.65, 0.65])
    shape(g, tube, '#faf1d6', h.tee.x + dx, sample(h.track, h.tee.z).y + 0.015, h.tee.z, 0.1, 0.035, 0.1);
  const mesh = batch(g);
  // Stable world-space turf fibres and sand mottling survive batching and mip out at distance.
  mesh.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 landPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlandPos=position;');
    shader.fragmentShader =
      'varying vec3 landPos;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float texel=fract(sin(dot(floor(landPos.xz*28.),vec2(17.91,63.72)))*3584.77);
      float fibre=(texel-.5)*.11/(1.+35.*length(fwidth(landPos.xz)));
      diffuseColor.rgb*=1.+fibre+.018*sin(landPos.z*6.+sin(landPos.x*3.));`,
      );
  };
  const shared = [box, ball, rock, tube, round, taper, peak, ring, pyramid];
  g.traverse((o) => {
    if (o.isMesh && !shared.includes(o.geometry)) o.geometry.dispose();
  });
  return mesh;
}

// A separate batch lets the roof of the lower lane cut away around the local ball.
function upperDeck(d, p) {
  const g = new T.Group(),
    length = d.nearZ - d.farZ,
    mid = (d.nearZ + d.farZ) / 2;
  block(g, p.edge, d.x, d.y - 0.11, mid, d.width, 0.22, length);
  const boards = Math.ceil(length);
  for (let i = 0; i < boards; i++) {
    const z = d.nearZ - ((i + 0.5) * length) / boards;
    block(g, i % 2 ? p.stripe : p.grass, d.x, d.y - 0.021, z, d.width - 0.12, 0.045, length / boards);
  }
  for (const side of [-1, 1]) {
    block(g, '#ffe9a8', d.x + side * (d.width / 2 - 0.14), d.y + 0.009, mid, 0.13, 0.025, length - 0.1);
    block(g, p.rail, d.x + side * (d.width / 2 - 0.08), d.y - 0.17, mid, 0.12, 0.12, length);
    for (const z of [d.nearZ - 0.9, mid, d.farZ + 0.9]) {
      block(g, '#fff4c4', d.x + side * 0.31, d.y + 0.033, z, 0.115, 0.035, 0.87).rotation.y = side * 0.79;
    }
  }
  return batch(g);
}

export function animatedWorld(theme, h) {
  const root = new T.Group(),
    actors = [],
    l = h.length / 2,
    w = h.width / 2;
  const add = (model, move) => {
    const mesh = batch(model);
    root.add(mesh);
    actors.push((t) => move(mesh, t));
  };
  const deck = h.deck && upperDeck(h.deck, looks[theme]);
  if (deck) {
    root.add(deck);
    deck.material.transparent = true;
  }
  const animateFinale = finaleActor(root, h);
  const moveHazard = movingKit(root, h, looks[theme], theme);
  const flagGeo = new T.PlaneGeometry(1.55, 0.65, 9, 3);
  flagGeo.translate(0.775, -0.325, 0);
  const flag = new T.Mesh(
    flagGeo,
    new T.MeshStandardMaterial({ color: looks[theme].accent, side: T.DoubleSide }),
  );
  flag.position.set(h.cup.x, sample(h.track, h.cup.z).y + 3.48, h.cup.z);
  root.add(flag);
  const dark = '#364c50',
    white = '#ffedcc';
  if (theme === 'harbor') {
    const surface = new T.Mesh(
      new T.PlaneGeometry(185, 185),
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader:
          'varying vec2 sea;void main(){sea=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 sea;uniform float time;void main(){
        float s=sin(sea.y*2.7+time*1.35+sin(sea.x*.67+time*.4)*1.5);
        float crest=smoothstep(.86,1.,s)*smoothstep(.4,.99,sin(sea.x*1.3+sea.y*.38+time*.4));
        float swell=sin(sea.x*.19+sea.y*.42+time*.48)*.5+.5;
        gl_FragColor=vec4(mix(vec3(.09,.43,.45),vec3(.18,.61,.58),swell)+crest*vec3(.22,.19,.15),1.);
        #include <colorspace_fragment>
      }`,
      }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = -0.89;
    root.add(surface);
    actors.push((t) => (surface.material.uniforms.time.value = t));
  }
  if (theme === 'harbor' || theme === 'castle') {
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1]) {
        const wing = new T.Group();
        const plume = shape(wing, rock, i % 2 ? white : '#e6ddd0', side * 0.43, 0, 0, 0.62, 0.115, 0.24);
        plume.rotation.z = side * 0.19;
        add(wing, (m, t) => {
          const a = t * 0.17 + i * 1.12;
          m.position.set(Math.sin(a) * (w + 7), 6.6 + (i % 3) + Math.sin(a * 2) * 0.8, -l + Math.cos(a) * 7);
          m.rotation.y = a;
          m.rotation.z = side * Math.sin(t * 5 + i) * 0.37;
        });
      }
  } else if (theme === 'alpine' || theme === 'oasis') {
    const balloon = new T.Group();
    shape(balloon, ball, theme === 'alpine' ? '#d46f50' : '#538d94', 0, 2.1, 0, 1.8, 2.2, 1.8);
    shape(balloon, round, white, 0, 2.16, 0, 1.83, 0.32, 1.83);
    block(balloon, '#996944', 0, -1.62, 0, 1.05, 0.72, 0.92);
    for (const s of [-1, 1]) block(balloon, dark, s * 0.48, -0.77, 0, 0.055, 1.28, 0.06);
    add(balloon, (m, t) => {
      m.position.set(-w - 6 + Math.sin(t * 0.09) * 6, 8 + Math.sin(t * 0.27) * 1.3, -l - 4);
      m.rotation.z = Math.sin(t * 0.37) * 0.045;
    });
  } else if (theme === 'lunar') {
    const probe = new T.Group();
    shape(probe, rock, '#d7c09c', 0, 0, 0, 1.1, 0.9, 0.82);
    block(probe, '#72829d', 0, 0, 0, 6, 0.1, 0.11);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) block(probe, '#4779ab', side * (1.3 + i * 0.72), 0, 0, 0.65, 0.11, 1.36);
    add(probe, (m, t) => {
      m.position.set(Math.sin(t * 0.11) * 17, 8.5 + Math.cos(t * 0.11) * 3, -l - 7);
      m.rotation.set(0.24, t * 0.23, 0.22);
    });
  } else if (theme === 'comic') {
    const bus = new T.Group();
    block(bus, '#ffb74f', 0, 1.25, 0, 5.5, 2.1, 1.95);
    for (let i = 0; i < 5; i++) block(bus, '#5295a7', -2 + i, 1.77, 0, 0.79, 0.78, 1.99);
    for (const side of [-1, 1])
      for (const x of [-1.76, 1.76])
        shape(bus, round, dark, x, 0.45, side * 0.95, 0.5, 0.18, 0.5).rotation.x = Math.PI / 2;
    add(bus, (m, t) => {
      m.position.set(Math.sin(t * 0.12) * 14, -0.85, -l - 3.1);
      m.rotation.y = Math.cos(t * 0.12) < 0 ? Math.PI : 0;
    });
  } else if (theme === 'kitchen') {
    for (let i = 0; i < 5; i++) {
      const steam = new T.Group();
      shape(steam, rock, '#ffebd4', 0, 0, 0, 0.32, 0.6, 0.34);
      add(steam, (m, t) => {
        const f = (t * 0.18 + i * 0.2) % 1;
        m.position.set(-w - 5 + Math.sin(f * 6) * 0.65, 7.6 + f * 3.1, -l + 1);
        m.scale.setScalar(Math.sin(Math.PI * f) * 0.85 + 0.01);
      });
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const flame = new T.Group();
      shape(flame, rock, '#b3ffde', 0, 0, 0, 0.18, 0.42, 0.18);
      add(flame, (m, t) => {
        m.position.set(
          (i % 2 ? 1 : -1) * (w + 1.9) + Math.sin(t + i) * 0.7,
          1.4 + Math.sin(t * 1.4 + i) * 0.6,
          -l + i * 3.8,
        );
        m.rotation.y = t;
      });
    }
  }
  return {
    root,
    update(t, simulationTime = t, subjectZ, player) {
      if (deck) {
        const d = h.deck;
        const below =
          player &&
          Math.abs(player.x - d.x) < d.width / 2 + 1 &&
          player.z < d.nearZ + 2 &&
          player.z > d.farZ - 2 &&
          player.y < d.y - 0.38;
        deck.material.opacity = below ? 0.25 : 1;
        deck.material.depthWrite = !below;
      }
      moveHazard(simulationTime, subjectZ);
      animateFinale?.(simulationTime);
      const a = flagGeo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i);
        a.setZ(i, x * 0.16 * Math.sin(x * 4.5 - t * 4.3 + a.getY(i)));
      }
      a.needsUpdate = true;
      actors.forEach((fn) => fn(t));
    },
    dispose() {
      root.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    },
  };
}

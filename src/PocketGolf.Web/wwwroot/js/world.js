import { outskirts } from './outskirts.js';
import { finishFairway } from './fairway.js';
import { trickActors } from './tricks.js';
import { shortcutActor } from './shortcuts.js';
import { finaleActor } from './finale.js';
import { cupPlacement, sample, ribbon, movingKit } from './track.js';
import { cupDepth } from './cup.js';
import * as T from '../lib/three/three.module.js';
import { landmarks } from './landmarks.js';

export const looks = {
  harbor: {
    label: 'Piratenhafen',
    sky: '#80cada',
    land: '#46a9ae',
    grass: '#3a9d77',
    rail: '#f7cc85',
    edge: '#8d6050',
    accent: '#fa7056',
  },
  lunar: {
    label: 'Raumfahrt',
    sky: '#242445',
    land: '#696780',
    grass: '#457998',
    rail: '#b9dde5',
    edge: '#475875',
    accent: '#ffa967',
  },
  oasis: {
    label: 'Wüste',
    sky: '#f6c2a3',
    land: '#ddad71',
    grass: '#69a37c',
    rail: '#f9ce87',
    edge: '#ab7761',
    accent: '#eb6651',
  },
  alpine: {
    label: 'Low Poly',
    sky: '#b5e5e3',
    land: '#70b88c',
    grass: '#46a463',
    rail: '#ffe6ad',
    edge: '#aa7358',
    accent: '#e56542',
  },
  comic: {
    label: 'Comic',
    sky: '#83d7ed',
    land: '#7fc86b',
    grass: '#83b951',
    rail: '#f9c86b',
    edge: '#e88e65',
    accent: '#f55586',
  },
  castle: {
    label: 'Mittelalter',
    sky: '#dbd6bc',
    land: '#94aa75',
    grass: '#699e4f',
    rail: '#e4ceb0',
    edge: '#897e7d',
    accent: '#a03e48',
  },
  spooky: {
    label: 'Grusel',
    sky: '#68648c',
    land: '#595877',
    grass: '#43766c',
    rail: '#b699a8',
    edge: '#665567',
    accent: '#fbaa4d',
  },
  kitchen: {
    label: 'Riesenwelt',
    sky: '#f8ddb7',
    land: '#dfa777',
    grass: '#40987c',
    rail: '#f2d594',
    edge: '#a96640',
    accent: '#e84e50',
  },
};

const box = new T.BoxGeometry();
function palette(theme, h) {
  const base = looks[theme] || looks.alpine;
  if (h.style === 'arcade')
    return { ...base, rail: '#ffcf46', edge: '#602771', grass: '#227d82', land: '#544875', accent: '#ff4781' };
  if (h.style === 'expedition')
    return { ...base, rail: '#9af1ed', edge: '#342d57', grass: '#525bb3', land: '#483b59', accent: '#ff9457' };
  return base;
}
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

// Static scenery never needs individual render objects. Keep just the local
// transforms and the order in which the source shapes enter the terrain.
class Placement {
  constructor(geometry, material) {
    this.geometry = geometry;
    this.material = material;
    this.isMesh = !!geometry;
    this.position = new T.Vector3();
    this.rotation = new T.Euler();
    this.scale = new T.Vector3(1, 1, 1);
    this.matrixWorld = new T.Matrix4();
    this.children = [];
  }
  add(part) {
    this.children.push(part);
  }
  traverse(visit) {
    visit(this);
    for (const part of this.children) part.traverse(visit);
  }
  updateMatrixWorld() {
    this.bake(null, new T.Quaternion());
  }
  bake(parent, rotation) {
    this.matrixWorld.compose(
      this.position,
      this.quaternion || rotation.setFromEuler(this.rotation),
      this.scale,
    );
    if (parent) this.matrixWorld.premultiply(parent);
    for (const child of this.children) {
      if (child instanceof Placement) child.bake(this.matrixWorld, rotation);
      // The fixed parts of animated rigs are already in world space.
      else child.updateMatrixWorld(true);
    }
  }
}

function shape(parent, geometry, color, x, y, z, w, h, d, yaw = 0) {
  const obj =
    parent instanceof Placement
      ? new Placement(geometry, substance(color))
      : new T.Mesh(geometry, substance(color));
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
  const p = g instanceof Placement ? new Placement() : new T.Group();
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
    p = palette(theme, h);
  g = group(g, 0, -0.93, 0);
  // Each direct child here can fade independently of its neighbours.
  outskirts(g, theme, h, { block, shape, group, rock, peak, tube, taper, sample, pine, deadTree });
  landmarks(g, theme, h, { block, shape, group, rock, round, peak, taper, ball, ring, pyramid });
  if (h.style === 'arcade') {
    // Paired pinball cabinets around the short course. All parts go into the terrain batch.
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const machine = group(g, side * (w + 6), 0, l * (.8 - i * .5), 1.1, -side * 1.36);
        const paint = ['#ff518d', '#72f1ed', '#ffcc45', '#8e79ff'][i];
        block(machine, '#34234e', 0, 1.66, 0, 2.1, 3.35, 1.35);
        block(machine, paint, 0, 3.26, .21, 2.25, .52, 1.98);
        block(machine, '#0f1f42', 0, 2.25, .69, 1.79, 1.24, .07);
        block(machine, paint, 0, 1.41, .83, 2.15, .29, .98);
        for (const x of [-.54, 0, .54]) {
          block(machine, paint, x, 2.19, .74, .36, .34, .05);
          shape(machine, rock, '#ff8152', x, 1.56, 1, .14, .12, .14);
        }
      }
  } else if (h.style === 'expedition') {
    // The line of launch pads runs the entire length of the route.
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const z = l - (i + .5) * h.length / 12;
      const booster = group(g, side * (w + 6 + (i % 3) * 2), 0, z, .8 + .17 * (i % 4));
      shape(booster, tube, '#222944', 0, .42, 0, 1.6, .84, 1.6);
      shape(booster, tube, '#d6d8e6', 0, 2.54, 0, .86, 3.48, .86);
      shape(booster, taper, '#f08045', 0, 5.32, 0, .88, 2.16, .88);
      for (const y of [1.32, 2.12, 3.6])
        shape(booster, tube, y === 3.6 ? '#76fff2' : '#332f51', 0, y, 0, .91, .27, .91);
      for (const sign of [-1, 1])
        block(booster, '#f28a57', sign, 1.4, 0, .35, 1.6, .18).rotation.z = sign * .35;
    }
  }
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
    for (let i = 0; i < 4; i++) cloud(group(g, 0, 0, 0), -23 + i * 15, 11 + (i % 2) * 4, -l - 21, 1.3);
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
      const tree = group(g, (i % 2 ? 1 : -1) * (w + 3.4), 0, -l + 3 + i * 5);
      block(tree, '#ae7757', 0, 1.3, 0, 0.6, 3, 0.6);
      shape(tree, rock, '#55ac6d', 0, 3.4, 0, 1.8, 1.95, 1.8);
    }
    const fence = group(g, 0, 0, -l - 2);
    for (let i = 0; i < 14; i++) block(fence, '#fff1c8', i * 1.16 - 8, 0.64, 0, 0.68, 1.76, 0.23);
    block(fence, '#f0cf9c', 0, 0.8, -0.2, 17, 0.22, 0.2);
    for (let i = 0; i < 4; i++) cloud(group(g, 0, 0, 0), -25 + i * 14, 9 + (i % 2) * 2, -l - 18, 1.35);
  } else if (theme === 'castle') {
    const wall = group(g, 0, 0, -l - 4);
    block(wall, '#938c9a', 0, 2.4, 0, w * 2 + 10, 5, 1.1);
    for (let i = 0; i < (w + 5) * 1.4; i++) block(wall, '#a89ba7', -w - 4 + i * 1.4, 5.3, 0, 0.82, 1, 1.25);
    for (let i = 0; i < 11; i++) {
      const x = -w + (i * (2 * w)) / 10;
      for (let j = 0; j < 3; j++)
        block(wall, '#ad9ba4', x + (j % 2) * 0.37, j * 0.91 + 1, 0.59, 1.05, 0.4, 0.1);
    }
    for (const side of [-1, 1]) {
      tower(g, side * (w + 3), -l - 3, 1.28);
      tower(g, side * (w + 4.4), l - 3, 0.9);
    }
    block(wall, '#564e60', 0, 1.9, 0.62, 4, 4, 0.32);
    const walkway = group(g, 0, 0, -l - 3);
    for (let i = 0; i < 8; i++) block(walkway, '#b28b62', 0, 0.12, i * 0.37, 3, 0.18, 0.34);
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
      const grave = group(g, x, 0, z);
      const stone = block(grave, '#8e849a', 0, 0.68, 0, 0.82, 1.7, 0.42);
      stone.rotation.z = ((i % 3) - 1) * 0.12;
      block(grave, '#665b79', 0, 0.8, 0.23, 0.08, 0.56, 0.05);
      block(grave, '#665b79', 0, 0.86, 0.23, 0.38, 0.09, 0.05);
    }
    for (const side of [-1, 1]) tower(g, side * (w + 5), -l - 6, 1.28);
    shape(g, ball, '#ffe9b7', -w - 12, 13, -l - 16, 3, 3, 3);
  } else if (theme === 'kitchen') {
    for (let i = 0; i < 26; i++) block(g, '#cb9668', 0, 0.01, -63 + i * 5, 170, 0.06, 0.12);
    mug(g, -w - 5, -l + 1, 1.78);
    cheese(g, w + 3.4, l - 3, 1.6);
    const tiles = group(g, 0, 0, -l - 12);
    block(tiles, '#f5d3b3', 0, 7, 0, 75, 18, 0.8);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 3; j++)
        block(tiles, (i + j) % 2 ? '#8dc6bd' : '#f2dfbe', -23 + i * 5.2, j * 4.1, 0.55, 5.07, 3.97, 0.28);
    for (let i = 0; i < 3; i++) {
      const jar = group(g, w + 4 + i * 2.7, 0, -l - 4);
      const c = ['#d35c53', '#e4bc4e', '#8dc5b8'][i];
      shape(jar, round, c, 0, 1.8, 0, 1.2, 3.5 + i * 0.4, 1.2);
      shape(jar, round, '#9e7a63', 0, 3.72 + i * 0.2, 0, 1.28, 0.35, 1.28);
    }
    const spoon = group(g, -w - 3, 0, l - 3, 1, -0.28);
    block(spoon, '#a9b5b6', 0, 0, 0, 0.53, 0.2, 6);
    shape(spoon, ball, '#bac6c5', 0, 0.12, -3.3, 1.2, 0.22, 1.6);
  }
  return g.children;
}

// Bake scenery in one indexed mesh. Preserve shared vertices within a model
// without merging vertices across material boundaries or hard edges.
function batch(root, terrain = false, occluders = []) {
  root.updateMatrixWorld(true);
  // Keep the index range of each prop while baking. No need to keep the
  // source scene graph or to split the mesh into hundreds of draw calls.
  const owners = new Map(),
    ranges = [];
  for (const object of occluders) {
    const range = { count: 0, bounds: new T.Box3(), step: 0 };
    object.traverse((part) => {
      if (part.isMesh) owners.set(part, range);
    });
  }
  let vertices = 0,
    indices = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const count = o.vertexCount ?? o.geometry.attributes.position.count;
    vertices += count;
    indices += o.geometry.index?.count ?? count;
  });
  const geo = new T.BufferGeometry();
  const attribute = (name) => {
    const attr = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
    geo.setAttribute(name, attr);
    return attr;
  };
  const pos = attribute('position'),
    norm = attribute('normal'),
    col = attribute('color');
  const surfaces = terrain ? attribute('surface') : null;
  // Keep the source bounds of large assemblies such as the ship. Visibility
  // probes can skip entire planks, while the GPU still draws a single mesh.
  const parts = !terrain && indices > 768 ? [] : null;
  const index = vertices < 65535 ? new Uint16Array(indices) : new Uint32Array(indices);
  geo.setIndex(new T.BufferAttribute(index, 1));
  const v = new T.Vector3(),
    n = new T.Vector3(),
    normalMatrix = new T.Matrix3();
  let base = 0,
    offset = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes,
      ix = o.geometry.index;
    const count = o.vertexCount ?? a.position.count;
    const first = o.firstVertex ?? 0;
    const color = o.material.color;
    const range = owners.get(o);
    const bounds = parts && new T.Box3();
    normalMatrix.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < count; i++) {
      const j = base + i;
      const source = first + i;
      v.fromBufferAttribute(a.position, source).applyMatrix4(o.matrixWorld);
      if (range) range.bounds.expandByPoint(v);
      if (bounds) bounds.expandByPoint(v);
      n.fromBufferAttribute(a.normal, source).applyMatrix3(normalMatrix).normalize();
      pos.setXYZ(j, v.x, v.y, v.z);
      norm.setXYZ(j, n.x, n.y, n.z);
      col.setXYZ(j, color.r, color.g, color.b);
      if (surfaces && a.surface)
        surfaces.setXYZ(j, a.surface.getX(source), a.surface.getY(source), a.surface.getZ(source));
    }
    const size = ix?.count ?? count;
    if (parts) parts.push({ start: offset, count: size, bounds });
    if (range) {
      if (!range.count) {
        range.start = offset;
        ranges.push(range);
      }
      range.count += size;
    }
    for (let i = 0; i < size; i++) index[offset++] = base + (ix ? ix.getX(i) : i);
    base += count;
  });
  geo.computeBoundingSphere();
  if (parts?.length > 1) geo.userData.parts = parts;
  if (terrain) return terrainMesh(geo, ranges);
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function terrainMesh(geometry, ranges) {
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }));
  mesh.userData.occluders = ranges;
  mesh.castShadow = mesh.receiveShadow = true;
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
      body('#fff1b7', height * 0.26, height * 0.14, radius + 0.014);
      body('#fff1b7', height * 0.69, height * 0.14, radius + 0.014);
      body('#e85f38', height - 0.03, 0.08, radius + 0.019);
      body('#775070', height + 0.002, 0.025, radius * 0.44);
    } else if (theme === 'castle') {
      body('#7a7585', height / 2, height);
      for (const f of [0.15, 0.54, 0.87]) body('#a29aa5', height * f, 0.1, radius + 0.022);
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
      for (const f of [0.14, 0.78]) body('#50585a', height * f, height * 0.13, radius + 0.024);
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
      body('#abcbd0', height * 0.83, height * 0.25, radius + 0.015);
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
      for (const f of [0.15, 0.52, 0.9]) body('#f0c68e', height * f, height * 0.12, radius + 0.016);
      body('#75a9a0', height + 0.01, 0.03, radius * 0.63);
    } else if (theme === 'spooky') {
      body('#4f4a61', height / 2, height);
      body('#726c82', height * 0.83, height * 0.2, radius + 0.02);
      body('#43505e', height + 0.02, 0.05, radius * 0.74);
      shape(g, rock, '#98edcc', x, height + 0.31, z, radius * 0.35, 0.49, radius * 0.35, 0.8);
    } else {
      body('#896448', height / 2, height);
      body('#c39865', height - 0.012, 0.05, radius + 0.018);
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

export function courseMesh(theme, h, preview = false, staticProps) {
  const g = new Placement(),
    p = palette(theme, h);
  const occluders = [];
  ribbon(g, h, p, { block, shape, group, round, occluders });
  for (const obstacle of h.obstacles)
    if (!(h.finale?.kind === 'kraken' && obstacle.x === h.finale.x && obstacle.z === h.finale.z)) {
      const prop = group(g, 0, sample(h.track, obstacle.z).y, 0);
      courseObstacle(prop, theme, obstacle);
      occluders.push(prop);
    }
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
    const spatula = theme === 'kitchen';
    shape(g, geo, spatula ? '#919faa' : p.edge, r.x, 0.01, r.z, 1, 1, 1);
    const start = sample(h.track, r.z + f).y,
      rise = sample(h.track, r.z - f).y + u - start;
    const plate = group(g, r.x, start + rise / 2 + 0.033, r.z);
    plate.rotation.x = Math.atan2(rise, r.depth);
    const length = Math.hypot(rise, r.depth);
    block(plate, spatula ? '#d9e3df' : p.rail, 0, 0, 0, r.width, 0.044, length);
    for (const side of [-1, 1]) {
      block(plate, spatula ? '#8a9ca3' : p.edge, side * r.width * 0.47, 0.025, 0, 0.09, 0.024, length);
      for (const sign of [-1, 1])
        shape(plate, tube, '#514c4c', side * r.width * 0.43, 0.034, sign * length * 0.44, 0.054, 0.03, 0.054);
    }
    if (spatula) {
      for (let i = -2; i <= 2; i++) {
        const slot = group(plate, i * r.width * 0.143, 0.026, 0);
        const inset = '#657887';
        block(slot, inset, 0, 0, 0, 0.183, 0.015, length * 0.58);
        for (const sign of [-1, 1]) shape(slot, tube, inset, 0, 0, sign * length * 0.29, 0.092, 0.015, 0.092);
      }
    } else {
      for (let i = -1; i <= 1; i++)
        for (const side of [-1, 1]) {
          const stripe = block(
            plate,
            p.edge,
            side * r.width * 0.15,
            0.039,
            i * length * 0.225,
            r.width * 0.35,
            0.021,
            0.12,
          );
          stripe.rotation.y = -side * 0.44;
        }
    }
  }
  for (const dx of [-0.65, 0.65])
    shape(
      g,
      tube,
      '#faf1d6',
      h.tee.x + dx,
      (h.shortcut?.kind === 'bow' ? h.shortcut.y : sample(h.track, h.tee.z).y) + 0.025,
      h.tee.z,
      0.1,
      0.035,
      0.1,
    );
  if (staticProps) {
    g.add(staticProps);
    occluders.push(...staticProps.children);
  }
  // Draw the course and obstacles first. The depth test can then reject the
  // scenery and ground behind them before shading those pixels a second time.
  occluders.push(...scenery(g, theme, h));
  if (theme !== 'harbor') {
    const extent = Math.max(210, h.length * 5);
    block(g, p.land, 0, -1.7, 0, extent, 1.5, extent);
  }
  const mesh = batch(g, true, preview ? [] : occluders);
  finishFairway(mesh.material, h);
  const shared = new Set([box, ball, rock, tube, round, taper, peak, ring, pyramid]);
  g.traverse((o) => {
    if (o.isMesh && !shared.has(o.geometry)) {
      shared.add(o.geometry);
      o.geometry.dispose();
    }
  });
  staticProps?.removeFromParent().clear();
  return mesh;
}

// Keep the entire cup out of the scenery cutaway pass. The curved lip,
// inner sleeve and floor are one continuous surface with baked recess shading.
function cupLiner({ radius: r, slope }) {
  const profile = [
    [r + 0.087, -0.015, '#393327'],
    [r + 0.079, 0.009, '#734724'],
    [r + 0.068, 0.018, '#ffc362'],
    [r + 0.057, 0.021, '#ffe592'],
    [r + 0.052, 0.021, '#b88142'],
    [r + 0.046, 0.022, '#fff3cf'],
    [r + 0.017, 0.022, '#fffdf1'],
    [r + 0.004, 0.014, '#eadcbe'],
    [r, 0.002, '#baa47c'],
    [r, -0.035, '#735338'],
    [r, -0.048, '#393733'],
    [r, -0.062, '#859994'],
    [r, -0.106, '#657d78'],
    [r, -0.29, '#284442'],
    [r, -0.63, '#102626'],
    [r - 0.02, -cupDepth + 0.018, '#071617'],
    [r - 0.07, -cupDepth, '#122527'],
    [0.15, -cupDepth, '#183033'],
    [0.108, -cupDepth + 0.015, '#3a514a'],
    [0.086, -cupDepth + 0.015, '#213631'],
    [0.078, -cupDepth, '#091719'],
    [0, -cupDepth, '#071312'],
  ];
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    80,
  );
  const pos = geo.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const color = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const [, y, tint] = profile[i % profile.length];
    const z = pos.getZ(i);
    pos.setY(i, y + z * slope * T.MathUtils.smoothstep(y, -0.63, -0.12));
    const side = (0.65 * pos.getX(i) - 0.76 * z) / r;
    color.set(tint).multiplyScalar(y < -0.04 ? 0.83 + side * 0.46 : 0.93 + side * 0.18);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  geo.setAttribute('color', colors);
  return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
}

function pennant(color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#ffefd2';
  ctx.fillRect(0, 0, 14, c.height);
  ctx.fillRect(22, 0, 4, c.height);
  ctx.fillRect(36, 9, 220, 3);
  ctx.fillRect(36, 116, 220, 3);
  ctx.beginPath();
  ctx.moveTo(81, 84);
  ctx.lineTo(120, 31);
  ctx.lineTo(159, 84);
  ctx.lineTo(150, 84);
  ctx.lineTo(120, 45);
  ctx.lineTo(90, 84);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(120, 78, 12, 0, Math.PI * 2);
  ctx.fill();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const cloth = new T.PlaneGeometry(1.59, 0.78, 18, 6);
  const position = cloth.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = cloth.attributes.uv.getX(i),
      v = cloth.attributes.uv.getY(i);
    position.setX(i, 1.59 * u - 0.235 * u * (1 - Math.abs(2 * v - 1)));
    position.setY(i, (v - 1) * 0.78);
  }
  return new T.Mesh(cloth, new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.82 }));
}

// Bake rigid pieces in the local coordinates of each joint. Retain the joint
// itself so hinges, rollers and each obstacle's camera fade stay independent.
function batchJoint(joint) {
  const buckets = new Map();
  for (const piece of joint.children) {
    if (piece.children.length) batchJoint(piece);
    if (!piece.isMesh || piece.children.length || piece.userData.animated) continue;
    const m = piece.material;
    if (!m.isMeshStandardMaterial || m.map || m.vertexColors || m.transparent || m.emissive.getHex())
      continue;
    const key = [
      m.side,
      m.roughness,
      m.metalness,
      m.flatShading,
      piece.castShadow,
      piece.receiveShadow,
    ].join();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(piece);
  }
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue;
    const group = new T.Group();
    group.add(...parts);
    const mesh = batch(group);
    const first = parts[0];
    mesh.material.copy(first.material);
    mesh.material.color.setHex(0xffffff);
    mesh.material.vertexColors = true;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    joint.add(mesh);
  }
}

// The terrain worker needs the exact same fixed props as the local builder.
// The moving joints stay on the main thread with their simulation callbacks.
export function courseRigs(h) {
  const root = new T.Group();
  const animateRoute = shortcutActor(root, h, batch);
  const animateFinale = finaleActor(root, h);
  const staticProps = new T.Group();
  for (const rig of root.children) {
    for (const part of [...rig.children]) {
      if (
        part.geometry?.type === 'BoxGeometry' &&
        !part.userData.animated &&
        !part.material.emissive.getHex()
      )
        staticProps.attach(part);
    }
  }
  return { root, staticProps, animateRoute, animateFinale };
}

export function animatedWorld(theme, h) {
  const { root, staticProps, animateRoute, animateFinale } = courseRigs(h);
  const actors = [],
    l = h.length / 2,
    w = h.width / 2;
  const add = (model, move) => {
    const mesh = batch(model);
    root.add(mesh);
    actors.push((t) => move(mesh, t));
  };
  // Wings, wisps and steam all use the same low-poly shape. Keep each
  // animation's pivot, then upload a single array of transforms per frame.
  const instances = [];
  const addInstance = (model, move) => {
    const piece = model.children[0];
    piece.updateMatrix();
    instances.push({ model, piece, move });
  };
  // A route or finale may contain several separate obstacles. A moving
  // hazard or trick, on the other hand, travels as a unit.
  const occluders = root.children.flatMap((rig) => rig.children);
  const propsStart = root.children.length;
  const animateTricks = trickActors(root, h, theme);
  const moveHazard = movingKit(root, h, palette(theme, h), theme);
  occluders.push(...root.children.slice(propsStart));
  for (const joint of occluders) batchJoint(joint);
  const cup = cupPlacement(h);
  const green = group(root, cup.x, cup.y, cup.z);
  green.add(cupLiner(cup));
  const stick = group(green, 0, 0, 0);
  const model = new T.Group();
  shape(model, ball, '#e3a652', 0, 3.55, 0, 0.11, 0.11, 0.11);
  shape(model, tube, '#faedcd', 0, 1.375, 0, 0.045, 4.25, 0.045);
  for (let i = 0; i < 3; i++) shape(model, tube, '#c65f4c', 0, 0.7 + i * 0.83, 0, 0.048, 0.36, 0.048);
  const pole = batch(model);
  const flag = pennant(palette(theme, h).accent);
  const flagGeo = flag.geometry;
  flag.position.y = 3.48;
  stick.add(pole, flag);
  flag.material.transparent = pole.material.transparent = true;
  const dark = '#364c50',
    white = '#ffedcc';
  if (theme === 'harbor') {
    const surface = new T.Mesh(
      new T.PlaneGeometry(Math.max(185, 5 * h.length), Math.max(185, 5 * h.length)),
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader:
          'varying vec2 sea;void main(){sea=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec2 sea;uniform float time;void main(){
        vec2 p = sea + .21 * vec2(sin(sea.y*1.3+time*.68),sin(sea.x*.49-time*.75));
        float swell=.5+.5*sin(p.x*.24+p.y*.47+time*.42)*cos(p.y*.38+time*.23);
        float wave=sin(p.y*2.8+time*1.23+sin(p.x*.75+time*.34)*1.21);
        float ripple = sin(p.y*8.15+sin(p.x*2.52-time*.53)*1.08+time*1.8);
        float glint=smoothstep(.63,.95,wave)*smoothstep(.58,1.,ripple);
        float distanceFade=smoothstep(8.,50.,length(sea));
        vec3 lagoon=mix(vec3(.035,.34,.36),vec3(.12,.56,.52),swell);
        vec3 water=mix(lagoon,vec3(.046,.28,.36),distanceFade);
        water+=vec3(.39,.42,.34)*glint*(1.-distanceFade);
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
      }`,
      }),
    );
    surface.rotation.x = -Math.PI / 2;
    surface.renderOrder = 8;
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
        addInstance(wing, (m, t) => {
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
      addInstance(steam, (m, t) => {
        const f = (t * 0.18 + i * 0.2) % 1;
        m.position.set(-w - 5 + Math.sin(f * 6) * 0.65, 7.6 + f * 3.1, -l + 1);
        m.scale.setScalar(Math.sin(Math.PI * f) * 0.85 + 0.01);
      });
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const flame = new T.Group();
      shape(flame, rock, '#b3ffde', 0, 0, 0, 0.18, 0.42, 0.18);
      addInstance(flame, (m, t) => {
        m.position.set(
          (i % 2 ? 1 : -1) * (w + 1.9) + Math.sin(t + i) * 0.7,
          1.4 + Math.sin(t * 1.4 + i) * 0.6,
          -l + i * 3.8,
        );
        m.rotation.y = t;
      });
    }
  }
  if (instances.length) {
    const flock = new T.InstancedMesh(
      rock.clone(),
      new T.MeshStandardMaterial({ roughness: 0.93 }),
      instances.length,
    );
    flock.castShadow = flock.receiveShadow = true;
    flock.instanceMatrix.setUsage(T.DynamicDrawUsage);
    instances.forEach(({ piece }, i) => flock.setColorAt(i, piece.material.color));
    root.add(flock);
    const transform = new T.Matrix4();
    actors.push((t) => {
      for (let i = 0; i < instances.length; i++) {
        const { model, piece, move } = instances[i];
        move(model, t);
        model.updateMatrix();
        flock.setMatrixAt(i, transform.multiplyMatrices(model.matrix, piece.matrix));
      }
      flock.instanceMatrix.needsUpdate = true;
      flock.computeBoundingSphere();
    });
  }
  return {
    root,
    staticProps,
    cup,
    occluders,
    update(t, simulationTime = t, player, lift = 0) {
      animateRoute?.(simulationTime, player);
      animateTricks(simulationTime);
      moveHazard(simulationTime);
      animateFinale?.(simulationTime);
      stick.visible = lift < 1;
      stick.position.y = lift * 1.72;
      pole.castShadow = lift < 0.2;
      pole.material.opacity = flag.material.opacity = 1 - lift;
      for (const move of actors) move(t);
      if (!stick.visible) return;
      const a = flagGeo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i);
        const v = flagGeo.attributes.uv.getY(i);
        const wave = x * 4.25 - t * 3.25 + 0.6 * v;
        a.setY(i, (v - 1) * 0.78 + x * (0.035 * Math.sin(wave + 0.9) - 0.035));
        a.setZ(i, x * (0.147 * Math.sin(wave) + 0.038 * Math.sin(2.42 * wave)));
      }
      a.needsUpdate = true;
      flagGeo.computeVertexNormals();
    },
    dispose() {
      root.traverse((o) => {
        if (o.isMesh) {
          if (o.isInstancedMesh) o.dispose();
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        }
      });
    },
  };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { CameraFades, Sightline } from '../../src/PocketGolf.Web/wwwroot/js/sightline.js';

const eye = new T.Vector3(0, 0.32, 6);
const ball = new T.Vector3(0, 0.32, 0);

function fixture() {
  // Three adjoining panels in one static batch. Only the middle one can fade.
  const geometry = new T.PlaneGeometry(6, 2, 3, 1).translate(0, 0.5, 2);
  geometry.clearGroups();
  const terrain = new T.Mesh(geometry, new T.MeshStandardMaterial());
  const bounds = new T.Box3(new T.Vector3(-1, -0.5, 2), new T.Vector3(1, 1.5, 2));
  terrain.userData.occluders = [{ start: 6, count: 6, bounds, step: 0 }];
  const root = new T.Group();
  const bar = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial());
  const trim = bar.clone();
  trim.position.x = 2;
  const gate = new T.Group();
  gate.add(bar, trim);
  gate.position.set(0, 0.5, 4);
  const post = bar.clone();
  post.position.x = 3;
  const field = new T.Mesh(bar.geometry, new T.MeshBasicMaterial({ transparent: true, opacity: 0.31 }));
  field.position.z = 3;
  root.add(gate, post, field);
  const fades = new CameraFades(terrain, { root, occluders: [gate, post, field] });
  return { fades, terrain, bar, trim, gate, post, field };
}

test('probe stops at the ball, clears an open arch and catches the near rail at ball height', () => {
  const line = new Sightline();
  line.set(eye, ball);
  const hoop = new T.Mesh(new T.TorusGeometry(1, 0.12, 8, 24));
  hoop.position.set(0, 0.32, 3);
  hoop.updateMatrixWorld();
  assert.equal(line.hitsMesh(hoop), false);
  const rail = new T.Mesh(new T.BoxGeometry(4, 0.35, 0.15).toNonIndexed());
  for (const [z, blocked] of [
    [-0.4, false],
    [0.44, true],
    [9, false],
  ]) {
    rail.position.set(0, 0.175, z);
    rail.updateMatrixWorld();
    assert.equal(line.hitsMesh(rail), blocked);
  }
  const floor = new T.Mesh(new T.PlaneGeometry(10, 10).rotateX(-Math.PI / 2));
  assert.equal(line.hitsMesh(floor), false);
});

test('one continuous translucent range per blocked prop, with a smooth return to the original batch', () => {
  const { fades, terrain } = fixture();
  const solid = terrain.material;
  fades.update(eye, ball, 0.03);
  const alpha = () => terrain.material[terrain.geometry.groups[1].materialIndex].opacity;
  const first = alpha();
  assert.ok(first > 0 && first < 1);
  fades.update(eye, ball, 0.1);
  assert.ok(alpha() > 0 && alpha() < first);
  assert.deepEqual(
    terrain.geometry.groups.map((g) => [g.start, g.count, !!g.materialIndex]),
    [
      [0, 6, false],
      [6, 6, true],
      [12, 6, false],
    ],
  );
  assert.equal(terrain.material[0], solid);
  const side = new T.Vector3(8, 1, 2);
  fades.update(side, ball, 0.05);
  assert.ok(alpha() < 1);
  fades.update(side, ball, 0.2);
  assert.equal(terrain.material, solid);
  assert.equal(terrain.geometry.groups.length, 0);
  fades.dispose();
});

test('a moving gate fades as a unit without dimming a separate post with the same material', () => {
  const { fades, gate, bar, trim, post, field } = fixture();
  const normal = post.material;
  fades.update(eye, ball, 0, true);
  assert.ok(bar.material.transparent && bar.material.opacity < 1);
  assert.equal(trim.material.opacity, bar.material.opacity);
  assert.equal(post.material.opacity, 1);
  assert.equal(field.material.opacity, 0.31);
  assert.equal(bar.children[0].material.colorWrite, false);
  gate.position.x = 5;
  fades.update(eye, ball, 0.3);
  assert.equal(bar.material, normal);
  assert.equal(trim.material, normal);
  assert.equal(bar.children.length, 0);
  fades.dispose();
});

test('overview and course disposal immediately remove all active fades and depth passes', () => {
  const { fades, terrain, bar } = fixture();
  const normal = terrain.material;
  fades.update(eye, ball, 0.2);
  assert.ok(Array.isArray(terrain.material));
  fades.update(eye, null, 0);
  assert.equal(terrain.material, normal);
  assert.equal(bar.material.transparent, false);
  fades.update(eye, ball, 0.2);
  fades.dispose();
  assert.equal(terrain.material, normal);
  assert.equal(terrain.children.length, 0);
  assert.equal(bar.children.length, 0);
});

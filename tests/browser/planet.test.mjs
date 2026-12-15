import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { planetSystem } from '../../src/PocketGolf.Web/wwwroot/js/planet.js';
import { BallTrail } from '../../src/PocketGolf.Web/wwwroot/js/ball-trail.js';
import { trailLimit } from '../../src/PocketGolf.Web/wwwroot/js/trail-path.js';
import { skins } from '../../src/PocketGolf.Web/wwwroot/js/finishes.js';
import { ballRadius } from '../../src/PocketGolf.Web/wwwroot/js/cup.js';

test('the ring clears the turf and the opaque sphere at every tilt and retracts at the cup', (t) => {
  const planet = planetSystem(new T.Texture());
  t.after(planet.dispose);
  const camera = new T.PerspectiveCamera();
  const [ring, sky] = planet.system.children;
  assert.ok(ring.material.depthTest && !ring.material.depthWrite);
  const point = new T.Vector3();
  const positions = ring.geometry.attributes.position;
  for (let frame = 0; frame < 60; frame++) {
    planet.update(camera, frame * 0.4, 1, true);
    for (let i = 0; i < positions.count; i += 17) {
      point.fromBufferAttribute(positions, i).applyQuaternion(ring.quaternion);
      assert.ok(point.y + planet.system.position.y > 0);
      assert.ok(point.length() > ballRadius);
    }
  }
  planet.update(camera, 1, 1, false);
  assert.ok(planet.system.visible && !sky.visible);
  planet.update(camera, 1, 0.5, true);
  assert.ok(planet.system.scale.x < 1);
  planet.update(camera, 1, 0, true);
  assert.equal(planet.system.visible, false);
});

test('two planets share the ring, but the moon and the wake belong to their own ball', (t) => {
  const a = planetSystem(new T.Texture()),
    b = planetSystem(new T.Texture());
  t.after(a.dispose);
  t.after(b.dispose);
  const camera = new T.PerspectiveCamera(),
    pos = new T.Vector3();
  const [ring, sky] = a.system.children,
    [otherRing, otherSky] = b.system.children;
  assert.equal(ring.geometry, otherRing.geometry);
  assert.equal(sky.material, otherSky.material);
  assert.notEqual(sky.geometry, otherSky.geometry);
  const attribute = sky.geometry.attributes.position;
  a.update(camera, 0, 1, true);
  const moon = attribute.array.slice(0, 12);
  const rest = sky.geometry.drawRange.count;
  camera.rotation.y = Math.PI / 3;
  a.update(camera, 2, 1, true, pos, [pos, new T.Vector3(1, 0, 1), new T.Vector3(0, 1, 2)]);
  assert.ok(sky.geometry.drawRange.count > rest);
  assert.notDeepEqual(attribute.array.slice(0, 12), moon);
  assert.ok(attribute.array.every(Number.isFinite));
  a.update(camera, 3, 1, true, pos);
  assert.equal(sky.geometry.drawRange.count, rest);
});

test('ribbons follow the path and never draw through a portal or a stopped ball', (t) => {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  for (const id of Object.keys(skins)) {
    const trail = new BallTrail(scene, id);
    t.after(() => trail.dispose());
    const pos = new T.Vector3();
    trail.sample(pos, 0, 0);
    assert.equal(trail.points.length, 0);
    for (let i = 1; i <= 25; i++) {
      pos.x += 0.12;
      pos.y = Math.sin(i / 10);
      trail.sample(pos, 10, i * 10);
    }
    trail.draw(camera, 250, true);
    const {
      points,
      ink: { mesh },
    } = trail;
    assert.ok(mesh.visible && points.length <= trailLimit);
    const geometry = mesh.geometry;
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(geometry.attributes.color.array.every(Number.isFinite));
    assert.ok(geometry.drawRange.count <= geometry.index.count);
    assert.ok(Math.max(...geometry.index.array) < geometry.attributes.position.count);
    pos.z += 5;
    trail.sample(pos, 8, 270);
    trail.draw(camera, 270, true);
    assert.ok(!mesh.visible && points.length === 1);
    trail.sample(pos, 0, 270 + trail.lifetime);
    trail.draw(camera, 270 + trail.lifetime, true);
    assert.ok(!mesh.visible && points.length === 0);
  }
});

test('all trails stay in their single mesh budget across jumps, curves and both detail levels', () => {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  camera.position.set(0, 4, 8);
  camera.lookAt(0, 0, 0);
  for (const id of Object.keys(skins)) {
    const trail = new BallTrail(scene, id);
    const { ink } = trail;
    assert.equal(scene.children.length, 1);
    for (let i = 0; i <= 110; i++) {
      const airborne = i > 75 && i < 96;
      trail.sample(
        { x: Math.cos(i * 0.06), y: airborne ? 0.72 : 0, z: -i * 0.44 },
        23,
        i * 4,
        0,
        0,
        !airborne,
      );
    }
    for (const detail of [false, true]) {
      trail.draw(camera, 440, detail);
      assert.ok(ink.vertices > 0 && ink.vertices <= ink.position.count, id);
      assert.ok(ink.indices > 0 && ink.indices <= ink.index.count, id);
      assert.equal(ink.mesh.geometry.drawRange.count, ink.indices);
      assert.ok(
        ink.index.array.subarray(0, ink.indices).every((i) => i < ink.vertices),
        id,
      );
      assert.ok(ink.position.array.every(Number.isFinite), id);
      assert.ok(ink.rgba.array.every(Number.isFinite), id);
    }
    trail.dispose();
    assert.equal(scene.children.length, 0);
  }
});

test('fire hugs a sloped deck and only floating embers remain during a jump', () => {
  const camera = new T.PerspectiveCamera();
  const trail = new BallTrail(new T.Scene(), 'ember');
  for (const grounded of [true, false]) {
    trail.clear();
    for (let i = 0; i < 15; i++) {
      trail.sample({ x: i * 0.21, y: grounded ? 2 : 4, z: 0 }, 10, i * 21, 2, 0.27, grounded);
    }
    trail.draw(camera, 294, true);
    const { position, vertices } = trail.ink;
    for (let i = 0; i < vertices; i++) {
      const aboveDeck = position.getY(i) - 2 - 0.27 * position.getZ(i);
      assert.ok(aboveDeck > (grounded ? -0.02 : 1.7));
    }
  }
  trail.dispose();
});

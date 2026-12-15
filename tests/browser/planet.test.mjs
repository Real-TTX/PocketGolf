import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { planetSystem } from '../../src/PocketGolf.Web/wwwroot/js/planet.js';
import { Feedback } from '../../src/PocketGolf.Web/wwwroot/js/feedback.js';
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
  const feedback = new Feedback(new T.Scene());
  t.after(() => feedback.dispose());
  for (const [id, style] of Object.entries(skins)) {
    const pos = new T.Vector3();
    assert.equal(feedback.trail(id, pos, 0, style, 0), undefined);
    for (let i = 1; i <= 25; i++) {
      pos.x += 0.12;
      pos.y = Math.sin(i / 10);
      feedback.trail(id, pos, 10, style, i * 10);
    }
    const { mesh, points } = feedback.trails.get(id);
    assert.ok(mesh.visible && points.length <= 18);
    const geometry = mesh.geometry;
    assert.ok(geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(geometry.attributes.color.array.every(Number.isFinite));
    assert.ok(geometry.drawRange.count <= geometry.index.count);
    assert.ok(Math.max(...geometry.index.array) < geometry.attributes.position.count);
    pos.z += 5;
    assert.equal(feedback.trail(id, pos, 8, style, 270), undefined);
    assert.ok(!mesh.visible && points.length === 1);
    feedback.trail(id, pos, 0, style, 600);
    assert.ok(!mesh.visible && points.length === 0);
  }
});

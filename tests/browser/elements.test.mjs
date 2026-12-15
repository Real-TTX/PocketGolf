import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { animateFlecks, flecks, skins } from '../../src/PocketGolf.Web/wwwroot/js/finishes.js';

const ids = ['frost', 'plasma', 'honey', 'koi', 'pulse', 'comet', 'neon', 'star', 'ember'];
function particles(t, id) {
  const mesh = flecks(skins[id]);
  t.after(() => {
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  });
  return mesh;
}

test('idle effects keep distinct silhouettes within the ball preview and out of adjacent tee slots', (t) => {
  const shapes = new Set();
  const point = new Vector3();
  const matrix = new Matrix4();
  for (const id of ids) {
    const mesh = particles(t, id);
    const vertices = mesh.geometry.attributes.position;
    shapes.add(vertices.array.join(','));
    assert.equal(vertices.count, mesh.geometry.attributes.color.count);
    for (let frame = 0; frame < 16; frame++) {
      animateFlecks(mesh, skins[id], frame * 0.37, 0, 0, 0);
      assert.ok(mesh.visible);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        for (let j = 0; j < vertices.count; j++) {
          point.fromBufferAttribute(vertices, j).applyMatrix4(matrix);
          assert.ok(Math.hypot(point.x, point.z) < 0.495, id);
          assert.ok(point.y > -0.02 && point.y < 0.82, id);
        }
      }
    }
  }
  assert.equal(shapes.size, ids.length);
});

test('switching between other balls does not change animation or replace the instance buffers', (t) => {
  const batches = ids.map((id) => particles(t, id));
  const data = batches.map((mesh) => mesh.instanceMatrix.array);
  const poses = batches.map((mesh, i) => {
    animateFlecks(mesh, skins[ids[i]], 1.2, 0, 0, 0);
    return data[i].slice();
  });
  for (let i = batches.length - 1; i >= 0; i--) {
    const mesh = batches[i];
    const style = skins[ids[i]];
    animateFlecks(mesh, style, 1.2, -18, 19, 1);
    assert.ok(data[i].every(Number.isFinite));
    assert.notDeepEqual(data[i], poses[i]);
    animateFlecks(mesh, style, 1.2, 0, 0, 0);
    assert.equal(mesh.instanceMatrix.array, data[i]);
    assert.deepEqual(data[i], poses[i]);
  }
});

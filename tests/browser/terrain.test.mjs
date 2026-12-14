import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { courseMesh } from '../../src/PocketGolf.Web/wwwroot/js/world.js';
import { sample } from '../../src/PocketGolf.Web/wwwroot/js/track.js';

const hole = {
  name: 'Climb',
  par: 3,
  width: 14,
  length: 24,
  tee: { x: -1, z: 10 },
  cup: { x: -1, z: -10 },
  cupRadius: 0.62,
  obstacles: [],
  track: {
    sections: [
      { z: 12, x: -1, y: 0.5, half: 3 },
      { z: 4, x: 2, y: 2, half: 4 },
      { z: -4, x: 2, y: 3, half: 2.8 },
      { z: -12, x: -1, y: 0, half: 2 },
    ],
    span: { kind: 'bridge', first: 1, last: 2 },
    lie: { kind: 'sand', x: -1, z: 9, width: 1, depth: 2 },
  },
};

test('packed grass and plank faces keep both edge distances and both windings', () => {
  const mesh = courseMesh('alpine', hole);
  const { position, normal, surface } = mesh.geometry.attributes;
  const counts = { 1: 0, 2: 0, '-1': 0 };
  for (let i = 0; i < surface.count; i++) {
    const kind = surface.getX(i);
    if (!kind) continue;
    counts[kind]++;
    if (kind === -1) continue; // Seams sit just above the deck.
    const section = sample(hole.track, position.getZ(i));
    const x = position.getX(i) - section.x;
    assert.ok(Math.abs(position.getY(i) - section.y) < 1e-5);
    assert.ok(Math.abs(surface.getY(i) - (section.half + x)) < 1e-5);
    assert.ok(Math.abs(surface.getZ(i) - (section.half - x)) < 1e-5);
    assert.equal(normal.getY(i) > 0, (counts[kind] - 1) % 12 < 6);
  }
  // Two six-strip greens, sixteen boards, one inlay per board.
  assert.deepEqual(counts, { 1: 12 * 12, 2: 16 * 12, '-1': 16 * 12 });
});

test('each baked obstruction keeps a separate index span without floor faces', () => {
  const mesh = courseMesh('castle', hole);
  const { index, attributes } = mesh.geometry;
  const point = new T.Vector3();
  let end = 0;
  for (const { start, count, bounds } of mesh.userData.occluders) {
    assert.ok(start >= end && count > 0);
    end = start + count;
    const box = bounds.clone().expandByScalar(1e-5);
    for (let i = start; i < end; i++) {
      const vertex = index.getX(i);
      assert.equal(attributes.surface.getX(vertex), 0);
      assert.ok(box.containsPoint(point.fromBufferAttribute(attributes.position, vertex)));
    }
  }
  assert.ok(end > 0 && end <= index.count);
});

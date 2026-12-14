import test from 'node:test';
import assert from 'node:assert/strict';
import { NextHole } from '../../src/PocketGolf.Web/wwwroot/js/preload.js';
import { courseMesh } from '../../src/PocketGolf.Web/wwwroot/js/world.js';

const hole = {
  name: 'Test green',
  par: 3,
  width: 14,
  length: 30,
  cup: { x: 1, z: -11 },
  tee: { x: 0, z: 12 },
  cupRadius: 0.62,
  obstacles: [],
  track: {
    sections: [15, -15].map((z) => ({ x: 0, y: 0, z, half: 4 })),
    span: { kind: 'none' },
    mover: { kind: 'none' },
    lie: { kind: 'sand', x: -3, z: 0, width: 1, depth: 2 },
  },
};

function fixture(t) {
  const saved = { Worker: globalThis.Worker, document: globalThis.document, self: globalThis.self };
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  const sent = [];
  globalThis.Worker = class {
    postMessage(data) {
      sent.push(structuredClone(data));
    }
    terminate() {
      this.terminated = true;
    }
  };
  const next = new NextHole();
  t.after(() => {
    next.dispose();
    Object.assign(globalThis, saved);
  });
  return { next, sent };
}

test('the real worker transfers the same geometry and camera bounds as a synchronous build', async (t) => {
  const { next, sent } = fixture(t);
  globalThis.self = {
    postMessage(data, transfer) {
      next.worker.onmessage({ data: structuredClone(data, { transfer }) });
      assert.equal(data.buffers.position.byteLength, 0);
    },
  };
  await import('../../src/PocketGolf.Web/wwwroot/js/terrain-worker.js');
  let compiled;
  const ready = next.prepare('harbor', hole, (world) => (compiled = world));
  self.onmessage({ data: sent[0] });
  await ready;
  const world = next.take('harbor', structuredClone(hole));
  assert.ok(world && world === compiled);
  assert.equal(next.take('harbor', hole), undefined);
  const expected = courseMesh('harbor', hole);
  const geometry = world.terrain.geometry;
  for (const [name, attr] of Object.entries(expected.geometry.attributes))
    assert.deepEqual(geometry.attributes[name].array, attr.array);
  assert.deepEqual(geometry.index.array, expected.geometry.index.array);
  assert.deepEqual(geometry.boundingSphere, expected.geometry.boundingSphere);
  assert.deepEqual(world.terrain.userData.occluders, expected.userData.occluders);
  world.actors.dispose();
  world.terrain.material.dispose();
  geometry.dispose();
});

test('a late reply cannot replace a different hole, and the foreground never waits', async (t) => {
  const { next, sent } = fixture(t);
  const first = next.prepare('castle', hole);
  assert.equal(next.take('castle', hole), undefined);
  await first;
  const second = next.prepare('harbor', hole);
  next.worker.onmessage({ data: { id: sent[0].id } });
  assert.ok(!next.spare && !next.disabled);
  const worker = next.worker;
  next.dispose();
  await second;
  assert.equal(worker.terminated, true);
});

test('a blocked worker falls back to local construction for the rest of the session', async (t) => {
  const { next, sent } = fixture(t);
  const first = next.prepare('harbor', hole);
  next.worker.onerror();
  await first;
  assert.equal(next.take('harbor', hole), undefined);
  next.prepare('castle', hole);
  assert.equal(sent.length, 1);
});

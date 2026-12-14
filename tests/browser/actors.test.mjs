import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { animatedWorld } from '../../src/PocketGolf.Web/wwwroot/js/world.js';
import { cargoBottom } from '../../src/PocketGolf.Web/wwwroot/js/seventh.js';
import { Sightline } from '../../src/PocketGolf.Web/wwwroot/js/sightline.js';
import { PutterSweep } from '../../src/PocketGolf.Web/wwwroot/js/putter-sweep.js';

function fixture(t, theme, options) {
  // Only the pennant texture needs a canvas. No rendering context is needed
  // to verify the real mesh hierarchy, instance buffers and animation clocks.
  const context = new Proxy({}, { get: () => () => {} });
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const actors = animatedWorld(theme, {
    width: 14,
    length: 40,
    cup: { x: 0, z: -16 },
    cupRadius: 0.62,
    track: {
      sections: [20, -20].map((z) => ({ x: 0, y: 0, z, half: 7 })),
      mover: { kind: 'none' },
      span: { kind: 'none' },
    },
    ...options,
  });
  t.after(() => actors.dispose());
  return actors;
}

test('one moving cargo mesh, two live cables and individual fixed crane supports', (t) => {
  const shortcut = { kind: 'crane', x: 0, nearZ: 1, farZ: -10, width: 4.4, rate: 1.1, variant: 2 };
  const scene = fixture(t, 'harbor', { shortcut });
  const load = scene.occluders.find((part) => part.isGroup);
  const cables = scene.occluders.filter((part) => part.geometry?.type === 'BoxGeometry');
  assert.equal(cables.length, 2);
  assert.equal(load.children.length, 1);
  assert.equal(load.children[0].geometry.index.count, 16 * 36);
  assert.ok(scene.staticProps.children.length >= 40);
  const foot = scene.staticProps.children[0];
  const start = foot.position.clone();
  for (const time of [0, 1.5, 4]) {
    scene.update(time);
    assert.equal(load.position.y, cargoBottom(shortcut, time));
    for (const cable of cables) {
      assert.ok(Math.abs(cable.position.y + cable.scale.y / 2 - 6.9) < 1e-6);
      assert.ok(Math.abs(cable.position.y - cable.scale.y / 2 - load.position.y - 1.65) < 1e-6);
    }
    assert.ok(foot.position.equals(start));
  }
});

test('buoy lamps retain their glow and instanced wings still flap when the flag is lifted', (t) => {
  const peg = { kind: 'peg', skin: 'buoy', radius: 0.83, z: 4, angle: 0, phase: 0, rate: 0, travel: 0 };
  const scene = fixture(t, 'harbor', { tricks: [-3, 3].map((x) => ({ ...peg, x })) });
  assert.equal(scene.occluders.length, 2);
  for (const buoy of scene.occluders) {
    assert.equal(buoy.children.length, 2);
    assert.ok(buoy.children.some((m) => m.material.vertexColors));
    assert.ok(buoy.children.some((m) => m.material.emissive.getHex() === 0xff8c21));
  }
  const wings = scene.root.children.find((o) => o.isInstancedMesh);
  assert.equal(wings.count, 12);
  scene.update(0);
  const before = wings.instanceMatrix.array.slice();
  scene.update(1, 1, null, 1);
  assert.notDeepEqual(wings.instanceMatrix.array, before);
  assert.ok(Number.isFinite(wings.boundingSphere.radius));
});

test('part bounds give the same camera and blade contacts as the complete moving mesh', (t) => {
  const scene = fixture(t, 'harbor', {
    tricks: [
      { kind: 'peg', skin: 'barrel', x: -4, z: 3, radius: 1, angle: 0.7, phase: 0, rate: 1, travel: 1 },
    ],
  });
  const mesh = scene.occluders[0].getObjectByProperty('isMesh', true);
  const data = mesh.geometry.userData;
  assert.ok(data.parts?.length > 1);
  const line = new Sightline();
  const fades = { ranges: [], moving: [{ parts: [{ mesh }] }] };
  const pivot = new T.Group();
  const head = new T.Group();
  head.position.z = 1;
  const sweep = new PutterSweep(new T.Box3(new T.Vector3(-0.2, 0.1, -0.1), new T.Vector3(0.2, 0.3, 0.1)));
  const probe = () => {
    const result = [];
    for (const time of [0, 1, 3]) {
      scene.update(time);
      scene.root.updateMatrixWorld(true);
      for (let x = -6.5; x <= -1.5; x += 0.25) {
        line.set(new T.Vector3(x, 0.35, 7), new T.Vector3(x, 0.35, 1));
        pivot.position.set(x, 0, 2);
        result.push([line.hitsMesh(mesh), sweep.blocked(pivot, head, fades)]);
      }
    }
    return result;
  };
  const optimized = probe();
  assert.ok(optimized.some(([camera, club]) => camera && club));
  assert.ok(optimized.some(([camera, club]) => !camera && !club));
  delete data.parts;
  assert.deepEqual(optimized, probe());
});

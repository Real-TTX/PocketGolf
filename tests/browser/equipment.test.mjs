import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { clubs, Putter } from '../../src/PocketGolf.Web/wwwroot/js/putter.js';
import { animateFlecks, flecks, skins } from '../../src/PocketGolf.Web/wwwroot/js/finishes.js';

test('club finishes switch independently and use three opaque draws with matching faded fittings', (t) => {
  const putter = new Putter(new T.Scene());
  t.after(() => putter.dispose());
  const original = putter.head;
  for (const [id, finish] of Object.entries(clubs)) {
    putter.equip(id);
    assert.equal(putter.finishId, id);
    assert.equal(putter.head.children.filter((mesh) => mesh.visible).length, 3);
    assert.equal(putter.club.stripe.color.getHexString(), finish.trim.slice(1));
    assert.ok(putter.club.sweep.blade.max.x < 0.8, 'shaft must not become part of the swept face');
    putter.setFade(1);
    assert.ok(putter.club.materials.every((m) => m.transparent && m.opacity < 0.5));
  }
  putter.equip('not-a-finish');
  assert.equal(putter.head, original);
  assert.ok(putter.club.materials.every((m) => !m.transparent && m.opacity === 1));
});

test('club lights build with charge and the hit burst is transient and respects reduced motion', (t) => {
  const putter = new Putter(new T.Scene());
  t.after(() => putter.dispose());
  putter.equip('glacier');
  putter.root.visible = true;
  putter.effects(0, false);
  const base = putter.club.stripe.emissiveIntensity;
  putter.pull = 0.9;
  putter.effects(120, false);
  assert.ok(putter.club.stripe.emissiveIntensity > base);
  assert.equal(putter.burst.visible, false);
  putter.strike(200, 0.9, true);
  putter.effects(280, false);
  assert.ok(putter.burst.visible && putter.burst.instanceMatrix.array.every(Number.isFinite));
  putter.effects(300, true);
  assert.equal(putter.burst.visible, false);
  putter.effects(510, false);
  assert.equal(putter.burst.visible, false);
});

test('element effects share one batch per ball and remain visible at rest', () => {
  for (const style of Object.values(skins)) {
    const mesh = flecks(style);
    if (!style.trail || style === skins.cosmic) {
      assert.equal(mesh, undefined);
      continue;
    }
    assert.ok(mesh.isInstancedMesh && !mesh.visible);
    animateFlecks(mesh, style, 0.21, 20, -8, 1);
    assert.ok(mesh.visible && mesh.instanceMatrix.array.every(Number.isFinite));
    animateFlecks(mesh, style, 0.31, 0, 0, 0);
    assert.ok(mesh.visible && mesh.instanceMatrix.array.every(Number.isFinite));
    mesh.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

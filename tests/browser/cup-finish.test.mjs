import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { CupFinish, scoringBall } from '../../src/PocketGolf.Web/wwwroot/js/cup-finish.js';
import {
  dropMs,
  finishEndMs,
  sampleSink,
  scoreDelay,
  startSink,
  suctionMs,
} from '../../src/PocketGolf.Web/wwwroot/js/cup.js';
import { skins } from '../../src/PocketGolf.Web/wwwroot/js/finishes.js';
import { spectatorTarget } from '../../src/PocketGolf.Web/wwwroot/js/spectator.js';

const cup = { x: 2, y: 1, z: -6, radius: 0.62, slope: 0.14 };
const radius = (p) => Math.hypot(p.x - cup.x, p.z - cup.z);

test('sound and label wait for the vortex only when motion is enabled', () => {
  assert.equal(scoreDelay('cosmic', false), suctionMs);
  assert.equal(scoreDelay('cosmic', true), dropMs);
  assert.equal(scoreDelay('ember', false), dropMs);
});

test('each skin has one bounded finish at the cup and releases its buffers exactly once', () => {
  const scene = new T.Scene();
  const fx = new CupFinish(scene);
  const camera = new T.PerspectiveCamera();
  const resources = new Set();
  for (const id of Object.keys(skins)) {
    const start = id === 'cosmic' ? 0 : dropMs;
    for (const t of [0, 0.17, 0.45, 0.83, 0.99]) {
      camera.position.set(cup.x + Math.cos(6 * t) * 3, cup.y + 3.4, cup.z + Math.sin(6 * t) * 3);
      camera.lookAt(cup.x, cup.y, cup.z);
      fx.show(id, cup, start + t * (finishEndMs - start), camera);
      assert.equal(scene.children.length, 1, id);
      assert.equal(scene.children[0], fx.current);
      assert.equal(fx.current.rotation.x, -Math.atan(cup.slope));
      const parts = fx.current.children;
      assert.ok(parts.length > 0 && parts.length <= 3, id);
      for (const mesh of parts) {
        resources.add(mesh.geometry);
        resources.add(mesh.material);
        for (const attr of Object.values(mesh.geometry.attributes))
          assert.ok(attr.array.every(Number.isFinite), id);
        if (mesh.isInstancedMesh) {
          resources.add(mesh);
          assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), id);
        }
      }
    }
  }
  assert.equal(fx.effects.size, 12);
  for (const item of resources) item.addEventListener('dispose', () => assert.ok(resources.delete(item)));
  fx.dispose();
  fx.dispose();
  assert.equal(resources.size, 0);
  assert.equal(fx.effects.size, 0);
  assert.equal(scene.children.length, 0);
});

test('the vortex opens during approach, other effects wait for the drop and reuse their models', (t) => {
  const fx = new CupFinish(new T.Scene());
  t.after(() => fx.dispose());
  const camera = new T.PerspectiveCamera();
  fx.show('cosmic', cup, 110, camera);
  const vortex = fx.current;
  assert.ok(vortex);
  fx.show('ember', cup, dropMs - 1, camera);
  assert.equal(vortex.parent, null);
  assert.equal(fx.current, null);
  fx.show('ember', cup, dropMs + 50, camera);
  assert.ok(fx.current && fx.current !== vortex);
  fx.show('cosmic', cup, 200, camera, 0.5);
  assert.equal(fx.current, vortex);
  assert.equal(vortex.scale.x, 0.5);
  fx.show('cosmic', cup, finishEndMs, camera);
  assert.equal(fx.current, null);
});

function ball(id, holedAt) {
  const holed = holedAt != null;
  return { player: { id, holed }, root: { visible: !holed }, sink: holed ? {} : null, holedAt };
}

test('the local finish wins overlapping scores until expiry, then the latest scorer takes over', () => {
  const local = ball('me', 100),
    other = ball('other', 320);
  const balls = new Map([
    ['other', other],
    ['me', local],
    ['playing', ball('playing')],
  ]);
  balls.set('same-frame', ball('same-frame', 100));
  assert.equal(scoringBall(balls, 'same-frame', 350), balls.get('same-frame'));
  assert.equal(scoringBall(balls, 'me', 350), local);
  assert.equal(scoringBall(balls, 'playing', 350), other);
  assert.equal(scoringBall(balls, 'me', 100 + finishEndMs), other);
  assert.equal(scoringBall(balls, 'me', 320 + finishEndMs), undefined);
});

test('spectators see the finish while simultaneous and next-turn players retain control', () => {
  const scorer = ball('a', 100),
    next = ball('b'),
    observer = ball('c');
  const state = { activePlayerId: 'b', mode: 'turns' };
  const view = {
    id: 'c',
    state,
    enabled: false,
    balls: new Map([
      ['a', scorer],
      ['b', next],
      ['c', observer],
    ]),
  };
  assert.equal(spectatorTarget(view, observer, 300, scorer), scorer);
  assert.equal(spectatorTarget(view, observer, 2000), next);
  view.id = 'b';
  assert.equal(spectatorTarget(view, next, 300, scorer), next);
  state.mode = 'simultaneous';
  state.activePlayerId = null;
  assert.equal(spectatorTarget(view, next, 300, scorer), next);
  view.id = 'a';
  assert.equal(spectatorTarget(view, scorer, 300, scorer), scorer);
});

test('the shrinking orbit follows the incoming tangent until the planet disappears at the centre', () => {
  assert.ok(dropMs < suctionMs && suctionMs < finishEndMs);
  for (const sign of [-1, 1]) {
    const start = { x: cup.x, y: cup.y + cup.slope, z: cup.z + 1, vx: sign, vz: -3 };
    const path = startSink(cup, start, start, true);
    let last = sampleSink(path, 0);
    assert.equal(last.scale, 1);
    assert.equal(last.y, start.y);
    assert.ok((sampleSink(path, 100).x - cup.x) * sign > 0);
    let turn = 0;
    for (let ms = 10; ms < suctionMs; ms += 10) {
      const p = sampleSink(path, ms);
      assert.ok(p.visible && radius(p) < radius(last) && p.scale > 0 && p.scale <= last.scale);
      const a = Math.atan2(p.z - cup.z, p.x - cup.x) - Math.atan2(last.z - cup.z, last.x - cup.x);
      turn += Math.atan2(Math.sin(a), Math.cos(a));
      last = p;
    }
    assert.ok(-sign * turn > Math.PI * 2);
    const end = sampleSink(path, suctionMs);
    assert.equal(radius(end), 0);
    assert.equal(end.scale, 0);
    assert.equal(end.visible, false);
  }
});

test('a vertical chip stays centred over the black hole', () => {
  const chip = { ...cup, y: cup.y + 0.8, vx: 0, vz: 0 };
  const path = startSink(cup, chip, chip, true);
  for (let ms = 0; ms <= suctionMs; ms += 20) {
    const p = sampleSink(path, ms);
    assert.equal(radius(p), 0);
    assert.ok(Number.isFinite(p.y));
  }
});

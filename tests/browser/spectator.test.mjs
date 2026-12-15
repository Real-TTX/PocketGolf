import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { Putter } from '../../src/PocketGolf.Web/wwwroot/js/putter.js';
import { expandMotion } from '../../src/PocketGolf.Web/wwwroot/js/motion.js';
import {
  publishAim,
  spectatorTarget,
  witnessedStroke,
} from '../../src/PocketGolf.Web/wwwroot/js/spectator.js';

const active = { id: 'a', club: 'volt', strokes: 0, x: 1, y: 0, z: 2 };
const local = { id: 'b', club: 'classic', strokes: 0 };
const frame = {
  phase: 'playing',
  activePlayerId: 'a',
  code: 'room',
  revision: 1,
  holeIndex: 2,
  players: [active, local],
  trackTime: 1,
  putter: { angle: 0, pull: 0.9 },
};

test('a spectator can see the club when the active player aims left at the angle seam', () => {
  const sent = [];
  const hub = { connectionId: '1', send: async (...args) => sent.push(args) };
  publishAim(hub, frame, 'a', { angle: Math.PI, charge: 0, enabled: true }, 0);
  assert.equal(sent[0][3], Math.PI);
});

test('only sends changed aim samples for the active human, at most once per 50ms', () => {
  const sent = [];
  const hub = { connectionId: '1', send: async (...args) => sent.push(args) };
  const view = { angle: 2 * Math.PI, charge: 0, enabled: true };
  publishAim(hub, frame, 'a', view, 0);
  for (let t = 1; t < 300; t++) publishAim(hub, frame, 'a', view, t);
  view.swingPull = 0.81;
  view.chip = true;
  publishAim(hub, frame, 'a', view, 300);
  view.swingPull = 0.53;
  publishAim(hub, frame, 'a', view, 340);
  publishAim(hub, frame, 'b', view, 370);
  publishAim(hub, { ...frame, activePlayerId: null }, 'a', view, 380);
  publishAim(hub, { ...frame, players: [active] }, 'a', view, 390);
  publishAim(hub, frame, 'a', view, 400);
  assert.equal(sent.length, 3);
  assert.deepEqual(sent[1].slice(4), [0.81, true]);
  assert.deepEqual(sent[2].slice(4), [0.53, true]);
  hub.connectionId = '2';
  publishAim(hub, frame, 'a', view, 460);
  assert.equal(sent.length, 4);
});

test('camera follows the active player, with a grace period for the viewer’s own cup animation', () => {
  const a = { player: active },
    b = { player: local };
  const view = {
    state: frame,
    balls: new Map([
      ['a', a],
      ['b', b],
    ]),
  };
  assert.equal(spectatorTarget(view, b, 0), a);
  view.state = { ...frame, activePlayerId: null };
  assert.equal(spectatorTarget(view, b, 0), b);
  b.sink = {};
  b.holedAt = 30;
  view.state = frame;
  assert.equal(spectatorTarget(view, b, 40), b);
  assert.equal(spectatorTarget(view, b, 1700), a);
});

test('remote club follows pull, strikes exactly once at the previous lie and hides without a local guide', (t) => {
  const putter = new Putter(new T.Scene());
  t.after(() => putter.dispose());
  const view = {
    state: frame,
    id: 'b',
    enabled: false,
    angle: -1.5,
    orbit: {},
    h: { track: { sections: [10, -10].map((z) => ({ x: 0, y: 0, z, half: 4 })) } },
  };
  const b = { root: new T.Group(), player: active };
  b.root.position.set(1, 0, 2);
  for (let n = 0; n < 20; n++) putter.update(view, b, 0.02, n * 20, 1);
  assert.ok(putter.root.visible && !putter.guide.visible);
  assert.equal(putter.finishId, 'volt');
  assert.ok(putter.head.position.z > 1.4);
  assert.ok(Math.abs(putter.root.rotation.y + Math.PI / 2) < 0.01);
  const hit = {
    ...frame,
    revision: 2,
    trackTime: 1.05,
    players: [{ ...active, x: 2, strokes: 1 }, local],
    putter: { angle: 0.66, strike: 0.8, pull: 0.93 },
  };
  assert.equal(witnessedStroke(frame, hit, 'a'), null);
  assert.equal(witnessedStroke(hit, hit, 'b'), null);
  putter.witness(400, witnessedStroke(frame, hit, 'b'), hit.putter);
  view.state = hit;
  b.root.position.x = 2;
  putter.update(view, b, 0.02, 470, 1.1);
  assert.equal(putter.root.position.x, 1);
  assert.ok(putter.head.position.z < 0);
  const stop = expandMotion(hit, { code: 'room', revision: 3, holeIndex: 2, players: hit.players });
  assert.equal(stop.putter, null);
  assert.equal(stop.players[0].club, 'volt');
  view.state = stop;
  putter.update(view, b, 0.02, 750, 1.3);
  assert.ok(!putter.root.visible && !putter.guide.visible);
});

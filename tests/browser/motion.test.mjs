import test from 'node:test';
import assert from 'node:assert/strict';
import { expandMotion, roomStream } from '../../src/PocketGolf.Web/wwwroot/js/motion.js';

const player = { id: '1', name: 'Ada', skin: 'star', isBot: false, scores: [4], wins: 1 };
const frame = {
  code: 'ROOM',
  phase: 'playing',
  revision: 10,
  holeIndex: 1,
  hole: { name: 'Bridge' },
  players: [player],
};
const ball = { id: '1', x: 2, z: 3, vx: 0, vz: 0, strokes: 1, total: 5 };
const packet = {
  code: frame.code,
  phase: 'playing',
  revision: 11,
  holeIndex: 1,
  trackTime: 3.2,
  activePlayerId: '1',
  players: [ball],
};

test('motion frames only reuse stable data and can skip arbitrary intermediate poses', () => {
  const leap = { ...ball, y: 1.1, vy: 2, airborne: true, phased: true, impact: { seq: 4 } };
  const air = expandMotion(frame, { ...packet, players: [leap] });
  assert.equal(air.hole, frame.hole);
  assert.equal(air.players[0].scores, player.scores);
  assert.equal(air.players[0].impact.seq, 4);
  assert.equal(air.players[0].y, 1.1);
  const stop = { ...packet, revision: 22, trackTime: 3.75 };
  const landed = expandMotion(air, stop);
  assert.deepEqual(landed, expandMotion(frame, stop));
  assert.deepEqual(landed.players[0], {
    ...player,
    ...ball,
    y: 0,
    vy: 0,
    phased: false,
    airborne: false,
    capped: false,
    holed: false,
    canJump: false,
    impact: null,
  });
  assert.equal(air.players[0].airborne, true);
});

test('late frames cannot revive a previous room, hole, or roster', () => {
  for (const change of [
    { code: 'OTHER' },
    { revision: 10 },
    { revision: 9 },
    { holeIndex: 0 },
    { players: [] },
    { players: [{ ...ball, id: '2' }] },
  ])
    assert.equal(expandMotion(frame, { ...packet, ...change }), null);
});

test('a fast broadcast cannot overtake the join or resume reply', async () => {
  const seen = [];
  let live;
  const stream = roomStream(
    () => live,
    (s) => {
      live = s;
      seen.push([s.revision, s.players[0].skin]);
    },
  );
  await stream.enter(async () => {
    stream.push(frame);
    stream.push(packet);
    stream.push({ ...frame, revision: 12, players: [{ ...player, skin: 'neon' }] });
    stream.push({ ...packet, revision: 13 });
    assert.equal(live, undefined);
    return frame;
  });
  stream.push(packet);
  assert.deepEqual(seen, [
    [10, 'star'],
    [11, 'star'],
    [12, 'neon'],
    [13, 'neon'],
  ]);
  await assert.rejects(
    stream.enter(async () => {
      stream.push({ ...packet, revision: 14 });
      throw new Error('disconnected');
    }),
  );
  assert.equal(live.revision, 13);
  stream.push({ ...packet, revision: 15 });
  assert.equal(live.revision, 15);
});

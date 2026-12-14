import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ballRadius,
  cupDepth,
  dropMs,
  justScored,
  sampleSink,
  startSink,
} from '../../src/PocketGolf.Web/wwwroot/js/cup.js';
import { cupPlacement } from '../../src/PocketGolf.Web/wwwroot/js/track.js';

const cup = { x: 4, y: 0, z: -13, slope: 0, radius: 0.62 };
const approach = { x: 4, y: 0, z: -12, vx: 0, vz: -3 };
const radial = (p) => Math.hypot(p.x - cup.x, p.z - cup.z);

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-7, `${a} vs ${b}`);
}

test('score only once, never on a restored snapshot or stroke limit', () => {
  const shot = { holed: false };
  const scored = { holed: true, capped: false };
  assert.equal(justScored(shot, scored), true);
  assert.equal(justScored(undefined, scored), false);
  assert.equal(justScored(scored, scored), false);
  assert.equal(justScored(shot, { holed: true, capped: true }), false);
  assert.equal(justScored(scored, shot), false);
});

test('the first frame matches the rendered ball and a straight putt clears the lip at full radius', () => {
  const sink = startSink(cup, approach, approach);
  let distance = radial(approach);
  near(sampleSink(sink, 0).z, approach.z);
  for (let ms = 0; ms <= dropMs; ms++) {
    const p = sampleSink(sink, ms);
    near(p.x, cup.x);
    assert.ok(radial(p) <= distance + 1e-7);
    distance = radial(p);
    if (p.y < 0) {
      // The portion of the sphere below the green must fit inside the shaft.
      const centre = Math.max(0, p.y + ballRadius);
      assert.ok(distance + Math.sqrt(ballRadius ** 2 - centre ** 2) <= cup.radius + 1e-7);
    }
  }
});

test('only a firm rolling putt hops at the rim before dropping into the cup', () => {
  const firm = startSink(cup, approach, { ...approach, vz: -4.8 });
  const soft = startSink(cup, approach, { ...approach, vz: -0.4 });
  const chip = startSink(cup, { ...approach, y: 0.3 }, approach);
  near(sampleSink(firm, firm.approachMs).y, 0);
  assert.ok(sampleSink(firm, 180).y > 0.08);
  near(sampleSink(firm, dropMs).y, -cupDepth);
  near(soft.hop, 0);
  near(chip.hop, 0);
});

test('glancing putts curl in opposite directions and do not depend on frame rate', () => {
  const shot = (side) => startSink(cup, { ...approach, x: cup.x + side * 0.46 }, approach);
  const a = shot(1),
    b = shot(-1);
  assert.ok(a.sweep < 0 && b.sweep > 0);
  const late = sampleSink(a, 465);
  for (let ms = 0; ms < 465; ms += 16) {
    const left = sampleSink(a, ms),
      right = sampleSink(b, ms);
    near(left.x - cup.x, cup.x - right.x);
    near(left.z, right.z);
    near(left.y, right.y);
  }
  assert.deepEqual(sampleSink(a, 465), late);
});

test('the rim follows the incline but the ball lands on a level floor and rebounds below the green', () => {
  const track = {
    sections: [
      { x: 0, z: -10, half: 4, y: 2 },
      { x: 4, z: -18, half: 4, y: 1 },
    ],
  };
  const uphill = cupPlacement({ track, cup, cupRadius: cup.radius });
  near(uphill.y, 1.625);
  near(uphill.slope, 0.125);
  const pos = { ...approach, y: 1.75 };
  const path = startSink(uphill, pos, pos);
  near(sampleSink(path, 0).y, pos.y);
  const floor = uphill.y - cupDepth;
  near(sampleSink(path, dropMs).y, floor);
  const bounce = sampleSink(path, dropMs + 76);
  assert.ok(bounce.visible && bounce.y > floor && bounce.y + 2 * ballRadius < uphill.y);
  near(sampleSink(path, 900).y, floor);
  assert.equal(sampleSink(path, 900).visible, false);
});

test('a vertical chip and a delayed update do not send the ball back across the green', () => {
  const chip = { ...cup, y: 0.45, vx: 0, vz: 0 };
  const path = startSink(cup, chip, chip);
  near(sampleSink(path, 0).y, chip.y);
  for (let ms = 0; ms <= dropMs; ms += 30) near(radial(sampleSink(path, ms)), 0);
  const late = startSink(cup, { ...approach, z: 12 }, approach);
  near(sampleSink(late, 0).z, approach.z);
});

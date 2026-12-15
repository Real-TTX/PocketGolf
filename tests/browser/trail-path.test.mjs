import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TrailPath,
  rollingSpeed,
  spacing,
  trailLimit,
} from '../../src/PocketGolf.Web/wwwroot/js/trail-path.js';

const pos = (x) => ({ x, y: 0, z: 0 });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} vs ${b}`);

test('12 and 144 fps give the same spatial samples, interpolated heights and ages', () => {
  for (const fps of [12, 144]) {
    const path = new TrailPath('comet');
    for (let frame = 0; frame <= fps / 2; frame++) {
      const d = (10 * frame) / fps;
      path.sample({ x: 0.6 * d, y: 1 + d, z: -0.8 * d }, 10, 100 * d, 0.3 * d, -0.05 * d, false);
    }
    assert.equal(path.points.length, Math.floor(5 / spacing) + 1);
    for (const [i, p] of path.points.entries()) {
      const d = i * spacing;
      assert.equal(p.index, i);
      assert.equal(p.link, i > 0);
      near(p.x, 0.6 * d);
      near(p.z, -0.8 * d);
      near(p.dx, 0.6);
      near(p.dz, -0.8);
      near(p.y, 1 + d);
      near(p.floor, 0.3 * d);
      near(p.slope, -0.05 * d);
      near(p.age, 0.5 - d / 10);
    }
  }
});

test('stopped balls fade in real time and expire at each skin’s lifetime, even after a pause', () => {
  for (const [id, ms] of Object.entries({ classic: 310, comet: 760, cosmic: 960, ember: 1150 })) {
    const path = new TrailPath(id);
    path.sample(pos(0), rollingSpeed, 100);
    path.sample(pos(1), rollingSpeed / 2, 100 + ms / 2);
    assert.equal(path.points.length, 1, id);
    near(path.points[0].fade, 0.5);
    path.sample(pos(1), 0, 100 + ms - 1);
    assert.ok(path.points[0].fade > 0);
    path.sample(pos(1), 0, 100 + ms);
    assert.equal(path.points.length, 0, id);
    path.sample(pos(2), 5, 2000);
    path.sample(pos(2), 0, 9000);
    assert.equal(path.points.length, 0, id);
  }
});

test('takeoff, landing and restarting each begin a separate strip', () => {
  const path = new TrailPath('star');
  path.sample(pos(0), 5, 0);
  path.sample({ x: 0.3, y: 0.5, z: 0 }, 5, 60, 0, 0, false);
  path.sample({ x: 0.6, y: 1, z: 0 }, 5, 120, 0, 0, false);
  path.sample(pos(0.9), 5, 180);
  path.sample(pos(0.9), 0, 200);
  path.sample(pos(1.2), 5, 260);
  path.sample(pos(1.5), 5, 320);
  assert.deepEqual(
    path.points.map((p) => p.link),
    [false, false, true, false, false, true],
  );
  assert.deepEqual(
    path.points.map((p) => p.grounded),
    [true, false, false, true, true, true],
  );
  near(path.points[2].x, 0.3 + spacing);
  near(path.points.at(-1).x, 1.2 + spacing);
});

test('a galaxy tail follows the arc through takeoff and landing', () => {
  const path = new TrailPath('cosmic');
  for (let i = 0; i < 11; i++) {
    path.sample(
      { x: i * 0.42, y: Math.sin((Math.PI * i) / 10), z: 0 },
      8.4,
      i * 50,
      0,
      0,
      i === 0 || i === 10,
    );
  }
  assert.ok(path.points.slice(1).every((p) => p.link));
  assert.ok(path.points.some((p) => p.y > 0.95));
  assert.ok(path.points.at(-1).y < 0.11);
});

test('teleports, frame gaps and clock resets never draw a bridge across the course', () => {
  for (const [x, now] of [
    [15, 200],
    [1, 450],
    [1, 50],
  ]) {
    const path = new TrailPath('cosmic');
    path.sample(pos(0), 5, 100);
    path.sample(pos(0.3), 5, 160);
    path.sample(pos(x), 5, now);
    assert.equal(path.points.length, 1);
    assert.equal(path.points[0].link, false);
    assert.equal(path.points[0].x, x);
    assert.equal(path.points[0].fade, 1);
  }
});

test('a fast shot keeps only the most recent marks and reuses their storage', () => {
  const path = new TrailPath('ember');
  for (let i = 0; i <= 56; i++) path.sample(pos(i * 0.5), 31.25, i * 16);
  const marks = new Set(path.points);
  assert.equal(marks.size, trailLimit);
  for (let i = 57; i <= 64; i++) path.sample(pos(i * 0.5), 31.25, i * 16);
  assert.equal(path.points.length, trailLimit);
  assert.ok(path.points.every((p) => marks.has(p)));
  const last = Math.floor(32 / spacing);
  assert.equal(path.points[0].index, last - trailLimit + 1);
  assert.equal(path.points.at(-1).index, last);
  path.clear();
  assert.equal(path.points.length, 0);
  path.sample(pos(0), 5, 1030);
  assert.equal(path.points[0].index, 0);
  assert.ok(marks.has(path.points[0]));
});

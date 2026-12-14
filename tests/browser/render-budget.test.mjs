import test from 'node:test';
import assert from 'node:assert/strict';
import { RenderBudget } from '../../src/PocketGolf.Web/wwwroot/js/render-budget.js';

function run(budget, fps, seconds) {
  let time = budget.last ?? 0;
  for (let i = 0; i < fps * seconds; i++) budget.sample((time += 1000 / fps));
}

test('full resolution survives a single stutter or a background tab pause', () => {
  const b = new RenderBudget(false);
  run(b, 60, 2);
  b.sample(b.last + 130);
  run(b, 60, 2);
  b.sample(b.last + 16000);
  run(b, 60, 2);
  assert.equal(b.pixelRatio(1920, 1080, 1), 1);
  assert.equal(b.pixelRatio(3840, 2160, 2), 2 / 3);
  assert.equal(b.pixelRatio(400, 800, 3), 1.75);
});

test('sustained load lowers the drawing resolution and recovery is gradual', () => {
  const b = new RenderBudget(false);
  const ratio = () => b.pixelRatio(1920, 1080, 1);
  run(b, 30, 1);
  assert.ok(ratio() < 1);
  const first = ratio();
  run(b, 25, 4);
  assert.ok(ratio() < first && ratio() >= 0.6);
  assert.equal(b.pixelRatio(800, 480, 1), 1);
  run(b, 60, 3);
  assert.ok(ratio() < first);
  run(b, 60, 15);
  assert.equal(ratio(), 1);
});

test('the 30 Hz club tour has its own budget and new holes always get a fresh shadow map', () => {
  const b = new RenderBudget(true);
  run(b, 30, 8);
  assert.equal(b.pixelRatio(1600, 900, 1), 1);
  assert.equal(b.updateShadows(0, false), true);
  assert.equal(b.updateShadows(33, false), false);
  assert.equal(b.updateShadows(67, false), true);
  b.reset();
  assert.equal(b.updateShadows(70, false), true);
  const game = new RenderBudget(false);
  assert.equal(game.updateShadows(20, false), true);
  assert.equal(game.updateShadows(37, false), false);
  assert.equal(game.updateShadows(37, true), true);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  center,
  fresh,
  issue,
  move,
  point,
  stations,
} from '../../src/PocketGolf.Web/wwwroot/js/editor-model.js';

test('editor stations leave two level ledges at the tee and the green', () => {
  for (const length of [18, 36, 128]) {
    const hole = { ...fresh(), length };
    const s = stations(hole);
    assert.equal(s.length, 7);
    assert.equal(s[0].along, 0);
    assert.equal(s.at(-1).along, length);
    assert.equal(s[0].y, s[1].y);
    assert.equal(s[5].y, s[6].y);
    for (const p of s) assert.ok(Math.abs(center(hole, p.along) - p.x) < 1e-6);
  }
});

test('moving an object stays inside the rails and survives a change of length and width', () => {
  const h = fresh();
  const item = { kind: 'kick' };
  move(h, item, -50, 50);
  assert.deepEqual(item, { kind: 'kick', along: 0, side: 1 });
  for (const length of [18, 128]) {
    const track = { ...h, length, width: 6 };
    const p = point(track, item);
    assert.equal(p.along, 5);
    assert.ok(Math.abs(p.x - center(track, p.along)) < track.width / 2 - 1.6);
  }
});

test('a portal needs a distinct destination and objects cannot overlap', () => {
  const h = fresh();
  const inlet = { kind: 'portal', along: 0.2, side: 0 };
  h.items.push(inlet);
  assert.match(issue(h), /Ausgang/);
  const target = { ...inlet, kind: 'exit' };
  h.items.push(target);
  assert.match(issue(h), /auseinander/);
  target.along = 0.8;
  assert.equal(issue(h), '');
});

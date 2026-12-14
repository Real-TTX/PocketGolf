import test from 'node:test';
import assert from 'node:assert/strict';
import { Swing } from '../../src/PocketGolf.Web/wwwroot/js/swing.js';

function pointer(y, time, x = 0, id = 1) {
  return { clientX: x, clientY: y, timeStamp: time, pointerId: id, pointerType: 'touch' };
}

function stroke(distance, duration, steps, wait = 0, scale = 1) {
  const gesture = new Swing(pointer(0, 0), 0, 800 * scale, true);
  gesture.move(pointer(distance * scale, 80));
  assert.ok(gesture.armed);
  for (let n = 1; n <= steps; n++) {
    const power = gesture.move(
      pointer(distance * scale * (1 - n / steps), 80 + wait + (duration * n) / steps),
    );
    if (power != null) return power;
  }
  assert.fail('Swing did not strike');
}

test('the same pull at three forward speeds produces three strengths', () => {
  const soft = stroke(120, 420, 20);
  const medium = stroke(120, 160, 20);
  const hard = stroke(120, 65, 20);
  assert.ok(soft < 0.3 && medium > 0.4 && medium < 0.65);
  assert.equal(hard, 1);
});

test('speed is stable across input rates, display sizes and a pause at the top', () => {
  const base = stroke(120, 160, 1);
  for (const scale of [0.72, 1, 1.26])
    for (const count of [3, 5, 20, 72, 160])
      assert.ok(Math.abs(stroke(120, 160, count, 1500, scale) - base) < 0.001);
});

test('same impact speed works for a long swing and a short tap', () => {
  assert.ok(Math.abs(stroke(60, 80, 8) - stroke(120, 160, 16)) < 0.001);
});

test('a short flick after a long hold still registers at full speed', () => {
  for (const count of [2, 4, 8, 24]) assert.equal(stroke(80, 42, count, 1500), 1);
});

test('the forward speed near contact counts more than a fast start', () => {
  function run(midpoint) {
    const s = new Swing(pointer(0, 0), 0, 800, true);
    s.move(pointer(120, 100));
    s.move(pointer(midpoint, 210));
    return s.move(pointer(0, 280));
  }
  assert.ok(run(100) > run(20) * 3);
});

test('jitter, an upward swipe, or a partial backswing never fire', () => {
  const s = new Swing(pointer(0, 0), 0, 800, true);
  for (const y of [-20, 0, 7, 0, 110, 108, 40, 100]) assert.equal(s.move(pointer(y, 100)), undefined);
  assert.ok(s.armed && !s.struck);
});

test('horizontal touch aim is retained during a swing, and contact fires once before release', () => {
  const s = new Swing(pointer(0, 0), 0.3, 800, true);
  s.move(pointer(1, 20, 50));
  s.move(pointer(3, 40, 100));
  assert.ok(Math.abs(s.angle - 0.9) < 0.001 && !s.armed);
  s.move(pointer(130, 100, 103));
  assert.equal(s.move(pointer(0, 150, 60, 2)), undefined);
  assert.equal(s.move(pointer(-10, 170, 140)), 1);
  assert.ok(Math.abs(s.angle - 0.9) < 0.001);
  assert.equal(s.move(pointer(-20, 172, 140)), undefined);
  assert.equal(s.move(pointer(150, 210, 140)), undefined);
});

test('spectator camera gestures cannot turn into a stroke', () => {
  const s = new Swing(pointer(0, 0), 0, 800, false);
  s.move(pointer(180, 90, 50));
  assert.equal(s.move(pointer(0, 120, 50)), undefined);
  assert.ok(!s.armed && s.angle > 0);
});

test('a fine aim adjustment survives a pause and the speed indicator clears at rest', () => {
  const s = new Swing(pointer(0, 0), 0, 800, true);
  s.move(pointer(0, 10, 4));
  const angle = s.angle;
  assert.ok(angle > 0);
  s.move(pointer(120, 110, 4));
  s.move(pointer(80, 180, 8));
  assert.ok(s.preview(185) > 0);
  assert.equal(s.preview(500), 0);
  s.move(pointer(0, 600, 12));
  assert.equal(s.angle, angle);
});

test('duplicate timestamps remain finite with coalesced inputs', () => {
  const s = new Swing(pointer(0, 0), 0, 800, true);
  s.move(pointer(130, 23));
  s.move(pointer(110, 23));
  assert.equal(s.move(pointer(0, 23)), 1);
});

const mouse = (y, t, x) => ({ ...pointer(y, t, x), pointerType: 'mouse' });

test('holding the mouse turns before and during the pull, keeping the final heading at impact', () => {
  const s = new Swing(mouse(0, 0, 0), 0.3, 800, true);
  s.move(mouse(0, 40, 80));
  assert.equal(s.angle, 0.7);
  assert.equal(s.armed, false);
  s.move(mouse(80, 90, 80));
  assert.ok(s.armed);
  const pull = s.pull;
  assert.equal(s.move(mouse(80, 1400, 140)), undefined);
  assert.equal(s.angle, 1);
  assert.equal(s.pull, pull);
  assert.equal(s.preview(1400), 0);
  assert.equal(s.move(mouse(-10, 1450, 140)), 1);
  assert.equal(s.move(mouse(-30, 1460, 40)), undefined);
  assert.equal(s.angle, 1);
});

test('a sideways turn with minor vertical drift cannot cause contact or alter power', () => {
  const s = new Swing(mouse(0, 0, 0), 0, 800, true);
  s.move(mouse(50, 50, 0));
  const pull = s.pull;
  for (let i = 1; i <= 20; i++) {
    assert.equal(s.move(mouse(50 - i * 3, 50 + i * 10, i * 15)), undefined);
    assert.equal(s.pull, pull);
    assert.equal(s.speed, 0);
  }
  assert.ok(Math.abs(s.angle - 1.5) < 1e-9);
  assert.equal(s.move(mouse(-60, 350, 300)), stroke(50, 100, 1));
});

test('under pointer lock horizontal motion turns the held club without adding speed', () => {
  const step = (movementX, movementY, t) => ({ ...mouse(300, t, 300), movementX, movementY });
  const s = new Swing(step(0, 0, 0), 0, 800, true, true);
  s.move(step(0, 100, 50));
  const pull = s.pull;
  for (let i = 1; i <= 40; i++) assert.equal(s.move(step(-40, 0, 50 + 10 * i)), undefined);
  assert.ok(Math.abs(s.angle + 8) < 1e-9);
  assert.equal(s.pull, pull);
  s.move(step(0, -50, 500));
  const speed = s.speed;
  assert.equal(s.move(step(100, 0, 510)), undefined);
  assert.equal(s.speed, speed);
  assert.equal(s.move(step(0, -50, 550)), stroke(100, 100, 2));
  assert.ok(Math.abs(s.angle + 7.5) < 1e-9);
});

test('keyboard nudges remain part of the shot after further pointer motion', () => {
  const s = new Swing(mouse(0, 0, 0), 0.3, 800, true);
  s.turn(-0.2);
  s.move(mouse(90, 90, 0));
  s.turn(0.5);
  s.move(mouse(90, 110, 30));
  assert.equal(s.move(mouse(0, 150, 30)), 1);
  assert.ok(Math.abs(s.angle - 0.75) < 1e-9);
});

test('touch can turn while held, without steering on a slightly diagonal forward swipe', () => {
  const s = new Swing(pointer(0, 0), 0, 800, true);
  s.move(pointer(120, 90, 3));
  const pull = s.pull;
  s.move(pointer(120, 180, 53));
  assert.equal(s.pull, pull);
  assert.equal(s.angle, 0.3);
  assert.equal(s.move(pointer(0, 210, 63)), 1);
  assert.equal(s.angle, 0.3);
});

test('under pointer lock a putt uses relative motion despite a stationary screen cursor', () => {
  const step = (movementY, time) => ({ ...pointer(200, time, 200), pointerType: 'mouse', movementY });
  const s = new Swing(step(0, 0), -0.6, 800, true, true);
  s.move(step(40, 20));
  s.move(step(60, 40));
  assert.ok(s.pull > 0.6);
  assert.equal(s.move(step(-35, 60)), undefined);
  assert.equal(s.move(step(-72, 100)), 1);
  assert.equal(s.move(step(-40, 120)), undefined);
  assert.equal(s.angle, -0.6);
});

test('holding the mouse while spectating never swings or changes the heading', () => {
  const s = new Swing({ ...pointer(0, 0), pointerType: 'mouse' }, 1.1, 800, false);
  s.move(pointer(200, 20, 50));
  assert.equal(s.move(pointer(0, 50, 100)), undefined);
  assert.equal(s.angle, 1.1);
  assert.ok(!s.armed);
});

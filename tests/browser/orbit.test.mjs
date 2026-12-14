import test from 'node:test';
import assert from 'node:assert/strict';
import { aimYaw, MouseLook, Orbit } from '../../src/PocketGolf.Web/wwwroot/js/orbit.js';

function approximately(a, b) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} vs ${b}`);
}

test('no cursor jump on first motion or re-entering the course from a menu', () => {
  const look = new MouseLook();
  assert.deepEqual(look.move({ clientX: 700, clientY: 31 }, false), { yaw: 0, pitch: 0 });
  assert.deepEqual(look.move({ clientX: 740, clientY: 11 }, false), { yaw: 0.2, pitch: -0.07 });
  look.reset();
  assert.deepEqual(look.move({ clientX: 5, clientY: 570 }, false), { yaw: 0, pitch: 0 });
});

test('holding a button or Shift lets the cursor travel without any delayed turn', () => {
  const look = new MouseLook();
  look.move({ clientX: 30, clientY: 20 }, false);
  for (const flags of [{ buttons: 1 }, { buttons: 2 }, { shiftKey: true }]) {
    assert.equal(look.move({ clientX: 500, clientY: 280, ...flags }, false), undefined);
    assert.deepEqual(look.move({ clientX: 500, clientY: 280 }, false), { yaw: 0, pitch: 0 });
  }
});

test('pointer lock takes relative input for multiple full revolutions', () => {
  const look = new MouseLook();
  let yaw = 0;
  for (let i = 0; i < 100; i++) {
    const step = look.move({ clientX: 60, clientY: 20, movementX: 33, movementY: 0 }, true);
    yaw += step.yaw;
    assert.equal(step.pitch, 0);
  }
  assert.ok(yaw > 4 * Math.PI);
  approximately(yaw, 16.5);
});

test('button drags aim at mouse or touch sensitivity and respect repositioning modifiers', () => {
  const look = new MouseLook();
  const mouse = { pointerType: 'mouse', movementX: 80, movementY: 0 };
  approximately(aimYaw(mouse, 80), look.move(mouse, true).yaw);
  approximately(aimYaw({ pointerType: 'touch' }, 80), 0.48);
  for (const key of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey'])
    assert.equal(aimYaw({ ...mouse, [key]: true }, 80), 0);
});

test('wheel zoom is reversible, respects deltaMode and saturates at both limits', () => {
  const pixel = new Orbit(),
    line = new Orbit();
  pixel.wheel(-96, 0);
  line.wheel(-3, 1);
  assert.ok(pixel.distanceScale < 1);
  approximately(pixel.distanceScale, line.distanceScale);
  pixel.wheel(96, 0);
  approximately(pixel.distanceScale, 1);
  for (let i = 0; i < 20; i++) pixel.wheel(1, 2);
  assert.equal(pixel.distanceScale, 2.45);
  for (let i = 0; i < 20; i++) pixel.wheel(-1, 2);
  assert.equal(pixel.distanceScale, 0.55);
});

test('pitch preserves orbit radius and keeps the ball and putter in frame', () => {
  const o = new Orbit();
  for (const tilt of [-20, 0, 0.4, 20]) {
    o.reset();
    o.turn(tilt);
    const { distance, lift, lead, rise } = o.frame(6.25, 3, 1 / 60, true);
    assert.ok(distance > 0 && lift > 1);
    approximately(Math.hypot(distance, lift), Math.hypot(6.25, 3));
    approximately(distance * lead, lift * rise);
    assert.ok(Math.abs(Math.atan2(rise + lead, Math.hypot(distance, lift))) < 0.21);
  }
});

test('full backswing clears the controls even with a steep close-up', () => {
  const o = new Orbit();
  for (const zoom of [-600, -200, 0, 400]) {
    for (const tilt of [-0.25, 0, 0.35, 0.85]) {
      o.reset();
      o.wheel(zoom, 0);
      o.turn(tilt);
      const { distance, lift, rise } = o.frame(6.25, 3, 0, true);
      const edge = 1 + o.clubTravel;
      const reach = Math.atan2(edge * lift, lift * lift + distance * (distance - edge));
      assert.ok(reach + Math.atan(rise / distance) < 0.252);
      assert.ok(o.clubTravel >= 0.25 && o.clubTravel <= 0.84);
    }
  }
});

test('zoom and elevation ease equally at 30 and 144 fps and reset independently of yaw', () => {
  const after = (fps) => {
    const o = new Orbit();
    o.frame(6, 3, 0, true);
    o.turn(0.35);
    o.wheel(-220, 0);
    for (let i = 0; i < fps / 6; i++) o.frame(6, 3, 1 / fps, false);
    return o;
  };
  const a = after(30),
    b = after(144);
  approximately(a.radius, b.radius);
  approximately(a.pitch, b.pitch);
  const scale = a.radius / Math.hypot(6, 3);
  assert.ok(scale < 1 && scale > a.distanceScale);
  a.reset();
  const home = a.frame(6, 3, 0.1, true);
  approximately(home.distance, 6);
  approximately(home.lift, 3);
});

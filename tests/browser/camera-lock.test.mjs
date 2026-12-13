import test from 'node:test';
import assert from 'node:assert/strict';
import { CameraLock } from '../../src/PocketGolf.Web/wwwroot/js/camera-lock.js';

function setup() {
  const events = [];
  const doc = new EventTarget();
  const canvas = {
    ownerDocument: doc,
    requestPointerLock() {
      events.push('request');
      doc.pointerLockElement = canvas;
      return Promise.resolve();
    },
  };
  doc.exitPointerLock = () => {
    doc.pointerLockElement = null;
    doc.dispatchEvent(new Event('pointerlockchange'));
  };
  const lock = new CameraLock(
    canvas,
    () => events.push('menu'),
    (click) => events.push(click ? 'free' : 'hint'),
  );
  return { lock, canvas, doc, events };
}

test('round entry locks once, browser escape opens the menu, resume reacquires once', async () => {
  const { lock, doc, events } = setup();
  lock.request();
  lock.request();
  doc.dispatchEvent(new Event('pointerlockchange'));
  await Promise.resolve();
  assert.ok(lock.active && lock.locked);
  doc.exitPointerLock();
  doc.dispatchEvent(new Event('pointerlockchange'));
  assert.ok(!lock.active && !lock.locked);
  lock.request(true);
  await Promise.resolve();
  assert.ok(lock.active && lock.locked);
  assert.deepEqual(events, ['request', 'menu', 'request']);
});

test('native unlock before the first change event still opens the menu', async () => {
  const { lock, doc, events } = setup();
  lock.request();
  await Promise.resolve();
  doc.exitPointerLock();
  assert.deepEqual(events, ['request', 'menu']);
});

test('deliberate release does not reopen the menu or lock again', async () => {
  const { lock, events } = setup();
  lock.request();
  await Promise.resolve();
  lock.release();
  lock.release();
  assert.ok(!lock.active && !lock.locked);
  assert.deepEqual(events, ['request']);
});

test('a late permission grant after leaving cannot capture the cursor', async () => {
  const { lock, doc, events, canvas } = setup();
  let grant;
  canvas.requestPointerLock = () => new Promise((resolve) => (grant = resolve));
  lock.request();
  lock.release();
  doc.pointerLockElement = canvas;
  grant();
  await Promise.resolve();
  doc.dispatchEvent(new Event('pointerlockchange'));
  assert.ok(!lock.active && !lock.locked);
  assert.deepEqual(events, []);
});

test('expired lobby activation asks for one click and never loops on permission failure', async () => {
  const { lock, doc, canvas, events } = setup();
  canvas.requestPointerLock = () => Promise.reject(new Error('No activation'));
  lock.request();
  await Promise.resolve();
  doc.dispatchEvent(new Event('pointerlockerror'));
  lock.request(true);
  await Promise.resolve();
  assert.deepEqual(events, ['hint', 'free']);
  assert.ok(!lock.active && !lock.pending);
});

test('event-only browsers report failure once and can still lock on the next click', () => {
  const { lock, doc, events, canvas } = setup();
  canvas.requestPointerLock = () => {};
  lock.request();
  doc.dispatchEvent(new Event('pointerlockerror'));
  doc.dispatchEvent(new Event('pointerlockerror'));
  lock.request(true);
  doc.pointerLockElement = canvas;
  doc.dispatchEvent(new Event('pointerlockchange'));
  assert.ok(lock.active);
  assert.deepEqual(events, ['hint']);
});

test('one click resumes after the browser cooldown without a second gesture', async (t) => {
  const { lock, doc, events, canvas } = setup();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await lock.request();
  doc.exitPointerLock();
  const grant = canvas.requestPointerLock;
  canvas.requestPointerLock = () => Promise.reject(new Error('Just unlocked'));
  await lock.request(true);
  assert.ok(lock.pending);
  canvas.requestPointerLock = grant;
  t.mock.timers.tick(1500);
  await Promise.resolve();
  assert.ok(lock.active && lock.locked);
  assert.deepEqual(events, ['request', 'menu', 'request']);
});

test('opening another menu cancels the cooldown retry after a rapid resume click', async (t) => {
  const { lock, doc, events, canvas } = setup();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  lock.request();
  await Promise.resolve();
  doc.exitPointerLock();
  canvas.requestPointerLock = () => {
    events.push('resume');
    return Promise.reject(new Error('Just unlocked'));
  };
  lock.request(true);
  await Promise.resolve();
  lock.release();
  t.mock.timers.tick(1500);
  assert.deepEqual(events, ['request', 'menu', 'resume']);
});

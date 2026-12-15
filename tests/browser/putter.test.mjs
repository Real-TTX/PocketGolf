import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../src/PocketGolf.Web/wwwroot/lib/three/three.module.js';
import { Putter } from '../../src/PocketGolf.Web/wwwroot/js/putter.js';
import { CameraFades } from '../../src/PocketGolf.Web/wwwroot/js/sightline.js';

function fixture(t, z, width = 4) {
  const rail = new T.BoxGeometry(width, 0.354, 0.1).translate(0, 0.177, z);
  rail.computeBoundingBox();
  const terrain = new T.Mesh(rail, new T.MeshStandardMaterial());
  terrain.userData.occluders = [{ start: 0, count: rail.index.count, bounds: rail.boundingBox, step: 0 }];
  const root = new T.Group();
  const post = new T.Mesh(new T.BoxGeometry(0.1, 1, 0.1).toNonIndexed(), new T.MeshStandardMaterial());
  root.add(post);
  post.position.set(6, 0.5, 0);
  const fades = new CameraFades(terrain, { root, occluders: [post] });
  const club = new Putter(new T.Scene());
  const own = { root: new T.Group() };
  const view = {
    fades,
    enabled: true,
    angle: -Math.PI / 2,
    orbit: { clubTravel: 0.84 },
    balls: new Map(),
    h: {
      length: 20,
      cup: { x: 0, z: -8 },
      cupRadius: 0.62,
      obstacles: [],
      track: {
        sections: [10, -10].map((z) => ({ x: 0, y: 0, z, half: 5 })),
        span: { kind: 'none' },
        drag: 4.8,
      },
    },
  };
  const step = (dt = 0.016, now = 0) => {
    fades.update(new T.Vector3(0, 0.32, 6), new T.Vector3(0, 0.32, 0), dt, true);
    club.update(view, own, dt, now, 0);
    return club.head.children[0].material.opacity;
  };
  t.after(() => {
    club.dispose();
    fades.dispose();
  });
  return { view, own, club, post, step };
}

test('pulling through a narrow rail fades the whole club smoothly without fading the guide', (t) => {
  const { view, club, step } = fixture(t, 1.24);
  assert.equal(step(), 1);
  view.swingPull = 1;
  const mid = step();
  assert.ok(mid > 0.5 && mid < 1);
  const faded = step(0.1);
  assert.ok(faded > 0 && faded < mid);
  assert.ok(club.club.materials.every((m) => m.transparent && m.opacity === faded));
  assert.ok(club.club.depth.renderOrder < club.head.renderOrder);
  assert.ok(club.head.renderOrder < view.fades.prepass.renderOrder);
  assert.ok(club.club.hint.visible && !club.club.hint.material.depthWrite);
  assert.equal(club.guide.visible, true);
  assert.equal(club.dashes.material.opacity, 0.93);
  view.angle += Math.PI / 2;
  assert.ok(step() > faded);
  assert.equal(step(0.2), 1);
  assert.ok(!club.club.depth.visible && !club.club.hint.visible);
});

test('the blade catches a moving post at its toe but clears a raised opening and ignores a shaft-only overlap', (t) => {
  const { view, post, step } = fixture(t, 6);
  view.reduced = true;
  post.position.set(0.5, 0.5, 0.72);
  assert.ok(step() < 1);
  post.position.y = 1.6;
  assert.equal(step(), 1);
  post.position.set(1.3, 0.5, 0.86);
  assert.equal(step(), 1);
});

test('a forward strike can meet a rail beyond the ball and never leaves a ghost after the stroke', (t) => {
  const { view, club, step } = fixture(t, -0.75);
  assert.equal(step(), 1);
  club.strike(0, 1, true);
  view.enabled = false;
  assert.ok(step(0.06, 60) < 1);
  assert.ok(club.root.visible && !club.club.hint.visible);
  assert.equal(step(0.2, 310), 1);
  assert.equal(club.root.visible, false);
  view.enabled = true;
  assert.equal(step(0.016, 340), 1);
});

test('a low rail below a deck and a distant prop sharing the same bounds do not dim the club', (t) => {
  const { view, own, club, step } = fixture(t, 0.6);
  own.root.position.y = 2;
  assert.equal(step(), 1);
  own.root.position.y = 0;
  assert.ok(step(0.12) < 1);
  view.overhead = true;
  assert.equal(step(), 1);
  assert.equal(club.guide.visible, true);
  view.overhead = false;
  view.fades.terrain.geometry.translate(4, 0, 0);
  view.fades.ranges[0].bounds.expandByScalar(6);
  assert.equal(step(), 1);
});

test('Inferno follows mouse travel, fades inside the rail and cools down on cancellation', (t) => {
  const { view, own, club, step } = fixture(t, 1.42);
  own.player = { id: 'a', club: 'inferno' };
  view.id = 'a';
  step();
  const aura = club.club.aura;
  const height = () => {
    const { attributes, index, drawRange } = aura.geometry;
    let top = 0;
    for (let i = 0; i < drawRange.count; i++) top = Math.max(top, attributes.position.getY(index.getX(i)));
    return top;
  };
  const low = height();
  assert.equal(aura.material.opacity, 1);
  view.swingPull = 0.45;
  step();
  const medium = height();
  view.swingPull = 1;
  step(0.1);
  assert.ok(height() > medium && medium > low);
  assert.ok(aura.material.opacity < 0.24);
  assert.equal(club.guide.visible, true);
  view.swingPull = null;
  step(0.2);
  step(0.2);
  assert.ok(height() < low + 0.01);
  assert.equal(aura.material.opacity, 1);
  assert.equal(club.burst.visible, false);
});

test('the strike ignites at contact, remains at the lie and scales with impact speed', (t) => {
  const { view, own, club, step } = fixture(t, 6);
  own.player = { id: 'a', club: 'inferno' };
  view.id = 'a';
  view.swingPull = 1;
  own.root.position.set(1, 0.7, 2);
  step();
  club.strike(0, 0.17, true);
  step(0.02, club.contactAt - 1);
  assert.equal(club.burst.visible, false);
  step(0.02, club.contactAt + 1);
  assert.ok(club.burst.visible);
  const small = club.burst.count;
  view.enabled = false;
  own.root.position.z = -4;
  step(0.02, 310);
  assert.ok(club.burst.visible && !club.root.visible);
  assert.deepEqual(club.impact.position.toArray(), [1, 0.7, 2]);
  step(0.02, 650);
  assert.ok(!club.burst.visible);
  view.enabled = true;
  step(0.02, 700);
  club.strike(701, 1, true);
  step(0.02, 781);
  assert.ok(club.burst.visible && club.burst.count > small);
  club.reset();
  assert.ok(!club.burst.visible);
});

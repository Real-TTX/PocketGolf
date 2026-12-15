import * as T from '../lib/three/three.module.js';
import { skins, makeBall, removeBall, ballEffects } from './course.js';
import { clubs, Putter } from './putter.js';
import { CupFinish } from './cup-finish.js';
import { BallTrail } from './ball-trail.js';
import { dropMs, finishEndMs, sampleSink, startSink } from './cup.js';

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  if (tag === 'button') node.type = 'button';
  return node;
}

// Keep one small fitting-room renderer, sharing the game models and paint. Render
// only while the equipment dialog is open, including when a match is paused.
let studio;
const rollMs = 1520;
const trailEndMs = rollMs + 1020;

// Recreate the same short curved putt for every paint, including a seekable
// still frame for players who have reduced motion enabled.
function showTrail(scene, ball, camera, age, reduced) {
  const trail = (ball.trail ??= new BallTrail(scene, ball.id));
  const span = Math.min(4.65, camera.right - 0.74);
  const pos = ball.root.position;
  const end = Math.min(age, rollMs);
  trail.clear();
  for (let t = 0; ; t += 25) {
    const time = Math.min(t, end);
    const f = 1 - (1 - time / rollMs) ** 1.4;
    pos.set(span * (2 * f - 1), 0, -0.46 * Math.sin(f * 2 * Math.PI));
    trail.sample(pos, 5, time);
    if (t >= end) break;
  }
  if (age > rollMs) trail.sample(pos, 0, age);
  ball.root.visible = true;
  ball.shadow.visible = false;
  ball.root.scale.setScalar(1);
  ball.mesh.rotation.set(0.13, 0.28, -(pos.x + span) / 0.31);
  ballEffects(ball, camera, age * 0.001, age < rollMs ? 6 : 0, 0, 1, true, reduced);
  trail.draw(camera, age, true);
}
function practiceGreen(scene) {
  const green = new T.Group();
  for (const [inner, outer, height, color] of [
    [0.62, 1.38, 0, '#086151'],
    [1.32, 1.38, 0.003, '#75e9ac'],
    [0.62, 0.671, 0.006, '#fff3c9'],
    [0, 0.621, -0.39, '#07171d'],
  ]) {
    const ring = new T.Mesh(new T.RingGeometry(inner, outer, 72), new T.MeshBasicMaterial({ color }));
    ring.position.y = height;
    ring.rotation.x = -Math.PI / 2;
    green.add(ring);
  }
  const shaft = new T.Mesh(
    new T.CylinderGeometry(0.62, 0.62, 0.39, 64, 1, true),
    new T.MeshBasicMaterial({ color: '#0a2427', side: T.BackSide }),
  );
  shaft.position.y = -0.195;
  green.add(shaft);
  scene.add(green);
  return green;
}

function createStudio() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1.5, 1.5, 0.6, -0.6, 0.01, 12);
  camera.position.set(0, 2.64, 4.5);
  camera.lookAt(0, 0.33, 0);
  const key = new T.DirectionalLight('#fff8e4', 2.35);
  key.position.set(-2.2, 4, 3.2);
  const rim = new T.DirectionalLight('#9ffcff', 2.8);
  rim.position.set(0.5, 1.8, -3);
  scene.add(key, rim, new T.HemisphereLight('#e5ffff', '#82a5bf', 1.65));
  const putter = new Putter(scene);
  putter.root.visible = true;
  putter.root.scale.setScalar(1.07);
  putter.root.position.set(0.49, -0.07, 0);
  const finish = new CupFinish(scene);
  const cup = { x: 0, y: 0, z: 0, slope: 0, radius: 0.62 };
  const demo = new T.OrthographicCamera(-2, 2, 1.44, -1.44, 0.01, 12);
  const from = { x: -0.99, y: 0, z: 0.29, vx: 3.9, vz: -0.35 };
  const roll = startSink(cup, from, from),
    spiral = startSink(cup, from, from, true);
  let green;
  let ball;
  function paint(skin, club, seconds, reduced, demoTime, age, previewTrail) {
    if (ball?.id !== skin) {
      if (ball) removeBall(scene, ball);
      ball = makeBall(skin);
      scene.add(ball.root);
    }
    const canvas = renderer.domElement;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      renderer.setDrawingBufferSize(w, h, dpr);
      camera.top = Math.max(0.7, (1.44 * h) / w);
      camera.bottom = -camera.top;
      camera.right = (camera.top * w) / h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      demo.right = (demo.top * w) / h;
      demo.left = -demo.right;
      demo.updateProjectionMatrix();
    }
    if (green) green.visible = false;
    if (age == null || previewTrail) finish.hide();
    if (age != null && previewTrail) {
      putter.root.visible = putter.impact.visible = false;
      demo.position.set(0, 2.95, 4.5);
      demo.lookAt(0, 0.33, 0);
      showTrail(scene, ball, demo, age, reduced);
      renderer.render(scene, demo);
      return;
    }
    if (ball.trail?.points.length) {
      ball.trail.clear();
      ball.trail.draw(demo, 0, false);
    }
    if (age != null) {
      green ??= practiceGreen(scene);
      green.visible = true;
      putter.root.visible = putter.impact.visible = false;
      const cosmic = skin === 'cosmic';
      demo.position.set(0, cosmic ? 5.7 : 3.4, 4.5);
      demo.lookAt(0, cosmic ? 0.12 : 0.59, 0);
      const pose = sampleSink(cosmic ? spiral : roll, age);
      ball.root.visible = pose.visible && (cosmic || age < dropMs);
      ball.root.position.copy(pose);
      ball.root.scale.setScalar(pose.scale ?? 1);
      ball.mesh.rotation.set(0.12, age * 0.006, cosmic ? 0.33 : -age * 0.005);
      ball.shadow.visible = false;
      ballEffects(
        ball,
        demo,
        seconds,
        0,
        0,
        cosmic ? pose.scale : 1 - T.MathUtils.smoothstep(age, 0, 220),
        true,
        reduced,
      );
      finish.show(skin, cup, age, demo);
      renderer.render(scene, demo);
      return;
    }
    ball.root.visible = ball.shadow.visible = putter.root.visible = putter.impact.visible = true;
    ball.root.position.set(-0.74, 0, 0);
    ball.root.scale.setScalar(1.12);
    putter.equip(club);
    putter.root.rotation.y = 0.44 + Math.sin(seconds * 1.21) * 0.21;
    putter.preview(seconds, reduced, demoTime);
    if (ball.planet) ball.mesh.rotation.set(-0.08, seconds * 0.31, 0.33, 'ZXY');
    else ball.mesh.rotation.set(-0.34, Math.sin(seconds * 1.25) * 0.6, -0.08);
    ballEffects(ball, camera, seconds, 0, 0, 1, true, reduced);
    renderer.render(scene, camera);
  }
  return { canvas: renderer.domElement, paint };
}

export function wardrobePanel({ skin, club, onChange }) {
  if (!Object.hasOwn(skins, skin)) skin = 'classic';
  if (!Object.hasOwn(clubs, club)) club = 'classic';
  const panel = element('section', 'kit');
  const preview = element('div', 'kit-preview');
  const replay = element('button', 'kit-replay', 'Einlochen');
  const trail = element('button', 'kit-trail', 'Spur');
  replay.hidden = trail.hidden = true;
  preview.append(trail, replay);
  const caption = element('div', 'kit-caption');
  caption.setAttribute('aria-live', 'polite');
  const tabs = element('div', 'kit-tabs');
  const balls = element('button', '', 'Kugeln');
  const putters = element('button', '', 'Schläger');
  const options = element('div', 'kit-options');
  const save = element('button', 'kit-save primary', 'Ausrüsten');
  tabs.append(balls, putters);
  panel.append(preview, caption, tabs, options, save);

  let showingClubs = false;
  let replayAt = null;
  let previewTrail = false;
  let selectedAt = 0;
  function select() {
    replayAt = null;
    replay.hidden = trail.hidden = showingClubs || studio?.canvas.parentNode !== preview;
    replay.textContent = 'Einlochen';
    trail.textContent = 'Spur';
    selectedAt = performance.now();
    caption.textContent = skins[skin].label + '  /  ' + clubs[club].label;
    preview.style.setProperty('--swatch', skins[skin].color);
    preview.style.setProperty('--trim', clubs[club].trim);
    for (const tile of options.children)
      tile.setAttribute('aria-pressed', String(tile.dataset.id === (showingClubs ? club : skin)));
    render();
  }
  function populate(isClub) {
    showingClubs = isClub;
    balls.setAttribute('aria-pressed', String(!isClub));
    putters.setAttribute('aria-pressed', String(isClub));
    options.replaceChildren();
    options.classList.toggle('kit-clubs', isClub);
    for (const [id, style] of Object.entries(isClub ? clubs : skins)) {
      const tile = element('button', 'kit-tile');
      tile.dataset.id = id;
      const icon = element('span', isClub ? 'kit-head' : 'kit-ball', style.mark);
      icon.setAttribute('aria-hidden', 'true');
      if (isClub) {
        icon.style.setProperty('--base', style.base);
        icon.style.setProperty('--shaft', style.shaft);
        icon.style.setProperty('--trim', style.trim);
      } else {
        icon.style.setProperty('--swatch', style.color);
        if (style.effect) icon.classList.add('kit-glow');
      }
      tile.append(icon, document.createTextNode(style.label));
      tile.onclick = () => {
        if (isClub) club = id;
        else skin = id;
        select();
      };
      options.append(tile);
    }
    select();
  }
  balls.onclick = () => populate(false);
  putters.onclick = () => populate(true);
  save.onclick = async () => {
    save.disabled = true;
    try {
      await onChange(skin, club);
    } catch (error) {
      caption.textContent = error.message || 'Ausrüstung konnte nicht gespeichert werden.';
    } finally {
      save.disabled = false;
    }
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play(showTrail) {
    replayAt = reduced && replayAt != null && previewTrail === showTrail ? null : performance.now();
    previewTrail = showTrail;
    const still = reduced && replayAt != null;
    replay.textContent = still && !showTrail ? 'Zurück' : 'Einlochen';
    trail.textContent = still && showTrail ? 'Zurück' : 'Spur';
    render();
  }
  replay.onclick = () => play(false);
  trail.onclick = () => play(true);
  let last = 0;
  function render(now = performance.now()) {
    if (!panel.isConnected || !panel.closest('dialog[open]')) return false;
    last = now;
    if (studio?.canvas.parentNode === preview) {
      const demoTime = showingClubs ? Math.max(0, now - selectedAt) * 0.001 : 0;
      if (replayAt != null && !reduced && now - replayAt >= (previewTrail ? trailEndMs : finishEndMs))
        replayAt = null;
      const still = previewTrail ? 1100 : skin === 'cosmic' ? 350 : 877;
      const age = replayAt == null ? null : reduced ? still : Math.max(0, now - replayAt);
      studio.paint(skin, club, reduced ? 0 : now * 0.001, reduced, demoTime, age, previewTrail);
    }
    return true;
  }
  function frame(now) {
    if (now - last >= 1000 / 24 && !render(now)) return;
    requestAnimationFrame(frame);
  }
  populate(false);
  requestAnimationFrame(() => {
    if (!panel.isConnected) return;
    try {
      studio ??= createStudio();
      studio.canvas.setAttribute('aria-hidden', 'true');
      preview.append(studio.canvas);
      replay.hidden = trail.hidden = showingClubs;
      render();
      if (!reduced) requestAnimationFrame(frame);
    } catch {
      // The picker remains usable when the device cannot allocate another WebGL context.
      preview.hidden = true;
    }
  });
  return panel;
}

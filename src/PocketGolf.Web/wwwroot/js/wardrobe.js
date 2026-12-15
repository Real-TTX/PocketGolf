import * as T from '../lib/three/three.module.js';
import { skins, makeBall, removeBall } from './course.js';
import { animateFlecks } from './finishes.js';
import { clubs, Putter } from './putter.js';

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
  putter.root.scale.setScalar(1.18);
  putter.root.position.set(0.44, 0, 0);
  let ball;
  function paint(skin, club, seconds, reduced) {
    if (ball?.id !== skin) {
      if (ball) removeBall(scene, ball);
      ball = makeBall(skin);
      ball.root.position.set(-0.74, 0, 0);
      ball.root.scale.setScalar(1.12);
      scene.add(ball.root);
    }
    const canvas = renderer.domElement;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      renderer.setDrawingBufferSize(w, h, dpr);
      camera.top = Math.max(0.65, (1.44 * h) / w);
      camera.bottom = -camera.top;
      camera.right = (camera.top * w) / h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
    }
    putter.equip(club);
    putter.root.rotation.y = 0.44 + Math.sin(seconds * 1.21) * 0.21;
    putter.club.stripe.emissiveIntensity = 0.6 + Math.sin(seconds * 3) * 0.38;
    ball.mesh.rotation.set(-0.34, Math.sin(seconds * 1.25) * 0.6, -0.08);
    if (ball.flame) {
      ball.flame.position.set(0, 0.66, 0);
      ball.flame.scale.set(0.49, 0.68 + Math.sin(seconds * 9) * 0.08, 1);
      ball.sparks.forEach((s, i) => {
        const a = (seconds * 1.4 + i * 0.25) % 1;
        s.position.set(Math.sin(i + a * 4) * 0.14, 0.3 + 0.8 * a, Math.cos(i) * 0.1);
        s.scale.setScalar(0.33 * (1 - a));
      });
    }
    animateFlecks(ball.particles, skins[skin], seconds, 0, 0, reduced ? 0 : 0.74);
    renderer.render(scene, camera);
  }
  return { canvas: renderer.domElement, paint };
}

export function wardrobePanel({ skin, club, onChange }) {
  if (!Object.hasOwn(skins, skin)) skin = 'classic';
  if (!Object.hasOwn(clubs, club)) club = 'classic';
  const panel = element('section', 'kit');
  const preview = element('div', 'kit-preview');
  preview.setAttribute('aria-hidden', 'true');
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
  function select() {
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
  let last = 0;
  function render(now = performance.now()) {
    if (!panel.isConnected || !panel.closest('dialog[open]')) return false;
    last = now;
    if (studio?.canvas.parentNode === preview) studio.paint(skin, club, reduced ? 0 : now * 0.001, reduced);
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
      preview.append(studio.canvas);
      render();
      if (!reduced) requestAnimationFrame(frame);
    } catch {
      // The picker remains usable when the device cannot allocate another WebGL context.
      preview.hidden = true;
    }
  });
  return panel;
}

import { sample } from './track.js';
import { CourseView } from './course.js';
import { looks } from './world.js';

// The menu is drawn in the same live scene as the round. Transparent, native
// hit targets provide keyboard focus, touch input and screen-reader labels.
export function clubhouse(read, act) {
  const stage = document.createElement('section'),
    landscape = document.createElement('canvas'),
    hud = document.createElement('canvas'),
    controls = document.createElement('div');
  stage.id = 'clubStage';
  stage.setAttribute('aria-label', 'PocketGolf Clubhaus');
  stage.append(landscape, hud, controls);
  document.body.prepend(stage);
  let scene;
  try {
    scene = new CourseView(landscape, true);
  } catch {
    stage.remove();
    return;
  }
  document.body.classList.add('rendered-club');
  const ctx = hud.getContext('2d'),
    buttons = new Map();
  let active = '',
    last = 0,
    previous = '',
    items = [];
  function text(str, x, y, size, color = '#fffae9', align = 'left', display = false) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = display
      ? 'italic 800 ' + size + 'px Barlow, sans-serif'
      : '650 ' + size + 'px Inter, sans-serif';
    ctx.fillText(str, x, y);
  }
  function panel(x, y, w, h, fill, r = 10) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function button(id, label, x, y, w, h, primary = false) {
    let b = buttons.get(id);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.onclick = () => act(id);
      controls.append(b);
      buttons.set(id, b);
    }
    items.push(id);
    b.hidden = false;
    b.setAttribute('aria-label', label);
    Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    const focus = b.matches(':hover,:focus-visible');
    panel(x, y, w, h, primary ? (focus ? '#eeffad' : '#d7f358') : focus ? '#397366' : 'rgba(9,39,39,.88)', 8);
    text(
      label,
      x + w / 2,
      y + h / 2,
      Math.min(16, (w / label.length) * 1.6),
      primary ? '#16352c' : '#fff8df',
      'center',
    );
  }
  function draw(time) {
    requestAnimationFrame(draw);
    const m = read(),
      open = m.course && (m.page === 'home' || m.page === 'lobby');
    stage.hidden = !open;
    document.body.classList.toggle('at-club', !!open);
    if (!open || document.hidden || time - last < 32) return;
    last = time;
    const c = m.course,
      h = c.holes[0];
    if (active !== c.id) {
      scene.setCourse(c.theme, h);
      scene.frame(
        {
          players: [
            {
              id: 'preview',
              x: h.tee.x,
              y: sample(h.track, h.tee.z).y,
              z: h.tee.z,
              skin: m.skin,
              vx: 0,
              vz: 0,
            },
          ],
        },
        'preview',
        0,
        false,
      );
      active = c.id;
    }
    if (previous !== m.skin) {
      scene.frame(
        {
          players: [
            {
              id: 'preview',
              x: h.tee.x,
              y: sample(h.track, h.tee.z).y,
              z: h.tee.z,
              skin: m.skin,
              vx: 0,
              vz: 0,
            },
          ],
        },
        'preview',
        0,
        false,
      );
      previous = m.skin;
    }
    scene.tour = true;
    scene.draw();
    const w = stage.clientWidth,
      v = stage.clientHeight,
      d = Math.min(devicePixelRatio || 1, 2);
    if (hud.width !== Math.round(w * d) || hud.height !== Math.round(v * d)) {
      hud.width = Math.round(w * d);
      hud.height = Math.round(v * d);
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, v);
    items = [];
    const small = w < 680,
      p = small ? 16 : Math.min(56, w * 0.045),
      bw = Math.min(440, w - 2 * p),
      row = v < 515 ? 35 : 44,
      gap = 7;
    const gradient = ctx.createLinearGradient(0, v, small ? 0 : w * 0.81, small ? v * 0.26 : v * 0.24);
    gradient.addColorStop(0, 'rgba(9,29,30,.97)');
    gradient.addColorStop(0.52, 'rgba(9,29,30,.65)');
    gradient.addColorStop(1, 'rgba(9,29,30,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, v);
    panel(p, 16, small ? 142 : 172, 39, '#113b37', 5);
    text('POCKETGOLF', p + 10, 35, small ? 27 : 33, '#e1f764', 'left', true);
    button('skins', 'Kugeln', w - p - 122, 16, 76, 39);
    button('help', '?', w - p - 40, 16, 40, 39);
    button('portal', '‹ MatGame', p, 63, 94, 32);
    if (m.admin) button('admin', 'Verwaltung', p + 100, 63, 102, 32);
    if (m.page === 'home') {
      const y = v - p - 3 * row - 2 * gap;
      const titleSize = Math.min(small ? 44 : 75, (w - 2 * p) / Math.max(c.name.length * 0.49, 1));
      text(
        looks[c.theme].label.toUpperCase() +
          '   /   ' +
          String(m.index + 1).padStart(2, '0') +
          ' VON ' +
          String(m.count).padStart(2, '0') +
          '   ·   ' +
          c.holes.length +
          ' BAHNEN',
        p,
        y - (small ? 76 : 99),
        13,
        '#dcf778',
      );
      text(c.name.toUpperCase(), p, y - (small ? 40 : 48), titleSize, '#fff7dd', 'left', true);
      button('prev', '‹', p, y, 45, row);
      button('next', '›', p + 51, y, 45, row);
      button('mode', m.mode, p + 103, y, bw - 103, row);
      button('minus', '−', p, y + row + gap, 45, row);
      text(m.bots + ' Bots', p + 86, y + 1.5 * row + gap, 15, '#fff8dc', 'center');
      button('plus', '+', p + 128, y + row + gap, 45, row);
      button('join', 'Lobby beitreten', p + 180, y + row + gap, bw - 180, row);
      button('create', 'Lobby erstellen  ↗', p, y + 2 * (row + gap), bw, row, true);
    } else {
      const y = v - p - 2 * row - gap;
      text(
        m.room.code + '   ·   ' + m.room.players.length + ' / ' + m.room.maxPlayers + ' Plätze',
        p,
        y - 98,
        16,
        '#e2fa8c',
      );
      text(c.name.toUpperCase(), p, y - 62, small ? 39 : 60, '#fff9df', 'left', true);
      const roster = m.room.players.map((a) => a.name + (a.isBot ? ' (Bot)' : '')).join('  ·  ');
      ctx.save();
      ctx.beginPath();
      ctx.rect(p, y - 44, w - 2 * p, 43);
      ctx.clip();
      text(roster, p, y - 22, 14);
      ctx.restore();
      button('copy', 'Link kopieren', p, y, bw * 0.54 - 4, row);
      button('leave', 'Verlassen', p + bw * 0.54 + 3, y, bw * 0.46 - 3, row);
      if (m.host && !(m.room.mode === 'duel' && m.room.players.length < 2))
        button('start', 'Runde starten  ↗', p, y + row + gap, bw, row, true);
      else
        text(
          m.host ? 'Ein Platz im Duell ist noch frei.' : 'Der Gastgeber startet die Runde.',
          p,
          y + 1.5 * row + gap,
          15,
        );
    }
    for (const [id, b] of buttons) b.hidden = !items.includes(id);
  }
  requestAnimationFrame(draw);
}

import { sample } from './track.js';
import { CourseView, skins } from './course.js';
import { looks } from './world.js';
import { drawPlanet } from './planet-icon.js';

const showcase = {
  harbor: 9,
  alpine: 7,
  lunar: 9,
  comic: 9,
  oasis: 9,
  castle: 5,
  spooky: 9,
  kitchen: 9,
  arcade: 9,
  expedition: 9,
};
const cream = '#fff9e7',
  lime = '#def96c',
  dark = '#102e32';
const arc = Math.PI * 2;
const font = (size, display = false) =>
  display ? 'italic 800 ' + size + 'px Barlow, sans-serif' : '700 ' + size + 'px Inter, sans-serif';

// Menus and the animated course share the screen. Native targets keep keyboard,
// screen-reader and touch controls in step with the rendered artwork.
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
    // Keep the same rendered menu even on devices using the 2D playing view.
    landscape.hidden = true;
    stage.style.backgroundSize = 'cover';
    stage.style.backgroundPosition = 'center';
  }
  document.body.classList.add('rendered-club');
  const ctx = hud.getContext('2d'),
    buttons = new Map(),
    thumbs = new Map();
  const used = new Set();
  let menu,
    frame = 0,
    layout = true,
    repaint = true,
    active = '',
    last = 0,
    previous = '',
    switchedAt = 0;
  const blend = document.createElement('canvas');

  // The tour moves continuously but its overlay usually stays still. Update
  // the buttons only when their bounds, labels or enabled state may change.
  function invalidate() {
    repaint = true;
  }
  for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout'])
    controls.addEventListener(event, invalidate);
  document.fonts?.addEventListener('loadingdone', invalidate);
  function refresh() {
    const m = read();
    menu = m.course && (m.page === 'home' || m.page === 'lobby') ? m : null;
    if (!menu) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      stage.hidden = true;
      document.body.classList.remove('at-club');
      return;
    }
    stage.hidden = false;
    document.body.classList.add('at-club');
    layout = true;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function text(str, x, y, size, color = cream, align = 'left', display = false, maxWidth = 8192) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.font = font(size, display);
    ctx.fillText(str, x, y, maxWidth);
  }
  function panel(x, y, w, h, fill, r = 12, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }
  function disc(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, arc);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function line(points, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  function logo(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 49, size / 49);
    ctx.rotate(-0.048);
    ctx.lineJoin = 'round';
    ctx.font = font(49, true);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const split = ctx.measureText('POCKET').width;
    for (const [dy, width, color] of [
      [5, 9, '#0a262a'],
      [0, 8, '#0b292c'],
      [3, 1, '#5b976b'],
    ]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.strokeText('POCKETGOLF', 0, dy);
    }
    ctx.fillStyle = cream;
    ctx.fillText('POCKET', 0, 0);
    ctx.fillStyle = lime;
    ctx.fillText('GOLF', split, 0);
    const end = ctx.measureText('POCKETGOLF').width;
    ctx.translate(end + 12, -5);
    line(
      [
        [-6, 1],
        [4, -33],
      ],
      dark,
      7,
    );
    line(
      [
        [-6, 1],
        [4, -33],
      ],
      cream,
      3,
    );
    ctx.beginPath();
    ctx.moveTo(5, -33);
    ctx.lineTo(27, -25);
    ctx.lineTo(0, -17);
    ctx.closePath();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ff8257';
    ctx.fill();
    disc(-5, 3, 7, dark);
    disc(-5, 2, 4.4, cream);
    ctx.restore();
  }
  function target(id, label, x, y, w, h, disabled = false, selected = null) {
    let b = buttons.get(id);
    if (!layout && b) return !disabled && b.matches(':hover,:focus-visible');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.onclick = () => act(id);
      controls.append(b);
      buttons.set(id, b);
    }
    used.add(id);
    b.hidden = false;
    b.disabled = disabled;
    b.setAttribute('aria-label', label);
    if (selected != null) b.setAttribute('aria-pressed', String(selected));
    Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    return !disabled && b.matches(':hover,:focus-visible');
  }
  function button(id, label, x, y, w, h, primary = false, caption = label, disabled = false) {
    const hover = target(id, label, x, y, w, h, disabled);
    const fill = ctx.createLinearGradient(0, y, 0, y + h);
    fill.addColorStop(0, primary ? (hover ? '#f4ffb5' : '#eaff8a') : hover ? '#365d56' : '#203f40');
    fill.addColorStop(1, primary ? (hover ? '#defc60' : '#c6eb49') : hover ? '#23524d' : '#102e32');
    ctx.save();
    if (disabled) ctx.globalAlpha = 0.5;
    const r = Math.min(14, h * 0.28);
    panel(x, y + 3, w, h, primary ? '#568438' : '#071e24', r);
    panel(x, y, w, h, fill, r, primary ? '#f4ffae' : hover ? lime : '#ffffff35', hover ? 2 : 1);
    const color = primary ? dark : cream;
    if (id === 'prev' || id === 'next') {
      const d = id === 'prev' ? -1 : 1;
      line(
        [
          [x + w / 2 - d * 3, y + h / 2 - 6],
          [x + w / 2 + d * 3, y + h / 2],
          [x + w / 2 - d * 3, y + h / 2 + 6],
        ],
        color,
        2.4,
      );
    } else if (id === 'plus' || id === 'minus') {
      line(
        [
          [x + w / 2 - 5, y + h / 2],
          [x + w / 2 + 5, y + h / 2],
        ],
        color,
        2,
      );
      if (id === 'plus')
        line(
          [
            [x + w / 2, y + h / 2 - 5],
            [x + w / 2, y + h / 2 + 5],
          ],
          color,
          2,
        );
    } else if (primary) {
      const size = Math.min(27, h * 0.49);
      const word = caption.toUpperCase();
      text(word, x + w / 2 - 10, y + h * 0.51, size, color, 'center', true, w - 45);
      const end = x + w / 2 + Math.min(w - 45, ctx.measureText(word).width) * 0.5 + 5;
      line(
        [
          [end - 3, y + h / 2 - 5],
          [end + 3, y + h / 2],
          [end - 3, y + h / 2 + 5],
        ],
        color,
        2.8,
      );
    } else {
      text(caption, x + w / 2, y + h * 0.51, Math.min(15, h * 0.37), color, 'center', false, w - 13);
    }
    ctx.restore();
  }

  function picker(m, x, y, width, h) {
    const gap = Math.min(8, width * 0.014),
      arrow = Math.min(37, width * 0.08);
    const visible = Math.min(m.count, Math.max(3, Math.floor((width - 2 * arrow - gap) / (36 + gap))));
    const first = Math.max(0, Math.min(m.count - visible, m.index - Math.floor(visible / 2)));
    const tile = Math.min(h * 1.35, (width - 2 * arrow - gap * (visible + 1)) / visible);
    button('prev', '‹', x, y, arrow, h);
    const start = x + arrow + gap;
    for (let i = first; i < first + visible; i++) {
      const c = m.courses[i];
      if (!thumbs.has(c.id)) {
        const image = new Image();
        image.onload = invalidate;
        image.src = 'img/' + c.theme + '.webp';
        thumbs.set(c.id, image);
      }
      const image = thumbs.get(c.id);
      const left = start + (i - first) * (tile + gap),
        selected = m.index === i;
      const over = target('course-' + i, c.name, left, y, tile, h, false, selected);
      const top = y - (selected ? 4 : over ? 2 : 0);
      panel(left, top + 3, tile, h, dark, 8);
      ctx.save();
      panel(left, top, tile, h, looks[c.theme].sky, 8);
      ctx.clip();
      if (image.naturalWidth) {
        const scale = Math.max(tile / image.width, h / image.height);
        ctx.drawImage(
          image,
          left + (tile - image.width * scale) * 0.5,
          top + (h - image.height * scale) * 0.5,
          image.width * scale,
          image.height * scale,
        );
      }
      if (!selected && !over) {
        ctx.fillStyle = '#07212633';
        ctx.fillRect(left, top, tile, h);
      }
      if (c.id === 'arcade' || c.id === 'expedition') {
        panel(left, top + h - 20, tile, 20, '#071d28c9', 2);
        text(c.id === 'arcade' ? 'MINI' : 'XXL', left + tile / 2, top + h - 10, 11, lime, 'center');
      }
      ctx.restore();
      panel(
        left,
        top,
        tile,
        h,
        'transparent',
        8,
        selected ? lime : over ? cream : '#e1f4ec77',
        selected ? 3 : 1.2,
      );
      if (selected) panel(left + tile * 0.26, top + h + 6, tile * 0.48, 3, lime, 2);
    }
    button('next', '›', start + visible * (tile + gap), y, arrow, h);
  }

  function copyRoom(m, x, y, width, h, compact) {
    const code = m.room.code;
    const hover = target('copy', 'Link kopieren', x, y, width, h);
    panel(x, y, width, h, hover ? '#25554f' : '#09292ce8', 12, hover ? lime : '#ffffff50');
    text(code, x + 14, y + h / 2, compact ? 24 : 30, lime, 'left', true);
    text('Link kopieren', x + width - 39, y + h / 2, 13, cream, 'right');
    const icon = x + width - 24;
    panel(icon - 6, y + h / 2 - 8, 10, 12, 'transparent', 2, cream, 1.5);
    panel(icon - 2, y + h / 2 - 4, 10, 12, dark, 2, cream, 1.5);
  }
  function draw(time) {
    frame = requestAnimationFrame(draw);
    if (document.hidden || (!layout && time - last < 32)) return;
    last = time;
    const m = menu,
      c = m.course,
      h = c.holes[showcase[c.id] - 1] || c.holes[0];
    const w = stage.clientWidth,
      v = stage.clientHeight,
      d = Math.min(devicePixelRatio || 1, 2);
    if (!w || !v) return;
    if (active !== c.id) {
      if (active && scene && !scene.reduced) {
        blend.width = landscape.width;
        blend.height = landscape.height;
        blend.getContext('2d').drawImage(landscape, 0, 0);
        switchedAt = time;
      }
      if (scene) scene.setCourse(c.theme, h);
      else stage.style.backgroundImage = 'url("img/' + c.theme + '.webp")';
      previous = '';
      active = c.id;
    }
    if (scene && previous !== m.skin) {
      const elevation = h.shortcut?.kind === 'bow' ? h.shortcut.y : sample(h.track, h.tee.z).y;
      scene.frame(
        { players: [{ id: 'preview', x: h.tee.x, y: elevation, z: h.tee.z, skin: m.skin, vx: 0, vz: 0 }] },
        'preview',
        0,
        false,
      );
      previous = m.skin;
    }
    if (scene) {
      scene.tour = true;
      scene.draw(w, v);
    }
    if (hud.width !== Math.round(w * d) || hud.height !== Math.round(v * d)) {
      hud.width = Math.round(w * d);
      hud.height = Math.round(v * d);
      layout = true;
    }
    if (!layout && !repaint && !switchedAt) return;
    repaint = false;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, v);
    if (layout) used.clear();
    if (switchedAt && time - switchedAt < 300) {
      ctx.globalAlpha = 1 - (time - switchedAt) / 300;
      ctx.drawImage(blend, 0, 0, w, v);
      ctx.globalAlpha = 1;
    } else if (switchedAt) {
      switchedAt = 0;
      blend.width = blend.height = 0;
    }
    const mobile = w < 680 && v > w,
      compact = v < 560,
      short = v < 410;
    const p = Math.round(
      mobile ? Math.min(22, w * 0.047) : compact ? 19 : Math.max(29, Math.min(w * 0.05, 74)),
    );
    const width = Math.min(
      w - p * 2,
      mobile ? 520 : compact ? Math.max(315, w * 0.47) : Math.min(550, Math.max(395, w * 0.408)),
    );
    const row = short ? 34 : compact ? 38 : mobile ? 46 : 50,
      gap = short ? 9 : compact ? 12 : 16;
    const header = compact ? 13 : Math.min(35, v * 0.04);
    const shade = ctx.createLinearGradient(0, v, mobile ? 0 : w * 0.73, mobile ? v * 0.19 : v * 0.58);
    shade.addColorStop(0, 'rgba(4,23,29,.97)');
    shade.addColorStop(0.33, 'rgba(6,29,33,.88)');
    shade.addColorStop(0.62, 'rgba(10,38,44,.45)');
    shade.addColorStop(1, 'rgba(15,48,54,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, v);
    const fade = ctx.createLinearGradient(0, 0, 0, Math.min(173, v * 0.27));
    fade.addColorStop(0, 'rgba(7,28,30,.38)');
    fade.addColorStop(1, 'rgba(7,28,30,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, v * 0.27);
    logo(
      p,
      header + (mobile ? 27 : compact ? 31 : 48),
      mobile ? Math.min(34, w * 0.081) : compact ? Math.min(38, w * 0.06) : Math.min(56, w * 0.078),
    );
    const topH = compact ? 33 : 39;
    const helpW = mobile ? 35 : topH;
    button('help', '?', w - p - helpW, header, helpW, topH);
    const skinW = mobile ? Math.max(43, Math.min(112, w * 0.27)) : 141;
    const left = w - p - helpW - skinW - 9;
    const hover = target('skins', 'Ausrüstung', left, header, skinW, topH);
    panel(left, header, skinW, topH, hover ? '#31534c' : '#102e32ee', 11, hover ? lime : '#ffffff46');
    const bx = left + (skinW < 74 ? skinW / 2 : Math.max(15, skinW * 0.17)),
      by = header + topH / 2;
    if (m.skin !== 'cosmic' || !drawPlanet(ctx, bx, by, mobile ? 6.5 : 8, invalidate)) {
      const ball = skins[m.skin] || skins.classic;
      const sphere = ctx.createRadialGradient(bx - 3, by - 4, 2, bx, by, 11);
      sphere.addColorStop(0, '#ffffff');
      sphere.addColorStop(0.45, ball.color);
      sphere.addColorStop(1, '#789496');
      disc(bx, by, 10, sphere);
      if (ball.mark) text(ball.mark, bx, by, 10, dark, 'center');
    }
    if (skinW >= 74)
      text('Ausrüstung', left + skinW * 0.641, by, mobile ? 11 : 14, cream, 'center', false, skinW * 0.62);
    const editor = m.editor && m.page === 'home';
    const offset = editor ? 126 : 0;
    const wrapTop = mobile || left - 117 - offset < p + Math.min(300, w * 0.4);
    const backY = wrapTop ? header + topH + 10 : header;
    const backX = wrapTop ? (mobile ? p : w - p - 105 - offset) : left - 117 - offset;
    button('portal', '‹ MatGame', backX, backY, 105, topH, false, '‹  MatGame');
    if (editor) button('editor', 'Bahneditor', backX + 114, backY, 117, topH);
    if (m.admin) {
      const room = backX > p + 385 || (wrapTop && !mobile);
      const stack = mobile && w < p * 2 + offset + 231;
      button(
        'admin',
        'Verwaltung',
        mobile ? (stack ? p : p + 112 + offset) : room ? backX - 127 : backX,
        (mobile ? !stack : room) ? backY : backY + topH + 8,
        119,
        topH,
      );
    }
    const bottom = v - Math.round(Math.min(p, compact ? 14 : v * 0.066));
    const actionH = row + (compact ? 3 : 9);
    const actionY = bottom - actionH;
    const nameSize = short ? 40 : compact ? 52 : mobile ? Math.min(62, w * 0.153) : Math.min(94, w * 0.079);
    function title(y, caption) {
      ctx.save();
      ctx.shadowColor = '#081f23a6';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 3;
      text(caption, p + 2, y - nameSize * 0.6 - (compact ? 0 : 6), compact ? 11 : 13, lime);
      text(c.name.toUpperCase(), p, y, nameSize, cream, 'left', true, width + 2);
      ctx.restore();
    }
    if (m.page === 'home') {
      const modeY = actionY - row - gap - 2;
      const pickerY = modeY - row - gap - (compact ? 2 : 11);
      const titleY = pickerY - nameSize * 0.49 - (compact ? 9 : 21);
      const lengths = c.holes.map((hole) => hole.length);
      const badge =
        c.id === 'arcade' ? 'MINI' : c.id === 'expedition' ? 'XXL' : looks[c.theme].label.toUpperCase();
      title(
        titleY,
        badge +
          '   /   ' +
          c.holes.length +
          ' BAHNEN   /   ' +
          Math.min(...lengths) +
          '–' +
          Math.max(...lengths) +
          ' M',
      );
      picker(m, p, pickerY, width, row);
      const botsW = Math.round(width * (width < 380 ? 0.425 : 0.375));
      const mw = width - botsW - gap;
      const focus = target('mode', m.mode, p, modeY, mw, row);
      panel(p, modeY, mw, row, focus ? '#275850' : '#112f32ea', 11, focus ? lime : '#ffffff42');
      const center = modeY + row / 2;
      text(m.mode, p + Math.min(17, mw * 0.07), center, width < 385 ? 13 : 16, cream, 'left', false, mw - 39);
      const sortX = p + mw - 20;
      for (const sign of [-1, 1])
        line(
          [
            [sortX - 4, center + sign * 3],
            [sortX, center + sign * 7],
            [sortX + 4, center + sign * 3],
          ],
          lime,
          1.9,
        );
      const bx = p + mw + gap,
        step = Math.min(row, botsW * 0.28);
      panel(bx, modeY, botsW, row, '#0e2e30d6', 12, '#ffffff35');
      button('minus', '−', bx, modeY, step, row, false, '−', !m.canRemove);
      text(
        m.bots + (m.bots === 1 ? ' Bot' : ' Bots'),
        bx + botsW / 2,
        center,
        width < 380 ? 13 : 15,
        cream,
        'center',
      );
      button('plus', '+', bx + botsW - step, modeY, step, row, false, '+', !m.canAdd);
      const createW = Math.round((width - gap) * 0.56);
      button('create', 'Lobby erstellen  ↗', p, actionY, createW, actionH, true, 'Lobby erstellen');
      button('join', 'Lobby beitreten', p + createW + gap, actionY, width - createW - gap, actionH);
    } else {
      const room = m.room;
      const columns = width > 380 ? 3 : 2;
      const rows = Math.ceil(room.players.length / columns);
      const spacing = short ? 19 : compact ? 22 : 31;
      const linkY = actionY - row - gap;
      const rosterY = linkY - rows * spacing - (compact ? 6 : 14);
      const titleY = rosterY - nameSize * 0.48 - (compact ? 5 : 12);
      if (!short || rows < 3)
        title(
          titleY,
          m.mode.toUpperCase() + '     /     ' + room.players.length + ' VON ' + room.maxPlayers + ' PLÄTZEN',
        );
      else text(room.code + '  ·  ' + room.players.length + ' SPIELER', p, rosterY - 15, 13, lime);
      for (const [i, player] of room.players.entries()) {
        const col = width / columns;
        const x = p + col * (i % columns),
          y = rosterY + Math.floor(i / columns) * spacing + spacing * 0.43;
        if (player.skin !== 'cosmic' || !drawPlanet(ctx, x + 8, y, 6.8, invalidate))
          disc(x + 8, y, 6.8, (skins[player.skin] || skins.classic).color);
        text(
          player.name + (player.isBot ? ' · Bot' : ''),
          x + 23,
          y,
          compact ? 12 : 14,
          cream,
          'left',
          false,
          col - 32,
        );
      }
      copyRoom(m, p, linkY, width, row, compact);
      const leaveW = Math.max(87, width * 0.3);
      if (m.host && !(room.mode === 'duel' && room.players.length < 2)) {
        button(
          'start',
          'Runde starten  ↗',
          p,
          actionY,
          width - leaveW - gap,
          actionH,
          true,
          'Runde starten',
        );
      } else
        text(
          m.host ? 'Warte auf Gegner …' : 'Warte auf Gastgeber …',
          p,
          actionY + actionH / 2,
          14,
          cream,
          'left',
          false,
          width - leaveW - gap,
        );
      button('leave', 'Verlassen', p + width - leaveW, actionY, leaveW, actionH);
    }
    if (layout) {
      for (const [id, b] of buttons) b.hidden = !used.has(id);
      layout = false;
      document.getElementById('launch')?.remove();
    }
  }
  refresh();
  return refresh;
}

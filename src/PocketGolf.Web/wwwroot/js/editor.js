import { looks } from './world.js';
import { bend, clamp, fresh, issue, move, rise, tools } from './editor-model.js';
import { paint } from './editor-board.js';

function button(caption, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = caption;
  b.onclick = action;
  return b;
}

export function courseEditor(catalog, close, play) {
  const panel = document.createElement('section');
  panel.id = 'workshop';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Bahneditor');
  panel.innerHTML = `
    <header>
      <button id="wsBack">‹ Clubhaus</button>
      <h1>Bahneditor</h1>
      <select id="wsSlot" aria-label="Speicherplatz"></select>
      <input id="wsName" maxlength="36" placeholder="Kursname" aria-label="Kursname" autocomplete="off">
      <small id="wsSaved"></small>
    </header>
    <div class="ws-nav">
      <div id="wsHoles"></div>
      <button id="wsAdd">+ Bahn</button><button id="wsCopy">Kopie</button>
      <button id="wsRemove">Bahn löschen</button><button id="wsUndo">↶ Zurück</button>
    </div>
    <div class="ws-body">
      <div class="ws-field">
        <div class="ws-label"><b id="wsNo"></b><span id="wsDims"></span></div>
        <canvas aria-label="Bahnplan mit fünf verschiebbaren Punkten" tabindex="0"></canvas>
        <p id="wsHint" role="status"></p>
      </div>
      <aside>
        <div class="ws-pair">
          <label>Spielwelt<select id="wsTheme"></select></label>
          <label>Übergang<select id="wsSpan"><option value="ridge">Grün</option><option value="bridge">Brücke</option><option value="tunnel">Tunnel</option></select></label>
        </div>
        <label>Länge <output id="wsLengthVal"></output><input type="range" min="18" max="128" step="1" id="wsLength"></label>
        <label>Breite <output id="wsWidthVal"></output><input type="range" min="6" max="14" step="1" id="wsWidth"></label>
        <div class="ws-points" id="wsPoints"></div>
        <div class="ws-pair">
          <label>Kurve <output id="wsBendVal"></output><input type="range" min="-100" max="100" id="wsBend"></label>
          <label>Höhe <output id="wsRiseVal"></output><input type="range" min="0" max="100" id="wsRise"></label>
        </div>
        <div class="ws-label">Bauteile <span id="wsCount"></span></div>
        <div id="wsTools"></div>
        <button id="wsDelete">Bauteil entfernen</button>
      </aside>
    </div>
    <footer>
      <select id="wsMode" aria-label="Spielmodus">
        <option value="simultaneous">Alle gleichzeitig</option>
        <option value="turns">Nacheinander</option>
        <option value="duel">Duell</option>
      </select>
      <select id="wsBots" aria-label="Bots"></select>
      <button id="wsTest">Bahn testen</button>
      <button id="wsPlay">Lobby erstellen ↗</button>
    </footer>`;
  document.body.append(panel);
  const el = (key) => panel.querySelector('#ws' + key);
  const canvas = panel.querySelector('canvas');
  const storage = 'pocketgolf.workshop.v1.';
  const slots = new Map();
  const themes = new Set(catalog.courses.map((c) => c.theme));
  for (const id of themes) el('Theme').add(new Option(looks[id].label, id));
  for (let i = 1; i <= 3; i++) el('Slot').add(new Option('Plan ' + i, String(i)));
  try {
    const slot = localStorage.getItem(storage + 'last');
    if (['1', '2', '3'].includes(slot)) el('Slot').value = slot;
  } catch {}
  if (catalog.maxPlayers < 2) el('Mode').querySelector('[value=duel]').remove();
  let draft,
    index = 0,
    node = 2,
    tool = null,
    selected = null,
    drag = null,
    pick,
    busy = false;
  const history = [];
  const hole = () => draft.holes[index];
  const snapshot = () => JSON.stringify([draft, index]);
  function checkpoint() {
    const current = snapshot();
    if (history.at(-1) !== current) history.push(current);
    if (history.length > 40) history.shift();
  }
  function save() {
    slots.set(el('Slot').value, draft);
    try {
      localStorage.setItem(storage + el('Slot').value, JSON.stringify(draft));
      localStorage.setItem(storage + 'last', el('Slot').value);
      el('Saved').textContent = '✓ Im Browser gespeichert';
    } catch {
      el('Saved').textContent = 'Nur für diese Sitzung';
    }
  }
  function load(theme) {
    let saved;
    try {
      saved = slots.get(el('Slot').value) ?? JSON.parse(localStorage.getItem(storage + el('Slot').value));
    } catch {}
    if (
      typeof saved?.name !== 'string' ||
      !Array.isArray(saved.holes) ||
      !saved.holes.length ||
      saved.holes.length > 9 ||
      !saved.holes.every(
        (h) =>
          Number.isInteger(h?.length) &&
          h.length >= 18 &&
          h.length <= 128 &&
          Number.isInteger(h.width) &&
          h.width >= 6 &&
          h.width <= 14 &&
          ['bridge', 'ridge', 'tunnel'].includes(h.span) &&
          Array.isArray(h.nodes) &&
          h.nodes.length === 5 &&
          h.nodes.every((n) => Number.isFinite(n?.x) && Number.isFinite(n.height)) &&
          Array.isArray(h.items) &&
          h.items.length <= 12 &&
          h.items.every(
            (t) => Object.hasOwn(tools, t?.kind) && Number.isFinite(t.along) && Number.isFinite(t.side),
          ),
      )
    ) {
      const first = fresh();
      first.items = [
        { kind: 'portal', along: 0.14, side: 0 },
        { kind: 'ghost', along: 0.47, side: 0 },
        { kind: 'exit', along: 0.82, side: 0 },
      ];
      saved = { name: 'Mein Parcours ' + el('Slot').value, theme, holes: [first] };
    }
    draft = saved;
    if (!themes.has(draft.theme)) draft.theme = theme;
    history.length = 0;
    choose(0);
  }
  function choose(i) {
    index = i;
    node = 2;
    selected = tool = drag = null;
    el('Name').value = draft.name;
    el('Theme').value = draft.theme;
    el('Holes').replaceChildren(
      ...draft.holes.map((_, n) => {
        const b = button(n + 1, () => choose(n));
        b.setAttribute('aria-label', 'Bahn ' + (n + 1));
        b.setAttribute('aria-pressed', String(n === index));
        return b;
      }),
    );
    el('Remove').disabled = draft.holes.length === 1;
    el('Add').disabled = el('Copy').disabled = draft.holes.length === 9;
    render();
    save();
  }
  function render(message) {
    const h = hole(),
      n = h.nodes[node];
    const hint = el('Hint'),
      problem = issue(h);
    hint.classList.toggle('problem', Boolean(message || problem));
    hint.textContent =
      message ||
      (tool ? tools[tool][0] + ' auf der Bahn platzieren.' : problem) ||
      (selected
        ? tools[selected.kind][0] + ' verschieben oder entfernen.'
        : 'Ziehe die Punkte für Kurven. Wähle ein Bauteil und tippe auf die Bahn.');
    el('No').textContent = 'Bahn ' + (index + 1) + ' / ' + draft.holes.length;
    el('Dims').textContent = h.length + ' × ' + h.width + ' m';
    el('Count').textContent = h.items.length + ' / 12';
    el('Span').value = h.span;
    for (const [key, value, meters] of [
      ['Length', h.length, h.length],
      ['Width', h.width, h.width],
      ['Rise', n.height * 100, (n.height * rise(h)).toFixed(1)],
      ['Bend', n.x * 100, (n.x * bend(h)).toFixed(1)],
    ]) {
      el(key).value = value;
      el(key + 'Val').value = String(meters).replace('.', ',') + ' m';
    }
    [...el('Points').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === node)));
    for (const b of el('Tools').children) {
      b.setAttribute('aria-pressed', String(tool === b.dataset.kind));
      b.disabled =
        h.items.length >= 12 ||
        (['portal', 'exit'].includes(b.dataset.kind) && h.items.some((t) => t.kind === b.dataset.kind));
    }
    el('Delete').disabled = !selected;
    el('Undo').disabled = !history.length;
    pick = paint(canvas, h, looks[draft.theme], node, selected, tool);
  }
  function changes() {
    render();
    save();
  }
  for (const [kind, [caption, icon, color]] of Object.entries(tools)) {
    const b = button(caption, () => {
      tool = tool === kind ? null : kind;
      selected = null;
      render();
    });
    const symbol = document.createElement('span');
    symbol.textContent = icon;
    symbol.style.color = color;
    symbol.setAttribute('aria-hidden', 'true');
    b.prepend(symbol);
    b.dataset.kind = kind;
    el('Tools').append(b);
  }
  for (let i = 0; i < 5; i++) {
    const b = button(i + 1, () => {
      node = i;
      tool = selected = null;
      render();
    });
    b.setAttribute('aria-label', 'Punkt ' + (i + 1));
    el('Points').append(b);
  }
  el('Slot').onchange = () => load(draft.theme);
  el('Name').oninput = (e) => {
    draft.name = e.target.value;
    save();
  };
  el('Theme').onchange = (e) => {
    checkpoint();
    draft.theme = e.target.value;
    changes();
  };
  el('Span').onchange = (e) => {
    checkpoint();
    hole().span = e.target.value;
    changes();
  };
  for (const key of ['Length', 'Width', 'Bend', 'Rise']) {
    const slider = el(key);
    slider.onpointerdown = slider.onkeydown = () => checkpoint();
    slider.oninput = () => {
      if (key === 'Bend' || key === 'Rise') {
        tool = selected = null;
        hole().nodes[node][key === 'Bend' ? 'x' : 'height'] = slider.valueAsNumber / 100;
      } else hole()[key.toLowerCase()] = slider.valueAsNumber;
      changes();
    };
  }
  function insert(h) {
    checkpoint();
    draft.holes.splice(index + 1, 0, h);
    choose(index + 1);
  }
  el('Add').onclick = () => insert(fresh());
  el('Copy').onclick = () => insert(structuredClone(hole()));
  el('Remove').onclick = () => {
    checkpoint();
    draft.holes.splice(index, 1);
    choose(Math.max(0, index - 1));
  };
  el('Undo').onclick = () => {
    [draft, index] = JSON.parse(history.pop());
    choose(index);
  };
  el('Delete').onclick = () => {
    checkpoint();
    hole().items.splice(hole().items.indexOf(selected), 1);
    selected = null;
    changes();
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !pick || drag) return;
    const { hit, x, along, onTrack } = pick(e);
    const h = hole();
    if (tool) {
      if (!onTrack) return render('Platziere das Bauteil auf dem Grün.');
      checkpoint();
      selected = { kind: tool };
      move(h, selected, along, x);
      h.items.push(selected);
      tool =
        tool === 'portal' && !h.items.some((i) => i.kind === 'exit') && h.items.length < 12 ? 'exit' : null;
      changes();
      return;
    }
    selected = hit?.item || null;
    if (hit) {
      checkpoint();
      node = hit.node ?? node;
      drag = { id: e.pointerId, x, start: h.nodes[node].x };
      canvas.setPointerCapture(e.pointerId);
    }
    render();
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id || !pick) return;
    const { x, along } = pick(e),
      h = hole();
    if (selected) move(h, selected, along, x);
    else h.nodes[node].x = clamp(drag.start + (x - drag.x) / bend(h), -1, 1);
    render();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    if (history.at(-1) === snapshot()) history.pop();
    changes();
  };
  function bots(count) {
    const limit = Math.min(el('Mode').value === 'duel' ? 1 : 7, catalog.maxBots, catalog.maxPlayers - 1);
    el('Bots').replaceChildren(
      ...Array.from({ length: limit + 1 }, (_, i) => new Option(i + (i === 1 ? ' Bot' : ' Bots'), i)),
    );
    el('Bots').value = String(Math.min(limit, count));
  }
  el('Mode').onchange = () => bots(+el('Bots').value);
  async function start(test) {
    if (busy) return;
    if (!draft.name.trim()) return render('Gib deinem Kurs einen Namen.');
    const invalid = test ? (issue(hole()) ? index : -1) : draft.holes.findIndex((h) => issue(h));
    if (invalid >= 0) return choose(invalid);
    save();
    busy = true;
    panel.inert = true;
    try {
      await play(
        structuredClone(test ? { ...draft, holes: [hole()] } : draft),
        el('Mode').value,
        +el('Bots').value,
        test,
      );
    } catch (error) {
      if (!error.shown)
        render(
          String(error.message || error)
            .split('HubException: ')
            .at(-1),
        );
    } finally {
      busy = false;
      panel.inert = false;
    }
  }
  el('Test').onclick = () => start(true);
  el('Play').onclick = () => start(false);
  function hide() {
    panel.hidden = true;
    drag = null;
  }
  el('Back').onclick = () => {
    hide();
    close();
  };
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (selected || tool) {
        selected = tool = null;
        render();
      } else el('Back').click();
    }
  };
  new ResizeObserver(() => {
    if (!panel.hidden && draft) render();
  }).observe(canvas);
  return {
    open(theme, mode, count) {
      panel.hidden = false;
      if (!draft) {
        el('Mode').value = mode;
        bots(count);
        load(theme);
      } else render();
      canvas.focus({ preventScroll: true });
    },
    hide,
  };
}

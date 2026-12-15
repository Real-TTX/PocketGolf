import { createAudio } from './audio.js';
import { clubhouse } from './clubhouse.js';
import { looks } from './world.js';
import { CourseView, skins } from './course.js';
import { PlanView } from './plan.js';
import { Swing } from './swing.js';
import { aimYaw, MouseLook } from './orbit.js';
import { CameraLock } from './camera-lock.js';
import { roomStream } from './motion.js';
import { dropMs, justScored, scoreDelay } from './cup.js';
import { publishAim } from './spectator.js';
import { wardrobePanel } from './wardrobe.js';

const $ = (id) => document.getElementById(id);
const audio = createAudio();
const mouse = new MouseLook();
function soundButton() {
  $('sound').setAttribute('aria-pressed', String(audio.enabled));
  $('sound').title = audio.enabled ? 'Ton ausschalten' : 'Ton einschalten';
}
soundButton();
$('sound').onclick = () => {
  audio.toggle();
  soundButton();
};
window.addEventListener('pointerdown', audio.unlock, { passive: true });
window.addEventListener('keydown', audio.unlock);
let scoreTimer;
let resultAt = 0;
const scoreEndMs = dropMs + 1250;
function scoreMoment(p, par) {
  clearTimeout(scoreTimer);
  const delay = scoreDelay(p.skin, matchMedia('(prefers-reduced-motion: reduce)').matches);
  const delta = p.strokes - par;
  const label =
    p.strokes === 1
      ? 'Hole-in-one!'
      : delta <= -3
        ? 'Albatros!'
        : delta === -2
          ? 'Eagle!'
          : delta === -1
            ? 'Birdie!'
            : delta === 0
              ? 'Par'
              : delta === 1
                ? 'Bogey'
                : 'Eingelocht!';
  scoreTimer = setTimeout(() => {
    $('notice').hidden = true;
    $('holeScore').textContent = label;
    $('holeScore').hidden = false;
    $('holeScore').style.animationDuration = scoreEndMs - delay + 'ms';
    scoreTimer = setTimeout(() => ($('holeScore').hidden = true), scoreEndMs - delay);
  }, delay);
}
function elem(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
const modeNames = { simultaneous: 'Alle gleichzeitig', turns: 'Nacheinander', duel: 'Duell' };
const courseOrder = [
  'harbor',
  'arcade',
  'expedition',
  'alpine',
  'lunar',
  'comic',
  'oasis',
  'castle',
  'spooky',
  'kitchen',
];
const pending = new Set(),
  cacheKey = 'pocketgolf.room',
  skinKey = 'pocketgolf.skin',
  clubKey = 'pocketgolf.club';
let catalog,
  session,
  courseIndex = 0,
  botCount = 0,
  skin = 'classic',
  club = 'classic',
  editor,
  editing = false,
  practicing = false,
  state = null,
  hub = null,
  connecting = null;
let view,
  refreshClub,
  cameraLock,
  returnToMenu = false,
  sceneKey = '',
  angle = -Math.PI / 2,
  chip = false,
  charging = null,
  chargePointer = null,
  turnDir = 0,
  drag = null,
  jumpPending = false,
  lastSwing = null,
  shotPending = null;
let connectionLost = false,
  noticeTimer,
  lastTick = performance.now(),
  animation = 0,
  previousMode = 'home';
try {
  skin = localStorage.getItem(skinKey) || skin;
  club = localStorage.getItem(clubKey) || club;
} catch {}
function remember(storage, key, value) {
  try {
    if (value) storage.setItem(key, value);
    else storage.removeItem(key);
  } catch {}
}
function roomCode() {
  try {
    return sessionStorage.getItem(cacheKey);
  } catch {
    return null;
  }
}
const mine = () => String(session?.account?.id);
const golfer = () => state?.players.find((p) => p.id === mine());
const currentCourse = () => catalog?.courses[courseIndex];
const courseFor = (id) => catalog?.courses.find((c) => c.id === id);
const roomCourse = (s) =>
  s.customTheme
    ? { id: s.code, theme: s.customTheme, name: s.customName, holes: [s.hole] }
    : courseFor(s.courseId);
function toast(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 3800);
}
function report(err) {
  if (!err?.shown)
    toast(
      String(err?.message || err)
        .split('HubException: ')
        .at(-1),
    );
}
async function once(key, action) {
  if (pending.has(key)) return;
  pending.add(key);
  try {
    await action();
  } catch (e) {
    report(e);
  } finally {
    pending.delete(key);
  }
}
function showDialog(title, children) {
  releaseMouse();
  if (shotPending) shotPending.jumpUntil = 0;
  cancelCharge();
  turnDir = 0;
  drag = null;
  if (!$('dialog').open) returnToMenu = false;
  $('dialogTitle').textContent = title;
  $('dialogBody').replaceChildren(...children);
  if (!$('dialog').open) $('dialog').showModal();
}
function resumeGame() {
  $('dialog').close();
  $('game').focus({ preventScroll: true });
  captureMouse(true);
}
function dismissDialog() {
  if (state?.phase !== 'playing' || connectionLost) return $('dialog').close();
  if (returnToMenu) return gameMenu();
  resumeGame();
}
$('closeDialog').onclick = dismissDialog;
$('dialog').addEventListener('cancel', (ev) => {
  if (state?.phase !== 'playing' || connectionLost) return;
  // The same native Escape that unlocks the cursor may also cancel a dialog.
  ev.preventDefault();
  if (!$('resumeGame')) dismissDialog();
});
$('dialog').addEventListener('click', (ev) => {
  if (ev.target === $('dialog')) {
    const r = $('dialog').getBoundingClientRect();
    if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
      dismissDialog();
  }
});
function help() {
  const list = elem('ol', null, 'instruction');
  for (const sentence of [
    'Bewege die Maus ohne Klick, um die Kugel zu umkreisen und zu zielen. Hoch und runter ändert den Blickwinkel. Zoome mit dem Mausrad. Ein Klick aufs Rad setzt Zoom und Neigung zurück.',
    'Die Kamera übernimmt die Maus beim Start. Esc öffnet das Spielmenü und gibt die Maus frei. Mit „Weiterspielen“ steuerst du wieder die Kamera.',
    'Halte die linke Maustaste und ziehe nach unten zum Ausholen. Du kannst jetzt noch seitlich zielen. Ziehe zum Schlagen wieder hoch. Je schneller du vorziehst, desto stärker schlägst du. Das geht auch mit dem Finger.',
    'Drücke die Leertaste oder tippe auf „Springen“, während deine Kugel rollt. Der Sprung kostet etwas Schwung und zählt nicht als neuer Schlag.',
    'Im Stand kannst du alternativ die Leertaste oder den Schlagknopf halten und zum Schlagen loslassen. Beim Aufladen kannst du mit den Pfeiltasten oder durch seitliches Ziehen nachzielen. Esc bricht ab.',
    'Mit J oder „Lupfer“ spielst du den nächsten Schlag im Bogen. Ein zweiter Tipp schaltet zurück zum Putt.',
    'Im Duell gewinnt, wer die meisten Bahnen für sich entscheidet. In den anderen Modi zählen die wenigsten Schläge über den gesamten Kurs.',
    'Beim Zuschauen siehst du den Schläger des aktiven Spielers. In der Ausrüstung wählst du Kugel und Schläger getrennt.',
    'Spiele durch ein Portal, um auf einem anderen Abschnitt herauszukommen. Lichtwände lassen dich bei einem schnellen, direkten Treffer durch.',
    'Die gelbe Linie zeigt den ungefähren Abpraller an der Bande oder die Stoßrichtung einer ruhenden Kugel. Triff sie mittig für einen kräftigen Stoß.',
    'Landest du im Aus, geht es vom letzten Schlagort weiter. Der Versuch zählt. Nach zwölf Schlägen endet die Bahn für deine Kugel.',
  ])
    list.append(elem('li', sentence));
  const tips =
    state?.phase === 'playing'
      ? [
          state.hole.tricks?.length && state.hole.track.tip,
          state.hole.shortcut?.tip,
          state.hole.finale?.tip,
        ].filter(Boolean)
      : [];
  showDialog('So spielst du', [list, ...tips.map((tip) => elem('p', tip))]);
}
$('help').onclick = help;
function playerBall(id) {
  const s = skins[id] || skins.classic,
    node = elem('span', s.mark, 'playerball');
  node.dataset.skin = id;
  node.style.setProperty('--ball', s.color);
  node.setAttribute('aria-hidden', 'true');
  if (s.effect && id !== 'cosmic')
    node.style.boxShadow = '0 0 9px ' + s.color + ', inset -3px -4px 5px #58452255';
  return node;
}
function wardrobe() {
  const panel = wardrobePanel({
    skin: golfer()?.skin || skin,
    club: golfer()?.club || club,
    async onChange(nextSkin, nextClub) {
      if (state) accept(await hub.invoke('Equip', nextSkin, nextClub));
      skin = nextSkin;
      club = nextClub;
      remember(localStorage, skinKey, skin);
      remember(localStorage, clubKey, club);
      refreshClub?.();
      if (panel.isConnected && $('dialog').open) dismissDialog();
    },
  });
  showDialog('Ausrüstung', [panel]);
}
$('skinNav').onclick = wardrobe;
$('editorNav').onclick = () => once('editor', openEditor);
async function openEditor() {
  if (!catalog.allowEditor || state) return;
  if (!editor) {
    const { courseEditor } = await import('./editor.js');
    editor = courseEditor(
      catalog,
      () => {
        editing = false;
        refreshClub?.();
      },
      async (draft, mode, bots, test) => {
        await connect();
        practicing = test;
        try {
          await stream.enter(() => hub.invoke('CreateCustom', draft, mode, bots, skin, club, test));
        } catch (e) {
          practicing = false;
          throw e;
        }
      },
    );
  }
  if (state) return;
  editing = true;
  editor.open(currentCourse().theme, $('mode').value, botCount);
  refreshClub?.();
}
$('clubNav').onclick = () => {
  if (!$('dialog').open && !state) {
    $('home').scrollIntoView();
  } else if ($('dialog').open) {
    $('dialog').close();
  }
};
function paintSelection() {
  refreshClub?.();
  const course = currentCourse(),
    count = catalog?.courses.length || 0;
  $('courseCount').textContent = count + ' ' + (count === 1 ? 'Kurs' : 'Kurse');
  $('createBtn').disabled = !course;
  $('prev').disabled = $('next').disabled = count < 2;
  if (!course) {
    $('heroTitle').textContent = 'Kein Kurs freigegeben';
    $('heroMeta').textContent = '';
    $('courseIndex').textContent = 'KURSAUSWAHL';
    return;
  }
  $('heroImg').src = 'img/' + course.theme + '.webp';
  $('heroTitle').textContent = course.name;
  $('heroMeta').textContent = looks[course.theme].label + ' · ' + course.holes.length + ' Bahnen';
  $('courseIndex').textContent =
    'KURS ' + String(courseIndex + 1).padStart(2, '0') + ' / ' + String(count).padStart(2, '0');
  [...$('courses').children].forEach((el, i) => el.setAttribute('aria-pressed', String(i === courseIndex)));
}
function paintCatalog() {
  $('courses').replaceChildren();
  for (const [i, c] of catalog.courses.entries()) {
    const item = elem('button', null, 'course'),
      pic = elem('img'),
      foot = elem('span', null, 'coursefoot');
    pic.src = 'img/' + c.theme + '.webp';
    pic.alt = '';
    pic.loading = 'eager';
    foot.append(elem('strong', c.name), elem('small', looks[c.theme].label));
    item.append(pic, foot);
    item.onclick = () => {
      courseIndex = i;
      paintSelection();
    };
    $('courses').append(item);
  }
  $('mode').querySelector('[value=duel]').disabled = catalog.maxPlayers < 2;
  paintSelection();
  updateBots();
}
function moveCourse(delta) {
  courseIndex = (courseIndex + delta + catalog.courses.length) % catalog.courses.length;
  paintSelection();
}
$('prev').onclick = () => moveCourse(-1);
$('next').onclick = () => moveCourse(1);
function updateBots() {
  const max = Math.min(
    catalog?.maxBots ?? 0,
    (catalog?.maxPlayers ?? 1) - 1,
    $('mode').value === 'duel' ? 1 : 7,
  );
  botCount = Math.min(max, Math.max(0, botCount));
  $('botCount').value = botCount;
  $('minus').disabled = !botCount;
  $('plus').disabled = botCount >= max;
  refreshClub?.();
}
$('minus').onclick = () => {
  botCount--;
  updateBots();
};
$('plus').onclick = () => {
  botCount++;
  updateBots();
};
$('mode').onchange = updateBots;
function chooseTab(join) {
  $('joinForm').hidden = !join;
  $('createForm').hidden = join;
  $('newTab').setAttribute('aria-pressed', String(!join));
  $('joinTab').setAttribute('aria-pressed', String(join));
  if (join) $('joinCode').focus();
}
$('newTab').onclick = () => chooseTab(false);
$('joinTab').onclick = () => chooseTab(true);
function accountInfo() {
  const a = session?.account;
  $('adminLink').hidden = !a?.isAdmin;
  $('avatar').textContent = a?.name?.slice(0, 1).toUpperCase() || 'P';
  $('avatar').title = a?.name || 'Spielerprofil';
  refreshClub?.();
}
async function json(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) {
    const msg = await r.json().catch(() => ({}));
    throw Error(msg.error || 'Anfrage fehlgeschlagen (' + r.status + ').');
  }
  return r.json();
}
function guestName() {
  return new Promise((resolve, reject) => {
    const form = elem('form', null, 'guestform'),
      label = elem('label', 'Dein Spielername'),
      input = elem('input'),
      submit = elem('button', 'Als Gast spielen', 'primary');
    input.id = 'guestName';
    input.name = 'name';
    input.autocomplete = 'nickname';
    input.minLength = 2;
    input.maxLength = 24;
    input.required = true;
    input.value = 'Caddie ' + String(1000 + Math.floor(Math.random() * 9000));
    label.htmlFor = input.id;
    submit.type = 'submit';
    const login = elem('a', 'Mit Matgame-Konto anmelden', 'linkbtn');
    login.href = '/Account/Login?returnUrl=' + encodeURIComponent(location.pathname + location.search);
    form.append(label, input, submit, login);
    showDialog('Mitspielen', [form]);
    input.select();
    const close = () => {
      if ($('dialog').open) return;
      $('dialog').removeEventListener('close', close);
      reject(Object.assign(Error(), { shown: true }));
    };
    $('dialog').addEventListener('close', close);
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (name.length < 2) {
        input.setCustomValidity('Bitte mindestens zwei Zeichen eingeben.');
        input.reportValidity();
        return;
      }
      $('dialog').removeEventListener('close', close);
      $('dialog').close();
      resolve(name);
    };
    input.oninput = () => input.setCustomValidity('');
  });
}
async function authenticate() {
  if (!session?.account) session = await json('/api/matgame/session');
  if (!session.account) {
    if (!session.guests) {
      const login = elem('a', 'In Matgame anmelden', 'primary');
      login.href = '/Account/Login?returnUrl=' + encodeURIComponent(location.pathname + location.search);
      showDialog('Anmeldung erforderlich', [
        elem('p', 'Melde dich in Matgame an, um dieser Runde beizutreten.'),
        login,
      ]);
      throw Object.assign(Error(), { shown: true });
    }
    const name = await guestName();
    session = await json('/api/matgame/session/guest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', RequestVerificationToken: session.antiforgery },
      body: JSON.stringify({ name }),
    });
  }
  accountInfo();
}
function clearRoom() {
  clearTimeout(preloadTimer);
  view?.next?.dispose();
  releaseMouse();
  audio.reset();
  clearTimeout(scoreTimer);
  resultAt = 0;
  $('holeScore').hidden = true;
  state = null;
  remember(sessionStorage, cacheKey, null);
  sceneKey = '';
  shotPending = null;
  jumpPending = false;
  lastSwing = null;
  turnDir = 0;
  drag = null;
  cancelCharge();
  if (animation) {
    cancelAnimationFrame(animation);
    animation = 0;
  }
  document.querySelectorAll('#lobby,#game,#result').forEach((n) => (n.hidden = true));
  $('home').hidden = false;
  $('dialog').close();
  previousMode = 'home';
  if (practicing) {
    practicing = false;
    once('editor', openEditor);
  }
  refreshClub?.();
  $('joinCode').value = '';
  chooseTab(false);
  const u = new URL(location.href);
  u.searchParams.delete('room');
  history.replaceState(null, '', u);
}
const stream = roomStream(() => state, accept);
async function resume(code) {
  try {
    await stream.enter(() => hub.invoke('Resume', code));
  } catch (e) {
    if (String(e.message).includes('HubException:')) clearRoom();
    throw e;
  }
}
async function connect() {
  if (hub?.state === 'Connected') return;
  if (connecting) return connecting;
  connecting = (async () => {
    await authenticate();
    if (!hub) {
      hub = new signalR.HubConnectionBuilder()
        .withUrl('hub?frames=motion1')
        .withAutomaticReconnect([0, 1200, 3000, 6000, 10000, 16000, 20000])
        .build();
      hub.on('Frame', stream.push);
      hub.on('Motion', stream.push);
      hub.onreconnecting(() => {
        connectionLost = true;
        releaseMouse();
        audio.reset();
        cancelCharge();
        updateHud();
        toast('Verbindung unterbrochen. Der Platz bleibt kurz reserviert.');
      });
      hub.onreconnected(async () => {
        connectionLost = false;
        try {
          if (state) await resume(state.code);
          captureMouse();
          toast('Wieder verbunden.');
        } catch (e) {
          report(e);
        }
      });
      hub.onclose(() => {
        connectionLost = true;
        audio.reset();
        cancelCharge();
        updateHud();
        if (state) {
          const retry = elem('button', 'Verbindung wiederherstellen', 'primary');
          retry.onclick = () =>
            once('retry', async () => {
              await connect();
              await resume(state.code);
              $('dialog').close();
              captureMouse();
            });
          const exit = elem('button', 'Zum Clubhaus', 'linkbtn');
          exit.onclick = clearRoom;
          showDialog('Verbindung getrennt', [retry, exit]);
        }
      });
    }
    await hub.start();
    connectionLost = false;
  })();
  try {
    await connecting;
  } finally {
    connecting = null;
  }
}
$('createForm').onsubmit = (e) => {
  e.preventDefault();
  once('enter', async () => {
    if (!currentCourse()) return;
    await connect();
    await stream.enter(() =>
      hub.invoke('CreateRound', currentCourse().id, $('mode').value, botCount, skin, club),
    );
  });
};
async function join(code) {
  await connect();
  await stream.enter(() => hub.invoke('JoinRound', code.trim().toUpperCase(), skin, club));
  $('dialog').close();
}
$('joinForm').onsubmit = (e) => {
  e.preventDefault();
  once('enter', () => join($('joinCode').value));
};
$('browse').onclick = () =>
  once('browse', async () => {
    await connect();
    const rooms = await hub.invoke('List'),
      rows = [];
    if (!rooms.length) rows.push(elem('p', 'Gerade sind keine offenen Lobbys verfügbar.'));
    for (const r of rooms) {
      const b = elem('button', null, 'roomoption');
      b.append(
        elem(
          'strong',
          r.customName ? 'Eigenbau · ' + r.customName : courseFor(r.courseId)?.name || r.courseId,
        ),
        elem('span', r.code + ' · ' + r.players + '/' + r.maxPlayers),
      );
      b.onclick = () => once('enter', () => join(r.code));
      rows.push(b);
    }
    showDialog('Offene Lobbys', rows);
  });
function ensureView() {
  if (!view) {
    try {
      view = new CourseView($('gameCanvas'));
      cameraLock = new CameraLock(
        $('gameCanvas'),
        () => {
          if (onCourse()) gameMenu();
        },
        (fromClick) => {
          if (!onCourse() || view.overhead) return;
          if (!fromClick) $('captureMouse').hidden = false;
          else toast('Mausfang nicht verfügbar. Du kannst im Spielfeld weiter zielen.');
        },
      );
    } catch {
      const old = $('gameCanvas'),
        fresh = old.cloneNode(false);
      old.replaceWith(fresh);
      bindCanvas(fresh);
      view = new PlanView(fresh);
      $('cam').hidden = true;
      toast('Dein Browser verwendet die Bahnübersicht.');
    }
  }
}
let preloadTimer;
function prepareHole(theme, hole, delay) {
  clearTimeout(preloadTimer);
  if (!hole) return;
  // Give the lobby or the new tee its first frame before doing extra work.
  preloadTimer = setTimeout(() => {
    ensureView();
    view.prepare?.(theme, hole, state.players);
  }, delay);
}
function enterMode(target) {
  if (editing) {
    editing = false;
    editor.hide();
  }
  if (target === 'game' || target === 'result') $('launch')?.remove();
  if (target === previousMode) {
    if (target === 'lobby') refreshClub?.();
    return;
  }
  previousMode = target;
  refreshClub?.();
  for (const id of ['home', 'lobby', 'game', 'result'])
    $(id).hidden = id !== target && !(target === 'result' && id === 'game' && view);
  $('dialog').close();
  cancelCharge();
  if (target === 'game') $('game').focus({ preventScroll: true });
  else window.scrollTo(0, 0);
}
function accept(s, initial = false) {
  // The result of a command and the next broadcast can be the same frame.
  // A resume still needs to repaint after a connection loss.
  if (!s || (!initial && (!state || s.code !== state.code || s.revision <= state.revision))) return;
  const prior = state;
  const previous =
    state?.phase === 'playing' && state.code === s.code && state.holeIndex === s.holeIndex ? golfer() : null;
  state = s;
  audio.frame(s, mine());
  const current = golfer();
  if (
    !initial &&
    previous &&
    current?.impact?.kind === 'reset' &&
    current.impact.seq !== previous.impact?.seq
  ) {
    cancelCharge();
    toast('Über die Bande gesprungen! Deine Kugel wurde zurückgesetzt.');
  }
  if (justScored(previous, current)) scoreMoment(current, s.hole.par);
  if (prior?.code !== s.code) remember(sessionStorage, cacheKey, s.code);
  const c = roomCourse(s),
    theme = c?.theme || s.courseId;
  if (s.phase === 'lobby') {
    enterMode('lobby');
    if (prior?.code !== s.code || prior.phase !== 'lobby') prepareHole(theme, s.hole, 0);
    $('lobbyMeta').textContent =
      modeNames[s.mode] + ' · ' + s.holeCount + (s.holeCount === 1 ? ' Bahn' : ' Bahnen');
    $('lobbyCourse').textContent = c?.name || s.courseId;
    $('lobbyImg').src = 'img/' + theme + '.webp';
    $('lobbyCount').textContent = s.players.length + ' / ' + s.maxPlayers;
    $('lobbyCode').textContent = s.code;
    $('lobbyPlayers').replaceChildren(
      ...s.players.map((p) => {
        const li = elem('li');
        li.append(
          playerBall(p.skin),
          elem('span', p.name + (p.id === mine() ? ' (du)' : '')),
          elem('small', p.isBot ? 'Bot' : p.id === s.hostId ? 'Gastgeber' : ''),
        );
        return li;
      }),
    );
    $('start').hidden = s.hostId !== mine();
    $('start').disabled = s.mode === 'duel' && s.players.length < 2;
    $('lobbyHint').textContent =
      s.hostId !== mine()
        ? 'Der Gastgeber startet die Runde.'
        : $('start').disabled
          ? 'Für das Duell fehlt noch ein Spieler.'
          : '';
  } else if (s.phase === 'playing') {
    enterMode('game');
    ensureView();
    const key = s.code + '/' + s.holeIndex;
    if (sceneKey !== key) {
      mouse.reset();
      if (!sceneKey && view.orbit) {
        view.orbit.reset();
        setOverview(false);
        captureMouse();
      }
      sceneKey = key;
      drag = null;
      lastSwing = null;
      turnDir = 0;
      clearTimeout(scoreTimer);
      $('holeScore').hidden = true;
      view.setCourse(theme, s.hole);
      prepareHole(theme, c?.holes[s.holeIndex + 1], 600);
      const p = golfer() || s.hole.tee;
      const next =
        (s.hole.shortcut && s.hole.ramps[0]?.z < p.z && s.hole.ramps[0]) ||
        (s.hole.shortcut &&
          p.z > s.hole.shortcut.nearZ && {
            x: s.hole.shortcut.x - (s.hole.shortcut.kind === 'slits' ? 1.3 : 0),
            z: s.hole.shortcut.nearZ,
          }) ||
        s.hole.track.sections.find((section) => section.z < p.z - 1.5) ||
        s.hole.cup;
      angle = Math.atan2(next.z - p.z, next.x - p.x);
      cancelCharge();
      $('holeNo').textContent = 'Bahn ' + (s.holeIndex + 1) + ' / ' + s.holeCount + ' · Par ' + s.hole.par;
      $('holeName').textContent = s.hole.name;
      if (s.hole.finale) toast(s.hole.finale.tip);
      else if (s.hole.shortcut) toast(s.hole.shortcut.tip);
      else if (s.hole.tricks?.length || s.holeIndex === 0) toast(s.hole.track.tip);
    }
    const ready = canShoot();
    view.frame(s, mine(), angle, ready);
    updateHud(ready);
    if (!animation) {
      lastTick = performance.now();
      animation = requestAnimationFrame(tick);
    }
  } else if (s.phase === 'finished') {
    clearTimeout(preloadTimer);
    view?.next?.dispose();
    releaseMouse();
    // The final putt and the final scoreboard arrive in one server snapshot.
    // Keep drawing the cup celebration before covering it with the result.
    if (previous && animation && view && s.players.every((p) => p.holed)) {
      cancelCharge();
      view.frame(s, mine(), angle, false);
      $('shoot').disabled = true;
      $('turnState').textContent = current?.capped ? 'Schlaglimit erreicht' : 'Eingelocht!';
      resultAt = performance.now() + scoreEndMs;
    }
    if (!resultAt) enterMode('result');
    const names = s.players.filter((p) => s.winnerIds.includes(p.id)).map((p) => p.name);
    $('winner').textContent =
      names.length === 1
        ? s.winnerIds[0] === mine()
          ? 'Du gewinnst!'
          : names[0] + ' gewinnt!'
        : names.length
          ? 'Gleichstand!'
          : 'Runde beendet';
    $('resultCourse').textContent = (c?.name || s.courseId) + ' · ' + modeNames[s.mode];
    $('result').querySelector('[data-leave]').textContent = practicing
      ? 'Zurück zum Bahneditor'
      : 'Zurück ins Clubhaus ↗';
    $('finalScores').replaceChildren(scoreTable());
  }
  if ($('dialog').open && $('dialogTitle').textContent === 'Spielstand' && scoresChanged(prior, s)) {
    const body = $('dialogBody'),
      oldOffset = body.firstElementChild?.scrollLeft || 0;
    const scores = scoreTable();
    body.replaceChildren(scores);
    scores.scrollLeft = oldOffset;
  }
}
function scoresChanged(a, b) {
  if (!a || a.holeIndex !== b.holeIndex || a.players.length !== b.players.length) return true;
  return b.players.some((p, i) => {
    const last = a.players[i];
    return p.id !== last.id || p.strokes !== last.strokes || p.total !== last.total || p.wins !== last.wins;
  });
}
$('start').onclick = () => once('start', async () => accept(await hub.invoke('Start')));
$('copy').onclick = () =>
  once('copy', async () => {
    const url = new URL(location.href);
    url.searchParams.set('room', state.code);
    try {
      await navigator.clipboard.writeText(url.href);
      toast('Einladungslink kopiert.');
    } catch {
      const input = elem('input');
      input.value = url.href;
      input.readOnly = true;
      showDialog('Einladungslink', [input]);
      input.select();
    }
  });
async function leave() {
  if (hub?.state === 'Connected') await hub.invoke('Leave');
  clearRoom();
}
document.querySelectorAll('[data-leave]').forEach((b) => (b.onclick = () => once('leave', leave)));
function scoreTable() {
  const table = elem('table', null, 'scoretable'),
    head = table.createTHead(),
    header = head.insertRow(),
    duel = state.mode === 'duel';
  for (const label of [
    'Spieler',
    ...Array.from({ length: state.holeCount }, (_, i) => 'B' + (i + 1)),
    'Σ',
    ...(duel ? ['Siege'] : []),
  ])
    header.append(elem('th', label));
  const body = table.createTBody(),
    players = [...state.players].sort((a, b) => (duel ? b.wins - a.wins : 0) || a.total - b.total);
  for (const p of players) {
    const row = body.insertRow();
    row.dataset.mine = String(p.id === mine());
    const holes = Array.from(
      { length: state.holeCount },
      (_, i) => p.scores[i] ?? (i === state.holeIndex ? p.strokes : '–'),
    );
    for (const text of [p.name, ...holes, p.total, ...(duel ? [p.wins] : [])]) row.append(elem('td', text));
  }
  const scroll = elem('div', null, 'score-scroll');
  scroll.append(table);
  return scroll;
}
$('scores').onclick = () => showDialog('Spielstand', [scoreTable()]);
function gameMenu() {
  returnToMenu = false;
  const resume = elem('button', 'Weiterspielen', 'primary');
  resume.id = 'resumeGame';
  resume.onclick = () => {
    if (view.orbit && view.overhead) setOverview(false);
    resumeGame();
  };
  const options = elem('div', null, 'menu-options');
  function option(label, action) {
    const b = elem('button', label, 'secondary');
    b.onclick = action;
    options.append(b);
    return b;
  }
  function panel(label, open) {
    option(label, () => {
      returnToMenu = true;
      open();
    });
  }
  panel('Spielstand', () => $('scores').click());
  if (view.orbit)
    option(view.overhead ? 'Kugelkamera' : 'Übersicht', () => {
      setOverview(!view.overhead);
      resumeGame();
    });
  panel('Ausrüstung', wardrobe);
  panel('Spielanleitung', help);
  const soundLabel = () => (audio.enabled ? 'Ton ausschalten' : 'Ton einschalten');
  const sound = option(soundLabel(), () => {
    $('sound').click();
    sound.textContent = soundLabel();
  });
  const exit = elem('button', practicing ? 'Zurück zum Bahneditor' : 'Runde verlassen', 'linkbtn');
  exit.onclick = () => once('leave', leave);
  showDialog('Spielmenü', [resume, options, exit]);
  resume.focus({ preventScroll: true });
}
$('gameMenu').onclick = gameMenu;
function moving(p) {
  return p.airborne || Math.hypot(p.vx, p.vz) > 0.0001 || Math.abs(p.vy || 0) > 0.0001;
}
function canShoot() {
  const p = golfer();
  return Boolean(
    state?.phase === 'playing' &&
      p &&
      !p.holed &&
      !moving(p) &&
      !connectionLost &&
      !shotPending &&
      !jumpPending &&
      (state.mode === 'simultaneous' || (state.activePlayerId === p.id && !state.players.some(moving))),
  );
}
function canJump() {
  return state?.phase === 'playing' && golfer()?.canJump && !connectionLost && !jumpPending;
}
function jump() {
  if (!canJump() || $('dialog').open) return;
  if (shotPending) shotPending.jumpUntil = 0;
  jumpPending = true;
  updateHud();
  once('jump', async () => {
    try {
      accept(await hub.invoke('Jump'));
    } finally {
      jumpPending = false;
      updateHud();
    }
  });
}
function writeText(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}
function setShotLabel(label) {
  writeText('shootText', label);
  if (shot.getAttribute('aria-label') !== label) shot.setAttribute('aria-label', label);
}
function updateHud(ready = canShoot()) {
  if (state?.phase !== 'playing') return;
  // Readiness changes on a snapshot, shot, jump or connection change. Keep
  // the guide and controls in sync without scanning the roster on each draw.
  view.enabled = ready;
  const p = golfer(),
    active = state.mode === 'simultaneous' ? null : state.players.find((v) => v.id === state.activePlayerId);
  const status = connectionLost
    ? 'Verbindung getrennt'
    : p?.capped
      ? 'Schlaglimit erreicht'
      : p?.holed
        ? 'Eingelocht!'
        : ready
          ? 'Du bist am Zug'
          : state.mode !== 'simultaneous' && active?.id !== p?.id
            ? (active?.name || 'Mitspieler') + ' ist am Zug'
            : lastSwing && performance.now() - lastSwing.time < 1100
              ? 'Schwung · ' + lastSwing.percent + ' %'
              : 'Kugel in Bewegung';
  writeText('turnState', status);
  writeText('strokes', (p?.strokes || 0) + ' ' + (p?.strokes === 1 ? 'Schlag' : 'Schläge'));
  if (!ready && (charging !== null || drag?.armed || chip)) cancelCharge();
  const rolling =
    !!p && !p.holed && moving(p) && (state.mode === 'simultaneous' || p.id === state.activePlayerId);
  const wasRolling = shot.classList.contains('jumping');
  if (rolling !== wasRolling) shot.classList.toggle('jumping', rolling);
  const jumpable = canJump(),
    shotDisabled = !ready && !jumpable,
    chipDisabled = !ready || charging !== null || !!drag?.armed;
  if (shot.disabled !== shotDisabled) shot.disabled = shotDisabled;
  if ($('chip').disabled !== chipDisabled) $('chip').disabled = chipDisabled;
  if (rolling) {
    setShotLabel(jumpable ? 'Springen' : p.airborne || jumpPending ? 'In der Luft' : 'In Bewegung');
  } else if (wasRolling) setChip(false);
}
function setChip(enabled) {
  chip = enabled;
  $('chip').setAttribute('aria-pressed', String(chip));
  setShotLabel(chip ? 'Lupfer aufladen' : 'Schlag aufladen');
}
function toggleChip() {
  if (charging !== null || drag?.armed || !canShoot() || $('dialog').open) return;
  setChip(!chip);
}
$('chip').onclick = toggleChip;
function cancelCharge() {
  if (drag?.armed) drag = null;
  charging = null;
  chargePointer = null;
  audio.charge(0);
  $('shoot').classList.remove('charging', 'swinging');
  $('powerBar').style.width = '0%';
  setChip(false);
  $('chip').disabled = !canShoot();
}
function startCharge() {
  if (charging != null || drag?.armed || !canShoot() || $('dialog').open) return;
  if (drag) drag.playable = false;
  charging = performance.now();
  $('shoot').classList.add('charging');
  $('chip').disabled = true;
  $('notice').hidden = true;
}
const power = () => Math.min(1, 0.035 + Math.max(0, performance.now() - charging) / 1400);
function fire(strength = power(), swing = false) {
  if (!swing && charging == null) return;
  const method = chip ? 'Chip' : 'Shoot';
  cancelCharge();
  if (!canShoot() || $('dialog').open) return;
  lastSwing = swing ? { time: performance.now(), percent: Math.round(strength * 100) } : null;
  view.strike?.(strength, swing);
  const request = { method, jumpUntil: 0 };
  shotPending = request;
  updateHud();
  once('shoot', async () => {
    try {
      accept(await hub.invoke(method, angle, strength));
      if (shotPending === request && performance.now() < request.jumpUntil) jump();
    } finally {
      if (shotPending === request) shotPending = null;
      updateHud();
    }
  });
}
const shot = $('shoot');
function turn(yaw) {
  angle += yaw;
  drag?.turn(yaw);
}
shot.onpointerdown = (e) => {
  if (e.button !== 0 || charging !== null) return;
  e.preventDefault();
  if (canJump()) return jump();
  startCharge();
  if (charging !== null) {
    chargePointer = { id: e.pointerId, x: e.clientX };
    shot.setPointerCapture(e.pointerId);
  }
};
shot.onpointermove = (e) => {
  if (e.pointerId !== chargePointer?.id) return;
  turn(aimYaw(e, e.clientX - chargePointer.x));
  chargePointer.x = e.clientX;
};
shot.onpointerup = (e) => {
  if (e.pointerId === chargePointer?.id) fire();
};
shot.onpointercancel = shot.onlostpointercapture = (e) => {
  if (chargePointer?.id === e.pointerId) cancelCharge();
};
function tick(now) {
  if (state?.phase === 'finished' && resultAt) {
    view.draw();
    if (now < resultAt) {
      animation = requestAnimationFrame(tick);
      return;
    }
    resultAt = 0;
    enterMode('result');
  }
  if (state?.phase !== 'playing') {
    animation = 0;
    return;
  }
  const dt = Math.min(0.09, (now - lastTick) / 1000);
  lastTick = now;
  if (turnDir) turn(dt * turnDir * 1.35);
  view.angle = angle;
  view.chip = chip;
  view.swingPull = drag?.armed ? drag.pull : null;
  view.charge = drag?.armed ? drag.preview(now) : charging == null ? 0 : power();
  publishAim(hub, state, mine(), view, now);
  if (charging != null) audio.charge(view.charge);
  view.draw();
  if (drag?.armed || charging != null) {
    const pct = Math.round(100 * view.charge);
    const width = (drag?.armed && !pct ? Math.round(100 * drag.pull) : pct) + '%';
    const bar = $('powerBar');
    if (bar.style.width !== width) bar.style.width = width;
    writeText(
      'shootText',
      drag?.armed ? (pct ? 'Tempo · ' + pct + ' %' : '↑ Vorziehen') : (chip ? 'Lupfer · ' : '') + pct + ' %',
    );
  }
  animation = requestAnimationFrame(tick);
}
const onCourse = () => state?.phase === 'playing' && !connectionLost && !$('dialog').open;
const locked = () => cameraLock?.locked ?? false;

function releaseMouse() {
  mouse.reset();
  $('captureMouse').hidden = true;
  cameraLock?.release();
}

function captureMouse(fromClick = false) {
  if (!onCourse() || view.overhead || !matchMedia('(pointer: fine)').matches) return;
  mouse.reset();
  $('captureMouse').hidden = true;
  cameraLock?.request(fromClick);
}
$('captureMouse').onclick = () => {
  $('game').focus({ preventScroll: true });
  captureMouse(true);
};

document.addEventListener('pointerlockchange', () => {
  $('game').classList.toggle('mouse-locked', locked());
  mouse.reset();
  if (drag) {
    cancelCharge();
    drag = null;
  }
});

function bindCanvas(canvas) {
  canvas.onpointerleave = () => mouse.reset();
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!onCourse() || view.overhead || e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      if (!drag) view.orbit.wheel(e.deltaY, e.deltaMode);
    },
    { passive: false },
  );
  canvas.onpointerdown = (e) => {
    if (drag || !onCourse()) return;
    if (e.button === 1 && !view.overhead) {
      e.preventDefault();
      view.orbit.reset();
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    if (e.pointerType === 'mouse') {
      if (!$('captureMouse').hidden) return captureMouse(true);
      if (cameraLock?.pending) return;
    }
    drag = new Swing(e, angle, canvas.clientHeight, canShoot() && charging == null, locked());
    if (!drag.locked) canvas.setPointerCapture(e.pointerId);
  };
  function sample(e) {
    if (drag?.id !== e.pointerId) return;
    const armed = drag.armed;
    if (!canShoot()) drag.playable = false;
    const strength = drag.move(e);
    angle = drag.angle;
    if (!armed && drag.armed) {
      $('notice').hidden = true;
      shot.classList.add('swinging', 'charging');
      $('chip').disabled = true;
    }
    if (strength != null) fire(strength, true);
  }
  const cancel = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.armed) cancelCharge();
    drag = null;
  };
  canvas.onpointermove = (e) => {
    if (!drag && e.pointerType === 'mouse' && onCourse()) {
      if (!$('captureMouse').hidden || cameraLock?.pending) return;
      const motion = mouse.move(e, locked());
      if (motion) {
        turn(motion.yaw);
        if (charging == null && !view.overhead) view.orbit.turn(motion.pitch);
      }
      return;
    }
    if (drag?.id !== e.pointerId) return;
    if (!(e.buttons & 1)) return cancel(e);
    const samples = drag.locked ? null : e.getCoalescedEvents?.();
    if (samples?.length) for (const point of samples) sample(point);
    else sample(e);
  };
  canvas.onpointerup = (e) => {
    if (drag?.armed && !drag.locked) sample(e);
    cancel(e);
    if (e.pointerType === 'mouse') mouse.move(e, locked());
  };
  canvas.onpointercancel = canvas.onlostpointercapture = cancel;
}
bindCanvas($('gameCanvas'));
for (const [id, dir] of [
  ['left', -1],
  ['right', 1],
]) {
  const b = $(id);
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    turn(dir * 0.018);
    turnDir = dir;
  };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => (turnDir = 0);
}
function setOverview(enabled) {
  releaseMouse();
  view.overhead = enabled;
  view.snapCamera = true;
  $('cam').setAttribute('aria-pressed', String(view.overhead));
  $('camText').textContent = view.overhead ? 'Kugelkamera' : 'Übersicht';
}
$('cam').onclick = () => {
  setOverview(!view.overhead);
  captureMouse(true);
};
window.addEventListener('keydown', (e) => {
  if (state?.phase !== 'playing' || $('dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.code === 'KeyJ') {
    e.preventDefault();
    if (!e.repeat) toggleChip();
  }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (!e.repeat && onCourse()) gameMenu();
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) {
      if (canJump()) jump();
      // Remember a quick tap between putter contact and server confirmation.
      // Only a new putt can accept this, never a ball already in flight.
      else if (shotPending?.method === 'Shoot' && !moving(golfer()))
        shotPending.jumpUntil = performance.now() + 200;
      else startCharge();
    }
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    turnDir = e.key === 'ArrowLeft' ? -1 : 1;
  }
});
window.addEventListener('keyup', (e) => {
  // Even after cancelling, consume the release so it cannot click a focused HUD button.
  if (e.code === 'Space' && state?.phase === 'playing' && !$('dialog').open) {
    e.preventDefault();
    if (charging !== null && chargePointer === null) fire();
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') turnDir = 0;
});
function resetInput() {
  if (onCourse() && (cameraLock?.active || cameraLock?.pending)) return gameMenu();
  releaseMouse();
  if (shotPending) shotPending.jumpUntil = 0;
  cancelCharge();
  turnDir = 0;
  drag = null;
  updateHud();
}
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInput();
});
async function boot() {
  $('createBtn').disabled = $('prev').disabled = $('next').disabled = true;
  const [settings, account] = await Promise.allSettled([json('api/catalog'), json('/api/matgame/session')]);
  if (settings.status === 'rejected') {
    const retry = elem('button', 'Erneut laden', 'primary');
    retry.onclick = () => location.reload();
    showDialog('Kursauswahl nicht erreichbar', [
      elem('p', 'Der Spielserver konnte die Kurse nicht laden.'),
      retry,
    ]);
    return;
  }
  catalog = settings.value;
  catalog.courses.sort((a, b) => courseOrder.indexOf(a.id) - courseOrder.indexOf(b.id));
  if (!catalog.skins.includes(skin)) skin = 'classic';
  if (!catalog.clubs.includes(club)) club = 'classic';
  $('editorNav').hidden = !catalog.allowEditor;
  paintCatalog();
  if (account.status === 'fulfilled') {
    session = account.value;
    accountInfo();
  }
  refreshClub = clubhouse(
    () => ({
      page: editing ? 'editor' : previousMode,
      editor: catalog.allowEditor,
      course: state
        ? roomCourse(state) || {
            id: state.courseId,
            theme: state.courseId,
            name: state.courseId,
            holes: [state.hole],
          }
        : currentCourse(),
      index: courseIndex,
      courses: catalog.courses,
      canAdd: !$('plus').disabled,
      canRemove: !$('minus').disabled,
      count: catalog.courses.length,
      bots: botCount,
      mode: modeNames[state?.mode || $('mode').value],
      skin,
      room: state,
      host: state?.hostId === mine(),
      admin: session?.account?.isAdmin,
    }),
    (id) => {
      if (id.startsWith('course-')) {
        courseIndex = Number(id.slice(7));
        paintSelection();
      } else if (id === 'mode') {
        const options = [...$('mode').options].filter((o) => !o.disabled);
        $('mode').value = options[(options.findIndex((o) => o.selected) + 1) % options.length].value;
        updateBots();
      } else if (id === 'editor') $('editorNav').click();
      else if (id === 'join') joinMenu();
      else if (id === 'leave') once('leave', leave);
      else if (id === 'portal') location.assign('/');
      else if (id === 'admin') location.assign('/Admin/PocketGolf');
      else $(id === 'skins' ? 'skinNav' : id === 'create' ? 'createBtn' : id).click();
    },
  );
  const invited = new URL(location.href).searchParams.get('room');
  if (invited) {
    $('joinCode').value = invited.slice(0, 12).toUpperCase();
    chooseTab(true);
    if (document.getElementById('clubStage') && !roomCode()) joinMenu($('joinCode').value);
  }
  const previous = roomCode();
  if (previous && session?.account)
    await once('resume', async () => {
      await connect();
      await resume(previous);
    });
}
function joinMenu(code = '') {
  const form = elem('form', null, 'guestform'),
    input = elem('input'),
    label = elem('label', 'Lobby-Code'),
    submit = elem('button', 'Lobby beitreten', 'primary'),
    browse = elem('button', 'Offene Lobbys ansehen', 'secondary');
  label.htmlFor = input.id = 'inviteCode';
  input.value = code;
  input.required = true;
  input.maxLength = 12;
  input.autocomplete = 'off';
  browse.type = 'button';
  form.append(label, input, submit, browse);
  form.onsubmit = (e) => {
    e.preventDefault();
    $('dialog').close();
    once('enter', () => join(input.value));
  };
  browse.onclick = () => {
    $('dialog').close();
    $('browse').click();
  };
  showDialog('Lobby beitreten', [form]);
  input.focus();
}
boot().catch((error) => {
  report(error);
  const retry = elem('button', 'Erneut laden', 'primary');
  retry.onclick = () => location.reload();
  showDialog('Das Clubhaus konnte nicht starten', [retry]);
});

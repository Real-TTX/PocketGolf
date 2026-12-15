import { contacts } from './feedback.js';
import { justScored, scoreDelay } from './cup.js';

const preference = 'pocketgolf.sound';

// Each strike combines a short, noisy contact with independently decaying resonances.
// Build the small sample bank once, outside the render and network loops.
function samples(context) {
  const rate = 32000;
  function strike(duration, tap, modes) {
    const buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
    const pcm = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      const t = i / rate;
      let level = tap * (Math.random() * 2 - 1) * Math.exp(-t * 355);
      for (const [frequency, gain, decay] of modes)
        level += gain * Math.sin(2 * Math.PI * frequency * t) * Math.exp(-t / decay);
      pcm[i] = level * Math.min(1, t * 2800, (duration - t) * 180);
    }
    return buffer;
  }
  const felt = context.createBuffer(1, rate * 2, rate);
  const grain = felt.getChannelData(0);
  let level = 0;
  for (let i = 0; i < grain.length; i++) {
    if (i % 90 === 0) level = 0.28 + Math.random() ** 3;
    grain[i] = (Math.random() * 2 - 1) * level;
  }
  // Filtered noise with a fast upward sweep for the air at a ramp lip.
  const launch = context.createBuffer(1, Math.ceil(rate * 0.245), rate);
  const wind = launch.getChannelData(0);
  let low = 0,
    band = 0;
  for (let i = 0; i < wind.length; i++) {
    const u = i / wind.length;
    const frequency = 0.045 + 0.22 * u;
    low += frequency * band;
    band += frequency * (Math.random() * 2 - 1 - low - 0.43 * band);
    wind[i] = band * Math.sin(Math.PI * Math.sqrt(u)) ** 2;
  }
  return {
    felt,
    launch,
    club: strike(0.2, 0.4, [
      [253, 0.48, 0.023],
      [1085, 0.35, 0.03],
      [2410, 0.27, 0.013],
      [4136, 0.19, 0.015],
    ]),
    rail: strike(0.16, 0.21, [
      [175, 0.54, 0.026],
      [402, 0.31, 0.016],
      [987, 0.24, 0.011],
    ]),
    ball: strike(0.11, 0.33, [
      [379, 0.31, 0.024],
      [852, 0.4, 0.018],
      [1817, 0.34, 0.013],
      [3625, 0.27, 0.011],
    ]),
    land: strike(0.15, 0.12, [
      [99, 0.43, 0.032],
      [183, 0.36, 0.022],
      [487, 0.15, 0.011],
    ]),
    rim: strike(0.29, 0.3, [
      [539, 0.37, 0.036],
      [1482, 0.32, 0.053],
      [2217, 0.2, 0.048],
      [3610, 0.18, 0.025],
    ]),
    chime: strike(0.81, 0.02, [
      [784, 0.42, 0.16],
      [1569, 0.1, 0.11],
      [2622, 0.06, 0.04],
    ]),
    notch: strike(0.08, 0.11, [
      [525, 0.38, 0.012],
      [1613, 0.17, 0.008],
    ]),
  };
}

function rollSurface(hole, ball, time) {
  const { span, sections, lie } = hole.track;
  const route = hole.shortcut;
  if (
    (route?.kind === 'ship' || route?.kind === 'bow' || route?.kind === 'drawbridge') &&
    ball.y > 0.1 &&
    ball.z <= route.nearZ &&
    ball.z >= route.farZ &&
    Math.abs(ball.x - route.x) <= route.width / 2
  )
    return 'wood';
  if (span.kind === 'bridge' && ball.z <= sections[span.first].z && ball.z >= sections[span.last].z)
    return 'wood';
  if (hole.shortcut?.kind === 'ice' && ball.z <= hole.shortcut.nearZ + 3 && ball.z >= hole.shortcut.farZ - 4)
    return 'ice';
  for (const p of hole.tricks || []) {
    if (Math.hypot(p.x - ball.x, p.z - ball.z) > p.radius) continue;
    if (p.rate && Math.sin(time * p.rate + p.phase) < 0) continue;
    if (p.kind === 'rough' || p.kind === 'mire') return 'sand';
    if (p.kind === 'skid') return 'ice';
  }
  if (
    !hole.tricks?.length &&
    Math.abs(ball.x - lie.x) < lie.width / 2 &&
    Math.abs(ball.z - lie.z) < lie.depth / 2
  )
    return lie.kind;
  return 'grass';
}

export function createAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let enabled = Boolean(Context);
  try {
    enabled = enabled && localStorage.getItem(preference) !== 'off';
  } catch {}

  let context, sounds, master, rollFilter, rollGain, rollSource;
  let previous,
    notch = 0,
    lastBounce = -1,
    lastRemote = -1;
  const voices = new Set();
  function unlock() {
    if (!enabled) return;
    if (!context) {
      try {
        context = new Context({ latencyHint: 'interactive' });
        sounds = samples(context);
        master = context.createGain();
        master.gain.value = 0.74;
        master.connect(context.destination);
        rollSource = context.createBufferSource();
        rollSource.buffer = sounds.felt;
        rollSource.loop = true;
        rollFilter = context.createBiquadFilter();
        rollFilter.type = 'bandpass';
        rollFilter.Q.value = 1.65;
        rollGain = context.createGain();
        rollGain.gain.value = 0;
        rollSource.connect(rollFilter).connect(rollGain).connect(master);
        rollSource.start();
      } catch {
        enabled = false;
        context?.close().catch(() => {});
        context = null;
        return;
      }
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function play(name, volume, pitch = 1, delay = 0) {
    if (voices.size >= 12) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = sounds[name];
    source.playbackRate.value = pitch;
    gain.gain.value = volume;
    source.connect(gain).connect(master);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      gain.disconnect();
    };
    source.start(context.currentTime + delay);
  }

  function rolling(speed, surface) {
    const now = context.currentTime;
    const power = Math.min(1, speed / 20);
    const freq = { wood: 200, ice: 1020, sand: 570, air: 730 }[surface] || 315;
    rollFilter.frequency.setTargetAtTime(freq * (0.57 + power), now, 0.05);
    rollFilter.Q.setTargetAtTime(surface === 'wood' ? 3.2 : 1.38, now, 0.04);
    rollSource.playbackRate.setTargetAtTime(0.42 + power * 1.65, now, 0.04);
    const level = surface === 'air' ? 0.054 : surface === 'ice' ? 0.09 : 0.25;
    rollGain.gain.cancelScheduledValues(now);
    rollGain.gain.setTargetAtTime(level * Math.sqrt(power), now, 0.033);
    // Let the texture die away even if the connection stops mid-shot.
    rollGain.gain.setTargetAtTime(0, now + 0.16, 0.06);
  }

  function cup(strokes, par, skin) {
    const drop = scoreDelay(skin, reduced?.matches) / 1000;
    if (skin === 'cosmic' && !reduced?.matches) {
      play('launch', 0.17, 0.36, 0.05);
      play('land', 0.27, 0.49, drop);
    } else {
      play('rim', 0.23, 1.21, 0.102);
      if (skin === 'ember') {
        play('launch', 0.2, 0.49, drop);
        play('land', 0.24, 0.57, drop);
      }
    }
    play('rim', 0.41, 0.87, drop);
    play('rail', 0.23, 1.44, drop + 0.025);
    play('rim', 0.15, 0.71, drop + 0.155);
    const phrase = strokes === 1 ? [1, 1.25, 1.5, 2] : strokes < par ? [1, 1.25, 1.5] : [1, 1.5];
    phrase.forEach((pitch, i) => play('chime', 0.16, pitch, drop + 0.125 + i * 0.105));
  }

  function contact(hit, player, snapshot, local) {
    const power = hit.strength;
    const distance = Math.hypot(hit.x - player.x, hit.y - player.y, hit.z - player.z);
    const volume = local ? 1 : 0.47 / (1 + distance * 0.13);
    const delay = Math.max(0, hit.delay - (context.baseLatency || 0.015));
    const pitch = 0.96 + Math.random() * 0.08;
    switch (hit.kind) {
      case 'ball':
        play('ball', volume * (0.16 + 0.46 * power), pitch * (1.09 - 0.18 * power), delay);
        break;
      case 'rail':
        play('rail', volume * (0.11 + 0.42 * power), pitch * (1.15 - 0.27 * power), delay);
        break;
      case 'rim':
        play('rim', volume * (0.24 + 0.34 * power), 1.26 - 0.22 * power, delay);
        play('land', volume * 0.17 * power, 1.3, delay + 0.018);
        break;
      case 'launch':
        play('launch', volume * (0.12 + 0.32 * power), 0.83 + 0.38 * power, delay);
        break;
      case 'land': {
        const surface = rollSurface(snapshot.hole, hit, snapshot.trackTime);
        const sample = surface === 'wood' ? 'rail' : surface === 'ice' ? 'ball' : 'land';
        play(
          sample,
          volume * (0.08 + 0.48 * power) * (surface === 'sand' ? 0.66 : 1),
          pitch * (1.17 - 0.33 * power),
          delay,
        );
        break;
      }
      case 'reset':
        if (local) play('chime', 0.13, 0.61, delay);
        break;
    }
  }

  function frame(snapshot, localId) {
    const prior = previous;
    if (prior?.code === snapshot.code && snapshot.revision <= prior.revision) return;
    previous = snapshot;
    if (!enabled || context?.state !== 'running' || document.hidden) return;
    const player = snapshot.players.find((p) => p.id === localId);
    if (!player || snapshot.phase === 'lobby') return;
    const speed = Math.hypot(player.vx, player.vz);
    const now = context.currentTime;
    if (player.holed || speed < 0.1) {
      if (rollGain.gain.value > 0) rolling(0);
    } else {
      rolling(
        speed,
        player.airborne || player.vy ? 'air' : rollSurface(snapshot.hole, player, snapshot.trackTime),
      );
    }
    if (prior?.phase !== 'playing' || prior.code !== snapshot.code || prior.holeIndex !== snapshot.holeIndex)
      return;
    const old = prior.players.find((p) => p.id === localId);
    const dt = snapshot.trackTime - prior.trackTime;
    if (!old || dt > 0.4 || old.skin !== player.skin) return;

    if (justScored(old, player)) {
      cup(player.strokes, snapshot.hole.par, player.skin);
      return;
    }
    if (player.strokes > old.strokes) {
      play('club', 0.27 + 0.42 * Math.min(1, speed / 23), 0.95 + speed * 0.007);
    }
    const hits = contacts(prior, snapshot);
    const localHit = hits.find((h) => h.first === player || h.second === player);
    if (localHit) {
      contact(localHit, player, snapshot, true);
      return;
    }
    if (player.strokes > old.strokes) return;
    if ((!old.phased && player.phased) || Math.hypot(player.x - old.x, player.z - old.z) > 3 + dt * 30) {
      play('chime', 0.11, 0.66);
      play('chime', 0.08, 1.32, 0.071);
      return;
    }
    if (!player.impact && old.vy < -0.8 && !player.vy && !player.holed) {
      play('land', Math.min(0.51, 0.12 - old.vy * 0.05), 0.96 + Math.random() * 0.1);
    }
    // Detect a discontinuity in momentum. Allow for slopes and continuous field forces
    // during the time between the two authoritative samples.
    const impulse = Math.hypot(player.vx - old.vx, player.vz - old.vz);
    if (
      !player.impact &&
      !player.holed &&
      impulse > 1.1 + dt * Math.max(24, speed * 2.85) &&
      now - lastBounce > 0.065
    ) {
      const touching = snapshot.players.some(
        (p) =>
          p.id !== localId &&
          !p.holed &&
          Math.hypot(p.x - player.x, p.z - player.z, p.y - player.y) <
            0.75 + dt * Math.hypot(p.vx - player.vx, p.vz - player.vz),
      );
      play(touching ? 'ball' : 'rail', 0.1 + 0.35 * Math.min(1, impulse / 23), 0.92 + Math.random() * 0.16);
      lastBounce = now;
      return;
    }
    if (now - lastRemote < 0.15) return;
    const remoteHit =
      hits.find((h) => h.kind === 'ball') || hits.find((h) => h.strength > 0.38 && h.kind !== 'reset');
    if (remoteHit) {
      contact(remoteHit, player, snapshot, false);
      lastRemote = now;
      return;
    }
    for (const other of snapshot.players) {
      if (other.id === localId) continue;
      const before = prior.players.find((p) => p.id === other.id);
      if (!before) continue;
      const distance = Math.hypot(other.x - player.x, other.z - player.z);
      const volume = (other.isBot ? 0.12 : 0.19) / (1 + distance * 0.12);
      if (justScored(before, other))
        play('rim', volume, 0.87, scoreDelay(other.skin, reduced?.matches) / 1000);
      else if (other.strokes > before.strokes) play('club', volume, 0.91);
      else continue;
      lastRemote = now;
      break;
    }
  }

  function charge(fraction) {
    const step = Math.floor(fraction * 5);
    if (step > notch && enabled && context?.state === 'running' && !document.hidden)
      play('notch', step === 5 ? 0.17 : 0.1, 0.75 + step * 0.14);
    notch = step;
  }
  function reset() {
    previous = null;
    lastBounce = lastRemote = -1;
    notch = 0;
    if (!context) return;
    for (const voice of voices) voice.stop();
    voices.clear();
    rolling(0);
  }
  function toggle() {
    if (!Context) return false;
    enabled = !enabled;
    if (enabled) unlock();
    else reset();
    if (context) master.gain.setTargetAtTime(enabled ? 0.74 : 0, context.currentTime, 0.01);
    try {
      localStorage.setItem(preference, enabled ? 'on' : 'off');
    } catch {}
    return enabled;
  }
  return {
    unlock,
    frame,
    charge,
    reset,
    toggle,
    get enabled() {
      return enabled;
    },
  };
}

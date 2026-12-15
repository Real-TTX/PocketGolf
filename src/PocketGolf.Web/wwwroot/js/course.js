import * as T from '../lib/three/three.module.js';
import { skins, paint, flecks, animateFlecks } from './finishes.js';
import { planetSystem } from './planet.js';
import { animatedWorld, courseMesh } from './world.js';
import { daylight } from './daylight.js';
import { Putter, surface } from './putter.js';
import { spectatorTarget, witnessedStroke } from './spectator.js';
import { Feedback, contacts, renderLag } from './feedback.js';
import { BallTrail } from './ball-trail.js';
import { rollingSpeed } from './trail-path.js';
import { Orbit } from './orbit.js';
import { CameraFades } from './sightline.js';
import { RenderBudget } from './render-budget.js';
import { NextHole } from './preload.js';
import { sample } from './track.js';
import { ballRadius, dropMs, justScored, sinkEndMs, startSink, sampleSink } from './cup.js';
import { CupFinish, scoringBall } from './cup-finish.js';

export { skins };
const ballGeometry = new T.SphereGeometry(ballRadius, 48, 32);
const diskGeometry = new T.CircleGeometry(1, 28);
const mats = new Map(),
  haloMats = new Map();
let dimples;
function ballMaterial(id) {
  if (mats.has(id)) return mats.get(id);
  const s = skins[id] || skins.classic,
    c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = s.color;
  ctx.fillRect(0, 0, 512, 256);
  if (id === 'classic') {
    ctx.fillStyle = '#294347';
    ctx.fillRect(0, 121, 512, 4);
    ctx.fillStyle = '#28af81';
    ctx.fillRect(0, 128, 512, 6);
    for (const x of [128, 384]) {
      ctx.fillStyle = '#123d37';
      ctx.beginPath();
      ctx.arc(x, 106, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0ff95';
      ctx.font = 'italic 900 18px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('P', x, 112);
    }
  }
  paint(ctx, id);
  if (s.mark && !['cosmic', 'koi', 'pulse'].includes(id))
    for (const x of [128, 384]) {
      ctx.fillStyle = id === 'eightball' ? '#f8f3e7' : '#ffffffae';
      ctx.beginPath();
      ctx.arc(x, 124, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 59px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#292d39';
      ctx.fillText(s.mark, x, 126);
    }
  const planet = id === 'cosmic';
  const smooth = planet || id === 'ember';
  if (!smooth) {
    dimples ??= buildDimples();
    ctx.drawImage(dimples.shading, 0, 0);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  const material = new T.MeshStandardMaterial({
    map,
    bumpMap: smooth ? null : dimples.bumpMap,
    bumpScale: 0.06,
    roughness: planet ? 0.56 : 0.32,
    emissiveMap: smooth ? map : null,
    emissive: smooth ? '#ffffff' : s.effect ? s.color : '#000000',
    emissiveIntensity: planet ? 0.26 : id === 'ember' ? 0.58 : s.trail ? 0.075 : s.effect ? 0.22 : 0,
  });
  mats.set(id, material);
  return material;
}
function buildDimples() {
  const depth = document.createElement('canvas');
  const shading = document.createElement('canvas');
  depth.width = shading.width = 512;
  depth.height = shading.height = 256;
  const ctx = shading.getContext('2d');
  const dc = depth.getContext('2d');
  dc.fillStyle = '#fff';
  dc.fillRect(0, 0, 512, 256);
  for (let row = 1; row < 16; row++) {
    const n = Math.max(4, Math.round(32 * Math.sin((row * Math.PI) / 16)));
    for (let i = 0; i < n; i++) {
      const px = ((i + 0.25 + 0.5 * (row % 2)) * 512) / n,
        py = row * 16;
      dc.fillStyle = '#484848';
      ctx.fillStyle = 'rgba(15,35,46,.095)';
      ctx.beginPath();
      ctx.ellipse(px, py, (5.3 * 32) / n, 5.3, 0, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.32)';
      ctx.beginPath();
      ctx.ellipse(px, py + 1, (4.2 * 32) / n, 3.8, 0, 0, 2 * Math.PI);
      ctx.fill();
      dc.beginPath();
      dc.ellipse(px, py, (6.1 * 32) / n, 6.1, 0, 0, 2 * Math.PI);
      dc.fill();
    }
  }
  return { shading, bumpMap: new T.CanvasTexture(depth) };
}
function haloMaterial(id) {
  if (haloMats.has(id)) return haloMats.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const s = skins[id],
    ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, s.color + 'e6');
  g.addColorStop(0.38, s.color + '90');
  if (id === 'cosmic') {
    g.addColorStop(0.465, '#aafffff4');
    g.addColorStop(0.525, '#63beff9d');
    g.addColorStop(0.65, '#695aff68');
  }
  g.addColorStop(1, s.color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  // Soften the bottom of the billboard before it intersects the turf.
  const fade = ctx.createLinearGradient(0, 39, 0, 48);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, '#fff0');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.SpriteMaterial({ map, depthWrite: false, transparent: true });
  haloMats.set(id, m);
  return m;
}
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(9,24,34,.72)');
  g.addColorStop(0.42, 'rgba(13,25,30,.41)');
  g.addColorStop(1, 'rgba(18,30,31,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const shadowMaterial = new T.MeshBasicMaterial({
  map: contactShadow(),
  transparent: true,
  depthWrite: false,
});
export function makeBall(id) {
  const root = new T.Group(),
    s = skins[id] || skins.classic;
  // Share the textures, but shade each ball independently as it enters the cup.
  const mesh = new T.Mesh(ballGeometry, ballMaterial(id).clone());
  mesh.castShadow = true;
  mesh.position.y = 0.32;
  root.add(mesh);
  const aura = new T.Sprite(haloMaterial('neon'));
  aura.scale.setScalar(1.55);
  aura.position.y = 0.32;
  aura.visible = false;
  root.add(aura);
  mesh.userData.phaseAura = aura;
  const shadow = new T.Mesh(diskGeometry, shadowMaterial.clone());
  shadow.scale.set(0.4, 0.26, 1);
  shadow.position.set(0.085, 0.021, 0.075);
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow);
  let glow;
  if (s.effect) {
    glow = new T.Sprite(haloMaterial(id));
    glow.position.y = 0.32;
    glow.scale.setScalar(1.2);
    root.add(glow);
  }
  const particles = flecks(s);
  if (particles) root.add(particles);
  const planet = id === 'cosmic' ? planetSystem() : null;
  if (planet) {
    root.add(planet.system);
    mesh.rotation.z = 0.31;
  }
  return { root, mesh, glow, id, shadow, particles, planet, path: [], holedAt: -Infinity };
}

// Use the very same models in the fitting room, at the tee and when spectating.
// Only the sphere inherits physical roll. Auras and orbits follow its centre.
export function ballEffects(b, camera, seconds, vx, vz, visibility, detail, reduced) {
  if (reduced) {
    seconds = 0;
    vx = vz = 0;
  }
  if (b.glow) {
    b.glow.scale.setScalar((b.planet ? 1.35 : 1.2) * visibility);
    b.glow.visible = visibility > 0.05;
  }
  b.planet?.update(
    camera,
    seconds,
    visibility,
    detail,
    b.root.position,
    !reduced && b.trail?.rolling ? b.trail.points : null,
  );
  const show = detail && visibility > 0.12;
  if (b.particles) {
    b.particles.visible = show;
    if (show) {
      b.particles.scale.setScalar(visibility);
      b.particles.position.y = 0.32 * (1 - visibility);
      animateFlecks(b.particles, skins[b.id], seconds, vx, vz, Math.min(1, Math.hypot(vx, vz) / 4));
    }
  }
}

// Project a label from the rendered ball so it stays attached during interpolation.
// Nearby balls can share a skin. Keep the shot line unobstructed while charging.
function nameplate(canvas, player) {
  if (!canvas.parentNode || !player.name) return;
  const tag = document.createElement('span');
  tag.className = 'golfer-tag';
  // Keep the suffix visible, even when two names differ only by a number.
  const letters = Array.from(player.name);
  const prefix = document.createElement('span');
  prefix.textContent = letters.slice(0, -3).join('');
  tag.append(prefix, letters.slice(-3).join(''));
  tag.setAttribute('aria-hidden', 'true');
  tag.style.setProperty('--swatch', (skins[player.skin] || skins.classic).color);
  tag.hidden = true;
  canvas.after(tag);
  return tag;
}
export function removeBall(scene, b) {
  scene.remove(b.root);
  b.mesh.material.dispose();
  b.shadow.material.dispose();
  b.planet?.dispose();
  b.trail?.dispose();
  if (b.particles) {
    b.particles.geometry.dispose();
    b.particles.material.dispose();
    b.particles.dispose();
  }
  b.tag?.remove();
}

export class CourseView {
  constructor(canvas, preview = false) {
    this.canvas = canvas;
    this.preview = preview;
    this.balls = new Map();
    this.angle = -Math.PI / 2;
    this.overhead = false;
    this.orbit = new Orbit();
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: preview,
      powerPreference: preview ? 'low-power' : 'high-performance',
    });
    this.budget = new RenderBudget(preview);
    if (!preview) this.next = new NextHole();
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(43, 1, 0.08, 230);
    this.light = daylight(this.scene, this.renderer, preview);
    this.feedback = new Feedback(this.scene);
    this.finish = new CupFinish(this.scene);
    this.putter = new Putter(this.scene);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.pivot = new T.Vector3();
    this.greenTarget = new T.Vector3();
    this.spinAxis = new T.Vector3();
    this.labelPoint = new T.Vector3();
    this.target = new T.Vector3();
    this.lastTime = performance.now();
  }
  prepare(theme, hole, players = []) {
    if (!this.next) return;
    // Start the shaders for the club, aim line and shot effects in the lobby,
    // while the worker is still assembling the course.
    if (!this.h) {
      this.light.set(theme, hole);
      this.renderer.compile(this.scene, this.camera);
    }
    return this.next.prepare(theme, hole, async ({ terrain, actors }) => {
      const group = new T.Group();
      group.add(terrain, actors.root, new T.Mesh(diskGeometry, shadowMaterial));
      const styles = new Set(players.map((p) => p.skin));
      if (!styles.size) styles.add('classic');
      for (const id of styles) group.add(new T.Mesh(ballGeometry, ballMaterial(id)));
      // Use the active scene's lights and fog. Neither the scene nor the
      // camera is switched until the server actually starts this hole.
      await this.renderer.compileAsync(group, this.camera, this.scene);
      // Only the first lobby has a hidden, unused canvas. Prime the depth
      // programs and GPU buffers here. Never render over a running game.
      if (this.h || this.next.spare?.terrain !== terrain) return;
      this.scene.add(group);
      try {
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.render(this.scene, this.camera);
      } finally {
        this.scene.remove(group);
      }
    });
  }
  setCourse(theme, h) {
    const prepared = this.next?.take(theme, h);
    this.budget.reset();
    this.state = null;
    this.fades?.dispose();
    if (this.actors) {
      this.scene.remove(this.actors.root);
      this.actors.dispose();
    }
    this.actors = prepared?.actors ?? animatedWorld(theme, h);
    this.flagLift = 0;
    this.scene.add(this.actors.root);
    if (this.terrain) {
      this.scene.remove(this.terrain);
      this.terrain.geometry.dispose();
      this.terrain.material.dispose();
    }
    this.terrain = prepared?.terrain ?? courseMesh(theme, h, this.preview, this.actors.staticProps);
    if (!this.preview) this.fades = new CameraFades(this.terrain, this.actors);
    this.scene.add(this.terrain);
    this.h = h;
    this.theme = theme;
    this.light.set(theme, h);
    this.haze = this.scene.fog.density;
    this.overviewAspect = 0;
    this.putter.reset();
    this.feedback.clear();
    this.clearPlayers();
    this.followSpeed = 0;
    this.strikeAt = -Infinity;
    this.snapCamera = true;
    this.openedAt = performance.now();
  }
  clearPlayers() {
    this.finish.hide();
    for (const b of this.balls.values()) {
      removeBall(this.scene, b);
    }
    this.balls.clear();
  }
  strike(strength, swing) {
    this.strikeAt = performance.now();
    this.putter.strike(this.strikeAt, strength, swing);
  }
  frame(snapshot, id, angle, enabled) {
    const hits = this.preview ? [] : contacts(this.state, snapshot);
    const stroke = !this.preview && witnessedStroke(this.state, snapshot, id);
    this.state = snapshot;
    this.receivedAt = performance.now();
    if (stroke && !this.overhead) {
      this.strikeAt = this.receivedAt;
      this.putter.witness(this.strikeAt, stroke, snapshot.putter);
    }
    this.id = id;
    this.angle = angle;
    this.enabled = enabled;
    const present = new Set();
    for (const p of snapshot.players) {
      present.add(p.id);
      let b = this.balls.get(p.id);
      if (!b || (b.id !== p.skin && !p.holed)) {
        const old = b;
        b = makeBall(p.skin);
        if (old) {
          // Changing the paint is independent of the ball's interpolation and roll.
          b.player = old.player;
          b.path = old.path;
          b.root.position.copy(old.root.position);
          b.mesh.quaternion.copy(old.mesh.quaternion);
          removeBall(this.scene, old);
        } else b.root.position.set(p.x, p.y || 0, p.z);
        if (!this.preview) b.tag = nameplate(this.canvas, p);
        this.scene.add(b.root);
        this.balls.set(p.id, b);
      }
      const prev = b.player;
      if (!this.preview && prev && !prev.holed) {
        const hit = hits.find((h) => h.first === p || h.second === p);
        const speed = Math.hypot(p.vx, p.vz);
        const jump = Math.hypot(p.x - prev.x, p.z - prev.z);
        const relocated =
          hit?.kind === 'reset' || hit?.kind === 'portal' || hit?.kind === 'phase' || jump > 4;
        const last = b.path.at(-1);
        // A straight line between network samples would cut the corner of a bank
        // shot and flatten the first bounce. Interpolate through the real contact.
        if (hit && !relocated && last && p.impact.time > last.time && p.impact.time < snapshot.trackTime) {
          const { time, x, y, z } = p.impact;
          b.path.push({ time, x, y, z });
        }
        if (justScored(prev, p)) {
          b.sink = startSink(this.actors.cup, b.root.position, prev, b.id === 'cosmic' && !this.reduced);
          b.holedAt = this.receivedAt;
          if (this.reduced) b.sink.sweep = b.sink.hop = 0;
          else if (!b.sink.cosmic && b.sink.hop > 0.02) {
            const edge = sampleSink(b.sink, b.sink.approachMs);
            this.feedback.rim(this.actors.cup, edge, b.sink.hop * 3, b.sink.approachMs / 1000);
          }
        } else if (hit?.kind === 'rim') {
          if (!this.reduced) this.feedback.rim(this.actors.cup, hit, hit.strength, hit.delay);
        } else if (relocated) {
          b.path.length = 0;
          b.trail?.clear();
          if (!this.reduced) this.feedback.burst(new T.Vector3(p.x, p.y, p.z), 'arrival', hit ? 0.3 : 0.9);
        } else if (hit) {
          if (!this.reduced && hit.first === p) this.feedback.contact(hit);
        } else if (!this.reduced && p.strokes > prev.strokes && speed > 1.3) {
          this.feedback.burst(b.root.position, 'launch', speed / 23);
        } else if (
          !this.reduced &&
          !p.impact &&
          ((prev.vy < -1 && !p.vy) || Math.hypot(p.vx - prev.vx, p.vz - prev.vz) > 6)
        ) {
          this.feedback.burst(b.root.position, 'impact', 0.42);
        }
      }
      if (!b.path.length || b.path.at(-1).time !== snapshot.trackTime) {
        b.path.push({ time: snapshot.trackTime, x: p.x, y: p.y || 0, z: p.z });
        while (b.path.length > 6) b.path.shift();
      }
      b.player = p;
    }
    for (const [key, b] of this.balls)
      if (!present.has(key)) {
        removeBall(this.scene, b);
        this.balls.delete(key);
      }
  }
  draw(w = this.canvas.clientWidth, h = this.canvas.clientHeight) {
    if (!this.h || !w || !h) return;
    const now = performance.now();
    const resize = this.width !== w || this.height !== h;
    if (resize) this.budget.reset();
    this.budget.sample(now);
    const ratio = this.budget.pixelRatio(w, h, window.devicePixelRatio || 1);
    if (resize || this.ratio !== ratio) {
      this.ratio = ratio;
      this.renderer.setDrawingBufferSize(w, h, ratio);
    }
    if (resize) {
      this.width = w;
      this.height = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.snapCamera = true;
    }
    const dt = Math.min(0.09, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const trackTime = this.state?.trackTime;
    const cup = this.actors.cup;
    const finished = this.state?.players.every((p) => p.holed);
    let nearest = Infinity;
    let moving = now - this.strikeAt < 370;
    this.light.update(now / 1000);
    this.feedback.tick(dt);
    const renderTime = (trackTime || 0) + Math.min(0.09, (now - this.receivedAt) / 1000) - renderLag;
    for (const b of this.balls.values()) {
      const { x, z, vx, vz } = b.player;
      b.mesh.userData.phaseAura.visible = !b.player.holed && Boolean(b.player.phased);
      const oldX = b.root.position.x,
        oldZ = b.root.position.z;
      while (b.path.length > 2 && b.path[1].time <= renderTime) b.path.shift();
      const a = b.path[0],
        next = b.path[1];
      const age = now - b.holedAt;
      if (b.sink && (age < 1600 || finished)) nearest = 0;
      if (b.sink?.done) {
        if (b.trail?.points.length) b.trail.sample(b.root.position, 0, now);
        continue;
      }
      b.root.visible = !b.player.holed;
      if (b.sink) {
        const pose = sampleSink(b.sink, age);
        b.root.position.copy(pose);
        b.root.visible = pose.visible;
        b.sink.done = !pose.visible;
        if (b.sink.cosmic) b.root.scale.setScalar(pose.scale);
        const shade = T.MathUtils.smoothstep(cup.y - pose.y, 0.08, 0.77);
        b.mesh.material.color.setScalar(1 - 0.78 * shade);
        b.mesh.material.emissiveIntensity = ballMaterial(b.id).emissiveIntensity * (1 - shade);
        if (age > sinkEndMs - 200) {
          b.mesh.material.transparent = true;
          b.mesh.material.opacity = 1 - T.MathUtils.smoothstep(age, sinkEndMs - 200, sinkEndMs);
        }
      } else if (next && next.time > a.time && next.time - a.time < 0.25) {
        const f = T.MathUtils.clamp((renderTime - a.time) / (next.time - a.time), 0, 1);
        b.root.position.set(
          T.MathUtils.lerp(a.x, next.x, f),
          T.MathUtils.lerp(a.y, next.y, f),
          T.MathUtils.lerp(a.z, next.z, f),
        );
      } else b.root.position.set(x, b.player.y || 0, z);
      const pos = b.root.position;
      const distance = Math.hypot(pos.x - cup.x, pos.z - cup.z);
      if (!b.player.holed) nearest = Math.min(nearest, Math.hypot(distance, pos.y - cup.y));
      const atLip = T.MathUtils.smoothstep(
        Math.hypot(distance, Math.max(0, pos.y - cup.y)),
        cup.radius - 0.04,
        cup.radius + 0.39,
      );
      b.effectVisibility = b.sink?.cosmic ? b.root.scale.x : atLip;
      const floor = surface(this.h, pos.x, pos.z, pos.y, trackTime || 0);
      const clearance = Math.max(0, pos.y - floor);
      const slope =
        (surface(this.h, pos.x, pos.z + 0.035, pos.y, trackTime || 0) -
          surface(this.h, pos.x, pos.z - 0.035, pos.y, trackTime || 0)) /
        0.07;
      b.shadow.rotation.x = -Math.PI / 2 - Math.atan(slope);
      b.shadow.position.set(0.03, 0.033 - clearance, 0.016);
      b.shadow.material.opacity = (atLip * 0.95) / (1 + clearance * 0.43);
      b.shadow.scale.setScalar(0.52 + Math.min(0.42, 0.12 * clearance));
      if (!this.preview && !this.reduced) {
        const speed =
          b.player.holed || Math.hypot(distance, clearance) < cup.radius + 0.46 ? 0 : Math.hypot(vx, vz);
        if (speed >= rollingSpeed) b.trail ??= new BallTrail(this.scene, b.id);
        if (b.trail && (speed >= rollingSpeed || b.trail.points.length)) {
          const grounded = !b.player.airborne && Math.abs(pos.y - floor) < 0.09;
          b.trail.sample(pos, speed, now, floor, Math.abs(slope) < 2 ? slope : 0, grounded);
        }
      }
      this.spinAxis.set(pos.z - oldZ, 0, oldX - pos.x);
      const travel = this.spinAxis.length();
      if (travel > 0.001 || b.player.airborne || b.sink) moving = true;
      if (travel > 1e-5 && travel < 3)
        b.mesh.rotateOnWorldAxis(this.spinAxis.normalize(), travel / ballRadius);
    }
    const own = this.balls.get(this.id);
    const scorer = !this.preview && !this.reduced && scoringBall(this.balls, this.id, now);
    const subject = spectatorTarget(this, own, now, scorer);
    // Lift for the closest player, then lower gently once the green is clear.
    const lift = 1 - T.MathUtils.smoothstep(nearest, 1.15, 3.4);
    this.flagLift = Math.max(lift, this.flagLift - dt * 2.2);
    this.actors.update(
      now / 1000,
      trackTime == null ? now / 1000 : trackTime + Math.min(0.1, (now - this.receivedAt) / 1000),
      subject?.player,
      this.flagLift,
    );
    this.follow(subject, dt, now);
    if (scorer) {
      // When another player is already lining up a putt, keep the target clear.
      const playing = subject && subject !== scorer && !subject.player.holed;
      const distance = playing ? subject.root.position.distanceTo(cup) : Infinity;
      const scale = playing ? 0.63 * T.MathUtils.smoothstep(distance, 0.95, 3.8) : 1;
      this.finish.show(scorer.id, cup, now - scorer.holedAt, this.camera, scale);
    } else if (this.finish.current) this.finish.hide();
    for (const b of this.balls.values()) {
      const showBall = b.root.visible && (b.glow || b.particles);
      if (!showBall && !b.trail) continue;
      const detail =
        !this.overhead &&
        !this.preview &&
        (b === subject ||
          (this.budget.level < 2 && this.camera.position.distanceToSquared(b.root.position) < 400));
      b.trail?.draw(this.camera, now, detail);
      if (!showBall) continue;
      ballEffects(
        b,
        this.camera,
        now * 0.001,
        b.player.vx,
        b.player.vz,
        b.effectVisibility,
        detail,
        this.reduced,
      );
    }
    this.scene.fog.density =
      this.overhead || (this.preview && !this.tour)
        ? Math.min(this.haze, 0.33 / this.camera.position.distanceTo(this.target))
        : this.haze;
    if (!this.preview) this.putter.update(this, subject, dt, now, trackTime || 0);
    if (this.budget.updateShadows(now, moving)) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    if (!this.preview) this.placeTags();
  }
  placeTags() {
    const occupied = [];
    const visible = this.balls.size > 1 && !this.charge && this.swingPull == null && this.followSpeed < 0.31;
    const active = this.state?.activePlayerId;
    const compact = this.width < 650;
    const items = [...this.balls.values()];
    // The golfer taking their turn has priority if the group bunches up.
    if (active) items.sort((a, b) => Number(b.player.id === active) - Number(a.player.id === active));
    for (const b of items) {
      const tag = b.tag;
      if (!tag) continue;
      const isActive = b.player.id === active,
        own = b.player.id === this.id;
      if (!visible || b.player.holed || (own && this.enabled)) {
        if (!tag.hidden) tag.hidden = true;
        continue;
      }
      const point = this.labelPoint.copy(b.root.position);
      point.y += 0.74;
      point.project(this.camera);
      const x = Math.round(((point.x + 1) * this.width) / 2);
      let y = Math.round(((1 - point.y) * this.height) / 2) - 5;
      const half = Math.min(compact ? 42 : 60, 19 + 4 * (own ? 2 : b.player.name.length));
      const conflict = () =>
        occupied.some((p) => Math.abs(p.x - x) < half + p.half + 4 && Math.abs(p.y - y) < 26);
      if (conflict()) y -= 26;
      if (
        point.z < 0 ||
        point.z > 1 ||
        x < half + 3 ||
        x > this.width - half - 3 ||
        y < 75 ||
        y > this.height - 72 ||
        conflict()
      ) {
        if (!tag.hidden) tag.hidden = true;
        continue;
      }
      occupied.push({ x, y, half });
      if (own && tag.textContent !== 'Du') tag.textContent = 'Du';
      tag.classList.toggle('on-turn', isActive || own);
      tag.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)';
      if (tag.hidden) tag.hidden = false;
    }
  }
  // Solve the camera distance for each rail in camera space. Reserve room above and
  // below the green for the HUD without shrinking long courses on portrait displays.
  fitOverview(aspect) {
    this.overviewAspect = aspect;
    const eye = new T.Vector3(aspect < 1 ? 0 : 0.32, 1, aspect < 1 ? 0.35 : 0.68).normalize();
    const right = new T.Vector3(eye.z, 0, -eye.x).normalize();
    const up = new T.Vector3().crossVectors(eye, right);
    const rails = this.h.track.sections.flatMap((p) =>
      [-1, 1].map((side) => new T.Vector3(p.x + side * (p.half + 0.52), p.y, p.z)),
    );
    const bounds = new T.Box3().setFromPoints(rails);
    const center = bounds.getCenter(new T.Vector3());
    center.z += this.h.length * 0.04;
    const halfHeight = Math.tan(T.MathUtils.degToRad(43 / 2));
    let distance = 0;
    for (const point of rails) {
      point.sub(center);
      const widthFit = Math.abs(point.dot(right)) / (halfHeight * aspect * 0.91);
      const heightFit = Math.abs(point.dot(up)) / (halfHeight * (aspect < 1 ? 0.74 : 0.68));
      distance = Math.max(distance, point.dot(eye) + Math.max(widthFit, heightFit));
    }
    this.overviewCenter = center;
    this.overviewEye = eye.multiplyScalar(distance + 1.6).add(center);
  }
  follow(subject, dt, now) {
    const aspect = this.camera.aspect,
      portrait = aspect < 1;
    // The camera settles on the green instead of following the ball underground.
    const cup = this.actors.cup;
    const ball = subject && this.greenTarget.copy(subject.root.position);
    const switched = this.followId !== subject?.player.id;
    if (subject?.sink) ball.y = Math.max(ball.y, cup.y + (ball.z - cup.z) * cup.slope);
    const extent = Math.max(this.h.length * 1.04, this.h.width * 1.41);
    const scale = Math.max(0.88, 1.23 / aspect);
    let lens = 43;
    if (this.preview) {
      const orbit = this.tour && !this.reduced ? Math.sin((now - this.openedAt) * 0.00016) * 0.21 : 0;
      const distance = this.tour ? Math.min(1.22, scale) : scale;
      this.camera.position.set(
        extent * (0.48 + orbit) * distance,
        extent * (this.tour ? 0.38 : 0.49) * distance,
        extent * (0.77 - orbit * 0.16) * distance,
      );
      this.target.set(0, 1.25, -this.h.length * 0.11);
      if (this.tour) {
        const focus = this.h.finale || this.h.shortcut || this.h.tricks?.find((p) => p.kind === 'portal');
        const z = focus?.z ?? focus?.nearZ ?? 0;
        const section = sample(this.h.track, z);
        // The toaster sits beside the playable spring, halfway into the kitchen scenery.
        const x = focus?.kind === 'toaster' ? focus.x + Math.sign(focus.x) * 3.2 : (focus?.x ?? section.x);
        const radius = T.MathUtils.clamp(this.h.length, 12, 21);
        const zoom = radius / 21;
        const ground = this.h.finale || this.h.shortcut ? 0 : section.y;
        const angle = 0.53 + orbit;
        this.camera.position.set(
          x + Math.sin(angle) * radius,
          ground + (portrait ? 10.3 : 9.5) * zoom,
          z + Math.cos(angle) * radius,
        );
        this.target.set(x, ground + (portrait ? -1.08 : 1.55) * zoom, z);
        const shift = portrait ? 0 : Math.min(6.7, 3.8 * aspect) * zoom;
        this.target.x -= Math.cos(angle) * shift;
        this.target.z += Math.sin(angle) * shift;
        this.camera.position.x -= Math.cos(angle) * shift;
        this.camera.position.z += Math.sin(angle) * shift;
      }
    } else if (this.overhead || !subject) {
      if (this.overviewAspect !== aspect) this.fitOverview(aspect);
      this.camera.position.copy(this.overviewEye);
      this.target.copy(this.overviewCenter);
    } else {
      const p = subject.player,
        speed = Math.hypot(p.vx, p.vz);
      // Dampen the chase over bounces without delaying the player's turn.
      // Cut directly to the new ball after a teleport or a spectator switch.
      const snap =
        this.snapCamera || this.reduced || p.id !== this.followId || this.pivot.distanceToSquared(ball) > 16;
      this.followId = p.id;
      const pos = this.pivot.lerp(ball, snap ? 1 : 1 - Math.exp(-22 * dt));
      this.followSpeed = T.MathUtils.lerp(this.followSpeed, Math.min(1, speed / 20), 1 - Math.exp(-5 * dt));
      const moving = this.followSpeed;
      const release = this.reduced ? 0 : Math.exp(-(now - this.strikeAt) / 177);
      const intro = this.reduced ? 0 : 1 - T.MathUtils.smootherstep(now - this.openedAt, 0, 1120);
      const dx = Math.cos(this.angle),
        dz = Math.sin(this.angle);
      const flight = Math.max(0, pos.y - surface(this.h, pos.x, pos.z, pos.y, this.state.trackTime || 0));
      const distance = (portrait ? 7.2 : 6.25) + moving * 1.8 + 0.46 * release + intro * 3;
      const uphill = Math.max(
        0,
        surface(this.h, pos.x + dx * 8, pos.z + dz * 8, pos.y, this.state.trackTime || 0) - pos.y,
      );
      const lift = (portrait ? 3.33 : 3) + moving * 1.55 + intro * 3.2 + Math.min(2.1, uphill * 0.93);
      const pose = this.orbit.frame(distance, lift, dt, snap);
      const center = pos.y + 0.32 - flight * 0.16;
      this.camera.position.set(pos.x - dx * pose.distance, center + pose.lift, pos.z - dz * pose.distance);
      // Keep the eye above banks and uphill sections when looking back down
      // the course. Outside the track the ground does not follow its slope.
      for (let i = 1; i <= 5; i++) {
        const t = i / 5;
        const x = pos.x - dx * pose.distance * t,
          z = pos.z - dz * pose.distance * t;
        if (Math.abs(z) > this.h.length / 2) continue;
        const lane = sample(this.h.track, z);
        if (Math.abs(x - lane.x) > lane.half + 0.3) continue;
        this.camera.position.y = Math.max(
          this.camera.position.y,
          center + (lane.y + 0.27 - center) / t + 0.38,
        );
      }
      this.target.set(pos.x + dx * pose.lead, center + pose.rise, pos.z + dz * pose.lead);
      if (subject.sink && !this.reduced) {
        const focus = T.MathUtils.smootherstep(now - subject.holedAt, 0, dropMs);
        const zoom =
          (subject.sink.cosmic ? 1.16 : 1) *
          (portrait ? Math.max(1.25, 0.76 / aspect) : 1) *
          Math.max(1, this.orbit.distanceScale * 0.68);
        const rise = subject.sink.cosmic ? 0 : T.MathUtils.smootherstep(now - subject.holedAt, 310, 800);
        this.camera.position.lerp(
          this.labelPoint.set(
            cup.x - dx * (2.35 + rise) * zoom,
            cup.y + (3.55 + 0.64 * rise) * zoom,
            cup.z - dz * (2.35 + rise) * zoom,
          ),
          focus,
        );
        this.target.lerp(this.labelPoint.set(cup.x, cup.y + 0.11 + rise * 0.63, cup.z), focus);
      }
      lens =
        (portrait ? 51 : 44) +
        (this.reduced ? 0 : moving * 5.7 + release * 2.7 - 2.1 * (this.swingPull ?? this.charge ?? 0));
    }
    const ease = this.snapCamera || this.preview ? 1 : 1 - Math.exp(-10 * dt);
    this.camera.lookAt(this.target);
    if (this.fades) {
      const target = !this.overhead && ball ? this.labelPoint.copy(ball) : null;
      if (target) target.y += 0.32;
      this.fades.update(this.camera.position, target, dt, this.snapCamera || switched || this.reduced);
    }
    // Narrow phones may have to pull back hundreds of metres on the longest layouts.
    const far =
      this.overhead || this.preview || !subject
        ? Math.max(230, this.camera.position.distanceTo(this.target) + extent + 32)
        : 230;
    if (Math.abs(this.camera.fov - lens) > 0.015 || Math.abs(this.camera.far - far) > 1) {
      this.camera.far = far;
      this.camera.fov = T.MathUtils.lerp(this.camera.fov, lens, ease);
      this.camera.updateProjectionMatrix();
    }
    this.snapCamera = false;
  }
  dispose() {
    this.next?.dispose();
    this.fades?.dispose();
    this.light.dispose();
    this.putter.dispose();
    this.feedback.dispose();
    this.finish.dispose();
    this.clearPlayers();
    this.actors?.dispose();
    this.terrain?.geometry.dispose();
    this.terrain?.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

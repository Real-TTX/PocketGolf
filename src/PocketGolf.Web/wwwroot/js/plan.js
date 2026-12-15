import { paintTricks } from './tricks.js';
import { paintShortcut } from './shortcuts.js';
import { cupPlacement, hazardPose, sample } from './track.js';
import { ballRadius, dropMs, finishEndMs, justScored, sampleSink, startSink, suctionMs } from './cup.js';
import { paintFinish } from './plan-finish.js';
import { paintTrails, resetTrails } from './plan-trails.js';
// Readable overhead view for browsers without accelerated WebGL.
import { looks } from './world.js';
import { skins } from './course.js';
import { clubs } from './putter.js';
import { witnessedStroke } from './spectator.js';
import { drawPlanet } from './planet-icon.js';

// Keep the decorative part behind the blade so the aiming line stays readable.
function bladeEffect(ctx, club, trim, pull, time) {
  const length = 0.13 + pull * 0.47;
  ctx.fillStyle = ctx.strokeStyle = trim;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  if (club === 'volt' || club === 'tidal') {
    ctx.moveTo(-0.15, -0.5);
    if (club === 'volt') {
      for (let i = 1; i < 10; i++) {
        const extent = i % 2 ? length * (0.8 + 0.2 * Math.cos(time * 16 + i)) : 0;
        ctx.lineTo(-0.2 - extent, i * 0.1 - 0.5);
      }
      ctx.lineTo(-0.15, 0.5);
    } else {
      const crest = -0.24 - length * (1 + 0.14 * Math.sin(time * 6));
      ctx.bezierCurveTo(crest, -0.4, -0.12, -0.1, crest, 0.08);
      ctx.bezierCurveTo(crest + 0.05, 0.42, -0.28, 0.6, -0.15, 0.33);
    }
    ctx.stroke();
  } else if (club === 'eclipse') {
    ctx.ellipse(-0.2 - length * 0.4, 0, length * 0.49, 0.38, Math.sin(time * 2) * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#401b6b';
    ctx.fill();
    ctx.stroke();
  } else if (club === 'inferno' || club === 'glacier' || club === 'blossom') {
    for (let i = -2; i <= 2; i++) {
      const y = i * 0.21;
      const tip = -0.19 - length * (0.9 + 0.18 * Math.sin(time * 10 + i * 2.4));
      if (club === 'blossom') {
        ctx.beginPath();
        ctx.ellipse(tip, y, 0.11, 0.066, time * 2 + i, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(-0.14, y - 0.12);
        ctx.lineTo(tip, y + (club === 'inferno' ? 0.07 * Math.cos(time * 9 + i) : 0));
        ctx.lineTo(-0.14, y + 0.12);
      }
    }
    if (club === 'inferno') {
      const fire = ctx.createLinearGradient(-0.2, 0, -0.2 - length, 0);
      fire.addColorStop(0, trim);
      fire.addColorStop(0.7, '#ff7824');
      fire.addColorStop(1, '#ff3824');
      ctx.fillStyle = fire;
    }
    if (club !== 'blossom') ctx.fill();
  }
}

export class PlanView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.overhead = true;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.sinks = new Map();
    this.trails = new Map();
  }
  setCourse(theme, h) {
    this.state = null;
    this.stroke = null;
    this.sinks.clear();
    this.trails.clear();
    this.h = h;
    this.cup = cupPlacement(h);
    this.colors = looks[theme] || looks.alpine;
  }
  frame(state, id, angle, enabled) {
    resetTrails(this.trails, this.state, state);
    const previous = witnessedStroke(this.state, state, id);
    if (previous) this.stroke = { previous, pose: state.putter, at: performance.now() };
    // Only animate a witnessed score. A resumed room can already have holed players.
    for (const ball of state.players) {
      if (!ball.holed || ball.capped) {
        this.sinks.delete(ball.id);
        continue;
      }
      const last = this.state?.players.find((p) => p.id === ball.id);
      if (!justScored(last, ball)) continue;
      // The map draws the last network position directly. After a gap in
      // updates, highlight the hole without inventing a long path to it.
      const near = Math.hypot(last.x - this.cup.x, last.z - this.cup.z) <= this.cup.radius + 1.1;
      const path =
        near && !this.reduced.matches ? startSink(this.cup, last, last, ball.skin === 'cosmic') : null;
      const color = (skins[ball.skin] || skins.classic).color;
      this.sinks.set(ball.id, { path, at: performance.now(), color, skin: ball.skin });
    }
    Object.assign(this, { state, id, angle, enabled });
  }
  draw() {
    const c = this.canvas,
      w = c.clientWidth,
      h = c.clientHeight;
    if (!this.h || !this.state || !w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = this.ctx,
      lane = this.h,
      t = Math.min((w - 32) / lane.width, (h - 125) / lane.length),
      cx = w / 2,
      cz = h / 2 + 3,
      p = this.colors;
    ctx.fillStyle = p.sky;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cx, cz);
    ctx.scale(t, t);
    ctx.fillStyle = p.grass;
    const sections = lane.track.sections;
    ctx.beginPath();
    sections.forEach((s, i) => (i ? ctx.lineTo(s.x - s.half, s.z) : ctx.moveTo(s.x - s.half, s.z)));
    for (const s of [...sections].reverse()) ctx.lineTo(s.x + s.half, s.z);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.rail;
    ctx.lineWidth = 0.25;
    ctx.stroke();
    const span = lane.track.span,
      a = sections[span.first],
      b = sections[span.last];
    ctx.fillStyle = span.kind === 'bridge' ? '#b9975c' : span.kind === 'tunnel' ? '#586e76' : '#a4b67f';
    ctx.beginPath();
    ctx.moveTo(a.x - a.half, a.z);
    ctx.lineTo(a.x + a.half, a.z);
    ctx.lineTo(b.x + b.half, b.z);
    ctx.lineTo(b.x - b.half, b.z);
    ctx.closePath();
    ctx.fill();
    const m = lane.track.mover,
      pose = hazardPose(m, this.state.trackTime || 0);
    ctx.save();
    ctx.translate(pose.x, m.z);
    ctx.rotate(pose.angle);
    ctx.fillStyle = p.accent;
    ctx.globalAlpha = pose.bottom > 0.62 ? 0.4 : 1;
    ctx.fillRect(-pose.half, -0.24, 2 * pose.half, 0.48);
    ctx.restore();
    const lie = lane.track.lie;
    ctx.fillStyle = lie.kind === 'ice' ? '#ace4ec' : lie.kind === 'sand' ? '#eac58b' : '#6caa91';
    if (!lane.tricks?.length)
      ctx.fillRect(lie.x - lie.width / 2, lie.z - lie.depth / 2, lie.width, lie.depth);
    const circle = (x, z, r, color) => {
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    for (const o of lane.obstacles) {
      if (o.kind === 'post') circle(o.x, o.z, o.width / 2, p.edge);
      else {
        ctx.fillStyle = p.edge;
        ctx.fillRect(o.x - o.width / 2, o.z - o.depth / 2, o.width, o.depth);
      }
    }
    for (const r of lane.ramps || []) {
      ctx.fillStyle = p.rail;
      ctx.fillRect(r.x - r.width / 2, r.z - r.depth / 2, r.width, r.depth);
    }
    paintTricks(ctx, lane.tricks, this.state.trackTime || 0);
    if (lane.shortcut?.kind === 'ice') {
      const r = lane.shortcut;
      ctx.fillStyle = '#b7e5ef';
      for (let z = r.farZ - 4; z < r.nearZ + 3; z += 0.4)
        ctx.fillRect(sample(lane.track, z).x - 2.45, z, 4.9, 0.42);
    }
    if (lane.shortcut) paintShortcut(ctx, lane.shortcut, this.state.trackTime || 0);
    if (lane.finale) {
      const f = lane.finale;
      circle(f.x, f.z, f.radius, '#e2af6c');
      if (f.kind === 'portal') circle(f.exit.x, f.exit.z, 1, '#93e4ad');
      if (f.kind === 'clock') {
        ctx.globalAlpha =
          hazardPose({ kind: 'gate', reach: f.radius, speed: 1.85, x: f.x }, this.state.trackTime || 0)
            .bottom > 0.62
            ? 0.4
            : 1;
        ctx.fillStyle = p.edge;
        ctx.fillRect(f.x - f.radius, f.z - 0.24, f.radius * 2, 0.48);
        ctx.globalAlpha = 1;
      }
    }
    if (this.reduced.matches) this.trails.clear();
    else paintTrails(ctx, circle, this.trails, lane, this.state);
    this.drawCup(circle);
    for (const b of this.state.players) {
      if (b.id === this.id && this.enabled && !b.holed) {
        const chip = this.chip && lane.chip;
        const distance = chip
          ? (2 * chip.speed * chip.lift * (this.charge || 0.68) ** 2) / lane.track.gravity
          : 2;
        ctx.strokeStyle = chip ? '#9cfcff' : '#fff9db';
        if (chip) ctx.setLineDash([0.18, 0.21]);
        ctx.lineWidth = 0.13;
        ctx.beginPath();
        ctx.moveTo(b.x, b.z);
        ctx.lineTo(b.x + Math.cos(this.angle) * distance, b.z + Math.sin(this.angle) * distance);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    this.drawClub(ctx, t);
    for (const b of this.state.players) {
      if (b.holed) continue;
      if (b.phased) circle(b.x, b.z, 0.49, '#b5ffc7');
      const size = b.airborne
        ? 0.34 + Math.min(0.25, Math.max(0, b.y - sample(lane.track, b.z).y) * 0.075)
        : 0.34;
      if (b.airborne) circle(b.x + 0.12, b.z + 0.18, 0.34, '#102e3266');
      if (b.skin !== 'cosmic' || size * t < 3 || !drawPlanet(ctx, b.x, b.z, size))
        circle(b.x, b.z, size, (skins[b.skin] || skins.classic).color);
    }
    ctx.restore();
  }
  strike(strength) {
    const previous = this.state?.players.find((p) => p.id === this.id);
    if (!previous) return;
    const pose = { angle: this.angle, pull: this.swingPull ?? this.charge ?? 0, strike: strength };
    this.stroke = { previous, pose, at: performance.now() };
  }
  drawClub(ctx, scale) {
    const active = this.state.activePlayerId ?? this.id;
    const now = performance.now();
    const swing = !this.reduced.matches && this.stroke?.previous.id === active && now - this.stroke.at < 310;
    const local = active === this.id;
    if (!swing && local && !this.enabled) return;
    const pose = swing ? this.stroke.pose : this.state.putter;
    const ownAim = local && !swing;
    if (!ownAim && (!pose || (pose.strike && !swing))) return;
    const golfer = swing ? this.stroke.previous : this.state.players.find((p) => p.id === active);
    if (!golfer || golfer.holed) return;
    const colors = clubs[golfer.club] || clubs.classic;
    const pull = ownAim ? (this.swingPull ?? this.charge ?? 0) : pose.pull;
    const age = swing ? now - this.stroke.at : 0;
    const t = Math.min(1, age / 230);
    const offset = (0.72 + 0.84 * pull) * (1 - t) ** 4;
    ctx.save();
    ctx.translate(golfer.x, golfer.z);
    ctx.rotate(ownAim ? this.angle : pose.angle);
    if (age > 32 && scale > 3) {
      ctx.save();
      const progress = (age - 32) / 278;
      ctx.globalAlpha = 1 - progress;
      const reach = 0.34 + progress * (0.4 + pose.strike);
      const count = golfer.club === 'inferno' ? 13 : 7;
      for (let i = 0; i < count; i++) {
        ctx.rotate(2.4);
        ctx.fillStyle = i % 2 ? colors.trim : colors.shaft;
        ctx.fillRect(reach * (i % 3 ? 1 : 0.76), -0.04, 0.23 * (1 - progress), 0.08);
      }
      ctx.restore();
    }
    ctx.translate(-offset + (swing ? t * pose.strike : 0), 0);
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = colors.shaft;
    ctx.fillRect(-0.15, 0, 0.12, 1.65);
    ctx.fillStyle = colors.base;
    ctx.fillRect(-0.2, -0.58, 0.36, 1.16);
    ctx.fillStyle = colors.trim;
    ctx.fillRect(0.06, -0.58, 0.1, 1.16);
    if (scale > 4 && t < 0.6)
      bladeEffect(ctx, golfer.club, colors.trim, pull * (1 - t), this.reduced.matches ? 0 : now * 0.001);
    ctx.restore();
  }
  // Keep the flag on the far edge and the opening clear of aim lines.
  drawCup(circle) {
    const ctx = this.ctx;
    const { x, z, radius } = this.cup;
    const now = performance.now();
    // Let every ball finish, but keep just one celebration on the shared cup.
    let featured;
    for (const [id, sink] of this.sinks) {
      if (now - sink.at >= (this.reduced.matches ? dropMs : finishEndMs)) this.sinks.delete(id);
      else featured = sink;
    }
    const focus = this.sinks.get(this.id) ?? featured;
    const elapsed = focus ? now - focus.at : 0;
    if (focus && !this.reduced.matches)
      ctx.globalAlpha = 1 - Math.min(1, elapsed / 165, (finishEndMs - elapsed) / 190);
    ctx.fillStyle = '#fff4da';
    ctx.fillRect(x - 0.065, z - 1.8, 0.13, 1.8 - radius);
    ctx.beginPath();
    ctx.moveTo(x, z - 1.8);
    ctx.lineTo(x + 1.16, z - 1.46);
    ctx.lineTo(x, z - 1.1);
    ctx.closePath();
    ctx.fillStyle = this.colors.accent;
    ctx.fill();
    ctx.strokeStyle = '#fff4da';
    ctx.lineWidth = 0.07;
    ctx.stroke();
    ctx.globalAlpha = 1;
    circle(x, z, radius + 0.16, '#173733aa');
    circle(x, z, radius + 0.09, '#fff4da');
    circle(x, z, radius, '#50716a');
    circle(x, z + 0.075, radius - 0.09, '#0f2829');
    if (!focus) return;
    if (elapsed < dropMs) {
      ctx.globalAlpha = 1 - elapsed / dropMs;
      ctx.strokeStyle = '#d6ff9a';
      ctx.lineWidth = 0.16;
      ctx.beginPath();
      ctx.arc(x, z, radius + 0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (this.reduced.matches) return;
    ctx.save();
    ctx.translate(x, z);
    if (this.enabled) ctx.globalAlpha = 0.55;
    paintFinish(ctx, circle, focus.skin, elapsed);
    ctx.restore();
    for (const sink of this.sinks.values()) {
      const planet = sink.skin === 'cosmic';
      const age = now - sink.at;
      if (!sink.path || age >= (planet ? suctionMs : dropMs)) continue;
      const point = sampleSink(sink.path, age);
      if (!point.visible) continue;
      const depth = this.cup.y + this.cup.slope * (point.z - z) - point.y;
      const scale = point.scale ?? 1 - Math.min(1, Math.max(-0.15, depth / (2 * ballRadius)));
      if (depth < -0.02) circle(point.x + 0.12, point.z + 0.18, 0.34 * scale, '#102e3266');
      if (!planet || !drawPlanet(ctx, point.x, point.z, 0.34 * scale))
        circle(point.x, point.z, 0.34 * scale, sink.color);
    }
  }
}

// Readable overhead view for browsers without accelerated WebGL.
import { looks } from './world.js';
import { skins } from './course.js';
export class PlanView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.overhead = true;
  }
  setCourse(theme, h) {
    this.h = h;
    this.colors = looks[theme] || looks.alpine;
  }
  frame(state, id, angle, enabled) {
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
    ctx.fillRect(-lane.width / 2, -lane.length / 2, lane.width, lane.length);
    ctx.strokeStyle = p.rail;
    ctx.lineWidth = 0.25;
    ctx.strokeRect(-lane.width / 2, -lane.length / 2, lane.width, lane.length);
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
    circle(lane.cup.x, lane.cup.z, lane.cupRadius, '#28443e');
    ctx.fillStyle = p.accent;
    ctx.fillRect(lane.cup.x, lane.cup.z - 1.6, 1, 0.6);
    ctx.fillStyle = '#ffefd2';
    ctx.fillRect(lane.cup.x, lane.cup.z - 1.6, 0.089, 1.6);
    for (const b of this.state.players) {
      if (b.holed) continue;
      if (b.id === this.id && this.enabled) {
        ctx.strokeStyle = '#fff9db';
        ctx.lineWidth = 0.13;
        ctx.beginPath();
        ctx.moveTo(b.x, b.z);
        ctx.lineTo(b.x + Math.cos(this.angle) * 2, b.z + Math.sin(this.angle) * 2);
        ctx.stroke();
      }
      circle(b.x, b.z, 0.34, (skins[b.skin] || skins.classic).color);
    }
    ctx.restore();
  }
}

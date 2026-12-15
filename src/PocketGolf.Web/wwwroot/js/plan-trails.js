import { rollingSpeed, TrailPath } from './trail-path.js';
import { surface } from './putter.js';

const tau = Math.PI * 2;
const billiards = ['#ffc533', '#3588fa', '#f34f47', '#9843cd', '#22b582'];

// Impact records persist across packets. Break the path only on the first one.
export function resetTrails(trails, prior, next) {
  if (!prior || next.trackTime - prior.trackTime > 0.4) return trails.clear();
  for (const id of trails.keys()) {
    const old = prior.players.find((p) => p.id === id);
    const ball = next.players.find((p) => p.id === id);
    const hit = ball?.impact;
    if (
      !old ||
      !ball ||
      old.skin !== ball.skin ||
      Math.hypot(ball.x - old.x, ball.z - old.z) > 4 ||
      (hit && hit.seq !== old.impact?.seq && ['portal', 'phase', 'reset'].includes(hit.kind))
    )
      trails.delete(id);
  }
}

function badge(ctx, sides, color, inset = 0.26) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const angle = (i * tau) / sides;
    const radius = i % 2 ? inset : 0.26;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#fffbe6';
  ctx.lineWidth = 0.04;
  ctx.stroke();
}

// The overhead ball is only 0.68 units across. Space out the larger shapes
// along the path so they remain legible as the camera fits longer courses.
function mark(ctx, circle, skin, p) {
  const { x, z, index, fade, age } = p;
  const wave = Math.sin(index * 2.4 + age * 11);
  ctx.globalAlpha = fade;
  if (skin === 'ember') {
    if (!p.grounded) return circle(x, z, 0.075 * fade, '#ffda80');
    circle(x, z, 0.27, '#642313a6');
    circle(x, z, 0.2 * fade, '#ff4207');
    if (index % 2) return;
    const tip = z - (0.64 + 0.22 * Math.cos(index * 4 + age * 15)) * fade;
    ctx.beginPath();
    ctx.moveTo(x - 0.16, z);
    ctx.quadraticCurveTo(x - 0.27, z - 0.22, x + wave * 0.23, tip);
    ctx.quadraticCurveTo(x + 0.08, z - 0.37 * fade, x + 0.19, z);
    ctx.fillStyle = '#ff9921';
    ctx.fill();
    circle(x, z - 0.06, 0.11 * fade, '#fff79b');
    return;
  }
  if (skin === 'classic') {
    if (!(index % 2)) circle(x, z, 0.09 * fade, '#fffdebaf');
    return;
  }
  ctx.save();
  ctx.transform(p.dx, p.dz, -p.dz, p.dx, x, z);
  ctx.lineWidth = 0.095;
  if (skin === 'cosmic') {
    circle(0, 0, 0.32 * fade, '#5341eb85');
    ctx.translate(0, wave * (0.36 + age * 0.36));
    if (index % 3) circle(0, 0, 0.075, index % 2 ? '#f6acff' : '#79f7ff');
    else {
      ctx.rotate(age * 3);
      ctx.scale(fade, fade);
      badge(ctx, 8, '#fff', 0.07);
    }
  } else if (skin === 'plasma') {
    ctx.strokeStyle = '#ff9aff';
    ctx.beginPath();
    ctx.moveTo(-0.15, 0);
    ctx.lineTo(-0.06, wave * 0.29);
    ctx.lineTo(0.13, 0);
    ctx.stroke();
  } else if (skin === 'comet') {
    ctx.fillStyle = '#ff8832ab';
    ctx.fillRect(-0.22, -0.15 * fade, 0.3, 0.3 * fade);
    ctx.fillStyle = '#fff7b2';
    ctx.fillRect(-0.25, -0.045 + wave * 0.09, 0.31, 0.09);
  } else if (skin === 'pulse') {
    const h = 0.28 + 0.18 * wave;
    ctx.fillStyle = index % 2 ? '#5bfce2' : '#d5ff56';
    ctx.fillRect(-0.075, -h, 0.15, 2 * h);
  } else if (index % 3 === 0) {
    if (skin === 'neon') {
      ctx.strokeStyle = '#c4ff60';
      ctx.beginPath();
      ctx.moveTo(-0.11, -0.27);
      ctx.lineTo(0.14, 0);
      ctx.lineTo(-0.11, 0.27);
      ctx.stroke();
    } else if (skin === 'koi') {
      ctx.strokeStyle = '#88efff';
      ctx.beginPath();
      ctx.arc(0, 0, 0.2 + age * 0.55, 0, tau);
      ctx.stroke();
      circle(0.1, wave * 0.15, 0.085, '#fff4df');
    } else if (skin === 'eightball') {
      circle(0, 0, 0.19, billiards[index % billiards.length]);
      circle(0.04, -0.04, 0.074, '#fff');
    } else if (skin === 'star') {
      ctx.rotate(age * 3);
      badge(ctx, 10, '#ffdc56', 0.11);
    } else if (skin === 'honey') badge(ctx, 6, '#ff9900');
    else if (skin === 'frost') {
      ctx.rotate(wave * 0.43);
      ctx.scale(1.45, 0.65);
      badge(ctx, 4, '#77eaff');
    }
  }
  ctx.restore();
}

export function paintTrails(ctx, circle, trails, lane, state) {
  const now = performance.now();
  ctx.save();
  ctx.lineJoin = 'round';
  for (const ball of state.players) {
    const speed = ball.holed ? 0 : Math.hypot(ball.vx, ball.vz);
    if (speed < rollingSpeed && !trails.has(ball.id)) continue;
    if (!trails.has(ball.id)) trails.set(ball.id, new TrailPath(ball.skin));
    const path = trails.get(ball.id);
    const floor = surface(lane, ball.x, ball.z, ball.y, state.trackTime);
    path.sample(ball, speed, now, floor, 0, !ball.airborne && Math.abs(ball.y - floor) < 0.12);
    for (const p of path.points) mark(ctx, circle, ball.skin, p);
    if (speed < rollingSpeed && !path.points.length) trails.delete(ball.id);
  }
  ctx.restore();
}

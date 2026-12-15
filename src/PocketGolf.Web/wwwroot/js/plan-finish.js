import { dropMs, finishEndMs } from './cup.js';

const tau = Math.PI * 2;
const confetti = ['#fff8bc', '#fc626a', '#79edff', '#ffd542', '#9656fa', '#f4ffa2'];

function vortex(ctx, circle, t) {
  const radius = Math.min(1, t * 5, (1 - t) * 2.4);
  ctx.scale(radius, radius);
  circle(0, 0, 1.12, '#25136e88');
  circle(0, 0, 0.81, '#ffb371');
  circle(0, 0, 0.73, '#170c3c');
  circle(0, 0, 0.61, '#040311');
  for (let i = 0; i < 12; i++) {
    const age = (i / 12 + t * 1.67) % 1;
    const r = 1.5 - age * 0.91;
    const a = i * 2.4 + t * 13 + age * age * 6;
    ctx.beginPath();
    ctx.arc(0, 0, r, a - 0.65, a);
    ctx.lineWidth = 0.01 + 0.1 * Math.sin(age * Math.PI);
    ctx.strokeStyle = i % 2 ? '#f797ff' : '#89eaff';
    ctx.stroke();
    circle(r * Math.cos(a), r * Math.sin(a), 0.075 * Math.sin(age * Math.PI), '#fff5cb');
  }
}

function eruption(ctx, circle, t) {
  const height = Math.min(1, t * 5, (1 - t) * 2);
  const fire = ctx.createLinearGradient(0, 0, 0, -2.4 * height);
  fire.addColorStop(0, '#fffab5');
  fire.addColorStop(0.21, '#ffba17');
  fire.addColorStop(0.68, '#ff480d');
  fire.addColorStop(1, '#f32108');
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.225;
    const tip = -height * (2.65 - Math.abs(i) * 0.54 + 0.36 * Math.sin(i * 4 + t * 22));
    const sway = height * Math.cos(i * 2 + t * 15) * 0.31;
    ctx.beginPath();
    ctx.moveTo(x - 0.24, 0.07);
    ctx.bezierCurveTo(x - 0.46, tip * 0.38, x + sway, tip * 0.5, x - sway, tip);
    ctx.bezierCurveTo(x - sway, tip * 0.63, x + 0.47, tip * 0.52, x + 0.21, 0.07);
    ctx.fillStyle = fire;
    ctx.fill();
    circle(x * 1.8 + sway, tip - 0.12, 0.075 * height, '#ffda61');
  }
  ctx.beginPath();
  ctx.moveTo(-0.4, 0);
  ctx.quadraticCurveTo(-0.37, -0.63 * height, 0.08, -1.51 * height);
  ctx.quadraticCurveTo(-0.06, -0.83 * height, 0.4, 0);
  ctx.fillStyle = '#fff996';
  ctx.fill();
  circle(0, 0, 0.39 * height, '#fffbb6');
}

// Draw in course units behind the balls and aiming line. Each motif needs to
// read at the scale of the overhead map, often just a few pixels per metre.
export function paintFinish(ctx, circle, skin, elapsed) {
  if (skin === 'cosmic') return vortex(ctx, circle, elapsed / finishEndMs);
  const t = (elapsed - dropMs) / (finishEndMs - dropMs);
  if (t <= 0) return;
  ctx.globalAlpha *= Math.min(1, t * 9, (1 - t) * 2.5);
  if (skin === 'ember') return eruption(ctx, circle, t);
  const radius = 0.36 + 1.31 * (1 - (1 - t) ** 2);
  const count = skin === 'honey' ? 6 : skin === 'pulse' ? 14 : 9;
  ctx.lineWidth = 0.095;
  for (let i = 0; i < count; i++) {
    ctx.rotate(tau / count);
    const r = radius * (i % 2 ? 0.89 : 1);
    const wave = Math.sin(i * 3.2 + t * 18);
    ctx.beginPath();
    if (skin === 'honey' || skin === 'star') {
      const star = skin === 'star';
      const n = star ? 10 : 6;
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n + t * 3;
        const size = star && j % 2 ? 0.115 : 0.29;
        ctx.lineTo(size * Math.cos(a), size * Math.sin(a) - r);
      }
      ctx.closePath();
      ctx.fillStyle = star ? '#ffe62e' : '#ff9400';
      ctx.fill();
      ctx.strokeStyle = '#fff6a0';
      ctx.lineWidth = 0.05;
      ctx.stroke();
    } else if (skin === 'pulse') {
      const h = 0.48 + 0.35 * wave;
      ctx.fillStyle = i % 2 ? '#89fffb' : '#38e8c1';
      ctx.fillRect(-0.09, -0.74 - h, 0.18, h);
      ctx.fillStyle = '#dbff55';
      ctx.fillRect(-0.09, -0.94 - h, 0.18, 0.12);
    } else if (skin === 'neon' || skin === 'plasma') {
      if (skin === 'plasma') {
        ctx.moveTo(0, -0.25);
        ctx.lineTo(wave * 0.24, -0.66);
        ctx.lineTo(-0.17, -0.88);
        ctx.lineTo(0.18, -r - 0.23);
        ctx.strokeStyle = i % 2 ? '#ff82ff' : '#e5ccff';
      } else {
        ctx.moveTo(-0.24, -r);
        ctx.lineTo(0, -r - 0.27);
        ctx.lineTo(0.24, -r);
        ctx.strokeStyle = '#bfff49';
      }
      ctx.stroke();
    } else if (skin === 'frost' || skin === 'comet') {
      const ice = skin === 'frost';
      ctx.moveTo(0, -r + 0.54);
      ctx.lineTo(ice ? 0.19 : 0.09, -r);
      ctx.lineTo(0, -r - (ice ? 0.55 : 0.1));
      ctx.lineTo(ice ? -0.19 : -0.09, -r);
      ctx.fillStyle = ice ? '#86eeff' : '#ff8825';
      ctx.fill();
      circle(0, -r, 0.106, '#fffada');
    } else if (skin === 'koi') {
      circle(0, -r, 0.14, '#7ce9ff');
      circle(-0.24, -r * 1.2, 0.08, '#fff4f1');
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.7, 0, tau / count);
      ctx.strokeStyle = '#b4fcff';
      ctx.stroke();
    } else if (skin === 'eightball') {
      circle(0, -r, 0.19, confetti[i % confetti.length]);
      circle(0.04, -r, 0.074, '#fff');
    } else {
      ctx.fillStyle = confetti[i % confetti.length];
      ctx.fillRect(-0.07, -r - wave * 0.12, 0.14, 0.26);
    }
  }
}

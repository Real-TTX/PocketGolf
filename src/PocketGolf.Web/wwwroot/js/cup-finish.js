import { dropMs, finishEndMs } from './cup.js';
import { blackHole, confetti, fireColumn } from './cup-elements.js';
import { natureFinish } from './cup-nature.js';
import { arcadeFinish } from './cup-arcade.js';

function create(id) {
  switch (id) {
    case 'cosmic':
      return blackHole();
    case 'ember':
      return fireColumn();
    case 'frost':
    case 'koi':
    case 'honey':
    case 'plasma':
      return natureFinish(id);
    case 'comet':
    case 'pulse':
    case 'star':
    case 'neon':
    case 'eightball':
      return arcadeFinish(id);
    default:
      return confetti();
  }
}

// Several balls may go in during a single network frame. Keep every ball's
// motion, but show one finish at the shared cup, preferring the local score.
export function scoringBall(balls, localId, now) {
  let latest;
  for (const ball of balls.values()) {
    if (!ball.sink || now - ball.holedAt >= finishEndMs) continue;
    if (ball.player.id === localId) return ball;
    if (!latest || ball.holedAt > latest.holedAt) latest = ball;
  }
  return latest;
}

export class CupFinish {
  constructor(scene) {
    this.scene = scene;
    this.effects = new Map();
  }
  hide() {
    this.current?.removeFromParent();
    this.current = null;
  }
  show(id, cup, age, camera, scale = 1) {
    const start = id === 'cosmic' ? 0 : dropMs;
    if (age < start || age >= finishEndMs || scale <= 0) return this.hide();
    if (!this.effects.has(id)) this.effects.set(id, create(id));
    const effect = this.effects.get(id);
    if (this.current !== effect) {
      this.hide();
      this.scene.add(effect);
      this.current = effect;
    }
    effect.position.set(cup.x, cup.y + 0.026, cup.z);
    effect.rotation.x = -Math.atan(cup.slope);
    effect.scale.setScalar((scale * cup.radius) / 0.62);
    effect.userData.animate((age - start) / (finishEndMs - start), camera);
  }
  dispose() {
    this.hide();
    const resources = new Set();
    for (const effect of this.effects.values()) {
      effect.traverse((part) => {
        if (!part.isMesh) return;
        if (part.isInstancedMesh) resources.add(part);
        resources.add(part.geometry);
        resources.add(part.material);
      });
    }
    for (const resource of resources) resource.dispose();
    this.effects.clear();
  }
}

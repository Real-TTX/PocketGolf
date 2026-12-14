import { aimYaw } from './orbit.js';

// Pointer positions are CSS pixels. Measure the forward stroke on the input
// clock, independent of render frame rate, server ticks and device pixel ratio.
const sampleWindow = 64;
const fullSpeed = 1.55; // CSS pixels per millisecond at a viewport height of 800

export class Swing {
  constructor(event, angle, height, playable, locked = false) {
    this.id = event.pointerId;
    this.mouse = event.pointerType === 'mouse';
    this.locked = this.mouse && locked;
    this.travel = 0;
    this.x = event.clientX;
    this.y = event.clientY;
    this.angle = angle;
    this.origin = angle;
    this.scale = Math.min(1.3, Math.max(0.68, height / 800));
    this.playable = playable;
    this.armed = false;
    this.struck = false;
    this.pull = 0;
    this.speed = 0;
    this.samples = [];
  }

  turn(yaw) {
    this.origin += yaw;
    this.angle += yaw;
  }

  move(event) {
    if (this.struck || event.pointerId !== this.id) return;
    const dx = this.locked ? event.movementX || 0 : event.clientX - this.x;
    const dy = this.locked ? event.movementY || 0 : event.clientY - this.y;
    if (!this.mouse && !this.armed) {
      // Touch can transition from an aiming swipe directly into the backswing.
      if (!this.playable || dy < 19 * this.scale || Math.abs(dx) > dy) {
        if (!this.playable || Math.abs(dx) >= Math.max(1, dy * 0.65)) {
          this.angle = this.origin + aimYaw(event, dx);
          if (Math.abs(dx) > 10 * this.scale || dy < -8 * this.scale) {
            this.origin = this.angle;
            this.x = event.clientX;
            this.y = event.clientY;
          }
        }
        return;
      }
    } else {
      if (!this.playable) return;
      // Steer on the horizontal axis without changing the vertical speed
      // samples. Ignore finger drift during a mostly vertical touch stroke.
      if (this.mouse || Math.abs(dx) > Math.abs(dy)) this.angle += aimYaw(event, dx);
    }
    this.x = event.clientX;
    this.y = event.clientY;
    // A lateral turn can wobble slightly. Do not spend the backswing on it.
    if (!dy || Math.abs(dx) > 3 * Math.abs(dy)) {
      // The next forward stroke starts after the turn, even when the browser
      // sends a single fast move to the point of contact.
      if (this.armed && !this.speed) this.samples.at(-1).time = event.timeStamp;
      return;
    }
    this.travel += dy;
    const depth = this.travel / this.scale;
    const time = event.timeStamp;
    if (!this.armed) {
      if (depth < 19) return;
      this.armed = true;
      this.peak = depth;
    }

    // Bringing the club back near the original position strikes the ball.
    // Cap the travel for a very long backswing on a large display.
    this.peak = Math.max(this.peak, depth);
    const line = Math.max(Math.min(9, this.peak * 0.17), this.peak - 138);
    this.pull = Math.min(1, Math.max(0, (depth - line) / 138));
    const samples = this.samples;
    const last = samples.at(-1);
    // Keep the sample just before the window, even while stationary.
    while (samples.length > 1 && samples[1].time <= time - sampleWindow) samples.shift();
    if (!last || depth > last.depth + 1) {
      samples.length = 0;
      this.speed = 0;
    } else if (depth < last.depth) {
      // Keep one sample on either side of the window boundary and interpolate
      // it. This gives the same speed with coalesced and high-rate mouse input.
      const a = samples[0],
        b = samples[1];
      let start = a.depth;
      let elapsed = time - a.time;
      if (b && b.time - a.time > 2 * sampleWindow && time - b.time >= 4) {
        // A paused mouse sends no events. When two new points are available,
        // measure even a short flick without counting the pause as travel.
        start = b.depth;
        elapsed = time - b.time;
      } else if (b && elapsed > sampleWindow) {
        start += ((b.depth - a.depth) * (elapsed - sampleWindow)) / (b.time - a.time);
        elapsed = sampleWindow;
      }
      this.speed = Math.max(0, (start - depth) / Math.max(4, elapsed));
      if (depth <= line) {
        this.struck = true;
        return this.strength;
      }
    }
    samples.push({ depth, time });
  }

  preview(now) {
    // When the club stops moving the HUD must not suggest stored power.
    return this.speed && now - this.samples.at(-1).time <= sampleWindow ? this.strength : 0;
  }

  get strength() {
    return Math.max(0.035, Math.min(1, (this.speed / fullSpeed) ** 0.9));
  }
}

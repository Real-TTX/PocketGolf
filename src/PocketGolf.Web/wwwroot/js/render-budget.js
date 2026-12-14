// Only scale the WebGL drawing buffer. The HUD, camera, mouse distances and
// simulation all stay in their original coordinate systems.
const scales = [1, 0.86, 0.73, 0.62];

export class RenderBudget {
  constructor(preview) {
    this.preview = preview;
    this.level = 0;
    this.lastRaise = -Infinity;
    this.retry = 0;
    this.reset();
  }

  reset() {
    this.last = null;
    this.duration = this.frames = this.stable = 0;
    this.shadowAt = -Infinity;
  }

  sample(now) {
    const elapsed = this.last == null ? 0 : now - this.last;
    this.last = now;
    if (this.preview || elapsed <= 0) return;
    // Ignore tab suspension, loading and isolated long frames.
    if (elapsed > 250) {
      this.reset();
      return;
    }
    this.duration += Math.min(elapsed, 80);
    this.frames++;
    if (this.duration < 700) return;
    const average = this.duration / this.frames;
    this.stable = average < 17.8 ? this.stable + this.duration : 0;
    this.duration = this.frames = 0;
    if (average > 21 && this.level < scales.length - 1) {
      this.level++;
      // Avoid repeatedly changing resolution just above the device's limit.
      this.retry = now + (now - this.lastRaise < 3000 ? 30000 : 4500);
    } else if (this.level && this.stable > 4500 && now >= this.retry) {
      this.level--;
      this.stable = 0;
      this.lastRaise = now;
    }
  }

  pixelRatio(w, h, deviceRatio) {
    const limit = this.preview ? 1600 * 900 : 2560 * 1440;
    const ratio = Math.min(deviceRatio, this.preview ? 1.5 : 1.75, Math.sqrt(limit / (w * h)));
    const minimum = Math.min(ratio, 1, 600 / Math.min(w, h));
    return Math.max(minimum, ratio * scales[this.level]);
  }

  updateShadows(now, inMotion) {
    // The light and course are fixed. Moving balls need fresher shadows than
    // the slow scenery in an idle view. The camera itself casts no shadow.
    const interval = this.preview ? 64 : this.level >= 2 ? 40 : inMotion ? 15 : 31;
    if (now - this.shadowAt < interval) return false;
    this.shadowAt = now;
    return true;
  }
}

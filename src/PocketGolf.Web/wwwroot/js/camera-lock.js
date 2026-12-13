// Pointer lock can end in browser chrome without an Escape key event reaching
// the game. Keep intentional exits (menus, overview, leaving) separate.
export class CameraLock {
  constructor(canvas, onEscape, onBlocked) {
    this.canvas = canvas;
    this.doc = canvas.ownerDocument;
    this.onEscape = onEscape;
    this.onBlocked = onBlocked;
    this.active = false;
    this.pending = null;
    this.unlockedAt = -Infinity;
    this.doc.addEventListener('pointerlockchange', () => this.changed());
    this.doc.addEventListener('pointerlockerror', () => {
      // Older browsers report failure only via this event.
      if (this.pending?.legacy) this.failed(this.pending);
    });
  }

  get locked() {
    return this.doc.pointerLockElement === this.canvas;
  }

  async request(fromClick = false) {
    if (this.pending || this.active || !this.canvas.requestPointerLock) return;
    const attempt = { fromClick };
    this.pending = attempt;
    try {
      const result = this.canvas.requestPointerLock();
      // The DOM lock is usable before pointerlockchange is dispatched. If
      // Escape comes immediately, that event can already show a free cursor.
      if (!result) {
        attempt.legacy = true;
        return;
      }
      await result;
      if (this.pending === attempt) this.granted();
    } catch {
      this.failed(attempt);
    }
  }

  granted() {
    this.pending = null;
    this.active = true;
    this.unlockedAt = -Infinity;
  }

  failed(attempt) {
    if (this.pending !== attempt) return;
    // Some browsers briefly reject a new lock just after native Escape.
    // Retry once only for a player's explicit resume action.
    const wait = this.unlockedAt + 1350 - performance.now();
    if (attempt.fromClick && wait > 0) {
      this.unlockedAt = -Infinity;
      this.retry = setTimeout(() => {
        this.pending = null;
        this.request(true);
      }, wait);
      return;
    }
    this.pending = null;
    this.onBlocked(attempt.fromClick);
  }

  changed() {
    if (this.locked) {
      // A late grant must never capture the cursor over a dialog or lobby.
      if (!this.pending && !this.active) return this.release();
      this.granted();
    } else if (this.active) {
      this.active = false;
      this.unlockedAt = performance.now();
      this.onEscape();
    }
  }

  release() {
    clearTimeout(this.retry);
    this.pending = null;
    this.active = false;
    if (this.locked) this.doc.exitPointerLock();
  }
}

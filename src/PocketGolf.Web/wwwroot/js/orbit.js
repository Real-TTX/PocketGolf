const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Keep the same sensitivity when switching between looking, aiming the club
// and holding the charge button. Shift lets a free cursor be repositioned.
export function aimYaw(event, dx) {
  if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return 0;
  return dx * (event.pointerType === 'touch' ? 0.006 : 0.005);
}

// Unlocked cursors use viewport coordinates. Pointer lock freezes these and
// instead provides relative motion, including beyond the edge of the display.
export class MouseLook {
  reset() {
    this.x = this.y = null;
  }

  move(event, locked) {
    const dx = locked ? event.movementX : event.clientX - (this.x ?? event.clientX);
    const dy = locked ? event.movementY : event.clientY - (this.y ?? event.clientY);
    this.x = event.clientX;
    this.y = event.clientY;
    if (event.buttons || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    return { yaw: aimYaw(event, dx), pitch: dy * 0.0035 };
  }
}

export class Orbit {
  constructor() {
    this.reset();
    this.radius = null;
    this.pitch = null;
  }

  reset() {
    this.tilt = 0;
    this.distanceScale = 1;
  }

  turn(pitch) {
    this.tilt = clamp(this.tilt + pitch, -0.25, 0.85);
  }

  wheel(delta, mode) {
    // Match trackpad pixels, wheel lines and page-scrolling mice. A log scale
    // gives the same relative change at the putter and above the green.
    const pixels = delta * (mode === 1 ? 32 : mode === 2 ? 300 : 1);
    this.distanceScale = clamp(this.distanceScale * Math.exp(clamp(pixels, -600, 600) * 0.0016), 0.55, 2.45);
  }

  // Smooth the radius and elevation, not the XYZ position. A fast 180° turn
  // then keeps the ball in frame and the view in line with the putter.
  frame(back, height, dt, snap) {
    const pitch = clamp(Math.atan2(height, back) + this.tilt, 0.2, 1.32);
    this.pitch =
      snap || this.pitch == null ? pitch : this.pitch + (pitch - this.pitch) * (1 - Math.exp(-22 * dt));
    const goal = Math.hypot(back, height) * this.distanceScale;
    this.radius =
      snap || this.radius == null ? goal : this.radius + (goal - this.radius) * (1 - Math.exp(-14 * dt));
    const radius = this.radius;
    const distance = radius * Math.cos(this.pitch);
    const lift = radius * Math.sin(this.pitch);
    // Reserve the bottom of the screen for the HUD. The back edge of the
    // putter is 1.84 units behind the ball at full travel. At very close
    // range shorten only the animation, never the swing's power or timing.
    const reach = Math.atan2(1.84 * lift, radius * radius - 1.84 * distance);
    const framing = clamp(0.25 - reach, -0.09, Math.min(0.14, this.pitch * 0.47));
    const clearance = (radius * Math.sin(0.34)) / Math.sin(this.pitch + 0.34);
    this.clubTravel = clamp(clearance - 1, 0.25, 0.84);
    return { distance, lift, lead: lift * framing, rise: distance * framing };
  }
}

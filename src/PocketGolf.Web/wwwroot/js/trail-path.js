// Sample arc length, not frames. Marks stay in world space even while the
// camera turns, a ball jumps or its owner waits for the next turn.
export const spacing = 0.21;
export const trailLimit = 128;
export const rollingSpeed = 0.45;

export class TrailPath {
  constructor(id) {
    this.followsFlight = id === 'cosmic';
    this.lifetime = id === 'ember' ? 1150 : id === 'cosmic' ? 960 : id === 'classic' ? 310 : 760;
    this.points = [];
    this.pool = [];
    this.clear();
  }
  clear() {
    while (this.points.length) this.pool.push(this.points.pop());
    this.rolling = false;
    this.index = 0;
  }
  mark(x, y, z, time, floor, slope, grounded, dx, dz, link) {
    const points = this.points;
    const p = points.length === trailLimit ? points.shift() : this.pool.pop() || {};
    p.x = x;
    p.y = y;
    p.z = z;
    p.time = time;
    p.floor = floor;
    p.slope = slope;
    p.grounded = grounded;
    p.dx = dx;
    p.dz = dz;
    p.index = this.index++;
    p.link = link;
    points.push(p);
  }
  sample(pos, speed, now, floor = pos.y, slope = 0, grounded = true) {
    const { points, lifetime } = this;
    const { x, y, z } = pos;
    while (points.length && now - points[0].time >= lifetime) this.pool.push(points.shift());
    if (speed < rollingSpeed) {
      this.rolling = false;
    } else {
      const step = this.rolling ? Math.hypot(x - this.x, z - this.z) : 0;
      if (step > 3.4 || (this.rolling && (now - this.time > 220 || now < this.time))) this.clear();
      if (!this.rolling || (grounded !== this.grounded && !this.followsFlight) || !points.length) {
        this.mark(x, y, z, now, floor, slope, grounded, 0, -1, false);
        this.next = spacing;
      } else if (step > 0) {
        const dx = (x - this.x) / step,
          dz = (z - this.z) / step;
        const last = points.at(-1);
        if (!last.link) {
          last.dx = dx;
          last.dz = dz;
        }
        for (; this.next <= step; this.next += spacing) {
          const u = this.next / step;
          this.mark(
            this.x + dx * this.next,
            this.y + (y - this.y) * u,
            this.z + dz * this.next,
            this.time + (now - this.time) * u,
            this.floor + (floor - this.floor) * u,
            this.slope + (slope - this.slope) * u,
            grounded,
            dx,
            dz,
            true,
          );
        }
        this.next -= step;
      }
      this.x = x;
      this.y = y;
      this.z = z;
      this.floor = floor;
      this.slope = slope;
      this.grounded = grounded;
      this.time = now;
      this.rolling = true;
    }
    for (const p of points) {
      p.age = (now - p.time) * 0.001;
      p.fade = 1 - (now - p.time) / lifetime;
    }
  }
}

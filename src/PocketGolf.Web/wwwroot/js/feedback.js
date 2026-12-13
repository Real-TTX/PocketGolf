import * as T from '../lib/three/three.module.js';

// All cosmetics run on the rendered motion. Physics, scoring and turn changes stay with the host.
export class Feedback {
  constructor(scene) {
    this.scene = scene;
    this.trails = new Map();
    this.particles = [];
    this.dummy = new T.Object3D();
    this.spray = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 112);
    this.spray.frustumCulled = false;
    this.spray.count = 0;
    scene.add(this.spray);
  }
  burst(position, kind, amount) {
    const score = kind === 'cup';
    const palette = score
      ? ['#ffcc42', '#75ecdd', '#ff7862', '#fff9c9', '#cbff5f']
      : kind === 'launch'
        ? ['#fff6b8', '#d7fe86', '#fbffff']
        : ['#fff4c8', '#e9d596', '#f6fcf1'];
    const n = score ? 72 : Math.round(4 + amount * 8);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        speed = (score ? 3.4 : 2.9) * (0.4 + Math.random() * 0.6);
      this.particles.push({
        x: position.x,
        y: position.y + (score ? 0.18 : 0.12),
        z: position.z,
        vx: Math.sin(a) * speed,
        vy: score ? 4 + Math.random() * 5 : 1 + Math.random() * 2.2,
        vz: Math.cos(a) * speed,
        tint: new T.Color(palette[i % palette.length]),
        life: score ? 1.1 + Math.random() * 0.68 : 0.18 + Math.random() * 0.19,
        age: 0,
        spin: a,
        score,
      });
    }
    if (this.particles.length > 112) this.particles.splice(0, this.particles.length - 112);
  }
  tick(dt) {
    let count = 0;
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      this.particles[count] = p;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      p.z += dt * p.vz;
      p.vy -= dt * (p.score ? 10 : 14);
      const size = Math.min(1, 4 * (1 - p.age / p.life)) * (p.score ? 0.105 : 0.043);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.set(size, size * (p.score ? 1.65 : 1), size * (p.score ? 0.18 : 1));
      this.dummy.rotation.set(p.age * 6 + p.spin, p.age * 4, p.spin + p.age * 8);
      this.dummy.updateMatrix();
      this.spray.setMatrixAt(count, this.dummy.matrix);
      this.spray.setColorAt(count++, p.tint);
    }
    this.particles.length = this.spray.count = count;
    if (count) {
      this.spray.instanceMatrix.needsUpdate = true;
      this.spray.instanceColor.needsUpdate = true;
    }
  }
  trail(id, pos, speed, color, now, boost) {
    let ribbon = this.trails.get(id);
    if (!ribbon) {
      if (speed < 4) return;
      const geo = new T.BufferGeometry(),
        indices = [];
      for (let i = 0; i < 17; i++) {
        const j = i * 2;
        indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
      }
      geo.setIndex(indices);
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(18 * 6), 3));
      const mat = new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.46,
        side: T.DoubleSide,
        depthWrite: false,
        forceSinglePass: true,
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      ribbon = { mesh, points: [] };
      this.trails.set(id, ribbon);
    }
    const { mesh, points } = ribbon;
    const prev = points[0];
    if (prev && pos.distanceToSquared(prev) > 12) points.length = 0;
    if (speed > 3.7 && (!prev || now - prev.time > 9)) {
      const pt = pos.clone();
      pt.time = now;
      points.unshift(pt);
    }
    if (points.length > 18) points.pop();
    const life = boost ? 255 : 171;
    while (points.length && now - points.at(-1).time > life) points.pop();
    mesh.visible = points.length > 1;
    if (!mesh.visible) return;
    const attr = mesh.geometry.attributes.position;
    mesh.material.color.set(color);
    mesh.material.opacity = boost ? 0.72 : 0.46;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)];
      const dx = a.x - b.x,
        dz = a.z - b.z;
      const width =
        ((boost ? 0.18 : 0.11) * Math.pow(1 - (now - pt.time) / life, 1.3)) /
        Math.max(0.001, Math.hypot(dx, dz));
      attr.setXYZ(2 * i, pt.x - dz * width, pt.y + 0.29, pt.z + dx * width);
      attr.setXYZ(2 * i + 1, pt.x + dz * width, pt.y + 0.29, pt.z - dx * width);
    }
    attr.needsUpdate = true;
    mesh.geometry.setDrawRange(0, 6 * (points.length - 1));
  }
  remove(id) {
    const ribbon = this.trails.get(id);
    if (!ribbon) return;
    this.scene.remove(ribbon.mesh);
    ribbon.mesh.material.dispose();
    ribbon.mesh.geometry.dispose();
    this.trails.delete(id);
  }
  clear() {
    for (const id of this.trails.keys()) this.remove(id);
    this.particles.length = this.spray.count = 0;
  }
  dispose() {
    this.clear();
    this.spray.geometry.dispose();
    this.spray.material.dispose();
    this.spray.dispose();
  }
}

import * as T from '../lib/three/three.module.js';

export const renderLag = 0.055;

// Impact records persist until the next hit. Both golfers report a ball collision;
// turn the pair into one event at the point where their shells touch.
export function contacts(prior, snapshot) {
  const hits = [];
  if (
    prior?.phase !== 'playing' ||
    prior.code !== snapshot.code ||
    prior.holeIndex !== snapshot.holeIndex ||
    snapshot.revision <= prior.revision ||
    snapshot.trackTime - prior.trackTime > 0.4
  )
    return hits;
  for (const p of snapshot.players) {
    const hit = p.impact;
    if (!hit) continue;
    const old = prior.players.find((other) => other.id === p.id);
    if (!old || old.skin !== p.skin || old.holed || hit.seq <= (old.impact?.seq ?? 0)) continue;
    const mate =
      hit.kind === 'ball' &&
      hits.find(
        (h) =>
          h.kind === 'ball' &&
          !h.second &&
          h.time === hit.time &&
          Math.hypot(hit.x - h.x, hit.y - h.y, hit.z - h.z) < 0.68,
      );
    if (mate) {
      mate.second = p;
      mate.x = (mate.x + hit.x) / 2;
      mate.y = (mate.y + hit.y) / 2;
      mate.z = (mate.z + hit.z) / 2;
      mate.strength = Math.max(mate.strength, hit.strength);
    } else {
      const delay = Math.max(0, renderLag - (snapshot.trackTime - (hit.time ?? snapshot.trackTime)));
      hits.push({ ...hit, first: p, delay });
    }
  }
  return hits;
}

const colors = {
  rim: ['#ffda78', '#fffcd5', '#ffc569'],
  ball: ['#fffeee', '#99f7ff', '#fffcb6'],
  rail: ['#ffcd72', '#fff1c4', '#ffad4d'],
  launch: ['#c5fbff', '#ebfff9', '#ecff96'],
  land: ['#edeac2', '#b5db88', '#fffadb'],
};
const up = new T.Vector3(0, 1, 0);

// All cosmetics run on the rendered motion. Physics, scoring and turn changes stay with the host.
export class Feedback {
  constructor(scene) {
    this.scene = scene;
    this.trails = new Map();
    this.particles = [];
    this.flashes = [];
    this.dummy = new T.Object3D();
    this.direction = new T.Vector3();
    this.spray = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 112);
    this.spray.frustumCulled = false;
    // Compile the colored variant before the first shot.
    this.spray.setColorAt(0, new T.Color());
    this.spray.count = 0;
    scene.add(this.spray);
  }
  // A short arc follows just the part of the lip that the ball touched.
  rim(cup, point, strength, delay) {
    const angle = Math.atan2(point.z - cup.z, point.x - cup.x);
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const x = cup.x + dx * cup.radius,
      z = cup.z + dz * cup.radius;
    this.contact({
      kind: 'rim',
      x,
      y: cup.y + (z - cup.z) * cup.slope,
      z,
      strength,
      delay,
      first: { vx: dx, vz: dz },
    });
    let flash = this.flashes.find((f) => !f.busy);
    if (!flash) {
      const arc = new T.RingGeometry(1, 1.068, 40, 1, -1.05, 2.1);
      const pos = arc.attributes.position;
      const tint = [];
      for (let i = 0; i < pos.count; i++) {
        const theta = Math.atan2(pos.getY(i), pos.getX(i));
        tint.push(1, 0.83, 0.34, Math.max(0, Math.cos((theta * Math.PI) / 2.1)));
      }
      arc.setAttribute('color', new T.Float32BufferAttribute(tint, 4));
      const mesh = new T.Mesh(
        arc.rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
      );
      this.scene.add(mesh);
      flash = { mesh };
      this.flashes.push(flash);
    }
    const { mesh } = flash;
    mesh.visible = false;
    mesh.position.set(cup.x, cup.y + 0.036, cup.z);
    mesh.rotation.set(-Math.atan(cup.slope), -angle, 0);
    Object.assign(flash, { busy: true, age: -delay, radius: cup.radius, strength });
  }
  contact(hit) {
    const { kind, strength: power, first } = hit;
    const palette = colors[kind];
    if (!palette || power < 0.08) return;
    const ball = kind === 'ball',
      land = kind === 'land',
      launch = kind === 'launch';
    const count = Math.round((ball ? 5 : 2) + power * (land ? 13 : 8));
    const heading = Math.atan2(first.vx, first.vz) + (launch ? Math.PI : 0);
    for (let i = 0; i < count; i++) {
      // Radial clicks for ball hits, a shallow grass puff on landing, outgoing
      // chips at the rail and a short fan left behind at the lip of a jump.
      const arc = (i + 0.5) / count - 0.5;
      const angle = heading + arc * (ball || land ? 2 * Math.PI : launch ? 1.65 : 2.85);
      const speed = (0.65 + Math.random() * 0.35) * (1.3 + power * (ball ? 6 : 3.2));
      const vy = land
        ? 0.65 + Math.random()
        : ball
          ? Math.sin(i * 2.4) * speed * 0.72
          : 1 + Math.random() * 1.7;
      this.particles.push({
        x: hit.x,
        y: hit.y + (ball || kind === 'rail' ? 0.31 : 0.05),
        z: hit.z,
        vx: Math.sin(angle) * speed,
        vy,
        vz: Math.cos(angle) * speed,
        tint: new T.Color(palette[i % palette.length]),
        life: (ball ? 0.115 : land ? 0.225 : 0.17) + Math.random() * 0.06,
        age: -hit.delay,
        length: (ball ? 0.28 : land ? 0.055 : 0.18) * (0.4 + power),
      });
    }
    if (this.particles.length > 112) this.particles.splice(0, this.particles.length - 112);
  }
  burst(position, kind, amount) {
    const score = kind === 'cup';
    const palette = score
      ? ['#ffcc42', '#75ecdd', '#ff7862', '#fff9c9', '#cbff5f']
      : kind === 'launch'
        ? ['#fff6b8', '#d7fe86', '#fbffff']
        : ['#fff4c8', '#e9d596', '#f6fcf1'];
    const n = score ? 46 : Math.round(4 + amount * 8);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996,
        speed = (score ? 3.4 : 2.9) * (0.4 + Math.random() * 0.6);
      // Launch around the rim, leaving the ball visible as it settles.
      const radius = score ? position.radius : 0;
      this.particles.push({
        x: position.x + Math.sin(a) * radius,
        y: position.y + (score ? 0.11 : 0.12),
        z: position.z + Math.cos(a) * radius,
        vx: Math.sin(a) * speed,
        vy: score ? 2.7 + Math.random() * 3.8 : 1 + Math.random() * 2.2,
        vz: Math.cos(a) * speed,
        tint: new T.Color(palette[i % palette.length]),
        life: score ? 0.72 + Math.random() * 0.58 : 0.18 + Math.random() * 0.19,
        age: 0,
        spin: a,
        score,
      });
    }
    if (this.particles.length > 112) this.particles.splice(0, this.particles.length - 112);
  }
  tick(dt) {
    for (const f of this.flashes) {
      if (!f.busy) continue;
      f.age += dt;
      const t = f.age / 0.26;
      f.busy = t < 1;
      f.mesh.visible = t >= 0 && f.busy;
      if (!f.mesh.visible) continue;
      f.mesh.scale.setScalar(f.radius + 0.025 + t * (0.22 + f.strength * 0.21));
      f.mesh.material.opacity = (1 - t) ** 2;
    }
    let count = 0,
      visible = 0;
    for (const p of this.particles) {
      const step = p.age < 0 ? Math.max(0, dt + p.age) : dt;
      p.age += dt;
      if (p.age >= p.life) continue;
      this.particles[count] = p;
      count++;
      if (p.age < 0) continue;
      p.x += step * p.vx;
      p.y += step * p.vy;
      p.z += step * p.vz;
      p.vy -= step * (p.score ? 10 : 14);
      const size = Math.min(1, 4 * (1 - p.age / p.life)) * (p.score ? 0.066 : 0.043);
      this.dummy.position.set(p.x, p.y, p.z);
      if (p.length) {
        this.dummy.scale.set(size * 0.72, p.length * (1 - p.age / p.life), size * 0.72);
        this.dummy.quaternion.setFromUnitVectors(up, this.direction.set(p.vx, p.vy, p.vz).normalize());
      } else {
        this.dummy.scale.set(size, size * (p.score ? 1.65 : 1), size * (p.score ? 0.18 : 1));
        this.dummy.rotation.set(p.age * 6 + p.spin, p.age * 4, p.spin + p.age * 8);
      }
      this.dummy.updateMatrix();
      this.spray.setMatrixAt(visible, this.dummy.matrix);
      this.spray.setColorAt(visible++, p.tint);
    }
    this.particles.length = count;
    this.spray.count = visible;
    if (visible) {
      this.spray.instanceMatrix.needsUpdate = true;
      this.spray.instanceColor.needsUpdate = true;
    }
  }
  trail(id, pos, speed, style, now) {
    const boost = !!(style.effect || style.trail);
    const cosmic = style.effect === 'stars';
    let ribbon = this.trails.get(id);
    if (!ribbon) {
      if (speed < 4) return;
      const geo = new T.BufferGeometry(),
        indices = [];
      // Fade the edges into the green. A split spectrum runs down the
      // planetary wake, using the same single strip as an ordinary trail.
      const tint = style.trail || style.color;
      const bands = cosmic
        ? [
            [-1, '#623bff', 0],
            [-0.62, '#875bfc', 0.62],
            [-0.37, '#ff78cf', 0.96],
            [-0.19, '#6434bc', 0.84],
            [0, '#fff0d4', 1],
            [0.2, '#4CE5FF', 1],
            [0.6, '#3376ea', 0.68],
            [1, '#212be0', 0],
          ]
        : [
            [-1, tint, 0],
            [-0.55, tint, 0.76],
            [0, boost ? '#fff7de' : tint, 1],
            [0.55, tint, 0.76],
            [1, tint, 0],
          ];
      const n = bands.length;
      const rgba = new T.BufferAttribute(new Float32Array(18 * n * 4), 4);
      const color = new T.Color();
      for (let i = 0; i < 18 * n; i++) {
        color.set(bands[i % n][1]);
        rgba.setXYZ(i, color.r, color.g, color.b);
        if (i < n || !(i % n)) continue;
        indices.push(i - n - 1, i - n, i - 1, i - 1, i - n, i);
      }
      geo.setIndex(indices);
      geo.setAttribute('color', rgba.setUsage(T.DynamicDrawUsage));
      geo.setAttribute(
        'position',
        new T.BufferAttribute(new Float32Array(18 * n * 3), 3).setUsage(T.DynamicDrawUsage),
      );
      const mat = new T.MeshBasicMaterial({
        transparent: true,
        vertexColors: true,
        opacity: cosmic ? 0.94 : boost ? 0.79 : 0.46,
        side: T.DoubleSide,
        depthWrite: false,
        forceSinglePass: true,
      });
      const mesh = new T.Mesh(geo, mat);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      ribbon = { mesh, points: [], bands };
      this.trails.set(id, ribbon);
    }
    const { mesh, points, bands } = ribbon;
    const prev = points[0];
    // Let the old trail fade, but never join it across a gap over the cup.
    if (prev && (pos.distanceToSquared(prev) > 12 || (ribbon.paused && speed > 3.7))) points.length = 0;
    ribbon.paused = speed <= 3.7;
    if (speed > 3.7 && (!prev || now - prev.time > 9)) {
      const pt = points.length === 18 ? points.pop().copy(pos) : pos.clone();
      pt.time = now;
      points.unshift(pt);
    }
    const life = boost ? 255 : 171;
    while (points.length && now - points.at(-1).time > life) points.pop();
    mesh.visible = points.length > 1;
    if (!mesh.visible) return;
    const attr = mesh.geometry.attributes.position;
    const rgba = mesh.geometry.attributes.color;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i],
        a = points[Math.max(0, i - 1)],
        b = points[Math.min(points.length - 1, i + 1)];
      const dx = a.x - b.x,
        dz = a.z - b.z;
      const fade = 1 - (now - pt.time) / life;
      const width = ((cosmic ? 0.37 : boost ? 0.22 : 0.13) * fade) / Math.max(0.001, Math.hypot(dx, dz));
      for (let k = 0; k < bands.length; k++) {
        const offset = width * bands[k][0];
        const index = i * bands.length + k;
        attr.setXYZ(index, pt.x + dz * offset, pt.y + 0.29, pt.z - dx * offset);
        rgba.setW(index, fade * bands[k][2]);
      }
    }
    attr.needsUpdate = rgba.needsUpdate = true;
    mesh.geometry.setDrawRange(0, 6 * (points.length - 1) * (bands.length - 1));
    return points;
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
    for (const f of this.flashes) f.busy = f.mesh.visible = false;
    for (const id of this.trails.keys()) this.remove(id);
    this.particles.length = this.spray.count = 0;
  }
  dispose() {
    this.clear();
    for (const { mesh } of this.flashes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.spray.geometry.dispose();
    this.spray.material.dispose();
    this.spray.dispose();
  }
}

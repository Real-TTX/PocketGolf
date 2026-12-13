import * as T from '../lib/three/three.module.js';
import { sample } from './track.js';
import { bridgeAngle } from './shortcuts.js';

const clamp = T.MathUtils.clamp;
const tau = Math.PI * 2;

// Follow the surface immediately under the ball. A shot can also be taken on the deck or bridge.
export function surface(h, x, z, height, time) {
  const section = sample(h.track, z);
  let y = section.y;
  for (const ramp of h.ramps || []) {
    if (Math.abs(x - ramp.x) <= ramp.width / 2 && Math.abs(z - ramp.z) <= ramp.depth / 2) {
      y += ramp.height * (0.5 - (z - ramp.z) / ramp.depth);
    }
  }
  const route = h.shortcut;
  if (route && z >= route.farZ && z <= route.nearZ && Math.abs(x - route.x) <= route.width / 2) {
    const u = (route.nearZ - z) / (route.nearZ - route.farZ);
    if (
      (route.kind === 'ship' || route.kind === 'bow') &&
      height >= route.y - 0.12 &&
      Math.abs(x - route.x) <= route.width * 0.5 * (1 - 0.76 * clamp((u - 0.68) / 0.32, 0, 1))
    ) {
      y = route.y + (route.kind === 'bow' ? 1.8 * clamp((route.farZ + 3.4 - z) / 3.4, 0, 1) : 0);
    }
    if (route.kind === 'drawbridge' && height >= route.y - 0.12) {
      const angle = bridgeAngle(route, time);
      if (z <= route.farZ + (route.nearZ - route.farZ) * Math.cos(angle))
        y = route.y + (z - route.farZ) * Math.tan(angle);
    }
  }
  return y;
}

function club() {
  const model = new T.Group();
  const graphite = new T.MeshStandardMaterial({ color: '#243644', roughness: 0.31, metalness: 0.27 });
  const chrome = new T.MeshStandardMaterial({ color: '#d2e3ec', roughness: 0.21, metalness: 0.38 });
  const stripe = new T.MeshStandardMaterial({ color: '#c6fb58', roughness: 0.35, emissive: '#446500' });
  function part(geometry, material, x, y, z) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    model.add(m);
    return m;
  }
  function bar(material, x, y, z, w, h, d) {
    return part(new T.BoxGeometry(w, h, d), material, x, y, z);
  }
  const outline = new T.Shape();
  outline.moveTo(-0.52, -0.12);
  outline.lineTo(0.52, -0.12);
  outline.quadraticCurveTo(0.59, -0.12, 0.54, 0.04);
  outline.lineTo(0.42, 0.2);
  outline.quadraticCurveTo(0, 0.35, -0.42, 0.2);
  outline.lineTo(-0.54, 0.04);
  outline.quadraticCurveTo(-0.59, -0.12, -0.52, -0.12);
  const blade = new T.ExtrudeGeometry(outline, {
    depth: 0.15,
    bevelSegments: 3,
    bevelThickness: 0.038,
    bevelSize: 0.034,
    curveSegments: 6,
  });
  blade.rotateX(Math.PI / 2);
  part(blade, graphite, 0, 0.285, 0);
  bar(chrome, 0, 0.205, -0.13, 1.04, 0.18, 0.065);
  bar(stripe, 0, 0.329, 0.065, 0.037, 0.008, 0.36);
  for (const sign of [-1, 1]) {
    const inset = bar(chrome, sign * 0.388, 0.327, 0.055, 0.15, 0.018, 0.23);
    inset.rotation.y = -sign * 0.19;
    const weight = part(new T.CylinderGeometry(0.047, 0.047, 0.015, 16), graphite, sign * 0.39, 0.344, 0.051);
    weight.receiveShadow = true;
    bar(stripe, sign * 0.17, 0.326, 0.047, 0.012, 0.007, 0.21);
  }
  const axis = new T.Vector3(0.83, 0.58, 0.12).normalize();
  const start = new T.Vector3(0.474, 0.26, 0.014);
  function shaft(from, to, r1, r2, material) {
    const center = start.clone().addScaledVector(axis, (from + to) / 2);
    const m = part(new T.CylinderGeometry(r2, r1, to - from, 16), material, center.x, center.y, center.z);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis);
  }
  shaft(0, 0.19, 0.085, 0.064, chrome);
  shaft(0.19, 0.26, 0.07, 0.07, stripe);
  shaft(0.26, 2.77, 0.048, 0.036, chrome);
  shaft(2.77, 3.8, 0.07, 0.085, graphite);
  shaft(2.78, 2.84, 0.075, 0.075, stripe);
  shaft(3.78, 3.82, 0.086, 0.086, chrome);
  return model;
}

export class Putter {
  constructor(scene) {
    this.root = new T.Group();
    this.head = club();
    this.root.add(this.head);
    this.guide = new T.Group();
    this.ring = new T.Mesh(
      new T.RingGeometry(0.467, 0.494, 64),
      new T.MeshBasicMaterial({
        color: '#fffde5',
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    );
    this.arc = new T.Mesh(
      new T.RingGeometry(0.5, 0.562, 96, 1, 0, tau),
      new T.MeshBasicMaterial({ color: '#daff57', side: T.DoubleSide }),
    );
    this.dashes = new T.InstancedMesh(
      new T.CapsuleGeometry(0.033, 0.098, 3, 7).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#fffeed', transparent: true, opacity: 0.93, depthWrite: false }),
      24,
    );
    this.dashes.frustumCulled = false;
    const arrow = new T.Shape();
    arrow.moveTo(0, -0.32);
    arrow.lineTo(0.21, 0.14);
    arrow.lineTo(0, 0.028);
    arrow.lineTo(-0.21, 0.14);
    arrow.closePath();
    this.tip = new T.Mesh(
      new T.ShapeGeometry(arrow).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#fffbd1', side: T.DoubleSide }),
    );
    this.guide.add(this.ring, this.arc, this.dashes, this.tip);
    scene.add(this.root, this.guide);
    this.marker = new T.Object3D();
    this.reset();
  }
  reset() {
    this.released = null;
    this.pull = 0;
    this.root.visible = this.guide.visible = false;
  }
  strike(now) {
    if (!this.root.visible) return;
    this.released = now;
    this.back = this.head.position.z;
  }
  update(view, own, dt, now, time) {
    const swing = this.released != null && now - this.released < 240;
    this.guide.visible = !!(own?.root.visible && view.enabled && !swing);
    this.root.visible = !view.overhead && !!own && (swing || this.guide.visible);
    if (swing) {
      const t = clamp((now - this.released) / 240, 0, 1);
      this.head.position.z = T.MathUtils.lerp(this.back, -0.9, 1 - Math.pow(1 - t, 5));
      this.head.position.y = 0.48 * t * t;
      this.head.rotation.x = -0.37 * t;
      this.head.scale.setScalar(0.85 * (1 - T.MathUtils.smoothstep(t, 0.53, 1)));
      return;
    }
    if (!this.guide.visible) return;
    const pos = own.root.position,
      dx = Math.cos(view.angle),
      dz = Math.sin(view.angle);
    const yaw = -Math.PI / 2 - view.angle;
    this.root.position.copy(pos);
    this.root.rotation.y = yaw;
    const power = view.charge || 0;
    this.pull = T.MathUtils.lerp(this.pull, power, 1 - Math.exp(-22 * dt));
    const offset = 0.72 + this.pull * 0.84;
    this.head.position.z = offset;
    this.head.position.y =
      0.12 * this.pull * this.pull +
      Math.max(0, surface(view.h, pos.x - dx * offset, pos.z - dz * offset, pos.y, time) - pos.y);
    this.head.rotation.x = 0.21 * this.pull;
    this.head.scale.setScalar(0.85);
    const slope =
      (surface(view.h, pos.x, pos.z + 0.035, pos.y, time) -
        surface(view.h, pos.x, pos.z - 0.035, pos.y, time)) /
      0.07;
    for (const disc of [this.ring, this.arc]) {
      disc.position.copy(pos);
      disc.position.y += 0.055;
      disc.rotation.x = -Math.PI / 2 - Math.atan(slope);
      disc.scale.y = Math.sqrt(1 + slope * slope);
    }
    this.arc.geometry.setDrawRange(0, Math.floor(power * 96) * 6);
    this.arc.material.color.set(power > 0.88 ? '#ffbf57' : '#dafa5d');
    const step = view.overhead ? 0.56 : 0.39,
      range = 3.23 + power * 5.4;
    let lastY = pos.y,
      count = 0;
    // End the guide at the first lip or side rail. It shows the aim, not a perfect shot prediction.
    for (let d = 0.78; d < range; d += step) {
      const x = pos.x + d * dx,
        z = pos.z + d * dz;
      const s = sample(view.h.track, z);
      if (Math.abs(x - s.x) > s.half - 0.27 || Math.abs(z) > view.h.length / 2 - 0.28) break;
      const y = surface(view.h, x, z, lastY, time);
      if (Math.abs(y - lastY) > 0.68) break;
      const a = Math.atan2(y - lastY, d === 0.78 ? d : step);
      this.marker.position.set(x, y + 0.086, z);
      this.marker.rotation.set(a, yaw, 0, 'YXZ');
      this.marker.scale.setScalar(view.overhead ? 1.8 : 1);
      this.marker.updateMatrix();
      this.dashes.setMatrixAt(count++, this.marker.matrix);
      lastY = y;
    }
    this.dashes.count = Math.max(0, count - 1);
    this.dashes.instanceMatrix.needsUpdate = true;
    this.tip.visible = count > 0;
    this.tip.position.copy(this.marker.position);
    this.tip.rotation.copy(this.marker.rotation);
    this.tip.scale.copy(this.marker.scale);
    this.tip.material.color.set(power ? '#e3ff69' : '#fffde5');
  }
  dispose() {
    this.dashes.dispose();
    for (const g of [this.root, this.guide])
      g.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
  }
}

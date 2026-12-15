import * as T from '../lib/three/three.module.js';
import { sample } from './track.js';
import { blocked, firstContact } from './aim.js';
import { bridgeAngle } from './shortcuts.js';
import { PutterSweep } from './putter-sweep.js';
import { infernoAura } from './putter-fire.js';
import { natureAura } from './putter-nature.js';
import { energyAura } from './putter-energy.js';
import { makeImpact } from './putter-impact.js';
import { ballRadius } from './cup.js';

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

export const clubs = {
  classic: { label: 'Profi', base: '#243644', shaft: '#d2e3ec', trim: '#c6fb58' },
  tidal: { label: 'Wellenreiter', base: '#155e82', shaft: '#aaeafa', trim: '#22ffca' },
  inferno: { label: 'Inferno', base: '#6f1924', shaft: '#f67a3a', trim: '#ffe869' },
  glacier: { label: 'Gletscher', base: '#3268cc', shaft: '#b8c5ff', trim: '#9fffff' },
  blossom: { label: 'Kirschblüte', base: '#cc427a', shaft: '#ffcb9d', trim: '#ffdfed' },
  volt: { label: 'Hochvolt', base: '#382448', shaft: '#83ab28', trim: '#d1ff38' },
  eclipse: { label: 'Eklipse', base: '#21153b', shaft: '#b169ed', trim: '#ff92fc' },
};

function bladeShape(id) {
  const shape = new T.Shape();
  shape.moveTo(-0.52, -0.12);
  shape.lineTo(0.52, -0.12);
  shape.quadraticCurveTo(0.59, -0.12, 0.54, 0.04);
  switch (id) {
    case 'tidal':
      shape.bezierCurveTo(0.53, 0.42, 0.23, 0.07, 0, 0.26);
      shape.bezierCurveTo(-0.19, 0.44, -0.54, 0.3, -0.54, 0.04);
      break;
    case 'inferno':
      for (const [x, z] of [
        [0.4, 0.35],
        [0.21, 0.12],
        [0, 0.46],
        [-0.21, 0.12],
        [-0.4, 0.35],
        [-0.54, 0.04],
      ])
        shape.lineTo(x, z);
      break;
    case 'glacier':
      shape.lineTo(0.3, 0.29);
      shape.lineTo(0, 0.4);
      shape.lineTo(-0.3, 0.29);
      shape.lineTo(-0.54, 0.04);
      break;
    case 'blossom':
      shape.bezierCurveTo(0.53, 0.28, 0.29, 0.35, 0.18, 0.21);
      shape.bezierCurveTo(0.14, 0.47, -0.14, 0.47, -0.18, 0.21);
      shape.bezierCurveTo(-0.29, 0.35, -0.53, 0.28, -0.54, 0.04);
      break;
    case 'volt':
      for (const [x, z] of [
        [0.47, 0.4],
        [0.3, 0.4],
        [0.25, 0.15],
        [0, 0.27],
        [-0.25, 0.15],
        [-0.3, 0.4],
        [-0.47, 0.4],
        [-0.54, 0.04],
      ])
        shape.lineTo(x, z);
      break;
    case 'eclipse':
      shape.bezierCurveTo(0.47, 0.56, -0.47, 0.56, -0.54, 0.04);
      break;
    default:
      shape.lineTo(0.42, 0.2);
      shape.quadraticCurveTo(0, 0.35, -0.42, 0.2);
      shape.lineTo(-0.54, 0.04);
  }
  shape.quadraticCurveTo(-0.59, -0.12, -0.52, -0.12);
  return shape;
}

// Bake the rigid fittings once. Each finish costs three draw calls, regardless of detail.
function batchParts(parts, materials) {
  const result = new T.Group();
  for (const material of materials) {
    const positions = [],
      normals = [];
    for (const part of parts.children) {
      if (part.material !== material) continue;
      part.updateMatrix();
      const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
      geo.applyMatrix4(part.matrix);
      positions.push(...geo.attributes.position.array);
      normals.push(...geo.attributes.normal.array);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = true;
    result.add(mesh);
  }
  return result;
}

function club(id) {
  const finish = clubs[id];
  const model = new T.Group();
  const graphite = new T.MeshStandardMaterial({ color: finish.base, roughness: 0.31, metalness: 0.27 });
  const chrome = new T.MeshStandardMaterial({ color: finish.shaft, roughness: 0.21, metalness: 0.38 });
  const stripe = new T.MeshStandardMaterial({
    color: finish.trim,
    roughness: 0.35,
    emissive: finish.trim,
    emissiveIntensity: 0.36,
  });
  const materials = [graphite, chrome, stripe];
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
  const blade = new T.ExtrudeGeometry(bladeShape(id), {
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
    part(new T.CylinderGeometry(0.054, 0.054, 0.015, 16), graphite, sign * 0.39, 0.344, 0.051);
    if (id !== 'classic') {
      part(new T.CylinderGeometry(0.036, 0.036, 0.019, 6), stripe, sign * 0.39, 0.348, 0.051);
      bar(stripe, sign * 0.33, 0.21, -0.165, 0.21, 0.046, 0.01);
    }
    bar(stripe, sign * 0.17, 0.326, 0.047, 0.012, 0.007, 0.21);
  }
  if (id === 'eclipse') {
    part(new T.TorusGeometry(0.129, 0.021, 5, 28), stripe, 0, 0.343, 0.18).rotation.x = Math.PI / 2;
  } else if (id === 'volt' || id === 'inferno') {
    for (const sign of [-1, 1]) bar(stripe, 0.39 * sign, 0.33, 0.215, 0.061, 0.012, 0.2);
  } else if (id === 'blossom' || id === 'glacier') {
    part(new T.OctahedronGeometry(0.102), stripe, 0, 0.346, 0.19).scale.y = 0.51;
  }
  // Measure the blade and its inserts before adding the much longer shaft.
  const sweep = new PutterSweep(new T.Box3().setFromObject(model));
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
  if (id !== 'classic') {
    for (const from of [0.34, 0.44, 2.52, 2.62]) shaft(from, from + 0.048, 0.052, 0.052, stripe);
    for (let i = 0; i < 7; i++) shaft(2.94 + i * 0.11, 2.97 + i * 0.11, 0.084, 0.084, chrome);
  }
  const head = batchParts(model, materials);
  // Keep the club ahead of the camera's transparent rail depth pass. Draw
  // its nearest surface only, so the weights and shaft don't stack opacity.
  const depth = head.clone();
  const depthMaterial = new T.MeshBasicMaterial({ transparent: true, colorWrite: false });
  depth.renderOrder = -2;
  for (const mesh of depth.children) {
    mesh.material = depthMaterial;
    mesh.castShadow = false;
  }
  head.renderOrder = -1;
  depth.visible = false;
  head.add(depth);
  // When the blade is entirely inside a solid, leave a faint silhouette.
  const hint = new T.Mesh(
    blade,
    new T.MeshBasicMaterial({
      color: finish.trim,
      transparent: true,
      depthFunc: T.GreaterDepth,
      depthWrite: false,
    }),
  );
  hint.visible = false;
  head.add(hint);
  // Keep the decorative geometry out of both the wall test and its depth pass.
  const aura =
    id === 'classic'
      ? null
      : id === 'inferno'
        ? infernoAura()
        : id === 'volt' || id === 'eclipse'
          ? energyAura(id)
          : natureAura(id);
  if (aura) {
    aura.visible = false;
    head.add(aura);
  }
  return { model: head, sweep, depth, hint, materials, stripe, aura, burst: makeImpact(id) };
}

export class Putter {
  constructor(scene) {
    this.root = new T.Group();
    // The impact stays at the lie after the head follows through and disappears.
    this.impact = new T.Group();
    this.models = new Map();
    this.equip('classic');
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
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.93, depthWrite: false }),
      32,
    );
    this.dashes.frustumCulled = false;
    this.cream = new T.Color('#fffeed');
    this.dashes.setColorAt(0, this.cream);
    this.ice = new T.Color('#bdffff');
    this.amber = new T.Color('#ffca60');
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
    this.landing = new T.Mesh(
      new T.RingGeometry(0.39, 0.46, 56),
      new T.MeshBasicMaterial({
        color: '#b2ffff',
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.guide.add(this.ring, this.arc, this.dashes, this.tip, this.landing);
    scene.add(this.root, this.guide, this.impact);
    this.marker = new T.Object3D();
    this.reset();
  }
  equip(id) {
    if (!Object.hasOwn(clubs, id)) id = 'classic';
    if (id === this.finishId) return;
    if (this.head) {
      this.root.remove(this.head);
      this.impact.remove(this.burst);
      this.released = null;
    }
    this.finishId = id;
    if (!this.models.has(id)) this.models.set(id, club(id));
    this.club = this.models.get(id);
    this.head = this.club.model;
    this.root.add(this.head);
    this.burst = this.club.burst;
    this.burst.visible = false;
    this.impact.add(this.burst);
    if (this.club.aura) this.club.aura.visible = false;
    this.club.sweep.reset();
    this.setFade(0);
  }
  reset() {
    this.owner = null;
    this.released = null;
    this.pull = 0;
    this.burst.visible = false;
    if (this.club.aura) this.club.aura.visible = false;
    this.club.sweep.reset();
    this.setFade(0);
    this.root.visible = this.guide.visible = false;
  }
  setFade(fade) {
    const { materials, depth, hint } = this.club;
    depth.visible = fade > 0;
    hint.visible = fade > 0 && this.head.position.z > 0.6;
    hint.material.opacity = 0.18 * fade;
    if (this.club.aura) this.club.aura.material.opacity = 1 - 0.84 * fade;
    for (const material of materials) {
      if (material.transparent !== depth.visible) {
        material.transparent = depth.visible;
        material.needsUpdate = true;
      }
      material.opacity = 1 - 0.65 * fade;
    }
    this.fade = fade;
  }
  strike(now, strength = 1, swing = false) {
    if (!this.root.visible) return;
    this.released = now;
    this.strength = clamp(strength, 0, 1);
    this.releaseEnergy = Math.max(this.pull, this.strength);
    this.back = this.head.position.z;
    this.finish = 0.24 + this.strength * 0.89;
    this.duration = (swing ? 200 : 245) + 60 * (0.55 - this.strength);
    // Invert the quintic swing below to find the instant the face reaches
    // the ball. A short tap makes contact earlier than a full backswing.
    const face = ballRadius + 0.1625 * 0.85;
    const travel = (face + this.finish) / (Math.max(face, this.back) + this.finish);
    this.contactAt = now + this.duration * (1 - travel ** 0.2);
    this.impact.position.copy(this.root.position);
    this.impact.quaternion.copy(this.root.quaternion);
    this.impact.scale.copy(this.root.scale);
    this.pull = 0;
  }
  witness(now, player, pose) {
    // Anchor the stroke at the last lie even if contact is the first packet
    // we see. The ball itself is already moving in the incoming snapshot.
    this.equip(player.club);
    this.owner = player.id;
    this.root.position.set(player.x, player.y || 0, player.z);
    this.root.rotation.y = -Math.PI / 2 - pose.angle;
    this.root.visible = true;
    this.pull = pose.pull;
    this.head.position.z = 0.72 + 0.84 * pose.pull;
    this.strike(now, pose.strike);
  }
  // Preview only the free flight. Hazards, other balls and subsequent skips still
  // require judgement. The launch parameters come from the server's course card.
  flight(view, pos, dx, dz, yaw, power, time) {
    const h = view.h,
      gravity = h.track.gravity;
    const charge = power || 0.68;
    const speed = h.chip.speed * charge,
      lift = h.chip.lift * charge;
    const flight = (2 * lift) / gravity;
    const duration = (lift + Math.sqrt(lift * lift + 2 * gravity * Math.max(0, pos.y))) / gravity;
    const step = Math.max(0.31 / speed, duration / 22);
    const tilt = Math.atan2(lift, speed);
    this.head.rotation.x += tilt * 0.46;
    this.tip.visible = false;
    this.dashes.material.opacity = power ? 1 : 0.73;
    let count = 0;
    for (let i = 1; i <= 24; i++) {
      const t = step * i;
      const x = pos.x + t * speed * dx,
        z = pos.z + t * speed * dz;
      const y = pos.y + t * (lift - 0.5 * gravity * t);
      const section = sample(h.track, z);
      const outside = Math.abs(x - section.x) > section.half || Math.abs(z) > h.length / 2;
      if (outside && y < section.y + 0.354) break;
      if (!outside && blocked(h, x, y, z)) break;
      const ground = surface(h, x, z, y + 0.2, time);
      if (!outside && y <= ground && (t >= flight * 0.5 || ground > pos.y)) {
        if (i > 2) {
          const rise = surface(h, x, z + 0.04, ground, time) - surface(h, x, z - 0.04, ground, time);
          this.landing.position.set(x, ground + 0.06, z);
          this.landing.rotation.x = -Math.PI / 2 - Math.atan(rise / 0.08);
          this.landing.visible = true;
        }
        break;
      }
      if (t * speed < 0.4) continue;
      this.marker.position.set(x, y + 0.31, z);
      this.marker.rotation.set(Math.atan2(lift - gravity * t, speed), yaw, 0, 'YXZ');
      this.marker.scale.setScalar(view.overhead ? 1.7 : 1.04);
      this.marker.updateMatrix();
      this.dashes.setColorAt(count, this.ice);
      this.dashes.setMatrixAt(count++, this.marker.matrix);
    }
    this.dashes.count = count;
    if (count) this.dashes.instanceColor.needsUpdate = true;
    this.dashes.instanceMatrix.needsUpdate = true;
  }
  update(view, own, dt, now, time) {
    this.equip(own?.player?.club);
    if (this.owner !== own?.player?.id) {
      this.reset();
      this.owner = own?.player?.id;
    }
    const visible = this.root.visible;
    this.pose(view, own, dt, now, time);
    this.effects(now, view.reduced, view.overhead);
    if (!this.root.visible || !view.fades) {
      this.club.sweep.reset();
      if (this.fade) this.setFade(0);
      return;
    }
    const blocked = this.club.sweep.blocked(this.root, this.head, view.fades);
    const delta = blocked ? dt / 0.075 : -dt / 0.16;
    this.setFade(!visible || view.reduced ? Number(blocked) : clamp(this.fade + delta, 0, 1));
  }
  effects(now, reduced, overhead = false) {
    const elapsed = this.released == null ? -1 : now - this.contactAt;
    if (reduced || overhead || elapsed < 0) this.burst.visible = false;
    else this.burst.userData.animate(elapsed, this.strength);
    if (!this.root.visible) return;
    const energy =
      this.released == null
        ? this.pull
        : Math.max(this.pull, this.releaseEnergy * (1 - T.MathUtils.smoothstep(elapsed, 0, 132)));
    this.chargeEffects(now * 0.001, energy, reduced);
  }
  chargeEffects(seconds, energy, reduced) {
    this.club.stripe.emissiveIntensity = 0.36 + energy * 1.65;
    const aura = this.club.aura;
    if (!aura) return;
    aura.visible = true;
    aura.userData.animate(reduced ? 0 : seconds, energy);
  }
  // Show the same wind-up, discharge and recovery at a smaller scale on the rack.
  preview(seconds, reduced, demoTime) {
    const t = reduced ? 0 : demoTime % 3.6;
    const pull = T.MathUtils.smoothstep(t, 0.3, 1.76);
    const hit = T.MathUtils.smoothstep(t, 2.04, 2.22);
    const recovery = T.MathUtils.smoothstep(t, 2.25, 2.88);
    this.head.position.z = 0.115 * pull - 0.21 * hit + 0.095 * recovery;
    this.head.rotation.x = 0.11 * pull - 0.19 * hit + 0.08 * recovery;
    this.chargeEffects(seconds, reduced ? 0.35 : pull * (1 - T.MathUtils.smoothstep(t, 2.14, 2.43)), reduced);
    this.impact.position.copy(this.root.position);
    this.impact.position.y += 0.14;
    this.impact.quaternion.copy(this.root.quaternion);
    this.impact.scale.setScalar(0.55);
    this.burst.userData.animate((t - 2.14) * 1000, 1);
  }
  pose(view, own, dt, now, time) {
    const swing = this.released != null && now - this.released < this.duration;
    const smooth = this.root.visible && !view.reduced;
    const remote =
      own?.root.visible &&
      own.player?.id !== view.id &&
      own.player?.id === view.state?.activePlayerId &&
      !view.state?.putter?.strike &&
      view.state?.putter;
    this.guide.visible = !!(own?.root.visible && view.enabled && !swing);
    this.root.visible = !view.overhead && !!own && !!(swing || this.guide.visible || remote);
    if (swing) {
      const t = clamp((now - this.released) / this.duration, 0, 1);
      this.head.position.z = T.MathUtils.lerp(this.back, -this.finish, 1 - Math.pow(1 - t, 5));
      this.head.position.y = this.finish * 0.5 * t * t;
      this.head.rotation.x = -this.finish * 0.4 * t;
      this.head.scale.setScalar(0.85 * (1 - T.MathUtils.smoothstep(t, 0.53, 1)));
      return;
    }
    if (!this.guide.visible && !remote) return;
    const power = remote ? remote.pull : view.charge || 0;
    let angle = remote ? remote.angle : view.angle;
    if (remote && smooth) {
      const current = -Math.PI / 2 - this.root.rotation.y;
      const delta = angle - current;
      angle = current + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-32 * dt));
    }
    const pos = own.root.position,
      dx = Math.cos(angle),
      dz = Math.sin(angle);
    const yaw = -Math.PI / 2 - angle;
    this.root.position.copy(pos);
    this.root.rotation.y = yaw;
    // The mouse controls club position directly. Forward speed controls the
    // impulse independently, so pausing at the back cannot charge a shot.
    this.pull =
      (remote ? null : view.swingPull) ?? T.MathUtils.lerp(this.pull, power, 1 - Math.exp(-22 * dt));
    const offset = 0.72 + this.pull * (view.orbit.clubTravel ?? 0.84);
    this.head.position.z = offset;
    this.head.position.y =
      0.12 * this.pull * this.pull +
      Math.max(0, surface(view.h, pos.x - dx * offset, pos.z - dz * offset, pos.y, time) - pos.y);
    this.head.rotation.x = 0.21 * this.pull;
    this.head.scale.setScalar(0.85);
    if (remote) {
      if (remote.chip) this.head.rotation.x += 0.27;
      return;
    }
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
    this.arc.material.color.set(power > 0.88 ? '#ffbf57' : view.chip ? '#9dffff' : clubs[this.finishId].trim);
    this.landing.visible = false;
    if (view.chip && view.h.chip) return this.flight(view, pos, dx, dz, yaw, power, time);
    this.dashes.material.opacity = 0.93;
    const step = view.overhead ? 0.56 : 0.39,
      range = 3.23 + power * 5.4;
    let lastY = pos.y,
      count = 0;
    const contact = firstContact(view, pos, dx, dz, range);
    let outgoing = false;
    const length = contact ? contact.distance + Math.min(2.5, range - contact.distance + 0.85) : range;
    for (let d = 0.78; d < length; d += step) {
      outgoing = !!contact && d > contact.distance;
      const gap = outgoing ? d - contact.distance : 0;
      if (outgoing && gap < (contact.ball ? 0.53 : 0.15)) continue;
      const x = outgoing ? contact.x + gap * contact.dx : pos.x + d * dx,
        z = outgoing ? contact.z + gap * contact.dz : pos.z + d * dz;
      const s = sample(view.h.track, z);
      if (Math.abs(x - s.x) > s.half - 0.27 || Math.abs(z) > view.h.length / 2 - 0.28) break;
      const y = surface(view.h, x, z, lastY, time);
      if (Math.hypot(x - view.h.cup.x, z - view.h.cup.z) < view.h.cupRadius + 0.31) break;
      if (Math.abs(y - lastY) > 0.68 || blocked(view.h, x, y, z)) break;
      const a = Math.atan2(y - lastY, d === 0.78 ? d : step);
      this.marker.position.set(x, y + 0.086, z);
      const heading = outgoing ? -Math.PI / 2 - Math.atan2(contact.dz, contact.dx) : yaw;
      this.marker.rotation.set(a, heading, 0, 'YXZ');
      this.marker.scale.setScalar(view.overhead ? 1.8 : 1);
      this.marker.updateMatrix();
      this.dashes.setColorAt(count, outgoing ? this.amber : this.cream);
      this.dashes.setMatrixAt(count++, this.marker.matrix);
      lastY = y;
    }
    this.dashes.count = Math.max(0, count - 1);
    if (count) this.dashes.instanceColor.needsUpdate = true;
    this.dashes.instanceMatrix.needsUpdate = true;
    this.tip.visible = count > 0;
    this.tip.position.copy(this.marker.position);
    this.tip.rotation.copy(this.marker.rotation);
    this.tip.scale.copy(this.marker.scale);
    this.tip.material.color.set(outgoing ? '#ffca60' : power ? '#e3ff69' : '#fffde5');
  }
  dispose() {
    // The depth and silhouette passes share the original geometries.
    const resources = new Set();
    this.dashes.dispose();
    for (const { burst } of this.models.values()) {
      burst.dispose();
      resources.add(burst.geometry);
      resources.add(burst.material);
    }
    this.impact.removeFromParent();
    for (const g of [this.root, this.guide, ...Array.from(this.models.values(), (c) => c.model)])
      g.traverse((m) => {
        if (m.isMesh) {
          resources.add(m.geometry);
          resources.add(m.material);
        }
      });
    for (const resource of resources) resource.dispose();
  }
}

import * as T from '../lib/three/three.module.js';

// Probe the ball and a small margin around it. The rays end at the ball,
// so e.g. the far wall of a tunnel remains solid. A bounding box alone
// cannot distinguish an open arch from a wall.
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3(),
  hit = new T.Vector3();
const box = new T.Box3();
const right = new T.Vector3(),
  up = new T.Vector3(),
  end = new T.Vector3();

export class Sightline {
  constructor() {
    this.rays = Array.from({ length: 9 }, () => new T.Ray());
    this.bounds = new T.Box3();
  }

  set(eye, target) {
    this.bounds.makeEmpty().expandByPoint(eye).expandByPoint(target).expandByScalar(0.48);
    const center = this.rays[0];
    center.origin.copy(eye);
    center.lookAt(target);
    right.set(-center.direction.z, 0, center.direction.x).normalize();
    if (!right.lengthSq()) right.set(1, 0, 0);
    up.crossVectors(right, center.direction);
    for (let i = 0; i < this.rays.length; i++) {
      const ray = this.rays[i];
      ray.origin.copy(eye);
      end.copy(target);
      if (i) {
        const angle = (i * Math.PI) / 4;
        // Keep the bottom ray above the deck under a resting ball.
        end
          .addScaledVector(right, 0.48 * Math.cos(angle))
          .addScaledVector(up, Math.max(-0.25, 0.4 * Math.sin(angle)));
      }
      ray.lookAt(end);
      ray.limit = eye.distanceToSquared(end);
    }
  }

  blocked(geometry, bounds, start, count, matrix) {
    if (!this.bounds.intersectsBox(bounds)) return false;
    const pos = geometry.attributes.position;
    const index = geometry.index?.array;
    for (const ray of this.rays) {
      if (!ray.intersectsBox(bounds)) continue;
      for (let i = start; i < start + count; i += 3) {
        a.fromBufferAttribute(pos, index ? index[i] : i);
        b.fromBufferAttribute(pos, index ? index[i + 1] : i + 1);
        c.fromBufferAttribute(pos, index ? index[i + 2] : i + 2);
        if (matrix) {
          a.applyMatrix4(matrix);
          b.applyMatrix4(matrix);
          c.applyMatrix4(matrix);
        }
        if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceToSquared(ray.origin) < ray.limit)
          return true;
      }
    }
    return false;
  }

  hitsMesh(mesh) {
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
    if (geo.userData.parts) {
      if (!this.bounds.intersectsBox(box)) return false;
      for (const part of geo.userData.parts) {
        box.copy(part.bounds).applyMatrix4(mesh.matrixWorld);
        if (this.blocked(geo, box, part.start, part.count, mesh.matrixWorld)) return true;
      }
      return false;
    }
    return this.blocked(geo, box, 0, geo.index?.count ?? geo.attributes.position.count, mesh.matrixWorld);
  }
}

const levels = 16;
const opacity = (step) => 1 - (0.66 * step) / levels;

function transition(object, blocked, dt, snap) {
  const change = blocked ? dt / 0.085 : -dt / 0.2;
  object.fade = snap ? Number(blocked) : T.MathUtils.clamp((object.fade || 0) + change, 0, 1);
  return Math.round(object.fade * levels);
}

// Render the nearest translucent surface only. Otherwise overlapping leaves,
// beams and wall details would accumulate alpha and become solid again.
function depthPass(mesh, material) {
  const depth = new T.Mesh(mesh.geometry, material);
  depth.renderOrder = 1;
  mesh.renderOrder = 2;
  mesh.add(depth);
  return depth;
}

export class CameraFades {
  constructor(terrain, actors) {
    this.line = new Sightline();
    this.terrain = terrain;
    this.ranges = terrain.userData.occluders;
    this.actors = actors;
    this.moving = [];
    for (const owner of actors.occluders) {
      const parts = [];
      owner.traverse((mesh) => {
        // Field decals, the drawbridge and the flag have their own opacity.
        if (mesh.isMesh && !mesh.material.transparent)
          parts.push({ mesh, original: mesh.material, order: mesh.renderOrder });
      });
      if (parts.length) this.moving.push({ parts });
    }
    this.depth = new T.MeshBasicMaterial({ transparent: true, colorWrite: false });
    this.bothSides = this.depth.clone();
    this.bothSides.side = T.DoubleSide;
    this.bothSides.forceSinglePass = true;
    const skip = this.depth.clone();
    skip.visible = false;
    this.materials = [terrain.material];
    const passes = [skip];
    for (let i = 1; i <= levels; i++) {
      // Only props can fade. The course shader stays on the opaque floor.
      const material = terrain.material.clone();
      material.transparent = true;
      material.opacity = opacity(i);
      this.materials.push(material);
      passes.push(this.depth);
    }
    this.prepass = depthPass(terrain, passes);
    this.prepass.visible = false;
  }

  update(eye, target, dt, snap = false) {
    if (target) {
      this.line.set(eye, target);
      this.actors.root.updateMatrixWorld();
    }
    const geo = this.terrain.geometry;
    let changed = false;
    for (const range of this.ranges) {
      const blocked = !!target && this.line.blocked(geo, range.bounds, range.start, range.count);
      const step = transition(range, blocked, dt, snap || !target);
      if (step !== range.step) changed = true;
      range.step = step;
    }
    if (changed) this.regroup();

    for (const item of this.moving) {
      const blocked = !!target && item.parts.some(({ mesh }) => mesh.visible && this.line.hitsMesh(mesh));
      const step = transition(item, blocked, dt, snap || !target);
      if (step === (item.step || 0)) continue;
      item.step = step;
      for (const part of item.parts) {
        const { mesh, original } = part;
        // Several props can share a material. Leave the original intact.
        if (step) {
          if (!part.fade) {
            part.fade = original.clone();
            part.fade.transparent = true;
            part.fade.forceSinglePass = true;
          }
          if (!part.depth)
            part.depth = depthPass(mesh, original.side === T.DoubleSide ? this.bothSides : this.depth);
          mesh.material = part.fade;
          part.fade.opacity = original.opacity * opacity(step);
        } else {
          mesh.remove(part.depth);
          part.depth = null;
          mesh.renderOrder = part.order;
          mesh.material = original;
        }
      }
    }
  }

  // Keep the static world in one draw call until something actually blocks
  // the camera. Split the existing index buffer only at whole object boundaries.
  regroup() {
    const geo = this.terrain.geometry;
    geo.clearGroups();
    let next = 0;
    for (const { start, count, step } of this.ranges) {
      if (!step) continue;
      if (start > next) geo.addGroup(next, start - next, 0);
      geo.addGroup(start, count, step);
      next = start + count;
    }
    if (next && next < geo.index.count) geo.addGroup(next, geo.index.count - next, 0);
    this.prepass.visible = !!next;
    this.terrain.material = next ? this.materials : this.materials[0];
  }

  dispose() {
    this.update(null, null, 0);
    this.terrain.remove(this.prepass);
    this.terrain.renderOrder = 0;
    this.prepass.material[0].dispose();
    this.depth.dispose();
    this.bothSides.dispose();
    for (const mat of this.materials.slice(1)) mat.dispose();
    for (const item of this.moving) for (const part of item.parts) part.fade?.dispose();
  }
}

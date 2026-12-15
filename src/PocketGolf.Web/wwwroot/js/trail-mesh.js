import * as T from '../lib/three/three.module.js';
import { trailLimit } from './trail-path.js';

const palette = new Map();
const rays = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4;
  const size = i % 2 ? 0.23 : 1;
  return { x: Math.cos(a) * size * 0.79, y: Math.sin(a) * size };
});
function buffer(data, size) {
  return new T.BufferAttribute(data, size).setUsage(T.DynamicDrawUsage);
}
function upload(attribute, count) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}

// All of one player's strips, tongues of fire and glints share a draw call.
// Allocate on the first roll and upload just the active part of the buffers.
export class TrailMesh {
  constructor(scene, budget) {
    const capacity = trailLimit * budget;
    this.position = buffer(new Float32Array(capacity * 3), 3);
    this.rgba = buffer(new Float32Array(capacity * 4), 4);
    this.index = buffer(new Uint16Array(capacity * 6), 1);
    this.right = new T.Vector3();
    this.up = new T.Vector3();
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('color', this.rgba);
    geometry.setIndex(this.index);
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }
  begin(camera) {
    this.vertices = this.indices = 0;
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  }
  point(x, y, z, hex, alpha = 1) {
    let c = palette.get(hex);
    if (!c) {
      c = new T.Color(hex);
      palette.set(hex, c);
    }
    const i = this.vertices++;
    this.position.setXYZ(i, x, y, z);
    this.rgba.setXYZW(i, c.r, c.g, c.b, alpha);
    return i;
  }
  face(a, b, c, d) {
    const out = this.index.array;
    out[this.indices++] = a;
    out[this.indices++] = b;
    out[this.indices++] = c;
    if (d !== undefined) {
      out[this.indices++] = a;
      out[this.indices++] = c;
      out[this.indices++] = d;
    }
  }
  spark(x, y, z, r, color, alpha = 1) {
    const { right, up } = this;
    const center = this.point(x, y, z, 0xffffff, alpha);
    for (let i = 0; i < 8; i++) {
      const u = rays[i].x * r,
        v = rays[i].y * r;
      const tip = this.point(
        x + u * right.x + v * up.x,
        y + u * right.y + v * up.y,
        z + u * right.z + v * up.z,
        color,
        alpha * (i % 2 ? 1 : 0.62),
      );
      this.face(center, tip, i === 7 ? center + 1 : tip + 1);
    }
  }
  end() {
    this.mesh.visible = this.indices > 0;
    this.mesh.geometry.setDrawRange(0, this.indices);
    if (!this.mesh.visible) return;
    upload(this.position, this.vertices);
    upload(this.rgba, this.vertices);
    upload(this.index, this.indices);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

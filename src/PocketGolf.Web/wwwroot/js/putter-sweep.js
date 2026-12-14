import * as T from '../lib/three/three.module.js';

// Test the blade's travel in putting coordinates. A probe at its centre would
// miss a glancing strike at either end or a thin rail behind the drawn club.
const clearance = new T.Vector3(0.055, 0.012, 0.055);
const triangle = new T.Triangle();
const box = new T.Box3();
const local = new T.Matrix4();

export class PutterSweep {
  constructor(blade) {
    this.blade = blade;
    this.previous = new T.Box3();
    this.travel = new T.Box3();
    this.bounds = new T.Box3();
    this.inverse = new T.Matrix4();
  }

  reset() {
    this.previous.makeEmpty();
  }

  blocked(root, head, fades) {
    root.updateWorldMatrix(true, false);
    head.updateMatrix();
    this.travel.copy(this.blade).applyMatrix4(head.matrix);
    // Include the interval between frames, even on a very fast forward stroke.
    box.copy(this.travel);
    this.travel.union(this.previous);
    this.previous.copy(box);
    this.travel.min.z = Math.min(0, this.travel.min.z);
    this.travel.max.z = Math.max(0, this.travel.max.z);
    this.travel.expandByVector(clearance);
    this.bounds.copy(this.travel).applyMatrix4(root.matrixWorld);
    this.inverse.copy(root.matrixWorld).invert();

    // Reuse the camera's solid ranges. No floors, decals, balls or guide meshes.
    for (const range of fades.ranges) {
      if (!this.bounds.intersectsBox(range.bounds)) continue;
      if (this.intersects(fades.terrain.geometry, this.inverse, range.start, range.count)) return true;
    }
    for (const owner of fades.moving) {
      for (const { mesh } of owner.parts) {
        if (!mesh.visible) continue;
        const geo = mesh.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        box.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
        if (!this.bounds.intersectsBox(box)) continue;
        local.multiplyMatrices(this.inverse, mesh.matrixWorld);
        if (geo.userData.parts) {
          for (const part of geo.userData.parts) {
            box.copy(part.bounds).applyMatrix4(local);
            if (this.travel.intersectsBox(box) && this.intersects(geo, local, part.start, part.count))
              return true;
          }
        } else if (this.intersects(geo, local, 0, geo.index?.count ?? geo.attributes.position.count))
          return true;
      }
    }
    return false;
  }

  intersects(geometry, matrix, start, count) {
    const position = geometry.attributes.position;
    const index = geometry.index?.array;
    for (let i = start; i < start + count; i += 3) {
      triangle.a.fromBufferAttribute(position, index ? index[i] : i).applyMatrix4(matrix);
      triangle.b.fromBufferAttribute(position, index ? index[i + 1] : i + 1).applyMatrix4(matrix);
      triangle.c.fromBufferAttribute(position, index ? index[i + 2] : i + 2).applyMatrix4(matrix);
      box.makeEmpty().expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c);
      if (this.travel.intersectsBox(box) && this.travel.intersectsTriangle(triangle)) return true;
    }
    return false;
  }
}

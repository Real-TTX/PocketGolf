import * as T from '../lib/three/three.module.js';
import { animatedWorld, terrainMesh } from './world.js';
import { finishFairway } from './fairway.js';

function unpack({ buffers, boundingSphere, ranges }, theme, hole) {
  const geometry = new T.BufferGeometry();
  const { index, ...attributes } = buffers;
  for (const [name, array] of Object.entries(attributes))
    geometry.setAttribute(name, new T.BufferAttribute(array, 3));
  geometry.setIndex(new T.BufferAttribute(index, 1));
  geometry.boundingSphere = new T.Sphere().copy(boundingSphere);
  for (const range of ranges) range.bounds = new T.Box3().copy(range.bounds);
  const terrain = terrainMesh(geometry, ranges);
  finishFairway(terrain.material, hole);
  const actors = animatedWorld(theme, hole);
  actors.staticProps.clear();
  return { terrain, actors };
}

// Keep at most one spare course. A stale catalog, a quick start or a blocked
// worker must never delay a server-directed change of hole.
export class NextHole {
  id = 0;

  prepare(theme, hole, compile) {
    const key = theme + JSON.stringify(hole);
    if (this.key === key || this.disabled) return;
    this.take();
    this.key = key;
    try {
      if (!this.worker) {
        this.worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type: 'module' });
        this.worker.onerror = () => this.failed();
        this.worker.onmessageerror = () => this.failed();
        this.worker.onmessage = ({ data }) => {
          if (data.id !== this.id) return;
          try {
            this.spare = unpack(data, this.theme, this.hole);
            Promise.resolve(this.compile(this.spare)).then(this.resolve, this.resolve);
          } catch {
            this.failed();
          }
        };
      }
      this.theme = theme;
      this.hole = hole;
      this.compile = compile;
      const ready = new Promise((resolve) => (this.resolve = resolve));
      this.worker.postMessage({ id: this.id, theme, hole });
      return ready;
    } catch {
      this.failed();
    }
  }

  take(theme, hole) {
    const spare = this.spare;
    const matches = spare && hole && this.key === theme + JSON.stringify(hole);
    this.id++;
    this.resolve?.();
    this.key = this.spare = this.hole = this.resolve = this.compile = null;
    if (matches) return spare;
    if (spare) {
      spare.terrain.geometry.dispose();
      spare.terrain.material.dispose();
      spare.actors.dispose();
    }
  }

  failed() {
    this.disabled = true;
    this.dispose();
  }

  dispose() {
    this.take();
    this.worker?.terminate();
    this.worker = null;
  }
}

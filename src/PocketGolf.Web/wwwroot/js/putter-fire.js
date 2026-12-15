import * as T from '../lib/three/three.module.js';

// Each flame has a curved ridge, two orange edges and a translucent skirt.
// Bake the colours and indices once. Only the ridges deform during a swing.
export function infernoAura() {
  const rows = [
    [0, 0.72, '#fffac1', '#ff9a10', 0.96],
    [0.23, 1, '#fffad0', '#ff7610', 1],
    [0.43, 0.78, '#ffef5c', '#ff4610', 1],
    [0.64, 0.5, '#ffac1c', '#ff310b', 0.96],
    [0.82, 0.24, '#ff6421', '#ff3010', 0.78],
    [1, 0.01, '#ff3514', '#ff5216', 0.1],
  ];
  const strips = [-1.6, -0.75, 0, 0.75, 1.6];
  const flames = 15,
    embers = 18;
  const indices = [],
    colours = [];
  const tint = new T.Color();
  function vertex(color, opacity) {
    tint.set(color);
    colours.push(tint.r, tint.g, tint.b, opacity);
  }
  for (let i = 0; i < flames; i++) {
    for (const [j, row] of rows.entries()) {
      for (const [k, x] of strips.entries()) {
        const n = colours.length / 4;
        vertex(x === 0 ? row[2] : row[3], Math.abs(x) > 1 ? 0 : row[4]);
        if (j && k) {
          const a = n - strips.length;
          indices.push(a - 1, a, n, a - 1, n, n - 1);
        }
      }
    }
  }
  for (let i = 0; i < embers; i++) {
    const n = colours.length / 4;
    vertex('#ff4c11', 0);
    vertex('#ff9a19', 1);
    vertex('#fff699', 1);
    vertex('#ffbb35', 1);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(colours.length * 0.75), 3);
  geometry.setIndex(indices);
  geometry.setAttribute('position', position.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 4));
  const fire = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  );
  fire.frustumCulled = false;
  fire.userData.animate = (seconds, energy) => {
    let n = 0;
    for (let i = 0; i < flames; i++) {
      const front = i >= 8;
      const x = front ? (i - 11) * 0.14 : (i - 3.5) * 0.129;
      const phase = i * 2.71;
      const wave = Math.sin(seconds * 9.6 + phase);
      const bend = Math.cos(seconds * 5.3 + i * 1.19);
      const size = (front ? 0.71 : 1) * (0.9 + wave * 0.16 + bend * 0.095);
      // Taller flames at the toes keep the line through the ball readable.
      const height = size * (0.157 + (0.295 + 0.53 * Math.abs(x)) * energy);
      const width = (front ? 0.072 : 0.09) * (0.76 + 0.39 * energy);
      const baseZ = front ? 0.168 + 0.066 * Math.cos(i * 3) : 0.028;
      for (let j = 0; j < rows.length; j++) {
        const h = rows[j][0];
        const sweep = Math.sin(phase + seconds * 7 - h * 5.6);
        const center = x + (0.079 * bend + 0.06 * sweep + x * 0.075) * h * (0.52 + energy);
        const y = 0.302 + height * h;
        const z = baseZ + h * (0.085 * wave + (front ? 0.045 : -0.034));
        for (let k = 0; k < strips.length; k++) {
          const offset = strips[k] * width * rows[j][1];
          position.setXYZ(n++, center + offset, y, z - Math.abs(offset) * 0.48 + offset * bend * 0.48);
        }
      }
    }
    const count = 4 + Math.round(energy * (embers - 4));
    for (let i = 0; i < count; i++) {
      const t = (seconds * (0.95 + (i % 5) * 0.156) + i * 0.618) % 1;
      const x = Math.sin(i * 2.23) * 0.49 + Math.sin(i + t * 5) * 0.13 * t;
      const y = 0.37 + t * (0.16 + energy * 0.51);
      const z = 0.15 + Math.cos(i * 3.51 + t) * 0.18;
      const r = (0.009 + 0.009 * energy) * Math.sin(Math.PI * t);
      position.setXYZ(n++, x + (i % 2 ? r : -r), y - 4 * r, z);
      position.setXYZ(n++, x - r, y, z);
      position.setXYZ(n++, x, y + 1.55 * r, z);
      position.setXYZ(n++, x + r, y, z);
    }
    geometry.setDrawRange(0, indices.length - 6 * (embers - count));
    position.needsUpdate = true;
  };
  return fire;
}

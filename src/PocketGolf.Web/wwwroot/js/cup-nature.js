import * as T from '../lib/three/three.module.js';

const { sin, cos, PI } = Math,
  tau = PI * 2;
const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b);
const white = 0xfffef2;
const scales = [0xfff4db, 0xf33b20, 0xff6524, 0x182446];
const plasmaRings = [white, 0xffdbff, 0xff28f6, 0xc111ff, 0x7813bb, 0x9b1dff, 0xf159ff, 0xfde5ff, 0x8e26fa];
const ice = [0x4193ff, 0xb9fbff, 0x56e8ff, 0x4974ed, 0xcaffff, 0x41c7ff];

// One indexed mesh per finish. Topology and facet colours are baked at
// construction. Only the local vertex positions change during the second of play.
export function natureFinish(id) {
  const root = new T.Group();
  const indices = [],
    colours = [];
  const color = new T.Color(),
    vertex = new T.Vector3(),
    rig = new T.Object3D();
  let positions,
    cursor = 0,
    local = false;
  function point(x, y, z, tint) {
    if (!positions) {
      color.setHex(tint);
      colours.push(color.r, color.g, color.b);
    } else if (local) {
      vertex.set(x, y, z).applyMatrix4(rig.matrix);
      positions.setXYZ(cursor, vertex.x, vertex.y, vertex.z);
    } else positions.setXYZ(cursor, x, y, z);
    return cursor++;
  }
  function pose(x, y, z, yaw, pitch, size) {
    rig.position.set(x, y, z);
    rig.rotation.set(0, yaw, pitch, 'YXZ');
    rig.scale.setScalar(size);
    rig.updateMatrix();
    local = true;
  }
  function face(a, b, c, d) {
    if (positions) return;
    indices.push(a, b, c);
    if (d !== undefined) indices.push(a, c, d);
  }
  function oval(x, y, z, rx, ry, rz, tint, n = 8) {
    for (let j = 0; j <= 4; j++) {
      const a = (PI * j) / 4;
      for (let i = 0; i < n; i++) {
        const b = (tau * i) / n;
        const p = point(
          x + rx * cos(b) * sin(a),
          y + ry * cos(a),
          z + rz * sin(b) * sin(a),
          j === 0 ? white : tint,
        );
        const next = i === n - 1 ? p - n + 1 : p + 1;
        if (j) face(p, next, next - n, p - n);
      }
    }
  }
  function ring(radius, width, y, tint) {
    for (let i = 0; i <= 48; i++) {
      const a = (tau * i) / 48,
        x = cos(a),
        z = sin(a);
      const p = point(radius * x, y, radius * z, tint);
      point((radius + width) * x, y, (radius + width) * z, white);
      if (i) face(p - 2, p - 1, p + 1, p);
    }
  }
  function glint(x, y, z, r, yaw) {
    const center = point(x, y, z, white);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        arm = i % 2 ? r * 0.25 : r;
      const u = arm * cos(a),
        v = arm * sin(a);
      const p = point(
        x + u * cos(yaw) - v * sin(yaw) * 0.65,
        y + v,
        z - u * sin(yaw) - v * cos(yaw) * 0.65,
        0xddffff,
      );
      face(center, p, i === 7 ? center + 1 : p + 1);
    }
  }
  function shard(x, y, z, r, h, dx, dz, tint) {
    const top = point(x + dx, y + h, z + dz, white);
    const base = point(x - dx, y - h, z - dz, tint);
    for (let i = 0; i < 5; i++) {
      const a = (tau * i) / 5;
      const p = point(x + r * cos(a), y, z + r * sin(a), i % 2 ? tint : white);
      face(top, p, base, i === 4 ? top + 2 : p + 1);
    }
  }
  function spray(t, tint, height = 1) {
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4,
        u = T.MathUtils.clamp((t - (i % 6) * 0.024) * 1.24, 0, 1);
      const lift = 4 * u * (1 - u),
        r = 0.16 + u * (0.6 + (i % 7) * 0.086);
      const size = (0.027 + 0.009 * (i % 4)) * lift;
      shard(
        r * cos(a),
        0.04 + height * lift * (0.38 + (i % 8) * 0.14),
        r * sin(a),
        size,
        size * (0.85 + 1.65 * Math.abs(1 - 2 * u)),
        size * cos(a),
        size * sin(a),
        tint,
      );
    }
  }

  function koi(t, yaw) {
    const leap = T.MathUtils.clamp((t - 0.02) / 0.82, 0, 1);
    const lift = 4 * leap * (1 - leap);
    const turn = yaw + (t - 0.4) * 1.37;
    const x = (leap - 0.5) * lift * 1.6;
    pose(
      x * cos(yaw),
      lift * 1.43 - 0.17,
      -x * sin(yaw),
      turn,
      (0.5 - leap) * PI,
      ease(t, 0, 0.15) * (1 - ease(t, 0.71, 0.89)),
    );
    const flick = sin(t * 19);
    // Cream belly, vermilion saddle and dark scales over a curved spine.
    for (let j = 0; j <= 13; j++) {
      const f = j / 13,
        r = 0.253 * sin(PI * f) ** 0.56 * (1.34 - f * 0.8);
      const z = 0.13 * f * f * flick;
      for (let i = 0; i < 14; i++) {
        const a = (tau * i) / 14;
        const spot =
          (j >= 1 && j <= 3 && cos(a) > 0.1) ||
          (j >= 6 && j <= 8 && cos(a) > -0.4 && sin(a) < 0.97) ||
          (j >= 7 && j <= 9 && sin(a) > 0.67) ||
          j === 11;
        const ink = (j === 5 && cos(a) > 0.7) || (j === 9 && Math.abs(cos(a)) < 0.24);
        const p = point(
          0.555 - f * 1.11,
          r * cos(a) - f * f * 0.22,
          z + r * sin(a) * 0.83,
          scales[ink ? 3 : spot ? (j % 2 ? 1 : 2) : 0],
        );
        const next = i === 13 ? p - 13 : p + 1;
        if (j) face(p, next, next - 14, p - 14);
      }
    }
    for (let sign = -1; sign <= 1; sign += 2) {
      const z = sign * 0.155;
      oval(0.346, 0.045, z, 0.059, 0.067, 0.041, 0xffaf35);
      oval(0.358, 0.05, z * 1.12, 0.044, 0.054, 0.041, 0x151633);
      oval(0.376, 0.075, z * 1.34, 0.014, 0.016, 0.011, white, 5);
      const fin = point(0.15, -0.035, z * 0.82, white);
      const wing = point(-0.19, -0.12 + flick * 0.07, sign * 0.46, 0xff673a);
      const back = point(-0.095, -0.11, z, 0xf74114);
      face(fin, point(-0.04, -0.05 + flick * 0.06, sign * 0.42, 0xffb276), wing, back);
      const tail = point(-0.37, -0.117, 0.076 * flick, 0xff5d20);
      const tip = point(-0.79, -0.335 + sign * 0.22, 0.265 * flick, white);
      face(
        tail,
        point(-0.58, -0.212 + sign * 0.17, 0.17 * flick, 0xff4a13),
        tip,
        point(-0.665, -0.299, 0.213 * flick, 0xff7732),
      );
    }
    face(
      point(0.17, 0.18, 0, 0xff4e18),
      point(-0.19, 0.31, 0.05 * flick, 0xffb24f),
      point(-0.32, 0.01, 0.095 * flick, 0xe83220),
    );
    local = false;
    spray(t, 0x34ccff, 0.68);
    for (let i = 0; i < 2; i++) {
      const u = T.MathUtils.clamp((t - i * 0.61) * 1.65, 0, 1);
      ring(0.26 + 0.96 * u, 0.109 * sin(u * PI), 0.044, 0x1de4ff);
      ring(0.17 + 0.85 * u, 0.044 * sin(u * PI), 0.064, 0x2488ff);
    }
  }

  function honey(t, yaw) {
    const bloom = ease(t, 0, 0.32) * (1 - ease(t, 0.66, 0.97));
    // Seven bevelled cells form a raised rosette of liquid honey.
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 6 + t * 0.47;
      const size = ease(t, i * 0.018, 0.245 + i * 0.018) * (1 - ease(t, 0.65 + i * 0.023, 0.86 + i * 0.023));
      const radial = i ? 0.474 * bloom : 0;
      const y = size * (i ? 0.54 + sin(i * 2.1 + t * 10) * 0.125 : 0.86);
      const x = cos(a) * radial,
        z = sin(a) * radial;
      const center = point(x, y - 0.052 * size, z, 0xffda19);
      for (let j = 0; j < 6; j++) {
        const b = a + ((j + 0.5) * tau) / 6;
        const dx = cos(b) * 0.258 * size,
          dz = sin(b) * 0.258 * size;
        const p = point(x + dx, 0.015, z + dz, 0xb14a09);
        point(x + dx, y, z + dz, j % 2 ? 0xffb019 : 0xffd214);
        point(x + dx * 0.79, y + 0.014, z + dz * 0.79, 0xfffc97);
        point(x + dx * 0.72, y - 0.104 * size, z + dz * 0.72, 0xff9322);
        const q = j === 5 ? p - 20 : p + 4;
        for (let k = 0; k < 3; k++) face(p + k, q + k, q + k + 1, p + k + 1);
        face(p + 3, q + 3, center);
      }
    }
    const a = 4.5 * (t - 0.4);
    pose(
      0.36 * sin(a) * cos(yaw),
      bloom * (1.31 + sin(11 * t) * 0.08),
      -0.36 * sin(a) * sin(yaw),
      yaw + a * 0.52,
      sin(15 * t) * 0.18,
      bloom,
    );
    const dark = 0x342133;
    oval(-0.07, 0, 0, 0.287, 0.191, 0.196, 0xffce23);
    oval(-0.19, 0, 0, 0.052, 0.186, 0.19, dark);
    oval(-0.046, 0, 0, 0.048, 0.205, 0.211, dark);
    oval(0.176, 0, 0, 0.176, 0.173, 0.172, dark);
    for (let sign = -1; sign <= 1; sign += 2) {
      oval(0.253, 0.041, sign * 0.119, 0.063, 0.078, 0.049, white);
      oval(0.277, 0.042, sign * 0.145, 0.047, 0.063, 0.036, dark);
      oval(0.287, 0.061, sign * 0.175, 0.019, 0.02, 0.014, white, 6);
      const y = 0.203 + 0.092 * sin(92 * t);
      oval(-0.094, y, sign * 0.16, 0.151, y * 0.67, 0.06, 0xaeffff);
      oval(0.255, 0.154, sign * 0.076, 0.012, 0.08, 0.012, dark, 5);
      oval(0.255, 0.232, sign * 0.076, 0.026, 0.026, 0.026, dark, 5);
    }
    local = false;
    spray(t, 0xffaa0e, 0.86);
    ring(0.41 + 0.71 * t, 0.085 * bloom, 0.057, 0xffac00);
  }

  function frost(t, yaw) {
    const crack = ease(t, 0.48, 0.76),
      melt = 1 - ease(t, 0.52, 0.78);
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11,
        x = cos(a),
        z = sin(a);
      const e = ease(t, 0.019 * (i % 5), 0.265 + 0.017 * (i % 6)) * melt;
      const h = (i % 2 ? 0.74 : 1.26) * e;
      const out = 0.336 + 0.324 * crack;
      const reach = out + 0.384 * h;
      const tip = point(reach * x, h, reach * z, white);
      for (let j = 0; j < 6; j++) {
        const b = a + (tau * j) / 6;
        const dx = cos(b) * 0.154 * e,
          dz = sin(b) * 0.154 * e;
        const p = point(x * out + dx * 0.49, 0, z * out + dz * 0.49, 0x2643cb);
        point(x * (out + h * 0.171) + dx, h * (0.56 + 0.087 * sin(b)), z * (out + h * 0.171) + dz, ice[j]);
        const q = j === 5 ? tip + 1 : p + 2;
        face(p, q, q + 1, p + 1);
        face(p + 1, q + 1, tip);
      }
      glint(reach * x, h, reach * z, 0.127 * e * Math.max(0, cos(19 * t + 2.6 * i)) ** 4, yaw);
    }
    const rise = ease(t, 0.05, 0.33) * melt;
    shard(0, rise * 1.1, 0, 0.32 * rise, 0.724 * rise, 0, 0, 0x189dff);
    for (let i = 0; i < 38; i++) {
      const u = ease(t, 0.49 + (i % 5) * 0.021, 1),
        a = i * 2.4;
      const radius = 0.37 + 0.92 * u;
      const s = 0.072 * (1 - u) * ease(t, 0.47, 0.59);
      const y = (1 - u) * (0.4 + (i % 7) * 0.125) + 1.4 * u * (1 - u);
      shard(
        radius * cos(a),
        y,
        radius * sin(a),
        s,
        2.73 * s * cos(a + 5 * u),
        s * sin(i),
        s * sin(a + 4 * u) * 2,
        ice[i % 6],
      );
    }
    spray(t, 0x98faff, 1.15);
    ring(0.47 + 0.74 * t, 0.097 * sin(PI * t), 0.04, 0x83ffff);
  }

  function plasma(t, yaw) {
    const power = ease(t, 0, 0.23) * (1 - ease(t, 0.68, 0.94));
    const height = power * (0.98 + 0.06 * sin(t * 16));
    // The bright nucleus and corona sit on a raised hemisphere. Orient its
    // pole towards the viewer so the orbiting bands pass behind the centre.
    pose(0, height, 0, yaw, 0, power);
    const radius = 0.32 + 0.02 * sin(32 * t);
    for (let j = 0; j < plasmaRings.length; j++) {
      const lat = (j / 8) * PI * 0.5;
      for (let i = 0; i < 24; i++) {
        const lon = (tau * i) / 24;
        const y = radius * sin(lat) * sin(lon),
          z = radius * cos(lat);
        const p = point(radius * sin(lat) * cos(lon), 0.8 * y + 0.6 * z, 0.8 * z - 0.6 * y, plasmaRings[j]);
        const q = i === 23 ? p - 23 : p + 1;
        if (j) face(p, q, q - 24, p - 24);
      }
    }
    for (let i = 0; i < 3; i++) {
      pose(0, height, 0, t * 6 + (i * tau) / 3, 0.88, power);
      ring(0.379 + i * 0.049, 0.038, 0, i === 0 ? 0x59fcff : 0xff59de);
    }
    local = false;
    for (let i = 0; i < 7; i++) {
      const a = (tau * i) / 7 + t * 2.38;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          wave = sin(u * PI);
        const phase = 77 * t + i * 3.78 + j * 8.6;
        const r = u * (1 + 0.165 * sin(i + t * 13)) * power;
        const x = cos(a) * r + 0.16 * wave * cos(phase) * power;
        const z = sin(a) * r + 0.16 * wave * sin(phase) * power;
        const y = 0.036 + height * (1 - u * u + wave * 0.16 * sin(phase * 1.32));
        // Two crossing strips keep each arc legible from a low or head-on angle.
        const w = 0.038 * power * (1 - 0.5 * u);
        for (let side = 0; side < 2; side++) {
          const dx = side ? cos(a) * u : -sin(a),
            dz = side ? sin(a) * u : cos(a);
          for (let k = -2; k <= 2; k++) {
            const d = w * k * 0.57;
            const p = point(
              x + dx * d,
              y + (side ? d : 0),
              z + dz * d,
              k === 0 ? white : Math.abs(k) === 1 ? 0xffabff : 0x9f22ff,
            );
            if (j && k > -2) face(p - 11, p - 10, p, p - 1);
          }
        }
      }
    }
    spray(t, 0xe66aff, 1.23);
    ring(0.16 + 0.96 * t, 0.082 * power, 0.054, 0xf633ef);
  }

  const draw = { koi, honey, frost, plasma }[id];
  draw(0, 0);
  const geometry = new T.BufferGeometry();
  positions = new T.BufferAttribute(new Float32Array(cursor * 3), 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      forceSinglePass: true,
    }),
  );
  mesh.frustumCulled = false;
  root.add(mesh);
  root.userData.animate = (t, camera) => {
    const yaw = camera
      ? Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z)
      : 0;
    cursor = 0;
    draw(t, yaw);
    positions.needsUpdate = true;
    mesh.material.opacity = ease(t, 0, 0.07) * (1 - ease(t, 0.77, 1));
    mesh.visible = mesh.material.opacity > 0.001;
  };
  root.userData.animate(0);
  return root;
}

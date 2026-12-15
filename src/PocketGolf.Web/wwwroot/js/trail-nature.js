const { cos, sin, PI } = Math;
const ice = [0x71ffff, 0x55aaff, 0xd7ffff, 0x3fcaf8, 0x888aff];
const koiRadii = [0.008, 0.051, 0.066, 0.072, 0.064, 0.052, 0.037, 0.023, 0.014];

// Coordinates in the rolling ball's frame: across the wake, lift, then along it.
function mark(ink, p, across, lift, along, color, alpha = 1) {
  const dz = p.dz * along - p.dx * across;
  return ink.point(
    p.x + p.dz * across + p.dx * along,
    p.y + lift + (p.grounded ? p.slope * dz : 0),
    p.z + dz,
    color,
    p.fade * alpha,
  );
}

function glint(ink, p, across, lift, size, color) {
  ink.spark(
    p.x + p.dz * across,
    p.y + lift - (p.grounded ? p.slope * p.dx * across : 0),
    p.z - p.dx * across,
    size,
    color,
    p.fade,
  );
}

function drop(ink, p, u, v, r, h, color) {
  const tip = mark(ink, p, u, v + h, 0, 0xfffef2);
  const base = mark(ink, p, u, v - r, 0, color);
  for (let j = 0; j < 5; j++) {
    const a = j * PI * 0.4;
    const q = mark(ink, p, u + cos(a) * r, v, sin(a) * r, j === 2 ? 0xfffdee : color);
    ink.face(tip, q, base, j === 4 ? tip + 2 : q + 1);
  }
}

function snowflake(ink, p, across, lift, r, twist) {
  const x = p.x + p.dz * across,
    z = p.z - p.dx * across;
  const y = p.y + lift - (p.grounded ? p.slope * p.dx * across : 0);
  const { right, up } = ink;
  const center = ink.point(x, y, z, 0xffffff, p.fade);
  for (let j = 0; j < 6; j++) {
    const a = twist + (j * PI) / 3;
    const dx = (right.x * cos(a) + up.x * sin(a)) * r;
    const dy = (right.y * cos(a) + up.y * sin(a)) * r;
    const dz = (right.z * cos(a) + up.z * sin(a)) * r;
    const tip = ink.point(x + dx, y + dy, z + dz, 0xaaffff, p.fade);
    for (let k = -1; k <= 1; k += 2) {
      const sx = (up.x * cos(a) - right.x * sin(a)) * r * k;
      const sy = (up.y * cos(a) - right.y * sin(a)) * r * k;
      const sz = (up.z * cos(a) - right.z * sin(a)) * r * k;
      const stem = ink.point(
        x + dx * 0.46 + sx * 0.11,
        y + dy * 0.46 + sy * 0.11,
        z + dz * 0.46 + sz * 0.11,
        0xffffff,
        p.fade,
      );
      const branch = ink.point(
        x + dx * 0.76 + sx * 0.33,
        y + dy * 0.76 + sy * 0.33,
        z + dz * 0.76 + sz * 0.33,
        0xb9ffff,
        p.fade,
      );
      const fork = ink.point(x + dx * 0.71, y + dy * 0.71, z + dz * 0.71, 0xffffff, p.fade);
      ink.face(center, stem, tip);
      ink.face(stem, branch, fork);
    }
  }
}

function frost(ink, p, seconds, detail, side) {
  const rise = Math.min(1, 0.32 + p.age * 8) * Math.sqrt(p.fade);
  for (let j = 0; j < (detail ? 2 : 1); j++) {
    const u = side * (j ? 0.09 : 0.19);
    const r = (j ? 0.058 : 0.086) * rise;
    const h = (j ? 0.18 : 0.28) * rise * (1 + 0.26 * sin(p.index * 1.8));
    const base = mark(ink, p, u, 0.016, 0, 0x3373ff);
    const tip = mark(ink, p, u + side * h * 0.38, h + 0.02, -h * 0.28, 0xffffff);
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4 + p.index;
      const q = mark(ink, p, u + side * h * 0.12 + r * cos(a), 0.02 + h * 0.36, r * sin(a), ice[i]);
      const next = i === 4 ? tip + 1 : q + 1;
      ink.face(base, q, next);
      ink.face(tip, q, next);
    }
  }
  if (p.index % 6 === 0)
    snowflake(ink, p, -side * (0.2 + p.age * 0.2), 0.16 + p.age * 0.39, 0.134 * rise, p.index + p.age * 2.8);
  else if (detail)
    glint(
      ink,
      p,
      side * 0.28,
      0.04 + 0.28 * rise,
      0.08 * rise * (0.6 + 0.4 * cos(p.index + seconds * 11)),
      0xe9ffff,
    );
}

function honey(ink, p, seconds, detail, side) {
  const r = 0.119 * (0.65 + 0.35 * p.fade);
  // Two interlocking rows with a bevel, translucent amber center and raised rim.
  for (let j = 0; j < (detail ? 3 : 2); j++) {
    const u = j ? side * r * 1.5 : 0;
    const d = j === 1 ? -0.866 * r : j === 2 ? 0.866 * r : 0;
    const h = 0.028 + p.age * (j === 1 ? 0.17 : 0.055);
    const center = mark(ink, p, u, h, d, 0xff9100, 0.35);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3,
        x = r * cos(a),
        z = r * sin(a);
      const q = mark(ink, p, u + x, h, d + z, 0xff9700);
      mark(ink, p, u + 0.77 * x, h + 0.018, d + 0.77 * z, i < 3 ? 0xffdf37 : 0xfffbc3);
      const next = i === 5 ? center + 1 : q + 2;
      ink.face(q, next, next + 1, q + 1);
      ink.face(center, q + 1, next + 1);
    }
  }
  const lift = sin(PI * (1 - p.fade));
  const u = side * (0.2 + p.age * 0.13);
  const h = 0.12 + lift * (0.17 + 0.075 * sin(p.index));
  drop(ink, p, u, h, 0.046 * p.fade, 0.084 * p.fade, 0xff9b02);
  if (detail) glint(ink, p, u, h + 0.05, 0.047 + 0.026 * cos(seconds * 12 + p.index), 0xfffbe0);
}

// The fork starts exactly on the third bend of the main filament.
function bolt(ink, p, side, phase, size, fork) {
  const count = fork ? 4 : 7;
  for (let j = 0; j <= count; j++) {
    const t = fork && !j ? 3 / 7 : j / count;
    const u = fork && j ? 0.2 + 0.14 * t : 0.46 * t;
    const v = 0.034 + (fork && j ? 0.14 + 0.22 * t : 0.132 * sin(t * PI));
    const zig = sin((fork && !j ? 3 : j) * 2.62 + phase) * sin(t * PI);
    const x = side * (u + zig * 0.042) * size;
    const y = 0.018 + (v + 0.074 * zig) * size;
    const z = 0.085 * zig * size;
    const width = (fork ? 0.041 : 0.064) * (1 - (0.77 * j) / count) * size;
    const q = mark(ink, p, x, y - width, z - width * 0.62, 0x911bff, 0);
    mark(ink, p, x, y - width * 0.32, z - width * 0.2, 0xff39fd);
    mark(ink, p, x, y, z, 0xffffff);
    mark(ink, p, x, y + width * 0.32, z + width * 0.2, 0xff65ff);
    mark(ink, p, x, y + width, z + width * 0.62, 0x921bff, 0);
    if (j) for (let k = q; k < q + 4; k++) ink.face(k - 5, k - 4, k + 1, k);
  }
}

function plasma(ink, p, seconds, detail, side) {
  const phase = p.index * 3.74 + seconds * 21;
  const r = (0.93 + 0.14 * sin(phase * 0.58)) * Math.sqrt(p.fade);
  bolt(ink, p, side, phase, r, false);
  if (detail) bolt(ink, p, side, phase, r, true);
  glint(ink, p, 0.46 * side * r, 0.018 + 0.034 * r, 0.079 * r, 0xffb5ff);
}

function koi(ink, p, seconds, detail, side) {
  const life = 1 - p.fade,
    leap = sin(PI * life);
  if (p.index % 4) {
    for (let j = 0; j < (detail ? 3 : 1); j++) {
      const u = side * (0.13 + life * (0.26 + 0.1 * j));
      const h = 0.065 + leap * (0.24 - 0.072 * j);
      const r = (0.042 - 0.008 * j) * Math.sqrt(p.fade);
      drop(ink, p, u, h, r, r * 1.42, j === 1 ? 0xff8c9f : 0x39eaff);
    }
    return;
  }
  // A school of orange and white koi breaching on alternating sides of the wake.
  const tilt = 0.75 - life * 1.7,
    c = cos(tilt),
    s = sin(tilt);
  const scale = 0.68 + 0.36 * leap;
  const x = 0.12 + life * 0.36,
    y = 0.11 + 0.235 * leap;
  const flick = sin(seconds * 16 + p.index);
  for (let j = 0; j < koiRadii.length; j++) {
    const d = (0.145 - 0.036 * j) * scale,
      r = scale * koiRadii[j];
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3,
        v = r * cos(a),
        z = r * sin(a) + 0.00055 * j * j * flick;
      const red = j === 1 || j === 2 || j === 5 || j === 6;
      const color = i === 3 ? 0xffe6ce : red ? 0xff4412 : 0xfffef2;
      const q = mark(ink, p, side * (x + d * c - v * s), y + d * s + v * c, z, color);
      const next = i === 5 ? q - 5 : q + 1;
      if (j) ink.face(q - 6, next - 6, next, q);
    }
  }
  const root = mark(ink, p, side * (x - 0.13 * scale * c), y - 0.13 * scale * s, 0.035 * flick, 0xff4a16);
  const split = mark(ink, p, side * (x - 0.19 * scale * c), y - 0.19 * scale * s, 0.061 * flick, 0xff952d);
  for (let j = -1; j <= 1; j += 2) {
    const fan = mark(
      ink,
      p,
      side * (x - (0.25 * c + j * 0.09 * s) * scale),
      y + (j * 0.09 * c - 0.25 * s) * scale,
      0.082 * flick,
      0xfff6dc,
    );
    ink.face(root, split, fan);
    const fin = mark(ink, p, side * (x - 0.056 * scale * c), y - 0.022 * scale, 0.121 * j * scale, 0xffb046);
    ink.face(fin, root - 36 + (j === 1 ? 1 : 5), root - 21);
    if (detail) {
      for (let i = 0; i < 4; i++) {
        const d = (0.093 + 0.019 * cos((i * PI) / 2)) * scale;
        const v = (0.024 + 0.017 * sin((i * PI) / 2)) * scale;
        const eye = mark(ink, p, side * (x + d * c - v * s), y + d * s + v * c, 0.056 * j * scale, 0x12112d);
        if (i === 3) ink.face(eye - 3, eye - 2, eye - 1, eye);
      }
    }
  }
}

export function natureMark(ink, id, p, seconds, detail) {
  if (p.index % 2 || p.fade <= 0) return;
  const side = p.index & 2 ? 1 : -1;
  switch (id) {
    case 'frost':
      return frost(ink, p, seconds, detail, side);
    case 'plasma':
      return plasma(ink, p, seconds, detail, side);
    case 'honey':
      return honey(ink, p, seconds, detail, side);
    case 'koi':
      return koi(ink, p, seconds, detail, p.index & 4 ? 1 : -1);
  }
}

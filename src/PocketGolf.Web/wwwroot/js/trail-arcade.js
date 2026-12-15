const { sin, cos } = Math;
const felt = [0xffc72b, 0x418cff, 0xff4340, 0xb478ff, 0xff8024, 0x13d283, 0xb33955];

// Banking the decorations with the course keeps the outside edge above the turf.
function lane(ink, p, side, along, height, color, alpha) {
  const dz = along * p.dz + side * p.dx;
  return ink.point(
    p.x + along * p.dx - side * p.dz,
    p.y + height + (p.grounded ? dz * p.slope : 0),
    p.z + dz,
    color,
    alpha,
  );
}

function facing(ink, x, y, z, u, v, color, alpha) {
  const { right, up } = ink;
  return ink.point(
    x + right.x * u + up.x * v,
    y + right.y * u + up.y * v,
    z + right.z * u + up.z * v,
    color,
    alpha,
  );
}

function disc(ink, x, y, z, r, color, edge, alpha, u = 0, v = 0, count = 10) {
  const center = facing(ink, x, y, z, u - 0.21 * r, v + 0.28 * r, color, alpha);
  let prev = facing(ink, x, y, z, u + r, v, edge, alpha);
  for (let i = 1; i <= count; i++) {
    const theta = i * ((2 * Math.PI) / count);
    const next = facing(ink, x, y, z, u + r * cos(theta), v + r * sin(theta), edge, alpha);
    ink.face(center, prev, next);
    prev = next;
  }
}

function meteor(ink, p, detail) {
  if (p.index % 2) return;
  const sign = p.index % 4 ? -1 : 1;
  const travel = 1 - p.fade;
  const side = sign * (0.18 + 0.41 * travel);
  const h = 0.29 + sin(travel * Math.PI) * (0.19 + 0.1 * cos(p.index * 1.4));
  const y = p.y + h + (p.grounded ? p.slope * side * p.dx : 0);
  const x = p.x - side * p.dz;
  const z = p.z + side * p.dx;
  const r = 0.066 * Math.sqrt(p.fade);
  // Two nested tails, from cooling ember to white-hot core.
  for (let i = 0; i <= +detail; i++) {
    const w = i ? r * 0.46 : r;
    const color = i ? 0xfff9cd : 0xff8a30;
    const tip = lane(ink, p, side * 0.34, -0.5 + i * 0.13, 0.23, 0xff3048, 0);
    const lo = lane(ink, p, side - w, 0, h - sign * w * 0.48, color, p.fade);
    const hi = lane(ink, p, side + w, 0, h + sign * w * 0.48, color, p.fade);
    ink.face(tip, lo, hi);
  }
  disc(ink, x, y, z, r, 0xfffff2, 0xffac2b, p.fade);
  if (detail) ink.spark(x, y, z, r * 1.68, 0xfff6b8, p.fade);
}

function boost(ink, p, detail) {
  if (p.index % 3) return;
  const w = 0.16 + 0.19 * p.fade;
  // The tips rise above the tail so the arrows read at grazing camera angles.
  for (let i = 0; i <= +detail; i++) {
    const z = 0.17 - i * 0.22;
    const h = 0.36 - i * 0.05;
    const a = i ? p.fade * 0.72 : p.fade;
    const front = lane(ink, p, 0, z, h, 0xf3ffd4, a);
    const back = lane(ink, p, 0, z - 0.1, h - 0.042, 0xc3ff27, a);
    for (let sign = -1; sign <= 1; sign += 2) {
      ink.face(
        front,
        lane(ink, p, sign * w, z - 0.22, h - 0.098, 0x7aff19, a),
        lane(ink, p, sign * w, z - 0.29, h - 0.133, 0x00ffae, a * 0.34),
        back,
      );
    }
  }
}

function medal(ink, p, seconds, detail) {
  if (p.index % 3) return;
  const sign = p.index % 6 ? -1 : 1;
  const side = sign * (0.41 - p.fade * 0.19);
  const x = p.x - side * p.dz;
  const z = p.z + side * p.dx;
  const y = p.y + 0.55 - 0.25 * p.fade + (p.grounded ? p.slope * side * p.dx : 0);
  const r = (0.109 + 0.019 * sin(seconds * 12 + p.index)) * Math.sqrt(p.fade);
  const theta = sign * (p.age * 1.9 - 0.39);
  const hub = ink.point(x, y, z, 0xfffdea, p.fade);
  let prev = facing(ink, x, y, z, r * sin(theta), r * cos(theta), 0xffd12d, p.fade);
  for (let i = 1; i <= 10; i++) {
    const angle = theta + i * (Math.PI / 5);
    const radius = i % 2 ? r * 0.49 : r;
    const next = facing(
      ink,
      x,
      y,
      z,
      radius * sin(angle),
      radius * cos(angle),
      i % 2 ? 0xff931e : 0xffd12d,
      p.fade,
    );
    ink.face(hub, prev, next);
    prev = next;
  }
  if (detail)
    ink.spark(x - sign * r * ink.right.x, y + r, z - sign * r * ink.right.z, r * 0.52, 0xfffee1, p.fade);
}

function music(ink, p, seconds, detail) {
  const beat = seconds * 11 + p.index * 1.7;
  for (let sign = -1; sign <= 1; sign += 2) {
    const side = sign * 0.21;
    const h = (0.21 + 0.13 * sin(beat + sign)) * p.fade;
    const l = lane(ink, p, side, -0.055, 0.16, 0x00a5da, p.fade * 0.28);
    const r = lane(ink, p, side, 0.055, 0.16, 0x00a5da, p.fade * 0.28);
    // Lean the bars out for a silhouette even when viewed straight along the path.
    const top = side + sign * h * 0.59;
    ink.face(
      l,
      r,
      lane(ink, p, top, 0.055, 0.16 + h, 0x77ffeb, p.fade),
      lane(ink, p, top, -0.055, 0.16 + h, 0x77ffeb, p.fade),
    );
  }
  if (!detail || p.index % 4) return;
  const side = (p.index % 8 ? -1 : 1) * (0.53 - p.fade * 0.17);
  const x = p.x - side * p.dz;
  const z = p.z + side * p.dx;
  const y = p.y + 0.67 - p.fade * 0.22 + (p.grounded ? p.slope * side * p.dx : 0);
  const c = 0xd5fffc;
  const a = p.fade;
  disc(ink, x, y, z, 0.045, c, 0x47fdeb, a, 0, 0, 7);
  const tip = facing(ink, x, y, z, 0.049, 0.17, c, a);
  const joint = facing(ink, x, y, z, 0.068, 0.125, c, a);
  ink.face(facing(ink, x, y, z, 0.017, 0, c, a), facing(ink, x, y, z, 0.042, 0, c, a), joint, tip);
  ink.face(
    tip,
    facing(ink, x, y, z, 0.129, 0.121, c, a),
    facing(ink, x, y, z, 0.136, 0.073, 0x47fdeb, a),
    joint,
  );
}

function billiards(ink, p, detail) {
  const a = p.fade;
  for (let sign = -1; sign <= 1; sign += 2) {
    const color = (p.index % 2 ? -1 : 1) === sign ? 0xf1f6ff : 0x191939;
    const w = sign * 0.15;
    ink.face(
      lane(ink, p, 0, -0.093, 0.29, color, a),
      lane(ink, p, w, -0.093, 0.29, color, a),
      lane(ink, p, w, 0.093, 0.29, color, a),
      lane(ink, p, 0, 0.093, 0.29, color, a),
    );
  }
  if (p.index % 3) return;
  const side = (p.index % 6 ? -1 : 1) * (0.54 - 0.32 * a);
  const x = p.x - side * p.dz;
  const z = p.z + side * p.dx;
  const y = p.y + 0.27 + 0.2 * sin(a * Math.PI) + (p.grounded ? p.slope * side * p.dx : 0);
  const r = 0.087 * Math.sqrt(a);
  const c = felt[(p.index / 3) % felt.length];
  disc(ink, x, y, z, r, c, 0x121631, a);
  disc(ink, x, y, z, r * 0.85, c, c, a);
  if (detail) {
    disc(ink, x, y, z, r * 0.41, 0xffffff, 0xe9ebfc, a, 0.08 * r, -0.09 * r, 7);
    ink.spark(x, y + r * 0.74, z, r * 0.32, 0xffffff, a);
  }
}

export function arcadeMark(ink, id, p, seconds, detail) {
  switch (id) {
    case 'comet':
      return meteor(ink, p, detail);
    case 'neon':
      return boost(ink, p, detail);
    case 'star':
      return medal(ink, p, seconds, detail);
    case 'pulse':
      return music(ink, p, seconds, detail);
    case 'eightball':
      return billiards(ink, p, detail);
  }
}

import * as T from '../lib/three/three.module.js';
import { sample } from './track.js';

const inks = {
  belt: '#409c9e',
  tide: '#c4a259',
  kick: '#3e9d74',
  hop: '#587da4',
  rough: '#ac7644',
  mire: '#524355',
  skid: '#78bcca',
  mirror: '#8164a8',
  limiter: '#506d9f',
  repel: '#ad5e87',
  guide: '#537b93',
  curl: '#4d8caa',
  turntable: '#ad677d',
  inlet: '#55aaa6',
  outlet: '#779963',
  scoop: '#7f999d',
  valve: '#9a5962',
};
function ink(p) {
  if (p.kind === 'exit' && p.skin === 'exit') return '#b16aff';
  if (p.kind === 'portal' || p.kind === 'exit') return p.skin === 'amber' ? '#ffae36' : '#2cddff';
  return inks[p.kind] || '#95886b';
}
const solid = (p) => ['peg', 'ram', 'rail'].includes(p.kind);
function pose(p, time) {
  const pulse = Math.sin(time * p.rate + p.phase);
  return {
    x: p.x + (p.kind === 'peg' ? pulse * p.travel : 0),
    z: p.z + (p.kind === 'ram' ? pulse * p.travel : 0),
    angle: p.angle + (p.kind === 'rail' ? pulse * p.travel : p.kind === 'scoop' ? pulse * 0.92 : 0),
    active: !p.rate || pulse >= 0,
    pulse,
  };
}

function pegModel(p, parent) {
  const r = p.radius,
    skin = p.skin;
  function mesh(geo, color, x, y, z) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.72, flatShading: true }));
    m.castShadow = true;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const drum = (top, base, height, y, color, n = 16) =>
    mesh(new T.CylinderGeometry(r * top, r * base, height, n), color, 0, y, 0);
  const box = (w, h, d, x, y, z, c) => mesh(new T.BoxGeometry(w, h, d), c, x, y, z);
  const orb = (size, y, color) => mesh(new T.IcosahedronGeometry(size, 1), color, 0, y, 0);
  const wood = '#93633f',
    gold = '#e4ae50',
    cream = '#fff0ca',
    iron = '#47545b';
  if (p.kind === 'rail') {
    const colors = {
      solar: '#314c89',
      rope: '#af895a',
      timber: wood,
      log: '#795037',
      fence: '#d09d64',
      steel: '#adbec3',
      bone: '#d7d2b3',
      grave: '#66777a',
      paddle: '#528e9c',
      shield: '#934b4a',
      stone: '#87908c',
      wafer: '#d89349',
      crystal: '#91cfc2',
      turnstile: '#88704e',
      paint: '#bc667b',
    };
    if (skin === 'crystal') {
      box(2 * r, 0.36, 0.44, 0, 0.18, 0, '#738e82');
      for (let i = 0; i < 9; i++) {
        const x = (i / 8 - 0.5) * 1.84 * r,
          height = 0.42 + 0.42 * (0.5 + 0.5 * Math.cos(i * 2.7));
        const gem = mesh(
          new T.CylinderGeometry(0.15, 0.23, height, 5),
          i % 2 ? '#82d1ca' : '#c6eadc',
          x,
          0.25 + height / 2,
          0,
        );
        const tip = mesh(new T.ConeGeometry(0.15, 0.3, 5), '#d7f4e3', x, 0.25 + height + 0.14, 0);
        gem.rotation.z = tip.rotation.z = 0.12 * Math.sin(i * 1.7);
      }
      return;
    }
    if (skin === 'solar') {
      drum(0.16, 0.2, 0.77, 0.39, iron);
      for (const side of [-1, 1]) {
        const x = side * r * 0.53;
        box(r * 0.91, 0.15, 1.04, x, 0.77, 0, '#a4b9c9');
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++)
            box(
              r * 0.203,
              0.047,
              0.29,
              x + (i - 1.5) * r * 0.218,
              0.865,
              (j - 1) * 0.321,
              (i + j) % 3 ? '#3b5b95' : '#617fb7',
            );
      }
      return;
    }
    if (skin === 'steel' || skin === 'rope' || skin === 'log' || skin === 'bone') {
      const beam = mesh(new T.CylinderGeometry(0.22, 0.22, 2 * r, 10), colors[skin], 0, 0.44, 0);
      beam.rotation.z = Math.PI / 2;
      for (const side of [-1, 1]) {
        if (skin === 'bone') {
          orb(0.31, 0.44, cream).position.x = side * r;
          orb(0.25, 0.62, cream).position.x = side * (r - 0.1);
        } else if (skin === 'rope') box(0.26, 0.9, 0.28, side * r, 0.45, 0, wood);
      }
      if (skin === 'steel') {
        beam.scale.x = 0.64;
        box(0.32, 0.33, 0.41, -r + 0.1, 0.44, 0, '#adbec3');
      }
      return;
    }
    const c = colors[skin];
    box(2 * r, 0.83, 0.43, 0, 0.49, 0, c);
    for (let i = -3; i <= 3; i++) {
      const x = (r * i) / 3.5;
      if (skin === 'shield') {
        box(0.48, 0.52, 0.06, x, 0.51, 0.245, i % 2 ? '#f5cb6b' : '#396c85');
      } else {
        const trim = box(
          0.085,
          0.78,
          0.47,
          x,
          0.5,
          0,
          skin === 'solar' ? '#95aec6' : skin === 'crystal' ? '#eaffea' : cream,
        );
        if (skin === 'rope' || skin === 'wafer') trim.rotation.z = 0.27;
      }
    }

    if (skin === 'fence' || skin === 'turnstile') drum(0.16, 0.18, 1.18, 0.59, wood);
    if (skin === 'turnstile')
      for (const x of [-r * 0.6, 0, r * 0.6]) box(0.13, 0.04, 0.48, x, 0.94, 0, '#81e2aa');
    return;
  }
  switch (skin) {
    case 'buoy':
    case 'greenBuoy': {
      const c = skin === 'buoy' ? '#e34837' : '#129973';
      drum(0.99, 1, 0.155, 0.078, iron);
      drum(0.87, 1, 0.18, 0.23, c);
      drum(0.8, 0.87, 0.13, 0.38, cream);
      drum(0.47, 0.8, 0.52, 0.7, c);
      drum(0.46, 0.51, 0.1, 0.97, cream);
      drum(0.48, 0.46, 0.085, 1.055, c);
      drum(0.12, 0.21, 0.23, 1.2, iron);
      const lantern = drum(0.155, 0.155, 0.18, 1.377, '#ffc752', 12);
      lantern.material.emissive.set('#ff8c21');
      lantern.material.emissiveIntensity = 0.9;
      drum(0.145, 0.195, 0.065, 1.49, iron);
      for (const sign of [-1, 1]) box(0.04, 0.42, 0.043, sign * r * 0.32, 1.254, 0, iron);
      const rail = mesh(new T.TorusGeometry(0.32 * r, 0.023, 6, 16), iron, 0, 1.44, 0);
      rail.rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const eye = mesh(
          new T.SphereGeometry(0.036, 6, 5),
          '#d0ca99',
          Math.sin(a) * r * 0.975,
          0.18,
          Math.cos(a) * r * 0.975,
        );
        eye.scale.y = 0.74;
      }
      break;
    }
    case 'bollard':
    case 'stump':
      drum(0.73, 1, 0.26, 0.13, wood);
      drum(0.76, 0.7, 1.03, 0.73, skin === 'stump' ? wood : iron);
      drum(0.9, 0.84, 0.18, 1.35, skin === 'stump' ? '#e3b476' : gold);
      break;
    case 'barrel': {
      const roller = new T.Group();
      parent.add(roller);
      roller.position.y = 0.79 * r;
      const lathe = new T.LatheGeometry(
        [
          [-0.72, 0.65],
          [-0.65, 0.72],
          [-0.35, 0.8],
          [0, 0.84],
          [0.35, 0.8],
          [0.65, 0.72],
          [0.72, 0.65],
        ].map(([z, rad]) => new T.Vector2(rad * r, z * r)),
        16,
      );
      const shell = mesh(lathe, wood, 0, 0, 0);
      shell.rotation.x = Math.PI / 2;
      roller.add(shell);
      for (const z of [-0.7, -0.43, 0.43, 0.7]) {
        const band = mesh(
          new T.CylinderGeometry(
            (Math.abs(z) > 0.6 ? 0.7 : 0.805) * r,
            (Math.abs(z) > 0.6 ? 0.7 : 0.805) * r,
            0.1 * r,
            16,
          ),
          Math.abs(z) > 0.6 ? '#ab8053' : iron,
          0,
          0,
          z * r,
        );
        band.rotation.x = Math.PI / 2;
        roller.add(band);
      }
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const stave = box(
          0.035,
          0.035,
          1.02 * r,
          Math.sin(a) * 0.812 * r,
          Math.cos(a) * 0.812 * r,
          0,
          '#6d4c38',
        );
        roller.add(stave);
      }
      return (t) => {
        roller.rotation.z = (-Math.sin(t * p.rate + p.phase) * p.travel) / (0.84 * r);
      };
    }
    case 'jar':
      drum(1, 0.7, 0.67, 0.335, wood);
      drum(0.71, 1, 0.64, 0.99, skin === 'jar' ? '#ca7751' : wood);
      for (const y of [0.35, 1.04]) drum(0.93, 0.93, 0.12, y, skin === 'jar' ? '#f0d48a' : iron);
      drum(0.7, 0.74, 0.12, 1.36, skin === 'jar' ? '#793f32' : '#c08f56');
      break;
    case 'pancake':
    case 'cookie':
    case 'cake':
      for (let i = 0; i < 3; i++) {
        const thick = skin === 'pancake' ? 0.19 : 0.37;
        drum(0.98 - i * 0.035, 1 - i * 0.035, thick, (i + 0.5) * thick, i % 2 ? '#bd7943' : '#dfab6c');
        drum(0.95, 0.97, 0.055, (i + 1) * thick, skin === 'cake' ? '#f9aac1' : '#f1cc86');
      }
      if (skin === 'pancake') box(0.43, 0.11, 0.34, 0, 0.64, 0, '#ffe282');
      else orb(0.2, 1.23, skin === 'cake' ? '#cb5868' : '#74503b');
      break;
    case 'tower':
      drum(0.8, 1, 0.29, 0.145, '#809097');
      drum(0.76, 0.87, 1.05, 0.8, '#94a3a0');
      drum(0.99, 0.88, 0.18, 1.4, '#adb9b0');
      for (let i = 0; i < 6; i++)
        box(
          0.34,
          0.23,
          0.32,
          r * 0.77 * Math.cos((i * Math.PI) / 3),
          1.59,
          r * 0.77 * Math.sin((i * Math.PI) / 3),
          '#a7b3a8',
        );
      break;
    case 'bishop':
    case 'bell':
      drum(1, 0.98, 0.17, 0.1, gold);
      drum(skin === 'bell' ? 0.43 : 0.31, 0.94, 0.85, 0.61, skin === 'bell' ? '#c78a42' : '#674b45');
      if (skin === 'bishop') {
        orb(0.44, 1.18, '#8e6856');
        orb(0.15, 1.62, cream);
      } else {
        drum(0.25, 0.44, 0.24, 1.12, gold);
        orb(0.15, 1.39, wood);
      }
      break;
    case 'dish':
    case 'crater':
    case 'rock':
      if (skin === 'dish') {
        drum(0.65, 0.94, 0.3, 0.15, iron);
        drum(0.16, 0.28, 0.8, 0.67, iron);
        const dish = drum(1, 0.27, 0.39, 1.16, '#a8c8d2');
        dish.rotation.z = 0.29;
        orb(0.11, 1.58, gold);
      } else if (skin === 'crater') {
        drum(0.94, 1, 0.47, 0.235, '#81768b', 10);
        drum(0.63, 0.9, 0.13, 0.53, '#544e66', 10);
      } else {
        const rock = orb(r, 0.73, '#808980');
        rock.scale.y = 0.94;
        rock.rotation.y = 0.6;
      }
      break;
    case 'wisp':
    case 'candle':
      drum(0.67, 0.94, 0.21, 0.115, iron);
      drum(0.53, 0.67, 0.72, 0.56, skin === 'wisp' ? '#456168' : cream);
      orb(r * 0.7, 1.15, skin === 'wisp' ? '#8df3d7' : '#ffc571');
      mesh(new T.ConeGeometry(r * 0.39, 0.43, 8), '#fff2b0', 0, 1.5, 0);
      break;
    case 'tire':
    case 'brush':
    case 'poster':
      for (let i = 0; i < 5; i++)
        drum(
          i % 2 ? 0.89 : 1,
          i % 2 ? 0.89 : 1,
          skin === 'tire' ? 0.18 : 0.29,
          (i + 0.5) * (skin === 'tire' ? 0.18 : 0.29),
          skin === 'tire'
            ? i % 2
              ? '#4e4e53'
              : '#333746'
            : skin === 'brush'
              ? i % 2
                ? '#ec98a0'
                : '#5dc2cc'
              : ['#43586b', '#f4be56', '#d96468', '#94c4c6', '#526476'][i],
        );
      break;
    case 'grave':
      box(1.7 * r, 1.28, r, 0, 0.64, 0, '#778387');
      orb(r * 0.8, 1.13, '#889598');
      break;
    case 'cone':
      drum(0.11, 0.87, 1.36, 0.68, '#ed8758');
      drum(0.36, 0.44, 0.19, 0.88, cream);
      break;
    case 'timber':
      drum(0.82, 0.93, 1.2, 0.6, wood);
      drum(0.93, 0.97, 0.16, 1.16, iron);
      break;
  }
}

// Paint the field emblem both on the ground mesh and in the overhead fallback.
function emblem(ctx, p) {
  const { kind } = p;
  ctx.lineWidth = 0.075;
  ctx.strokeStyle = '#fff0c8';
  ctx.fillStyle = '#fff0c8';
  const line = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  const ring = (r, a = 0, b = 2 * Math.PI) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, a, b);
    ctx.stroke();
  };
  if (kind === 'portal' || kind === 'exit') {
    ctx.strokeStyle = '#ffffff';
    if (kind === 'exit') {
      line([[-0.42, -0.02], [0, -0.5], [0.42, -0.02]]);
      line([[0, -0.46], [0, 0.53]]);
    } else {
      for (let i = 0; i < 3; i++) {
        ctx.rotate(Math.PI * 2 / 3);
        line([[0, -0.25], [0.31, -0.45], [0.17, -0.59]]);
        ring(0.65, -1.32, 0.05);
      }
    }
    return;
  }
  if (['belt', 'kick', 'tide', 'guide', 'scoop', 'valve'].includes(kind)) {
    for (const y of [-0.22, 0.19])
      line([
        [-0.39, y + 0.16],
        [0, y - 0.14],
        [0.39, y + 0.16],
      ]);
    if (kind === 'guide')
      for (const x of [-0.57, 0.57])
        line([
          [x, -0.44],
          [x, 0.44],
        ]);
  } else if (['rough', 'skid', 'mire'].includes(kind)) {
    for (let i = -2; i <= 2; i++) {
      const y = i * 0.21;
      line([
        [-0.5, y + 0.08],
        [-0.2, y - 0.04],
        [0.15, y + 0.06],
        [0.5, y - 0.08],
      ]);
    }
  } else if (['hop', 'limiter', 'mirror'].includes(kind)) {
    line([
      [-0.5, 0.34],
      [0, -0.45],
      [0.5, 0.34],
    ]);
    if (kind === 'hop')
      line([
        [-0.37, 0.48],
        [0.37, 0.48],
      ]);
    if (kind === 'limiter')
      line([
        [-0.48, -0.01],
        [0.48, -0.01],
      ]);
    if (kind === 'mirror')
      line([
        [0, -0.56],
        [0, 0.54],
      ]);
  } else {
    ring(0.54, 0.26, Math.PI * 1.72);
    ring(0.32, -2, 2.38);
    if (kind === 'repel')
      for (let i = 0; i < 4; i++) {
        line([
          [0, -0.4],
          [0, -0.68],
        ]);
        ctx.rotate(Math.PI / 2);
      }
    if (kind === 'turntable' || kind === 'curl')
      line([
        [0.08, -0.65],
        [0.38, -0.47],
        [0.16, -0.31],
      ]);
  }
}

function tileTexture(p, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const c = canvas.getContext('2d');
  c.translate(96, 96);
  c.scale(93, 93);
  c.fillStyle = p.kind === 'rough' && theme === 'kitchen' ? '#d5a448' : ink(p);
  if (p.kind === 'portal' || p.kind === 'exit') {
    const color = ink(p);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, p.kind === 'portal' ? '#0d0a28' : color);
    glow.addColorStop(.58, p.skin === 'amber' ? '#762233' : '#172278');
    glow.addColorStop(.79, color);
    glow.addColorStop(.89, '#ffffff');
    glow.addColorStop(1, color);
    c.fillStyle = glow;
  }
  c.beginPath();
  c.arc(0, 0, 1, 0, 2 * Math.PI);
  c.fill();
  c.strokeStyle = '#f6dcab';
  c.lineWidth = 0.034;
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.arc(0, 0, 0.9, (i * Math.PI) / 8, (i * Math.PI) / 8 + 0.22);
    c.stroke();
  }
  // The field's perimeter belongs to the world, the center stays readable from the tee.
  const accents = {
    harbor: '#ffe7a4',
    kitchen: '#fff1d2',
    lunar: '#a7eff4',
    comic: '#ffdb5b',
    alpine: '#eaf8fd',
    oasis: '#ffe5ac',
    castle: '#e1d3ac',
    spooky: '#a8edce',
  };
  c.fillStyle = accents[theme];
  for (let i = 0; i < 12; i++) {
    c.save();
    c.rotate((i * Math.PI) / 6);
    c.translate(0, -0.75);
    if (theme === 'spooky' || theme === 'lunar') {
      c.beginPath();
      c.moveTo(0, -0.07);
      c.lineTo(0.035, 0.05);
      c.lineTo(-0.035, 0.05);
      c.fill();
    } else if (theme === 'kitchen' && p.kind === 'turntable') {
      c.fillStyle = i % 2 ? '#fef4d4' : '#c95c68';
      c.beginPath();
      c.arc(0, 0, 0.065, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillRect(-0.06, -0.019, 0.12, 0.038);
    }
    c.restore();
  }
  emblem(c, p);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function fieldMesh(h, p, theme) {
  const positions = [],
    uv = [],
    indices = [];
  // Sample the ribbon around the disc so markings follow climbs and crests.
  for (let row = 0; row <= 6; row++)
    for (let col = 0; col <= 32; col++) {
      const a = (col * Math.PI) / 16,
        dx = (row / 6) * Math.sin(a),
        dz = (row / 6) * Math.cos(a);
      const x = p.x + dx * p.radius,
        z = p.z + dz * p.radius;
      positions.push(x, sample(h.track, z).y + 0.041, z);
      uv.push(0.5 + 0.5 * dx, 0.5 - 0.5 * dz);
      if (row && col) {
        const i = row * 33 + col;
        indices.push(i - 34, i - 33, i, i - 34, i, i - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const map = tileTexture(p, theme);
  map.center.set(0.5, 0.5);
  return new T.Mesh(
    g,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: true, depthWrite: false }),
  );
}

function spoonModel(root, h, p) {
  const spoon = new T.Group();
  spoon.position.set(p.x, sample(h.track, p.z).y + 0.07, p.z);
  const metal = new T.MeshStandardMaterial({ color: '#d7dcd3', metalness: 0.45, roughness: 0.36 });
  const bowl = new T.Mesh(new T.TorusGeometry(p.radius * 0.7, 0.095, 7, 30), metal);
  bowl.rotation.x = Math.PI / 2;
  bowl.scale.y = 0.8;
  spoon.add(bowl);
  const handle = new T.Mesh(new T.BoxGeometry(0.24, 0.12, p.radius * 1.35), metal);
  handle.position.z = p.radius * 1.16;
  spoon.add(handle);
  root.add(spoon);
  return spoon;
}

// A pair is identified by colour. The entrance spirals inward, the outlet keeps
// its real firing direction visible. A split halo floats over each endpoint.
function portalHalo(root, h, p) {
  const halo = new T.Group();
  const surface = sample(h.track, p.z);
  const slope = (sample(h.track, p.z + .1).y - sample(h.track, p.z - .1).y) * 5;
  halo.position.set(p.x, surface.y, p.z);
  halo.rotation.x = -Math.atan(slope);
  const material = new T.MeshBasicMaterial({ color: ink(p), side: T.DoubleSide });
  for (let i = 0; i < 2; i++) {
    const arc = new T.Mesh(new T.RingGeometry(.87, .96, 24, 1, i * Math.PI, 2.45), material);
    arc.rotation.x = -Math.PI / 2;
    halo.add(arc);
  }
  root.add(halo);
  return (t) => {
    const wave = .5 + .5 * Math.sin(t * 3);
    halo.rotation.y = t * (p.kind === 'portal' ? -1.7 : 1.7);
    halo.position.y = surface.y + .16 + .26 * wave;
    halo.scale.setScalar(p.radius * (1 - wave * .14));
  };
}

function phaseWall(root, h, p) {
  const panel = new T.Group();
  panel.position.set(p.x, sample(h.track, p.z).y, p.z);
  panel.rotation.y = -p.angle;
  root.add(panel);
  // Repeat a single small texture across the entire membrane, including XXL gates.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const glow = c.createLinearGradient(0, 0, 0, 128);
  for (const [at, color] of [[0, '#fff0f8'], [.1, '#ff1684ce'], [.5, '#ab1d9e59'], [.9, '#fa2693cb'], [1, '#ffb2da']])
    glow.addColorStop(at, color);
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#fffaff50';
  c.lineWidth = 2;
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo(i * 32, 0);
    c.lineTo(i * 32 + 128, 128);
    c.stroke();
  }
  c.strokeStyle = '#fff5ea';
  c.lineWidth = 8;
  for (const x of [36, 64]) {
    c.beginPath();
    c.moveTo(x, 35);
    c.lineTo(x + 24, 64);
    c.lineTo(x, 93);
    c.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = Math.max(1, Math.round(p.radius * 1.2));
  const veil = new T.Mesh(
    new T.PlaneGeometry(p.radius * 2, 1.65),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  veil.position.y = .825;
  panel.add(veil);
  for (const side of [-1, 1]) {
    const edge = new T.Mesh(new T.CylinderGeometry(.11, .13, 1.72, 8), new T.MeshStandardMaterial({ color: '#901267' }));
    edge.position.set(side * p.radius, .86, 0);
    panel.add(edge);
    const light = new T.Mesh(new T.OctahedronGeometry(.2), new T.MeshBasicMaterial({ color: '#ffb5f0' }));
    light.position.set(side * p.radius, 1.83, 0);
    panel.add(light);
  }
  return (time) => { map.offset.x = -time * .45; };
}

export function trickActors(root, h, theme) {
  const updates = [];
  for (const p of h.tricks || []) {
    if (p.kind === 'ghost') {
      updates.push(phaseWall(root, h, p));
    } else if (solid(p)) {
      const group = new T.Group();
      const animateProp = pegModel(p, group);
      root.add(group);
      const place = (t) => {
        const s = pose(p, t);
        group.position.set(s.x, sample(h.track, s.z).y, s.z);
        group.rotation.y = -s.angle;
        animateProp?.(t);
      };
      place(0);
      if (p.rate) updates.push(place);
    } else {
      const field = fieldMesh(h, p, theme);
      root.add(field);
      if (p.kind === 'portal' || p.kind === 'exit') {
        const animate = portalHalo(root, h, p);
        field.material.map.rotation = -p.angle;
        updates.push((time) => {
          animate(time);
          if (p.kind === 'portal') field.material.map.rotation = time * 1.4;
        });
        continue;
      }
      const pointer = p.kind === 'scoop' ? spoonModel(root, h, p) : null;
      const update = (t) => {
        const s = pose(p, t);
        if (pointer) pointer.rotation.y = -s.angle;
        field.material.opacity = s.active || ['scoop', 'tide'].includes(p.kind) ? 0.98 : 0.37;
        field.material.map.rotation =
          -s.angle + (p.kind === 'tide' && !s.active ? Math.PI : 0) + (p.kind === 'turntable' ? t * 0.9 : 0);
      };
      update(0);
      if (p.rate || p.kind === 'turntable') updates.push(update);
    }
  }
  return (time) => {
    for (const update of updates) update(time);
  };
}

export function paintTricks(ctx, pieces, time) {
  for (const p of pieces || []) {
    const s = pose(p, time);
    ctx.save();
    ctx.translate(s.x, s.z);
    ctx.rotate(s.angle);
    if (p.kind === 'rail' || p.kind === 'ghost') {
      ctx.lineWidth = 0.44;
      ctx.lineCap = 'round';
      ctx.strokeStyle = p.kind === 'ghost' ? '#ff1684' : '#5e5657';
      ctx.beginPath();
      ctx.moveTo(-p.radius, 0);
      ctx.lineTo(p.radius, 0);
      ctx.stroke();
    } else {
      ctx.scale(p.radius, p.radius);
      ctx.fillStyle = solid(p) ? '#695951' : ink(p);
      ctx.globalAlpha = s.active || solid(p) || p.kind === 'scoop' || p.kind === 'tide' ? 1 : 0.42;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, 2 * Math.PI);
      ctx.fill();
      if (!solid(p)) {
        if (p.kind === 'tide' && !s.active) ctx.rotate(Math.PI);
        emblem(ctx, p);
      }
    }
    ctx.restore();
  }
}

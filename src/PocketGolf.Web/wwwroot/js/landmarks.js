// All scenery is outside the playable rail. It shares the course's batched geometry.
export function landmarks(g, theme, hole, kit) {
  const { block, shape, group, rock, round, peak, taper, ball } = kit;
  const w = hole.width / 2,
    l = hole.length / 2;
  const timber = '#956140',
    dark = '#493746',
    cream = '#ffe6bc',
    gold = '#efaa4b';
  const random = (i) => {
    const n = Math.sin(i * 12.9898 + hole.length * 1.73) * 43758.5453;
    return n - Math.floor(n);
  };
  function palm(x, z, size) {
    const tree = group(g, x, 0, z, size);
    for (let i = 0; i < 8; i++)
      shape(
        tree,
        round,
        i % 2 ? timber : '#b98755',
        i * 0.065,
        i * 0.61,
        0,
        0.32 - i * 0.015,
        0.68,
        0.32 - i * 0.015,
      );
    for (let i = 0; i < 9; i++) {
      const leaf = group(tree, 0.47, 4.7, 0, 1, i * 0.698);
      for (let j = 0; j < 4; j++) {
        const blade = shape(
          leaf,
          rock,
          ['#28765e', '#3d9b6b', '#67af66'][i % 3],
          0,
          0.55 * Math.sin(j * 0.92),
          0.57 + j * 0.73,
          0.43 - j * 0.04,
          0.12,
          0.87,
        );
        blade.rotation.x = j * 0.19 - 0.24;
      }
    }
    for (let i = 0; i < 3; i++)
      shape(tree, rock, '#79503b', 0.4 + i * 0.21, 4.43, -0.14 + (i % 2) * 0.28, 0.29, 0.34, 0.29);
  }
  function stall(x, z, color, yaw) {
    const p = group(g, x, 0, z, 1, yaw);
    for (const a of [-1, 1]) for (const b of [-1, 1]) block(p, timber, a * 1.9, 1.35, b * 1.3, 0.14, 3, 0.14);
    block(p, timber, 0, 1, 1, 4.2, 0.23, 1.1);
    for (let i = 0; i < 8; i++) {
      const c = i % 2 ? cream : color;
      block(p, c, -1.89 + i * 0.54, 3.05, 0, 0.55, 0.13, 3.2).rotation.x = 0.1;
      block(p, c, -1.89 + i * 0.54, 2.77, 1.56, 0.54, 0.42, 0.09);
      shape(p, rock, ['#e47842', '#bc5656', '#82995a'][i % 3], -1.6 + i * 0.46, 1.31, 1, 0.28, 0.24, 0.31);
    }
  }
  function flowers(x, z, n) {
    for (let i = 0; i < n; i++) {
      const dx = x + (random(i + 71) - 0.5) * 3.3,
        dz = z + (random(i + 31) - 0.5) * 3;
      shape(g, peak, '#518359', dx, 0.22, dz, 0.085, 0.6, 0.085);
      for (let k = 0; k < 4; k++)
        shape(
          g,
          rock,
          ['#ffd46f', '#d58099', '#fbe9cc'][i % 3],
          dx + Math.cos(k * 1.57) * 0.105,
          0.48,
          dz + Math.sin(k * 1.57) * 0.105,
          0.11,
          0.07,
          0.11,
        );
    }
  }
  if (theme === 'harbor') {
    const ship = group(g, -w - 9, -0.35, -4, 1.3, -0.17);
    shape(ship, rock, '#573f36', 0, 1, 0, 2.9, 1.55, 7.7);
    block(ship, '#c69b6b', 0, 2, 0, 3.9, 0.26, 11);
    for (let i = 0; i < 9; i++) {
      block(ship, timber, 0, 2.18, -4.8 + i * 1.15, 3.75, 0.12, 0.99);
      for (const side of [-1, 1]) block(ship, gold, side * 2.08, 1.35, -4.4 + i * 1.05, 0.08, 0.23, 0.39);
    }
    for (const z of [-2.7, 2.9]) {
      shape(ship, round, timber, 0, 5.7, z, 0.14, 8, 0.14);
      for (let i = 0; i < 7; i++) {
        const a = i / 6;
        block(
          ship,
          i % 2 ? '#b54a46' : cream,
          -2.16 + i * 0.72,
          6.45,
          z + 0.3 * Math.sin(a * Math.PI),
          0.73,
          3.1,
          0.16,
        );
      }
      block(ship, timber, 0, 8.1, z, 5.2, 0.16, 0.16);
      block(ship, '#34434b', 0.67, 9.25, z, 1.45, 0.65, 0.1);
      for (const side of [-1, 1])
        block(ship, '#705a43', side * 0.98, 5.14, z, 0.055, 6.5, 0.055).rotation.z = side * 0.29;
    }
    const light = group(g, 3, 0, -l - 9, 1.3);
    for (let i = 0; i < 6; i++)
      shape(
        light,
        round,
        i % 2 ? '#cf594b' : cream,
        0,
        0.75 + i * 1.45,
        0,
        1.65 - i * 0.1,
        1.5,
        1.65 - i * 0.1,
      );
    shape(light, round, dark, 0, 8.77, 0, 1.55, 0.3, 1.55);
    shape(light, round, '#ffd978', 0, 9.43, 0, 0.91, 1.22, 0.91);
    shape(light, taper, '#b94741', 0, 10.55, 0, 1.5, 1.23, 1.5);
    for (let i = 0; i < 23; i++) {
      block(g, '#ae805e', w + 3.1, 0, -l + i * 1.5, 4, 0.27, 1.36);
      if (i % 3 === 0)
        for (const side of [-1, 1])
          shape(g, round, timber, w + 3.1 + side * 1.85, 0.13, -l + i * 1.5, 0.24, 1.85, 0.24);
      block(
        g,
        '#86d7d0',
        -w - 5 - random(i) * 24,
        -0.05,
        -l + random(i + 55) * hole.length,
        1.3 + random(i + 1) * 2,
        0.1,
        0.15,
      );
    }
    for (let i = 0; i < 5; i++) {
      shape(g, rock, '#deb778', w + i * 4, 0.2, -l - 11 - i, 5, 1.4, 4);
      palm(w + i * 4, -l - 11 - i, 1.1);
    }
  } else if (theme === 'lunar') {
    for (let i = 0; i < 75; i++) {
      const x = (random(i + 5) - 0.5) * 135,
        z = -l - 22 - random(i + 9) * 35,
        y = 5 + random(i + 37) * 31;
      shape(g, rock, i % 4 ? '#ebdcca' : '#9dd5ea', x, y, z, 0.1 + (i % 3) * 0.045, 0.1, 0.1);
    }
    shape(g, ball, '#df977e', -17, 16, -l - 24, 4.9, 4.9, 4.9);
    const ring = shape(g, kit.ring, '#f3c790', -17, 16, -l - 24, 7, 7, 0.38);
    ring.rotation.x = 1.2;
    ring.rotation.z = 0.24;
    for (let i = 0; i < 3; i++) {
      const x = w + 5 + (i % 2) * 4,
        z = -l + i * 8;
      shape(g, ball, '#c6d9db', x, 0.55, z, 3.6, 2.55, 3.6);
      shape(g, round, '#395867', x, 0.85, z, 3.56, 0.45, 3.56);
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        shape(g, rock, '#65b6c7', x + 2.9 * Math.cos(a), 1.85, z + 2.9 * Math.sin(a), 0.68, 0.54, 0.68);
      }
    }
    for (let i = 0; i < 4; i++) {
      const array = group(g, -w - 4, 0, -l + i * 7, 1, -0.28);
      block(array, '#8e98a5', 0, 1.1, 0, 0.24, 2.5, 0.24);
      const panel = group(array, 0, 2.65, 0);
      panel.rotation.x = -0.24;
      block(panel, '#b4cecb', 0, 0, 0, 5.1, 0.16, 3.3);
      for (let u = 0; u < 5; u++)
        for (let v = 0; v < 3; v++)
          block(panel, (u + v) % 2 ? '#456695' : '#344e83', u - 2, 0.1, v - 1, 0.91, 0.08, 0.88);
    }
    for (let i = 0; i < 28; i++)
      shape(
        g,
        rock,
        '#77778c',
        (i % 2 ? 1 : -1) * (w + 3 + random(i) * 16),
        0.2,
        -l + random(i + 45) * hole.length,
        1,
        0.7 + random(i + 17),
        1.3,
      );
  } else if (theme === 'oasis') {
    for (let i = 0; i < 9; i++)
      palm(
        (i % 2 ? 1 : -1) * (w + 3 + random(i) * 6),
        -l + random(i + 11) * hole.length,
        1 + random(i + 7) * 0.5,
      );
    for (let i = 0; i < 4; i++)
      stall(-13 + i * 8, -l - 6, ['#ca5d53', '#359a91', '#6b80ac', '#d29a49'][i], (i - 2) * 0.1);
    for (let i = 0; i < 8; i++)
      shape(
        g,
        kit.pyramid,
        i % 2 ? '#e7b576' : '#c89162',
        -44 + i * 12,
        2,
        -l - 21 - random(i) * 12,
        8 + random(i) * 6,
        13 + random(i + 2) * 10,
        9,
        0.78,
      );
    shape(g, round, '#50bcb1', w + 10, 0, 2, 7, 0.18, 12);
  } else if (theme === 'kitchen') {
    for (let i = 0; i < 7; i++) {
      const x = -w - 3 - (i % 2) * 1.4,
        z = -l + 3 + i * 3.1;
      const pastry = shape(g, kit.ring, '#bd8656', x, 0.53, z, 1.34, 1.34, 1);
      pastry.rotation.x = Math.PI / 2;
      const icing = shape(g, kit.ring, i % 2 ? '#ea8caa' : '#d9b3e4', x, 0.75, z, 1.32, 1.32, 0.62);
      icing.rotation.x = Math.PI / 2;
      for (let k = 0; k < 14; k++) {
        const a = k * 0.449;
        block(
          g,
          ['#ffdf79', '#ffeff0', '#73bec9'][k % 3],
          x + 1.32 * Math.cos(a),
          0.94,
          z + 1.32 * Math.sin(a),
          0.19,
          0.06,
          0.085,
          a,
        );
      }
    }
    for (let i = 0; i < 30; i++)
      block(
        g,
        '#edd3a2',
        w + 0.8 + random(i) * 4,
        0.1,
        -l + random(i + 40) * hole.length,
        0.17,
        0.17,
        0.2,
        i,
      );
  } else if (theme === 'castle') {
    for (let i = 0; i < 11; i++) {
      const x = -w + (i * (2 * w)) / 10;
      for (let j = 0; j < 3; j++)
        block(g, '#ad9ba4', x + (j % 2) * 0.37, j * 0.91 + 1, -l - 3.41, 1.05, 0.4, 0.1);
    }
    for (const side of [-1, 1]) {
      const x = side * (w + 1.4);
      for (let i = 0; i < 4; i++) {
        const z = -l + 3 + i * 7;
        block(g, timber, x, 1.6, z, 0.13, 3.4, 0.13);
        block(g, gold, x, 3.1, z, 0.88, 0.12, 0.14);
        block(g, '#ae435b', x, 2.36, z, 0.75, 1.36, 0.1);
        block(g, gold, x, 2.4, z + 0.08, 0.14, 0.82, 0.08);
      }
      stall(side * (w + 8), -l * 0.25, '#93445e', side * 1.4);
    }
  } else if (theme === 'comic') {
    stall(w + 4, -3, '#ea6986', -0.9);
    for (let i = 0; i < 7; i++) {
      const x = -w - 2,
        z = -l + i * 4.4;
      block(g, '#3f6980', x, 0.67, z, 0.16, 1.55, 0.16);
      block(g, '#e76559', x, 1.55, z, 0.72, 0.54, 0.81);
      block(g, '#ffe2a2', x, 1.57, z + 0.42, 0.44, 0.07, 0.04);
    }
    for (let i = 0; i < 8; i++) flowers(w + 2 + (i % 2) * 2, -l + 3 + i * 3.4, 5);
  } else if (theme === 'spooky') {
    for (let i = 0; i < 35; i++) {
      const x = (i % 2 ? 1 : -1) * (w + 1.7 + random(i) * 4),
        z = -l + random(i + 37) * hole.length,
        s = 0.4 + random(i + 4) * 0.7;
      shape(g, round, '#c0c5ad', x, 0.35 * s, z, 0.12 * s, 0.85 * s, 0.12 * s);
      shape(g, taper, i % 2 ? '#8cd5bf' : '#ae80ac', x, 0.9 * s, z, 0.68 * s, 0.45 * s, 0.68 * s);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 14; i++) {
        const x = side * (w + 2),
          z = -l + i * 2.1;
        block(g, dark, x, 0.85, z, 0.12, 1.9, 0.14);
        shape(g, peak, '#847388', x, 1.91, z, 0.23, 0.48, 0.23);
        block(g, dark, x, 1.12, z + 1, 0.12, 0.11, 2.08);
      }
  } else {
    for (let i = 0; i < 14; i++)
      flowers((i % 2 ? 1 : -1) * (w + 2 + random(i) * 3), -l + random(i + 39) * hole.length, 6);
    for (let i = 0; i < 3; i++) {
      const x = w + 5,
        z = -l + i * 9;
      block(g, timber, x, 1.1, z, 3, 0.18, 1.6);
      for (const s of [-1, 1]) {
        block(g, '#bc9469', x, 0.62, z + s * 1.2, 3.3, 0.2, 0.44);
        block(g, timber, x + s * 0.9, 0.52, z, 0.26, 1.1, 1.8);
      }
    }
  }
}

// Silhouette, mid-distance landmarks and low banks are part of the static batch.
// Keep high props beyond the camera's orbit, and everything else outside the rail.
export function outskirts(g, theme, hole, kit) {
  const { block, shape, group, rock, peak, tube, taper, sample, pine, deadTree } = kit;
  const edge = hole.width * 0.5;
  const end = hole.length * 0.5;
  const seed = Array.from(hole.name).reduce((a, c) => a + c.charCodeAt(0), 0);
  function random(i) {
    const value = Math.sin(i * 12.911 + seed * 3.47) * 43758.5453;
    return value - Math.floor(value);
  }
  const ivory = '#ffebbc',
    night = '#3d4357',
    gold = '#f5b556';
  const lowHills = {
    harbor: ['#4a8f84', '#679e8e'],
    alpine: ['#548577', '#669b80'],
    lunar: ['#514d69', '#635f7c'],
    spooky: ['#444565', '#4b4d69'],
    castle: ['#62826e', '#789879'],
    oasis: ['#d99064', '#edaf77'],
    comic: ['#72ac77', '#82b47e'],
  };
  if (theme !== 'kitchen') {
    // A broken skyline in all directions, including after a long bank shot.
    const hills = lowHills[theme];
    for (let i = 0; i < 32; i++) {
      const angle = (i * Math.PI) / 16,
        // Even the largest outcrop must clear every corner of an XXL course.
        dist = Math.max(48, Math.hypot(edge, end) + 22) + random(i) * 18;
      const height = (theme === 'harbor' ? 3 : 5) + random(i + 43) * 7;
      shape(
        g,
        rock,
        hills[i % 2],
        Math.sin(angle) * dist,
        -2,
        Math.cos(angle) * dist,
        14 + 6 * random(i + 103),
        height,
        13,
        angle + 0.18,
      );
    }
  }

  if (theme === 'harbor') {
    // A fishing village and moored sloops on the far shore.
    for (const side of [-1, 1]) {
      const quay = group(g, side * 16, 0, -end - 14, 1, -side * 0.19);
      shape(quay, rock, '#a37f66', 0, -0.8, 0, 13, 2.1, 6.6);
      block(quay, '#a37e58', 0, 0.76, 3.8, 20, 0.25, 2.1);
      for (let i = 0; i < 5; i++) {
        const hut = group(quay, (i - 2) * 3.8, 1, random(i + 81) * 1.3, 1, random(i) * 0.15);
        const height = 2.1 + random(i + 23 * side) * 2.4;
        block(
          hut,
          ['#cc7354', '#99c3bb', '#eeb967', '#db8769', '#6c9eac'][(i + (side === 1 ? 2 : 0)) % 5],
          0,
          height / 2,
          0,
          3.35,
          height,
          3.5,
        );
        for (const s of [-1, 1]) {
          block(hut, s === -1 ? '#864b46' : '#a45a47', s * 0.88, height + 0.37, 0, 2.22, 0.25, 4).rotation.z =
            -s * 0.49;
          block(hut, ivory, s * 0.94, height * 0.62, 1.77, 0.76, 0.93, 0.1);
          block(hut, '#425c72', s * 0.94, height * 0.62, 1.84, 0.58, 0.74, 0.08);
          block(hut, ivory, s * 0.94, height * 0.62, 1.9, 0.045, 0.77, 0.04);
        }
        block(hut, '#775049', 0, 0.72, 1.78, 0.74, 1.46, 0.1);
        block(hut, '#765348', 1, height + 0.55, -0.4, 0.4, 1.8, 0.4);
        block(quay, '#6b4c40', (i - 2) * 4.2, 0.65, 4.78, 0.25, 2, 0.25);
      }
    }
    for (let i = 0; i < 6; i++) {
      const skiff = group(
        g,
        (i % 2 ? 1 : -1) * (edge + 10 + random(i) * 18),
        0,
        -end - 4 + random(i + 16) * 32,
        0.75 + random(i + 12) * 0.48,
        i * 0.6,
      );
      shape(skiff, rock, '#7c4837', 0, 0.19, 0, 1.2, 0.64, 2.7);
      block(skiff, '#6e5043', 0, 2.18, 0, 0.105, 4.6, 0.105);
      for (let j = 0; j < 7; j++) {
        const width = 1.6 - j * 0.195;
        block(skiff, i % 2 ? ivory : '#ec8866', -width * 0.5, 1.07 + j * 0.43, 0, width, 0.46, 0.075);
      }
      block(skiff, i % 2 ? '#b74a3d' : '#3e8390', 0.45, 4.3, 0, 0.88, 0.42, 0.055);
    }
  } else if (theme === 'lunar') {
    for (let i = 0; i < 5; i++) {
      const x = -19 + i * 9.5,
        height = 2 + random(i) * 5;
      const station = group(g, x, 0, -end - 10 - random(i + 20) * 6, 1, i * 0.24);
      shape(station, tube, '#525e77', 0, height * 0.5, 0, 1.55, height, 1.55);
      shape(station, tube, '#b3c2ca', 0, height - 0.32, 0, 1.82, 0.85, 1.82);
      shape(station, tube, '#5ed9df', 0, height - 1, 0, 1.64, 0.26, 1.64);
      block(station, night, 0, height + 1.4, 0, 0.14, 3, 0.14);
      shape(station, rock, '#f5785f', 0, height + 2.92, 0, 0.2, 0.2, 0.2);
      for (const sign of [-1, 1]) {
        block(station, '#8291a3', sign * 2.35, 0.8, 0.36, 2.75, 1.6, 2.73);
        block(station, '#b9d1da', sign * 2.35, 1.6, 0.36, 2.84, 0.24, 2.84);
        block(station, '#344863', sign * 2.35, 0.95, 1.78, 1.88, 0.5, 0.1);
        block(station, '#8deded', sign * 2.35, 0.95, 1.85, 1.66, 0.15, 0.07);
      }
    }
  } else if (theme === 'castle' || theme === 'spooky' || theme === 'alpine') {
    const haunted = theme === 'spooky';
    for (let i = 0; i < 59; i++) {
      const a = i * 2.4,
        d = 27 + random(i + 2) * 15;
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (Math.abs(x) < edge + 4 && Math.abs(z) < end + 5) continue;
      if (haunted && i % 4 === 0) deadTree(g, x, z, 1.5 + random(i + 48));
      else pine(g, x, z, 0.71 + random(i + 31) * 1.52, true);
    }
    if (haunted || theme === 'castle') {
      for (const side of [-1, 1]) {
        const keep = group(g, side * (haunted ? 7 : 13), 0, -end - 13, 1, side * 0.17);
        const masonry = haunted ? '#463f5e' : '#8c8795';
        block(keep, masonry, 0, 3.25, 0, 6.5, 6.5, 4.8);
        for (const sign of [-1, 1]) {
          const x = sign * 3.45;
          const height = 6 + random(sign * side + 5) * 3;
          shape(keep, tube, masonry, x, height * 0.5, 0, 1.7, height, 1.7);
          shape(keep, tube, '#776781', x, height - 0.35, 0, 1.86, 0.51, 1.86);
          shape(keep, taper, haunted ? '#393552' : '#774460', x, height + 1.87, 0, 2.04, 4.1, 2.04);
          for (let row = 0; row < 3; row++) {
            block(keep, '#353249', x, 1.5 + row * 2, 1.72, 0.46, 1.19, 0.12);
            block(keep, row % 2 ? gold : ivory, x, 1.5 + row * 2, 1.8, 0.27, 0.87, 0.04);
          }
        }
        for (const x of [-1.4, 0, 1.4]) {
          block(keep, night, x, 3.47, 2.5, 0.75, 2.18, 0.12);
          block(keep, haunted ? '#ed9e57' : '#efc084', x, 3.47, 2.58, 0.42, 1.8, 0.1);
          block(keep, night, x, 3.76, 2.64, 0.63, 0.1, 0.07);
        }
      }
    }
  } else if (theme === 'comic') {
    for (let i = 0; i < 23; i++) {
      const height = 4 + random(i + 15) * 11;
      const tower = group(g, (i - 11) * 4.9, 0, -end - 13 - random(i) * 9);
      const wall = ['#a5a9c5', '#6a99b1', '#93b499', '#cf9b99'][i % 4];
      block(tower, wall, 0, height / 2, 0, 4.8, height, 4);
      block(tower, '#536782', 0, height, 0, 4.84, 0.31, 4.16);
      for (let row = 0; row < 3; row++) {
        for (const offset of [-1.38, 0, 1.38])
          block(
            tower,
            (row + i) % 3 ? '#648798' : '#ffe6b1',
            offset,
            height - 1.11 - row * 1.5,
            2.04,
            0.89,
            0.92,
            0.16,
          );
      }
      if (i % 3 === 0) block(tower, '#84849c', -0.53, height + 0.56, 0, 0.98, 1.28, 1.22);
    }
  } else if (theme === 'oasis') {
    for (const side of [-1, 1]) {
      const village = group(g, side * 16, 0, -end - 13, 1, -side * 0.26);
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 4.4,
          h = 2.5 + random(55 + i) * 2.7;
        block(village, i % 2 ? '#d29163' : '#e2af7c', x, h * 0.5, 0, 4.4, h, 4.8);
        block(village, ivory, x, h, 0, 4.67, 0.24, 4.99);
        for (const sign of [-1, 1])
          block(village, '#694947', x + sign * 1.06, h - 0.91, 2.46, 0.56, 0.96, 0.16);
        if (i % 2 === 0) {
          shape(village, rock, '#419a93', x, h, 0, 1.92, 1.88, 1.92);
          shape(village, peak, gold, x, h + 1.97, 0, 0.15, 0.88, 0.15);
        }
      }
    }
  } else {
    // Tall shelves and different silhouettes behind the worktop.
    for (const side of [-1, 1]) {
      const shelf = group(g, side * (edge + 9), 0, -end - 3, 1, -side * 0.67);
      block(shelf, '#a86d49', 0, 0.38, 0, 14, 0.67, 4);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 3.2;
        const height = 2.7 + random(i + 5) * 4.2;
        const tint = ['#5aa5a2', '#f1b668', '#c55d57', '#688daa'][i];
        shape(shelf, tube, tint, x, 0.7 + height * 0.5, 0, 1.45, height, 1.45);
        shape(shelf, tube, ivory, x, 0.7 + height * 0.57, 0, 1.47, height * 0.29, 1.47);
        shape(shelf, tube, '#ad7557', x, 0.88 + height, 0, 1.53, 0.39, 1.53);
        shape(shelf, rock, tint, x, 1.34 + height, 0, 0.4, 0.4, 0.4);
      }
    }
  }

  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const z = (hole.length * (i + 0.22 + random(i + 2) * 0.49)) / 16 - end;
      const y = sample(hole.track, z);
      const x = y.x + side * (y.half + 1.4 + random(i + 9 * side) * 1.65);
      const s = 0.62 + random(i + 14) * 0.72;
      if (theme === 'harbor') {
        if (i % 3 !== 0) continue;
        const mooring = group(g, x, 0, z, s);
        shape(mooring, tube, '#835337', 0, 0.57, 0, 0.31, 1.5, 0.31);
        for (let band = 0; band < 3; band++)
          shape(mooring, tube, band === 1 ? '#75432c' : ivory, 0, 1.08 + band * 0.086, 0, 0.33, 0.09, 0.33);
        shape(mooring, tube, '#cd975d', 0, 1.35, 0, 0.29, 0.04, 0.29);
      } else if (theme === 'kitchen') {
        for (let k = 0; k < 4; k++)
          shape(
            g,
            rock,
            k % 2 ? '#9c674b' : '#e5bf7d',
            x + random(k + i) * side * 0.85,
            0.09,
            z + random(k - i),
            s * 0.17,
            s * 0.18,
            s * 0.22,
          );
      } else if (theme === 'lunar') {
        if (i % 4 === 0) {
          const beacon = group(g, x, 0, z);
          block(beacon, night, 0, 0.65, 0, 0.24, 1.3, 0.24);
          block(beacon, '#83ecf1', 0, 1.38, 0, 0.28, 0.37, 0.28);
        } else shape(g, rock, '#9891a5', x, 0.18, z, 0.6 * s, 0.38 * s, 0.7 * s);
      } else if (theme === 'oasis') {
        const agave = group(g, x, 0, z, s * 0.92, random(i) * 2);
        for (let leaf = 0; leaf < 6; leaf++) {
          const stalk = group(agave, 0, 0, 0, 1, (leaf * Math.PI) / 3);
          shape(stalk, peak, leaf % 2 ? '#5e9263' : '#79a759', 0.3, 0.5, 0, 0.19, 1.08, 0.24).rotation.z =
            -0.66;
        }
        shape(agave, rock, '#cc8654', -0.63, 0.13, 0.28, 0.39, 0.33, 0.29);
        if (i % 3 === 0) shape(agave, peak, '#cf6149', 0, 0.76, 0, 0.154, 0.66, 0.154);
      } else if ((theme === 'castle' || theme === 'spooky') && i % 4 === 0) {
        const lantern = group(g, x, 0, z, s, Math.PI * 0.25);
        block(lantern, night, 0, 0.51, 0, 0.19, 1.03, 0.19);
        block(lantern, night, 0, 1.1, 0, 0.59, 0.19, 0.59);
        block(lantern, theme === 'castle' ? gold : '#9bdfbe', 0, 1.4, 0, 0.39, 0.51, 0.39);
        shape(lantern, peak, night, 0, 1.79, 0, 0.51, 0.4, 0.51);
      } else {
        if (random(i + side * 22) < 0.18) continue;
        const leaves =
          theme === 'spooky' ? ['#404960', '#394f50', '#547269'] : ['#357b54', '#5ba363', '#76b762'];
        const bank = group(g, x, 0, z, s, random(i) * Math.PI);
        for (let k = 0; k < 3; k++) {
          const bush = shape(
            bank,
            rock,
            leaves[k],
            (k - 1) * 0.39,
            0.42 - (k % 2) * 0.19,
            0,
            0.43,
            0.48 + 0.1 * random(k + i),
            0.42,
          );
          bush.rotation.z = (1 - k) * 0.42;
        }
        for (let k = 0; k < 3; k++) {
          const c = theme === 'spooky' ? '#99dbc1' : (i + k) % 3 === 0 ? ivory : gold;
          shape(bank, rock, c, (k - 1) * 0.35, 0.77 + 0.11 * random(i + k), 0.22, 0.105, 0.099, 0.094);
        }
      }
    }
  }
}

import { bend, center, overlaps, point, stations, tools } from './editor-model.js';

// Use the long dimension for travel. The tee is on the left on desktop, at the bottom on a phone.
export function paint(canvas, h, style, node, selected, tool) {
  const w = canvas.clientWidth,
    height = canvas.clientHeight,
    d = Math.min(2, devicePixelRatio || 1);
  if (!w || !height) return;
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(height * d)) {
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(height * d);
  }
  const g = canvas.getContext('2d');
  const vertical = height > w;
  const scale = Math.min(
    ((vertical ? height : w) - 48) / h.length,
    ((vertical ? w : height) - 46) / (2 * bend(h) + h.width),
  );
  const map = (a, x) =>
    vertical
      ? [w / 2 + scale * x, height / 2 - scale * (a - h.length / 2)]
      : [w / 2 + scale * (a - h.length / 2), height / 2 + scale * x];
  const world = (u, v) =>
    vertical
      ? [h.length / 2 - (v - height / 2) / scale, (u - w / 2) / scale]
      : [h.length / 2 + (u - w / 2) / scale, (v - height / 2) / scale];
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, height);
  g.lineJoin = g.lineCap = 'round';
  function path(points, color, size, fill) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    if (fill) {
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    }
    if (size) {
      g.lineWidth = size;
      g.strokeStyle = color;
      g.stroke();
    }
  }
  function dot([x, y], r, fill, border, size = 2) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = fill;
    g.fill();
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = size;
      g.stroke();
    }
  }
  function label(p, value, color, size) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 ' + size + 'px Inter, sans-serif';
    g.fillStyle = color;
    g.fillText(value, p[0], p[1] + 0.5);
  }
  const sections = stations(h);
  const side = (s, sign) => map(s.along, s.x + (sign * h.width) / 2);
  const rim = [
    ...sections.map((s) => side(s, -1)),
    ...sections
      .slice()
      .reverse()
      .map((s) => side(s, 1)),
  ];
  path(
    rim.map(([x, y]) => [x, y + 7]),
    '#031d21',
    9,
    '#031d21',
  );
  path(rim, '#dbc995', 8, style.grass);
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];
    const corners = [side(a, -1), side(b, -1), side(b, 1), side(a, 1)];
    path(corners, null, 0, i % 2 ? '#faffc21c' : '#092d3530');
    if (a.y !== b.y) {
      const grad = g.createLinearGradient(...map(a.along, a.x), ...map(b.along, b.x));
      for (const [offset, n] of [
        [0, a],
        [1, b],
      ])
        grad.addColorStop(offset, 'rgba(239,255,170,' + n.y * 0.115 + ')');
      path(corners, null, 0, grad);
    }
    if (i === 3 && h.span !== 'ridge') {
      path(corners, '#fceac590', 2, h.span === 'bridge' ? '#9b6239a8' : '#10292ab8');
      for (let j = 1; j < 10; j++) {
        const sample = { along: a.along + ((b.along - a.along) * j) / 10, x: a.x + ((b.x - a.x) * j) / 10 };
        path([side(sample, -1), side(sample, 1)], '#fff9cd4d', 1);
      }
    }
  }
  path(rim, '#fff3ba', 2, 'transparent');
  g.setLineDash([4, 7]);
  path(
    sections.map((s) => map(s.along, s.x)),
    '#fffdeb99',
    1.8,
  );
  const portals = h.items.filter((i) => i.kind === 'portal' || i.kind === 'exit');
  path(
    portals.map((i) => {
      const p = point(h, i);
      return map(p.along, p.x);
    }),
    '#5fe7ff',
    2.4,
  );
  g.setLineDash([]);
  const tee = map(2.8, h.nodes[0].x * bend(h)),
    cup = map(h.length - 2, h.nodes[4].x * bend(h));
  dot(tee, 7, '#fffde7', '#25382e');
  dot(cup, 8, '#09242a', '#fffde8');
  path([cup, [cup[0], cup[1] - 26]], '#fff9dc', 2);
  path(
    [
      [cup[0], cup[1] - 26],
      [cup[0] + 16, cup[1] - 21],
      [cup[0], cup[1] - 16],
    ],
    '#ffd4a6',
    1,
    '#ff7149',
  );
  const hits = [];
  sections.slice(1, -1).forEach((s, i) => {
    const anchor = side(s, 1);
    const pos = [anchor[0] + (vertical ? 12 : 0), anchor[1] + (vertical ? 0 : 12)];
    path([anchor, pos], '#fff4c9', 2);
    const active = selected === null && i === node && !tool;
    dot(pos, active ? 13 : 10, active ? '#def96c' : '#08282d', active ? '#fffbd9' : '#77b6aa');
    label(pos, i + 1, active ? '#052e34' : '#fff9e7', 11);
    hits.push({ pos, node: i });
  });
  const blocked = overlaps(h);
  for (const item of h.items) {
    const p = point(h, item),
      pos = map(p.along, p.x);
    const [, icon, color, r] = tools[item.kind];
    if (item.kind === 'ghost' || item.kind === 'spin')
      path([map(p.along, p.x - r), map(p.along, p.x + r)], color, 6);
    const radius = Math.max(11, Math.min(r * scale, 24));
    if (item === selected || blocked.has(item))
      dot(pos, radius + 4, blocked.has(item) ? '#ff604d' : '#fff9e7');
    dot(pos, radius, '#082733', color, 2.6);
    label(pos, icon, color, Math.max(14, radius));
    hits.push({ pos, item });
  }
  return (e) => {
    const rect = canvas.getBoundingClientRect();
    const u = e.clientX - rect.left,
      v = e.clientY - rect.top;
    const [along, x] = world(u, v);
    const dist = (hit) => Math.hypot(u - hit.pos[0], v - hit.pos[1]);
    const hit = hits.filter((a) => dist(a) < (a.item ? 22 : 18)).sort((a, b) => dist(a) - dist(b))[0];
    return {
      along,
      x,
      hit,
      onTrack: along >= 0 && along <= h.length && Math.abs(center(h, along) - x) <= h.width / 2 + 0.5,
    };
  };
}

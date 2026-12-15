// The server rebuilds all geometry and physics from these normalized controls (Workshop.cs).
export const tools = {
  portal: ['Portal', '◎', '#54ecff', 1.05],
  exit: ['Ausgang', '◉', '#d2a3ff', 1.05],
  ghost: ['Lichtwand', '▥', '#ff87c6', 1.6],
  kick: ['Schub', '»', '#def96c', 1.2],
  hop: ['Sprung', '↗', '#ffd877', 1.22],
  skid: ['Eis', '❄', '#b5e9ff', 1.55],
  bumper: ['Puffer', '✷', '#ff9778', 0.82],
  slide: ['Schieber', '↔', '#ffb596', 1.6],
  spin: ['Pendel', '✣', '#f7a9ce', 1.6],
};

export const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
export const bend = (h) => Math.min(10, (h.length - 8) * 0.175);
export const rise = (h) => Math.min(4, (h.length - 8) * 0.1125);
export const fresh = () => ({
  length: 36,
  width: 9,
  span: 'bridge',
  nodes: [0, -0.62, 0.32, 0.75, 0.12].map((x, i) => ({ x, height: i === 2 ? 0.6 : 0 })),
  items: [],
});

export function stations(h) {
  const nodes = h.nodes.map((n, i) => ({
    along: 4 + (i * (h.length - 8)) / 4,
    x: n.x * bend(h),
    y: n.height * rise(h),
  }));
  return [{ ...nodes[0], along: 0 }, ...nodes, { ...nodes[4], along: h.length }];
}

export function center(h, along) {
  const t = clamp(((along - 4) * 4) / (h.length - 8), 0, 4);
  const a = Math.min(3, Math.floor(t));
  return (h.nodes[a].x + (h.nodes[a + 1].x - h.nodes[a].x) * (t - a)) * bend(h);
}

export function point(h, item) {
  const along = 5 + item.along * (h.length - 10);
  return { along, x: center(h, along) + item.side * (h.width / 2 - 1.65) };
}

export function move(h, item, along, x) {
  along = clamp(along, 5, h.length - 5);
  item.along = (along - 5) / (h.length - 10);
  item.side = clamp((x - center(h, along)) / (h.width / 2 - 1.65), -1, 1);
}

export function overlaps(h) {
  const blocked = new Set();
  h.items.forEach((item, i) => {
    const p = point(h, item);
    for (const other of h.items.slice(0, i)) {
      const q = point(h, other);
      if (Math.hypot(p.along - q.along, p.x - q.x) < tools[item.kind][3] + tools[other.kind][3] + 0.001) {
        blocked.add(item);
        blocked.add(other);
      }
    }
  });
  return blocked;
}

export function issue(h) {
  if (overlaps(h).size) return 'Ziehe die rot markierten Teile auseinander.';
  if (h.items.some((t) => t.kind === 'portal') !== h.items.some((t) => t.kind === 'exit'))
    return 'Setze für das Portal einen Eingang und einen Ausgang.';
  return '';
}

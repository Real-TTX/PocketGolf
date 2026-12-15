// Each packet stands on its own for all moving values. Omitted fields are
// zero, false or null, never a request to keep a previous velocity or impact.
export function expandMotion(state, packet) {
  if (
    state?.phase !== 'playing' ||
    packet.code !== state.code ||
    packet.revision <= state.revision ||
    packet.holeIndex !== state.holeIndex ||
    packet.players.length !== state.players.length
  )
    return null;
  const players = [];
  for (const p of packet.players) {
    const old = state.players[players.length];
    if (p.id !== old.id) return null;
    players.push({
      id: p.id,
      name: old.name,
      skin: old.skin,
      ...('club' in old ? { club: old.club } : {}),
      isBot: old.isBot,
      x: p.x,
      z: p.z,
      vx: p.vx,
      vz: p.vz,
      strokes: p.strokes,
      total: p.total,
      holed: p.holed ?? false,
      scores: old.scores,
      wins: old.wins,
      capped: p.capped ?? false,
      y: p.y ?? 0,
      vy: p.vy ?? 0,
      phased: p.phased ?? false,
      airborne: p.airborne ?? false,
      impact: p.impact ?? null,
      canJump: p.canJump ?? false,
    });
  }
  return { ...state, ...packet, putter: packet.putter ?? null, players };
}

// The server can start broadcasting after it binds a connection but before
// SignalR delivers the Create, Join or Resume result. Replay those broadcasts
// against the returned snapshot in arrival order, rejecting stale revisions.
export function roomStream(read, accept) {
  let pending;
  function push(packet) {
    if (pending) {
      pending.push(packet);
      return;
    }
    const current = read();
    if (current?.code !== packet.code || packet.revision <= current.revision) return;
    const frame = packet.hole ? packet : expandMotion(current, packet);
    if (frame) accept(frame);
  }
  async function enter(invoke) {
    const queue = [];
    pending = queue;
    try {
      const state = await invoke();
      if (pending !== queue) return;
      pending = null;
      accept(state, true);
      for (const frame of queue) push(frame);
    } finally {
      if (pending === queue) pending = null;
    }
  }
  return { enter, push };
}

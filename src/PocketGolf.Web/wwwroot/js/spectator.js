// Aiming is cosmetic. A missing sample must never queue, cancel or delay a putt.
const sent = new WeakMap();
export function publishAim(hub, state, id, view, now) {
  if (!hub || state.phase !== 'playing' || state.activePlayerId !== id || !view.enabled) return;
  const last = sent.get(hub);
  if (last && now - last.time < 50) return;
  const player = state.players.find((p) => p.id === id);
  if (!player || !state.players.some((p) => !p.isBot && p !== player)) return;
  const heading = Math.atan2(Math.sin(view.angle), Math.cos(view.angle));
  // Rounding at the seam can otherwise exceed the server's [-π, π] range.
  const angle = Math.max(-Math.PI, Math.min(Math.PI, Math.round(heading * 1000) / 1000));
  const pull = Math.round((view.swingPull ?? view.charge) * 100) / 100;
  const chip = !!view.chip;
  const connection = hub.connectionId;
  const { code, holeIndex } = state;
  const { strokes } = player;
  if (
    last &&
    last.connection === connection &&
    last.code === code &&
    last.holeIndex === holeIndex &&
    last.strokes === strokes &&
    last.angle === angle &&
    last.pull === pull &&
    last.chip === chip
  ) {
    last.time = now;
    return;
  }
  sent.set(hub, { connection, code, holeIndex, strokes, angle, pull, chip, time: now });
  hub.send('Aim', holeIndex, strokes, angle, pull, chip).catch(() => sent.delete(hub));
}

// Keep the viewer's camera angle independent. A turn change simply switches
// the pivot to the other ball. Let the local sink animation finish first.
export function spectatorTarget(view, own, now, scorer) {
  // Hold the finish for spectators, without taking the next player's camera.
  if (
    scorer &&
    (scorer === own ||
      own?.player.holed ||
      (!view.enabled && view.state?.activePlayerId !== view.id && view.state?.mode !== 'simultaneous'))
  )
    return scorer;
  if (own?.sink && now - own.holedAt < 1350) return own;
  const active = view.balls.get(view.state?.activePlayerId);
  if (active) return active;
  if (own && !own.player.holed) return own;
  for (const ball of view.balls.values()) if (ball.root.visible) return ball;
  return own;
}

export function witnessedStroke(before, state, id) {
  if (
    !state.putter?.strike ||
    state.activePlayerId === id ||
    !before ||
    before.code !== state.code ||
    state.holeIndex !== before.holeIndex ||
    state.trackTime - before.trackTime > 0.4
  )
    return null;
  const active = state.activePlayerId;
  const previous = before.players.find((p) => p.id === active);
  const current = state.players.find((p) => p.id === active);
  return previous && current && current.strokes > previous.strokes ? previous : null;
}

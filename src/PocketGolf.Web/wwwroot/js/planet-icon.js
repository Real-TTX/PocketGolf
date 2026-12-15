// The same artwork fits the equipment tile, the lobby and the overhead view.
let planet;
export function drawPlanet(ctx, x, y, radius, invalidate) {
  if (!planet) {
    planet = new Image();
    planet.src = new URL('../img/galaxie.svg', import.meta.url);
  }
  if (!planet.complete || !planet.naturalWidth) {
    if (invalidate) planet.onload = invalidate;
    return false;
  }
  // Only the central disk counts towards the ball radius. Leave room for the rings.
  ctx.drawImage(planet, x - 2 * radius, y - 1.5 * radius, 4 * radius, 3 * radius);
  return true;
}

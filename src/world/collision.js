/**
 * Resolves circle-vs-AABB collisions and interaction zone proximity checks.
 */

/**
 * Resolves overlap between a circular actor and an axis-aligned rectangle,
 * supporting smooth sliding around corners and narrow corridors.
 * @param {{ x: number, y: number, radius: number }} circle
 * @param {{ x: number, y: number, w: number, h: number }} rect
 * @returns {boolean} True if a collision occurred.
 */
export function resolveCircleRectCollision(circle, rect) {
  const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= circle.radius * circle.radius) {
    return false;
  }

  const dist = Math.sqrt(distSq);
  if (dist > 0.0001) {
    const overlap = circle.radius - dist;
    circle.x += (dx / dist) * overlap;
    circle.y += (dy / dist) * overlap;
  } else {
    // Center is inside rectangle: push out along shortest axis
    const leftPen = circle.x - rect.x;
    const rightPen = rect.x + rect.w - circle.x;
    const topPen = circle.y - rect.y;
    const bottomPen = rect.y + rect.h - circle.y;
    const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

    if (minPen === leftPen) circle.x = rect.x - circle.radius;
    else if (minPen === rightPen) circle.x = rect.x + rect.w + circle.radius;
    else if (minPen === topPen) circle.y = rect.y - circle.radius;
    else circle.y = rect.y + rect.h + circle.radius;
  }

  return true;
}

/**
 * Clamps a circular actor inside the playable laboratory bounds.
 * @param {{ x: number, y: number, radius: number }} circle
 * @param {{ left: number, top: number, right: number, bottom: number }} bounds
 */
export function clampToBounds(circle, bounds) {
  circle.x = Math.max(bounds.left + circle.radius, Math.min(bounds.right - circle.radius, circle.x));
  circle.y = Math.max(bounds.top + circle.radius, Math.min(bounds.bottom - circle.radius, circle.y));
}

/**
 * Resolves collisions against all solid level obstacles and arena bounds.
 * Runs two passes to keep narrow corridor corners stable.
 * @param {{ x: number, y: number, radius: number }} circle
 * @param {Array<{ x: number, y: number, w: number, h: number }>} obstacles
 * @param {{ left: number, top: number, right: number, bottom: number }} bounds
 * @param {Array<{ x: number, y: number, solidRadius?: number }>} [solidCircles]
 */
export function resolveWorldCollisions(circle, obstacles, bounds, solidCircles = []) {
  for (let pass = 0; pass < 2; pass++) {
    for (const obs of obstacles) {
      resolveCircleRectCollision(circle, obs);
    }
    for (const sc of solidCircles) {
      const r = sc.solidRadius || 20;
      const dx = circle.x - sc.x;
      const dy = circle.y - sc.y;
      const dist = Math.hypot(dx, dy);
      const minDist = circle.radius + r;
      if (dist < minDist) {
        if (dist > 0.0001) {
          const push = minDist - dist;
          circle.x += (dx / dist) * push;
          circle.y += (dy / dist) * push;
        } else {
          circle.x += minDist;
        }
      }
    }
    clampToBounds(circle, bounds);
  }
}

/**
 * Computes distance from a point to a line segment.
 * @param {number} px
 * @param {number} py
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @returns {{ dist: number, nx: number, ny: number }}
 */
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  let t = 0;
  if (lenSq > 0.0001) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  }
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy);
  return {
    dist,
    nx: dist > 0.0001 ? dx / dist : 0,
    ny: dist > 0.0001 ? dy / dist : -1,
  };
}

/**
 * Finds the closest interactive zone within reach of the player.
 * @param {{ x: number, y: number }} player
 * @param {Array<{ x: number, y: number, interactRadius?: number }>} targets
 * @param {number} [defaultRadius=72]
 * @returns {any|null}
 */
export function findNearestInRange(player, targets, defaultRadius = 72) {
  let best = null;
  let bestDist = Infinity;

  for (const target of targets) {
    const reach = target.interactRadius || defaultRadius;
    const d = Math.hypot(player.x - target.x, player.y - target.y);
    if (d <= reach && d < bestDist) {
      best = target;
      bestDist = d;
    }
  }
  return best;
}

import {
  closestOnEllipse,
  closestOnSegment,
  dist,
  type Vec2,
} from '../core/geometry';
import type { Guide } from '../document/document';

/** Snap a point to the nearest guide when within `distance` (document px). */
export function snapToGuides(guides: Guide[], point: Vec2, distance: number): Vec2 {
  let best: Vec2 | null = null;
  let bestD = distance;
  for (const guide of guides) {
    let candidate: Vec2;
    if (guide.kind === 'ruler') {
      candidate = closestOnSegment(point, guide.a, guide.b);
    } else {
      candidate = closestOnEllipse(point, guide.center, guide.rx, guide.ry);
    }
    const d = dist(point, candidate);
    if (d < bestD) {
      bestD = d;
      best = candidate;
    }
  }
  return best ?? point;
}

/** Distance from a point to a guide's geometry (for hit-testing handles). */
export function distanceToGuide(guide: Guide, point: Vec2): number {
  if (guide.kind === 'ruler') {
    return dist(point, closestOnSegment(point, guide.a, guide.b));
  }
  // approximate for ellipse: radial distance to the curve
  const projected = closestOnEllipse(point, guide.center, guide.rx, guide.ry);
  return dist(point, projected);
}

export function guideMidpoint(guide: Guide): Vec2 {
  if (guide.kind === 'ruler') {
    return { x: (guide.a.x + guide.b.x) / 2, y: (guide.a.y + guide.b.y) / 2 };
  }
  return { ...guide.center };
}

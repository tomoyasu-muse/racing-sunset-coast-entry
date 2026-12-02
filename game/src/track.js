// The Sunset Coast circuit: a closed Catmull-Rom loop through control points,
// sampled into a dense centreline. Everything about position on track —
// distance along it, how far a car is from the centre, boost pads, gates —
// comes from this module, which knows nothing about drawing or input.
import { createRandom } from './random.js';

// Control points of the coastal loop (world units, y down). The east side
// runs beside the sea; the west side winds through the trees.
const CONTROL = [
  [620, 520], [1250, 330], [1980, 360], [2560, 560], [2830, 980],
  [2680, 1420], [2140, 1580], [2360, 1880], [1760, 2080], [1080, 2020],
  [520, 1820], [330, 1340], [300, 820],
];
export const TRACK_WIDTH = 118;
export const SAMPLES = 720;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const steps = Math.ceil(SAMPLES / n);
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      pts.push({
        x: catmull(p0[0], p1[0], p2[0], p3[0], t),
        y: catmull(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  // Cumulative distance and heading per sample.
  let total = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    a.dist = total;
    a.heading = Math.atan2(dy, dx);
    a.seg = len;
    total += len;
  }
  return { pts, total };
}

export function createTrack(seed) {
  const { pts, total } = buildCentreline();
  const count = pts.length;
  // Curvature ahead: how sharply the road turns, used by AI braking and by
  // the renderer's corner warning chevrons.
  for (let i = 0; i < count; i += 1) {
    const a = pts[i];
    const b = pts[(i + 18) % count];
    let dh = b.heading - a.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    a.curve = dh;
  }
  // Three boost pads, spread around the lap, on straights.
  const pads = [0.08, 0.42, 0.74].map((f) => Math.floor(f * count));
  // Seeded scenery: trees kept well clear of the asphalt, grandstands by
  // the start straight, and the sea as a big ellipse east of the loop.
  const rnd = createRandom(seed ^ 0x9e3779b9);
  const trees = [];
  let guard = 0;
  while (trees.length < 150 && guard < 3000) {
    guard += 1;
    const x = 80 + rnd() * 3040;
    const y = 80 + rnd() * 2200;
    if (nearest(x, y).distFromCentre < TRACK_WIDTH * 0.95) continue;
    if (Math.hypot((x - 3050) / 520, (y - 1050) / 760) < 1.05) continue; // sea
    trees.push({ x, y, r: 13 + rnd() * 12 });
  }
  const stands = [];
  for (let i = 0; i < 3; i += 1) {
    stands.push({ x: 430 + i * 150, y: 300 + (i % 2) * 8, w: 120, h: 34 });
  }

  function nearest(x, y, hint = 0) {
    // Local search around the last known sample: cars move a few units per
    // step, so a window of 90 samples always brackets the true nearest.
    let best = -1;
    let bestD = Infinity;
    for (let k = -90; k <= 90; k += 1) {
      const i = (hint + k + count * 2) % count;
      const dx = pts[i].x - x;
      const dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    // Fall back to a full scan only if the hint was far off (teleports).
    if (bestD > 400 * 400) {
      for (let i = 0; i < count; i += 1) {
        const dx = pts[i].x - x;
        const dy = pts[i].y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    const p = pts[best];
    const nx = x - p.x;
    const ny = y - p.y;
    // Signed lateral offset: positive is left of the direction of travel.
    const lateral = -nx * Math.sin(p.heading) + ny * Math.cos(p.heading);
    return { index: best, distFromCentre: Math.sqrt(bestD), lateral, point: p };
  }

  function pointAt(distance) {
    const d = ((distance % total) + total) % total;
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pts[mid].dist <= d) lo = mid; else hi = mid - 1;
    }
    return pts[lo];
  }

  return {
    pts, count, total, pads, trees, stands,
    startIndex: 0,
    startPoint: pts[0],
    nearest, pointAt,
    isBoostPad(index) { return pads.includes(index); },
    padNear(index) {
      for (const p of pads) {
        const d = Math.abs(index - p);
        if (Math.min(d, count - d) < 6) return p;
      }
      return -1;
    },
  };
}

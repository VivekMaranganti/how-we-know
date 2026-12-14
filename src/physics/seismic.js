// Ray tracing through a spherically symmetric Earth.
// Velocities are a simplified fit to PREM (Dziewonski & Anderson, 1981).
export const R = 6371; // km

// [top depth, bottom depth, P at top, P at bottom, S at top, S at bottom] (km, km/s)
export const PROFILE = [
  [0, 24, 5.8, 6.8, 3.2, 3.9],
  [24, 220, 8.1, 8.6, 4.5, 4.6],
  [220, 400, 8.6, 8.9, 4.6, 4.8],
  [400, 660, 9.1, 10.3, 4.9, 5.6],
  [660, 2891, 10.75, 13.7, 5.95, 7.27],
  [2891, 5150, 8.06, 10.36, 0, 0],       // liquid outer core: no S waves
  [5150, 6371, 11.03, 11.26, 3.5, 3.67],
];

// Thin constant-velocity shells, so each ray segment is a straight line.
function shells(wave, step = 10) {
  const out = [];
  for (const [top, bot, p0, p1, s0, s1] of PROFILE) {
    const [v0, v1] = wave === 'S' ? [s0, s1] : [p0, p1];
    const n = Math.ceil((bot - top) / step);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      out.push({ rTop: R - (top + (bot - top) * i / n),
                 rBot: R - (top + (bot - top) * (i + 1) / n),
                 v: v0 + (v1 - v0) * f });
    }
  }
  return out;
}
const CACHE = { P: shells('P'), S: shells('S') };

/**
 * Trace a ray that leaves a surface source at `takeoff` degrees from vertical.
 * Returns { points: [[angle_rad, radius_km]], distance (deg), time (s), blocked }.
 */
export function trace(takeoff, wave = 'P') {
  const list = CACHE[wave];
  // Ray parameter p = r sin(i) / v is conserved along the whole ray.
  const p = R * Math.sin(takeoff * Math.PI / 180) / list[0].v;
  const down = [[0, R]];
  let angle = 0, time = 0;
  for (const { rTop, rBot, v } of list) {
    if (v === 0) return { points: down, distance: angle * 180 / Math.PI, time, blocked: true };
    const b = p * v;                 // closest approach of this straight segment
    if (b >= rTop) break;            // total internal reflection: turn here
    const turns = b >= rBot;
    const rEnd = turns ? b : rBot;
    const a0 = Math.acos(b / rTop), a1 = b === 0 ? a0 : Math.acos(Math.min(1, b / rEnd));
    angle += b === 0 ? 0 : a0 - a1;
    time += (Math.sqrt(rTop * rTop - b * b) - Math.sqrt(Math.max(0, rEnd * rEnd - b * b))) / v;
    down.push([angle, rEnd]);
    if (turns) break;
  }
  if (p === 0) angle = Math.PI / 2;  // straight through the centre
  const up = down.slice(0, -1).reverse().map(([a, r]) => [2 * angle - a, r]);
  return { points: down.concat(up), distance: 2 * angle * 180 / Math.PI, time: 2 * time, blocked: false };
}

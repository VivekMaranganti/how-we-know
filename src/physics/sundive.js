// Two-body motion around the Sun for the opening challenge. Units: AU and days.
export const GM = 2.9591220828559e-4;      // AU^3 / day^2
export const KMS = 1731.456836805555;      // km/s per AU/day
export const EARTH_SPEED = Math.sqrt(GM);  // circular speed at 1 AU, ~29.8 km/s

/** Advance { x, y, vx, vy } by `days` with velocity Verlet, using smaller steps close to the Sun. */
export function step(s, days) {
  let left = days;
  while (left > 0) {
    const r = Math.hypot(s.x, s.y);
    const h = Math.min(left, 0.5, 0.02 * r ** 1.5 / Math.sqrt(GM));
    const k = -GM / r ** 3;
    s.vx += 0.5 * h * k * s.x; s.vy += 0.5 * h * k * s.y;
    s.x += h * s.vx; s.y += h * s.vy;
    const r2 = Math.hypot(s.x, s.y), k2 = -GM / r2 ** 3;
    s.vx += 0.5 * h * k2 * s.x; s.vy += 0.5 * h * k2 * s.y;
    left -= h;
  }
  return s;
}

/** Closest distance to the Sun on the orbit through this state (the perihelion). */
export function perihelion(s) {
  const r = Math.hypot(s.x, s.y), v2 = s.vx ** 2 + s.vy ** 2, h = s.x * s.vy - s.y * s.vx;
  const energy = v2 / 2 - GM / r, e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (GM * GM)));
  return (h * h) / GM / (1 + e);
}

/** Smallest push (km/s) from a circular orbit at 1 AU that drops the perihelion to q (AU). */
export function pushToReach(q) {
  const vAphelion = Math.sqrt((2 * GM * q) / (1 * (1 + q)));
  return (EARTH_SPEED - vAphelion) * KMS;
}

/** Smallest push (km/s) from a circular orbit at 1 AU to escape the Sun entirely. */
export const pushToEscape = () => (Math.SQRT2 - 1) * EARTH_SPEED * KMS;

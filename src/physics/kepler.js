// Elliptical orbits around the Sun. Distances in km, times in seconds.
export const GM_SUN = 1.32712440018e11; // km^3/s^2
export const R_SUN = 695700;            // km
export const AU = 149597870.7;          // km

// Parker Solar Probe's final orbit: closest pass about 6.1 million km above the surface
// (NASA, Dec 2024), farthest point near Venus's orbit.
export const PARKER = { perihelion: 6.1e6 + R_SUN, aphelion: 0.73 * AU };

export function orbit({ perihelion, aphelion }) {
  const a = (perihelion + aphelion) / 2, e = (aphelion - perihelion) / (aphelion + perihelion);
  return { a, e, period: 2 * Math.PI * Math.sqrt(a ** 3 / GM_SUN) };
}

/** Speed (km/s) at distance r from the Sun, from the vis-viva equation. */
export const speedAt = (o, r) => Math.sqrt(GM_SUN * (2 / r - 1 / o.a));

/** Position at time t after perihelion: { x, y } in km (perihelion on +x), distance r, speed. */
export function stateAt(o, t) {
  const n = (2 * Math.PI) / o.period;
  const M = ((n * t) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  let E = M;
  for (let i = 0; i < 12; i++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
  const r = Math.hypot(x, y);
  return { x, y, r, speed: speedAt(o, r) };
}

/**
 * Sunlit heat shield temperature (°C), scaled from a reference point: an equilibrium surface
 * goes as 1/sqrt(distance). Reference: about 900 °C at closest approach (NASA estimate, 2025).
 */
export const shieldTemp = (r, ref = { r: PARKER.perihelion, c: 900 }) => (ref.c + 273.15) * Math.sqrt(ref.r / r) - 273.15;

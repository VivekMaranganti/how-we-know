// Exponential atmosphere (Vallado, Fundamentals of Astrodynamics, table 8-4) and orbit decay from drag.
import { MU, RE } from './orbits.js';

// [base altitude km, base density kg/m^3, scale height km]
const TABLE = [
  [100, 5.297e-7, 5.877], [110, 9.661e-8, 7.263], [120, 2.438e-8, 9.473], [130, 8.484e-9, 12.636],
  [140, 3.845e-9, 16.149], [150, 2.070e-9, 22.523], [180, 5.464e-10, 29.740], [200, 2.789e-10, 37.105],
  [250, 7.248e-11, 45.546], [300, 2.418e-11, 53.628], [350, 9.518e-12, 53.298], [400, 3.725e-12, 58.515],
  [450, 1.585e-12, 60.828], [500, 6.967e-13, 63.822], [600, 1.454e-13, 71.835], [700, 3.614e-14, 88.667],
  [800, 1.170e-14, 124.64], [900, 5.245e-15, 181.05], [1000, 3.019e-15, 268.00],
];

export function density(h) {
  if (h < TABLE[0][0]) return TABLE[0][1];
  let row = TABLE[0];
  for (const r of TABLE) if (h >= r[0]) row = r;
  return row[1] * Math.exp(-(h - row[0]) / row[2]);
}

export const CD = 2.2;

/**
 * Advance a and e by dt seconds. B = Cd * area / mass (m^2/kg).
 * Drag acts mostly at perigee, so perigee stays put while apogee drops, until the orbit is circular.
 * Returns false once the object has reentered.
 */
export function decay(el, B, dt) {
  const rp = el.a * (1 - el.e);
  const rate = density(rp - RE) * B * Math.sqrt(MU * 1e9 * el.a * 1e3); // m/s
  const a = el.a - rate * dt / 1000;
  const r = Math.min(rp, a);
  el.a = a;
  el.e = Math.max(0, 1 - r / a);
  el.drift = undefined;
  return a * (1 + el.e) - RE > 120;
}

/** Years until a circular orbit at altKm reenters. */
export function lifetime(altKm, B) {
  const el = { a: RE + altKm, e: 0 };
  let t = 0;
  while (t < 1e10) {
    const step = Math.max(60, 0.01 * (el.a - RE) * 1000 / (density(el.a - RE) * B * Math.sqrt(MU * 1e9 * el.a * 1e3)));
    if (!decay(el, B, step)) break;
    t += step;
  }
  return t / 3.156e7;
}

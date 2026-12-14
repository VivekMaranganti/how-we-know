// NASA Standard Breakup Model, from Johnson et al. (2001),
// "NASA's new breakup model of EVOLVE 4.0", Advances in Space Research 28(9).
// Simplification: the small-fragment area-to-mass rule is used for every size.

export function makeRng(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** Number of fragments with characteristic length >= lc (m). mass: total kg of both objects. */
export function count(kind, lc, mass, scale = 1) {
  return kind === 'collision' ? 0.1 * mass ** 0.75 * lc ** -1.71 : 6 * scale * lc ** -1.6;
}
export const exponent = (kind) => (kind === 'collision' ? 1.71 : 1.6);

/** Draw a size from the power law between lmin and lmax. */
export function sampleSize(rng, lmin, lmax, b) {
  const lo = lmin ** -b, hi = lmax ** -b;
  return (lo - rng() * (lo - hi)) ** (-1 / b);
}

/** Area-to-mass ratio (m^2/kg). */
export function areaToMass(lc, rng) {
  const l = Math.log10(lc);
  const mu = l <= -1.75 ? -0.3 : l < -1.25 ? -0.3 - 1.4 * (l + 1.75) : -1.0;
  const sigma = l <= -3.5 ? 0.2 : l < -2 ? 0.2 + 0.1333 * (l + 3.5) : 0.4;
  return 10 ** (mu + sigma * gauss(rng));
}

/** Ejection speed (m/s). Smaller, lighter-for-their-size pieces get kicked harder. */
export function deltaV(kind, am, rng) {
  const chi = Math.log10(am);
  const mu = kind === 'collision' ? 0.9 * chi + 2.9 : 0.2 * chi + 1.85;
  return 10 ** (mu + 0.4 * gauss(rng));
}

export function breakup({ kind, mass, lmin = 0.1, lmax = 1, rng = Math.random, cap = 20000 }) {
  const n = Math.min(cap, Math.floor(count(kind, lmin, mass)));
  return Array.from({ length: n }, () => {
    const lc = sampleSize(rng, lmin, lmax, exponent(kind));
    const am = areaToMass(lc, rng);
    return { lc, am, dv: deltaV(kind, am, rng) };
  });
}

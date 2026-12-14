// Tsiolkovsky rocket equation: delta-v = Isp * g0 * ln(m0 / mf).
export const G0 = 9.80665;
export const deltaV = (isp, m0, mf) => isp * G0 * Math.log(m0 / mf);

// Saturn V, Apollo configuration. Masses in kg, Isp in seconds.
// S-IC, S-II: Wikipedia "Saturn V" infobox. S-IVB gross mass is approximate.
// S-IC Isp is a rough average of 263 s (sea level) and about 304 s (vacuum).
export const SATURN_V = {
  payload: 45000, // Apollo spacecraft, approximate
  stages: [
    { name: 'S-IC (first stage)', gross: 2214000, dry: 137000, isp: 285 },
    { name: 'S-II (second stage)', gross: 496200, dry: 40100, isp: 421 },
    { name: 'S-IVB (third stage)', gross: 123000, dry: 15200, isp: 421 },
  ],
};

/** Delta-v of each stage when the stages above it and the payload ride along. */
export function stackDeltaV({ stages, payload }) {
  return stages.map((s, i) => {
    const above = stages.slice(i + 1).reduce((m, x) => m + x.gross, 0) + payload;
    return { ...s, dv: deltaV(s.isp, s.gross + above, s.dry + above) };
  });
}

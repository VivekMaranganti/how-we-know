// Two-body orbits with Earth's J2 secular drift (Vallado, Fundamentals of Astrodynamics).
export const MU = 398600.4418;   // km^3/s^2
export const RE = 6378.137;      // km
export const J2 = 1.08262668e-3;
const TAU = Math.PI * 2;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);
const clamp = (x) => Math.max(-1, Math.min(1, x));

/** Position r (km) and velocity v (km/s) to classical elements. Angles in radians. */
export function toElements(r, v) {
  const rn = norm(r), v2 = dot(v, v), rv = dot(r, v);
  const h = cross(r, v), hn = norm(h);
  const node = [-h[1], h[0], 0], nn = Math.hypot(node[0], node[1]);
  const ev = r.map((x, k) => ((v2 - MU / rn) * x - rv * v[k]) / MU);
  const e = norm(ev);
  const a = 1 / (2 / rn - v2 / MU);
  const i = Math.acos(clamp(h[2] / hn));
  let raan = nn > 1e-12 ? Math.acos(clamp(node[0] / nn)) : 0;
  if (node[1] < 0) raan = TAU - raan;
  let argp = 0, nu;
  if (e > 1e-10) {
    if (nn > 1e-12) { argp = Math.acos(clamp(dot(node, ev) / (nn * e))); if (ev[2] < 0) argp = TAU - argp; }
    nu = Math.acos(clamp(dot(ev, r) / (e * rn)));
    if (rv < 0) nu = TAU - nu;
  } else {
    nu = Math.acos(clamp(dot(node, r) / (nn * rn)));
    if (r[2] < 0) nu = TAU - nu;
  }
  const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
  return { a, e, i, raan, argp, M: E - e * Math.sin(E) };
}

export const period = (a) => TAU * Math.sqrt(a ** 3 / MU);

/** Secular J2 rates (rad/s) of the node and the argument of perigee. */
export function drift({ a, e, i }) {
  const n = Math.sqrt(MU / a ** 3), k = 1.5 * n * J2 * (RE / (a * (1 - e * e))) ** 2, c = Math.cos(i);
  return { raanDot: -k * c, argpDot: 0.5 * k * (5 * c * c - 1) };
}

/** Writes the position (km) at time t (s) into out[o..o+2]. */
export function position(el, t, out, o = 0, j2 = true) {
  const { a, e, i } = el;
  const n = Math.sqrt(MU / a ** 3);
  const d = j2 ? (el.drift ??= drift(el)) : { raanDot: 0, argpDot: 0 };
  const ci = Math.cos(i), si = Math.sin(i);
  const raan = el.raan + d.raanDot * t;
  const argp = el.argp + d.argpDot * t;
  const M = (el.M + n * t) % TAU;
  let E = M;
  for (let j = 0; j < 8; j++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cO = Math.cos(raan), sO = Math.sin(raan), cw = Math.cos(argp), sw = Math.sin(argp);
  out[o] = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp;
  out[o + 1] = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp;
  out[o + 2] = sw * si * xp + cw * si * yp;
  return out;
}

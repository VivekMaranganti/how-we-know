import * as THREE from 'three';
import { stars, anchor } from './common.js';
import { skin } from './planets.js';
import { toElements, position, period, RE, MU } from '../physics/orbits.js';
import { breakup, makeRng } from '../physics/breakup.js';
import { decay, CD } from '../physics/drag.js';

const D = Math.PI / 180;

// State of a circular orbit passing latitude `lat` (longitude 0) with a given compass heading.
function stateAt(alt, lat, headingDeg) {
  const r = RE + alt, phi = lat * D, psi = headingDeg * D, vc = Math.sqrt(MU / r);
  const north = [-Math.sin(phi), 0, Math.cos(phi)], east = [0, 1, 0];
  return {
    P: [r * Math.cos(phi), 0, r * Math.sin(phi)],
    V: north.map((n, k) => vc * (Math.cos(psi) * n + Math.sin(psi) * east[k])),
  };
}
// Heading needed for an orbit of inclination `inc` to pass latitude `lat`.
function heading(inc, lat, descending) {
  const h = Math.asin(Math.cos(inc * D) / Math.cos(lat * D)) / D;
  return descending ? 180 - h : h;
}

const SCENARIOS = {
  collision: {
    kind: 'collision', alt: 789, lat: 72.5,
    parents: [
      { name: 'Iridium 33', mass: 560, inc: 86.4, descending: false, color: 0x5fd4ff },
      { name: 'Cosmos 2251', mass: 950, inc: 74.0, descending: true, color: 0xffa24a },
    ],
    text: ['On 10 February 2009, the working Iridium 33 and the dead Russian satellite Cosmos 2251 hit each other at about 11.7 km/s, 789 km above Siberia. It was the first accidental collision between two intact satellites.',
      'The geometry here matches: two orbits tilted 86° and 74° crossing at a steep angle.'],
  },
  explosion: {
    kind: 'explosion', alt: 850, lat: 30,
    parents: [{ name: 'Rocket stage', mass: 1000, inc: 98.7, descending: false, color: 0xff6b9a }],
    text: ['Spent rocket stages can explode years after launch when leftover fuel or old batteries fail. Explosions have been one of the biggest sources of debris.',
      'Explosions throw pieces out more slowly than collisions, so the cloud stays tighter at first.'],
  },
};

const SPEEDS = [['1 min/s', 60], ['1 hour/s', 3600], ['1 day/s', 86400], ['1 week/s', 604800], ['1 year/s', 3.156e7]];

function duration(s) {
  const a = Math.abs(s);
  if (a < 3600) return `${Math.round(a / 60)} min`;
  if (a < 172800) return `${(a / 3600).toFixed(1)} hours`;
  if (a > 6.3e7) return `${(a / 3.156e7).toFixed(1)} years`;
  return `${(a / 86400).toFixed(a < 864000 ? 1 : 0)} days`;
}

export function buildDebris({ scene, ui, label }) {
  stars(scene);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), skin({ a: 0x14457a, b: 0x4f8a4b, bands: 0 })));
  const holder = new THREE.Group();
  scene.add(holder);
  const markers = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    scene.add(m);
    return m;
  });
  const markerLabels = markers.map((m) => anchor(m, 0, 0.06, 0));
  const tags = markerLabels.map((a) => label('', a));
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, depthWrite: false }));
  scene.add(flash);

  let scenario = 'collision', lmin = 0.1, speed = 60, t = -900;
  let els = [], parents = [], points, buf, inOrbit = 0, total = 0, sinceText = 0;
  const tmp = [0, 0, 0];
  const toScene = (src, out, o) => { out[o] = src[0] / RE; out[o + 1] = src[2] / RE; out[o + 2] = -src[1] / RE; };

  function run() {
    holder.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    holder.clear();
    const s = SCENARIOS[scenario], rng = makeRng(42);
    const mass = s.parents.reduce((m, p) => m + p.mass, 0);
    parents = s.parents.map((p) => {
      const { P, V } = stateAt(s.alt, s.lat, heading(p.inc, s.lat, p.descending));
      return { ...p, P, V, el: toElements(P, V) };
    });
    const pieces = breakup({ kind: s.kind, mass, lmin, rng });
    total = pieces.length;
    els = [];
    const colors = [];
    const c = new THREE.Color();
    for (const f of pieces) {
      const p = parents.length === 1 || rng() < parents[0].mass / mass ? parents[0] : parents[1];
      const z = 2 * rng() - 1, a = 2 * Math.PI * rng(), q = Math.sqrt(1 - z * z);
      const dir = [q * Math.cos(a), q * Math.sin(a), z];
      const el = toElements(p.P, p.V.map((x, k) => x + dir[k] * f.dv / 1000));
      if (!(el.a > 0 && el.e < 1)) continue;  // escaped Earth entirely
      el.reenters = el.a * (1 - el.e) < RE + 100;
      el.B = CD * f.am;
      el.gone = false;
      el.T = period(el.a);
      els.push(el);
      c.setHex(p.color).toArray(colors, colors.length);
    }
    buf = new Float32Array(els.length * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(buf, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    points = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }));
    points.frustumCulled = false;
    holder.add(points);
    for (const p of parents) {
      const line = [];
      const T = period(p.el.a);
      for (let k = 0; k <= 256; k++) { position(p.el, (k / 256) * T, tmp); const v = []; toScene(tmp, v, 0); line.push(new THREE.Vector3(...v)); }
      holder.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.35 })));
    }
    const hit = [];
    toScene(parents[0].P, hit, 0);
    flash.position.set(...hit);
    t = -900;
    tags.forEach((node, i) => { node.textContent = parents[i]?.name ?? ''; });
    ui.show(scenario === 'collision' ? 'Iridium–Cosmos collision' : 'Rocket stage explosion', ...s.text,
      `The model predicts ${total.toLocaleString('en-US')} pieces of at least ${lmin * 100} cm.` +
      (scenario === 'collision' && lmin === 0.1 ? ' By 2012 the US catalog had logged about 2,200 pieces from the real collision, so the model undercounts this one. Checking models against real events like this is how they get improved.' : ''),
      'Watch the cloud stretch into a ring within hours, then smear into a shell over weeks as Earth’s bulge twists each fragment’s orbit at a slightly different rate.',
      'Switch to 1 year/s to watch air drag pull pieces down. Light, flat fragments (high area for their mass) fall first; dense chunks can stay up for decades.');
  }

  const status = Object.assign(document.createElement('p'), { style: 'width:100%;margin:6px 0 0' });
  const row = (group, items, pick, start) => items.forEach(([name, value], i) => {
    const b = ui.button(name, () => { pick(value); }, group);
    if (i === start) b.ariaPressed = 'true';
  });
  ui.controlsBox.append(Object.assign(document.createElement('h2'), { textContent: 'Event', style: 'width:100%;margin:4px 0 0' }));
  row('event', [['Collision (2009)', 'collision'], ['Explosion', 'explosion']], (v) => { scenario = v; run(); }, 0);
  ui.controlsBox.append(Object.assign(document.createElement('h2'), { textContent: 'Time speed', style: 'width:100%;margin:4px 0 0' }));
  row('speed', SPEEDS, (v) => { speed = v; }, 0);
  ui.controlsBox.append(Object.assign(document.createElement('h2'), { textContent: 'Smallest piece', style: 'width:100%;margin:4px 0 0' }));
  row('size', [['10 cm (tracked by radar)', 0.1], ['5 cm', 0.05], ['2 cm', 0.02]], (v) => { lmin = v; run(); }, 0);
  ui.button('Restart', run, 'restart');
  ui.controlsBox.append(status);
  run();

  return {
    update(dt) {
      t += dt * speed;
      const before = t < 0;
      markers.forEach((m, i) => {
        m.visible = before && !!parents[i];
        if (m.visible) { position(parents[i].el, t, tmp); const v = []; toScene(tmp, v, 0); m.position.set(...v); }
      });
      markerLabels.forEach((a, i) => { a.visible = markers[i].visible; });
      flash.visible = t >= 0 && t < 40;
      flash.scale.setScalar(1 + t / 4);
      flash.material.opacity = 1 - t / 40;
      points.visible = !before;
      if (!before) {
        inOrbit = 0;
        for (let k = 0; k < els.length; k++) {
          const el = els[k];
          if (!el.gone && ((el.reenters && t > el.T / 2) || !decay(el, el.B, dt * speed))) el.gone = true;
          if (el.gone) { buf[k * 3] = buf[k * 3 + 1] = buf[k * 3 + 2] = 0; continue; }
          inOrbit++;
          position(el, t, tmp);
          toScene(tmp, buf, k * 3);
        }
        points.geometry.attributes.position.needsUpdate = true;
      }
      sinceText += dt;
      if (sinceText > 0.25) {
        sinceText = 0;
        status.textContent = before
          ? `Impact in ${duration(t)}.`
          : `${duration(t)} after the breakup. ${inOrbit.toLocaleString('en-US')} pieces still in orbit, ${(total - inOrbit).toLocaleString('en-US')} burned up or escaped.`;
      }
    },
  };
}

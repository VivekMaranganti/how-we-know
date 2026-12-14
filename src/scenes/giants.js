import * as THREE from 'three';
import { cutaway, stars, anchor } from './common.js';
import { skin } from './planets.js';

const JUPITER_KM = 69911;
// Depths are approximate; interior models disagree in the details. See docs/SOURCES.md.
const DIVE = [
  [0, 'Cloud tops', 'Ammonia ice clouds at about −110 °C. "Altitude zero" is just where the pressure equals Earth’s air at sea level. There is no surface to land on.'],
  [150, 'Galileo probe', 'In December 1995 the Galileo probe parachuted in and kept transmitting for about an hour, until heat and roughly 22 times Earth’s air pressure killed it around here.'],
  [3000, 'Bottom of the winds', 'Juno’s gravity measurements show the jet streams reach roughly 3,000 km deep. Below that, the planet turns more like one solid body.'],
  [10500, 'Metallic hydrogen', 'At about a million times Earth’s air pressure, hydrogen molecules break up and electrons stop belonging to single atoms. The hydrogen conducts electricity like a liquid metal: an ocean of metal tens of thousands of kilometres deep, with no shoreline, because the change happens gradually. Its churning drives the strongest magnetic field of any planet. Helium may separate out here and fall as rain.'],
  [26000, 'Dilute core', 'Juno’s gravity data surprised everyone: instead of a small, tight ball of rock and ice, heavy elements seem smeared out to as much as 63% of the planet’s radius, mixed with hydrogen. Maybe a giant impact stirred it, maybe it formed that way.'],
  [JUPITER_KM, 'Centre', 'Tens of thousands of degrees and pressures tens of millions of times Earth’s air. Nobody knows for sure if any distinct solid core remains.'],
];

const NEPTUNE = [
  { name: 'Atmosphere', r: 1, color: 0x3a62c8, text: 'Hydrogen, helium and a little methane. Methane absorbs red light, which is why Neptune looks blue.' },
  { name: 'Hot icy mantle', r: 0.85, color: 0x1f8fa0, glow: 0.25, text: 'Not ice you could skate on. A hot, dense fluid of water, ammonia and methane under enormous pressure. This is where diamond rain may form.' },
  { name: 'Rocky core', r: 0.25, color: 0x6b5a4a, glow: 0.2, text: 'Rock and metal, perhaps around Earth’s mass. Poorly known: only Voyager 2 has ever visited, in 1989.' },
];

export function buildGiants({ scene, ui, label }) {
  stars(scene);
  const root = new THREE.Group();
  scene.add(root);
  let dive, rain, placeProbe = () => {}, tick = () => {};

  function clear() {
    root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
    root.clear();
    tick = () => {};
  }

  function jupiter() {
    clear();
    const planet = cutaway([
      { name: 'Molecular hydrogen', r: 0.995, color: 0xb98a5c },
      { name: 'Helium rain zone', r: 0.86, color: 0xd9d2c0, glow: 0.3 },
      { name: 'Metallic hydrogen', r: 0.845, color: 0x4f6fc0, glow: 0.45 },
      { name: 'Dilute core', r: 0.63, color: 0x7a5d44, glow: 0.3 },
      { name: 'Denser centre', r: 0.25, color: 0x5a3f2c, glow: 0.3 },
    ]);
    root.add(planet);
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96, Math.PI, Math.PI * 1.5),
      skin({ a: 0x9c6b47, b: 0xeadbc0, bands: 1 }));
    clouds.material.side = THREE.DoubleSide;
    root.add(clouds);
    label('Metallic hydrogen', anchor(root, 0.55, 0.45, 0.01));
    label('Dilute core', anchor(root, 0.28, 0.22, 0.01));
    label('Helium rain', anchor(root, 0.83, 0.18, 0.01));

    const probe = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    probe.material.depthTest = false;
    root.add(probe);
    placeProbe = (depthKm) => {
      const r = 1 - depthKm / JUPITER_KM, a = 0.35;
      probe.position.set(r * Math.cos(a), r * Math.sin(a), 0.02);
    };
    if (dive) { dive.value = 0; dive.oninput(); return; }
    dive = ui.slider('Dive in', 0, 100, 0.5, 0, (v) => {
      // Squash the scale near the top so the shallow stops get slider room.
      const depth = Math.round(JUPITER_KM * (v / 100) ** 2.2);
      placeProbe(depth);
      const [, name, text] = DIVE.findLast(([d]) => depth >= d);
      ui.show(`${depth.toLocaleString('en-US')} km down: ${name}`, text);
      return `${depth.toLocaleString('en-US')} km`;
    });
  }

  function neptune() {
    clear();
    const planet = cutaway(NEPTUNE);
    root.add(planet);
    label('Hot icy mantle', anchor(root, 0.5, 0.42, 0.01));
    label('Rocky core', anchor(root, 0.12, 0.05, 0.08));
    // Diamonds sinking through the mantle, drawn on both cut faces.
    const N = 600, pos = new Float32Array(N * 3), seeds = [];
    for (let i = 0; i < N; i++) seeds.push({ r: 0.3 + Math.random() * 0.5, a: Math.random() * Math.PI - Math.PI / 2, face: Math.random() < 0.5, v: 0.03 + Math.random() * 0.05 });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    rain = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8fbff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9 }));
    rain.frustumCulled = false;
    root.add(rain);
    tick = (dt) => {
      seeds.forEach((s, i) => {
        s.r -= s.v * dt;
        if (s.r < 0.26) s.r = 0.82;
        const x = s.r * Math.cos(s.a), y = s.r * Math.sin(s.a);
        if (s.face) pos.set([x, y, 0.012], i * 3); else pos.set([0.012, y, x], i * 3);
      });
      g.attributes.position.needsUpdate = true;
    };
    ui.show('Diamond rain', 'Thousands of kilometres down, the pressure may split methane apart. The freed carbon could crush into diamond and sink toward the core like hail.',
      'The idea was proposed in 1981. In 2017, scientists at SLAC hit a plastic made of carbon and hydrogen with powerful lasers, recreating these conditions for a split second, and watched nanometre-sized diamonds form. Inside the planet they could grow far larger.',
      'Still unproven in the planet itself. Some models suggest it could happen deep inside Saturn and Jupiter too.');
  }

  const box = ui.controlsBox;
  ui.button('Jupiter', () => { box.querySelectorAll('label').forEach((l) => { l.hidden = false; }); jupiter(); ui.show('Jupiter', 'Drag the slider to dive in.'); }, 'planet').ariaPressed = 'true';
  ui.button('Neptune: diamond rain', () => { box.querySelectorAll('label').forEach((l) => { l.hidden = true; }); neptune(); }, 'planet');
  jupiter();
  ui.show('Jupiter', 'Drag the slider to dive in.');

  return {
    update(dt) { tick(dt); },
  };
}

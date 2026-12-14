import * as THREE from 'three';
import { stars, anchor } from './common.js';
import { deltaV, stackDeltaV, SATURN_V } from '../physics/rocket.js';

const U = 1 / 25; // 1 scene unit = 25 m
const PHASES = [
  [0, 'Liftoff. Five F-1 engines burn kerosene and liquid oxygen, about 15 tonnes of propellant every second, for roughly 2.5 minutes.'],
  [2.4, 'The empty first stage drops away. Carrying it any further would waste fuel.'],
  [3.2, 'Five J-2 engines on the second stage burn liquid hydrogen for about 6 minutes. The escape tower on top is thrown away.'],
  [5.6, 'Second stage drops away. The third stage, with one J-2 engine, finishes the push into orbit.'],
  [7.6, 'After a couple of orbits the third stage relights to send Apollo toward the Moon.'],
  [9.2, 'The spacecraft separates. It will turn around and pull the lunar module out of the cone.'],
];

export function buildRockets({ scene, ui, label }) {
  stars(scene);
  const rocket = new THREE.Group();
  rocket.position.y = -55 * U;
  scene.add(rocket);
  const white = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8c8f96, metalness: 0.6, roughness: 0.35 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.7, roughness: 0.25 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

  const stages = [];
  function stage(name, text, base) {
    const g = new THREE.Group();
    g.position.y = base * U;
    g.userData = { name, text, home: base * U };
    rocket.add(g);
    stages.push(g);
    return g;
  }
  const cyl = (g, r0, r1, y0, h, m) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1 * U, r0 * U, h * U, 64), m);
    mesh.position.y = (y0 + h / 2) * U;
    g.add(mesh);
    return mesh;
  };
  const bell = (g, x, z, y, size) => {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2((0.25 + 0.75 * t * t) * size * U, -t * size * 1.6 * U)); }
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), metal);
    m.material.side = THREE.DoubleSide;
    m.position.set(x * U, y * U, z * U);
    g.add(m);
  };
  const flame = (g, y, r, len) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(r * U, len * U, 32, 1, true), flameMat);
    f.position.y = (y - len / 2) * U;
    f.rotation.x = Math.PI;
    f.visible = false;
    g.add(f);
    return f;
  };

  // S-IC: 42.1 m tall, 10.1 m wide.
  const s1 = stage('S-IC first stage', 'Built by Boeing. Kerosene (RP-1) and liquid oxygen feed five F-1 engines, still the most powerful single-chamber liquid-fuel engines ever flown. About 2,200 tonnes fully fuelled.', 0);
  cyl(s1, 5.05, 5.05, 0, 42.1, white);
  for (const [y, h] of [[0, 6], [18, 4], [36, 6]]) cyl(s1, 5.07, 5.07, y, h, black);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4 * U, 9 * U, 4 * U), black);
    fin.position.set(Math.cos(a) * 6.5 * U, 4 * U, Math.sin(a) * 6.5 * U);
    fin.rotation.y = -a;
    s1.add(fin);
  }
  for (const [x, z] of [[0, 0], [3, 3], [-3, 3], [3, -3], [-3, -3]]) bell(s1, x, z, 0, 2.2);
  const f1 = flame(s1, -3.5, 7, 30);

  // Interstage + S-II: 24.8 m.
  const s2 = stage('S-II second stage', 'Built by North American. Liquid hydrogen and liquid oxygen feed five J-2 engines. Hydrogen is much more efficient than kerosene, but it is so light that the tank has to be huge.', 42.1);
  cyl(s2, 5.05, 5.05, 0, 5.5, white);
  cyl(s2, 5.05, 5.05, 5.5, 24.8, white);
  cyl(s2, 5.07, 5.07, 5.5, 1.5, black);
  const f2 = flame(s2, 0, 6, 22);

  // S-IVB: 18.8 m, 6.6 m wide, plus adapter and instrument unit.
  const s3 = stage('S-IVB third stage', 'Built by Douglas. One J-2 engine that can restart, which is how Apollo left Earth orbit for the Moon. The 1 m ring on top is the instrument unit, the rocket’s guidance computer.', 72.4);
  cyl(s3, 5.05, 3.3, 0, 5, white);
  cyl(s3, 3.3, 3.3, 5, 13.8, white);
  cyl(s3, 3.32, 3.32, 5, 4, black);
  cyl(s3, 3.3, 3.3, 18.8, 0.9, metal);
  bell(s3, 0, 0, 0.5, 1.4);
  const f3 = flame(s3, -1.8, 3.6, 16);

  // Apollo: lunar module adapter, service module, command module, escape tower.
  const apollo = stage('Apollo spacecraft', 'The cone hides the lunar module. Above it sit the service module (engine, fuel, power) and the command module, the only part that came home. The tower on top could pull the crew away from a failing rocket.', 92.1);
  cyl(apollo, 3.3, 1.95, 0, 8.5, white);
  const sm = new THREE.Group();
  apollo.add(sm);
  cyl(sm, 1.95, 1.95, 8.5, 7.5, silver);
  cyl(sm, 1.95, 0.3, 16, 3.5, silver);
  const tower = new THREE.Group();
  apollo.add(tower);
  cyl(tower, 0.25, 0.25, 19.5, 7, black);
  cyl(tower, 0.6, 0.6, 22, 3, white);
  cyl(tower, 0.6, 0.05, 25, 2, white);

  label('First stage', anchor(s1, 7 * U, 22 * U, 0));
  label('Second stage', anchor(s2, 7 * U, 15 * U, 0));
  label('Third stage', anchor(s3, 5.5 * U, 10 * U, 0));
  label('Apollo spacecraft', anchor(apollo, 4 * U, 12 * U, 0));

  let t = -1, flying = false, phase = -1;
  const status = Object.assign(document.createElement('p'), { style: 'width:100%;margin:6px 0 0' });

  function reset() {
    flying = false; t = -1; phase = -1;
    for (const s of stages) { s.position.set(0, s.userData.home, 0); s.rotation.set(0, 0, 0); s.visible = true; }
    tower.position.set(0, 0, 0); tower.visible = true; sm.position.y = 0;
    for (const f of [f1, f2, f3]) f.visible = false;
    status.textContent = '';
  }
  const drop = (s, since, dt) => {
    if (since < 0) return;
    s.position.y -= dt * (0.2 + since * 0.6);
    s.rotation.z += dt * 0.25;
    if (since > 3) s.visible = false;
  };

  ui.button('Assembled', reset, 'mode').ariaPressed = 'true';
  ui.button('Launch to the Moon', () => { reset(); flying = true; t = 0; }, 'mode');
  ui.controlsBox.append(status);

  const sv = stackDeltaV(SATURN_V);
  const totalDv = sv.reduce((s, x) => s + x.dv, 0);
  const lines = sv.map((s) => `${s.name}: ${(s.dv / 1000).toFixed(1)} km/s`);

  const sliderBox = Object.assign(document.createElement('div'), { style: 'width:100%' });
  ui.controlsBox.append(Object.assign(document.createElement('h2'), { textContent: 'Try a single-stage rocket', style: 'width:100%;margin:10px 0 0' }));
  let fraction = 0.9, isp = 350;
  const result = Object.assign(document.createElement('p'), { style: 'width:100%;margin:4px 0' });
  const recompute = () => {
    const dv = deltaV(isp, 1, 1 - fraction) / 1000;
    result.textContent = `${dv.toFixed(1)} km/s. ${dv >= 9.4 ? 'Enough for orbit, with nothing left over for a payload.' : `Short of the roughly 9.4 km/s needed to reach low orbit.`}`;
  };
  ui.slider('Fuel as % of launch mass', 50, 97, 1, 90, (v) => { fraction = v / 100; recompute(); return `${v}%`; });
  ui.slider('Engine efficiency (specific impulse)', 250, 460, 5, 350, (v) => { isp = v; recompute(); return `${v} s`; });
  ui.controlsBox.append(result, sliderBox);

  ui.show('Why stages?', 'The rocket equation: speed gained = exhaust speed × ln(starting mass ÷ final mass). Because of the logarithm, doubling the fuel adds only a fixed amount of speed, and you keep hauling empty tanks. Dropping them as you go fixes that.',
    `Using published stage masses, the Saturn V model here gets ${lines.join(', ')}. Total: ${(totalDv / 1000).toFixed(1)} km/s, close to the roughly 12.5 km/s needed to reach orbit and then head for the Moon.`,
    'Specific impulse is how many seconds one kilogram of propellant can produce one kilogram-force of thrust. Higher means a faster exhaust.');

  return {
    update(dt) {
      if (!flying) return;
      t += dt;
      const next = PHASES.findLastIndex(([at]) => t >= at);
      if (next !== phase) { phase = next; status.textContent = PHASES[phase][1]; }
      f1.visible = t < 2.4;
      f2.visible = t > 3 && t < 5.6;
      f3.visible = (t > 6 && t < 7.4) || (t > 8 && t < 9.2);
      for (const f of [f1, f2, f3]) f.scale.y = 0.85 + 0.15 * Math.sin(t * 40);
      drop(s1, t - 2.4, dt);
      if (t > 3.2) { tower.position.y += dt * (1 + (t - 3.2)); if (t > 5) tower.visible = false; }
      drop(s2, t - 5.6, dt);
      if (t > 9.2) { drop(s3, t - 9.2, dt * 0.4); sm.position.y = Math.min(0.35, (t - 9.2) * 0.2); }
      if (t > 13) flying = false;
    },
    pick(ray) {
      let node = ray.intersectObject(rocket)[0]?.object;
      while (node && !node.userData.name) node = node.parent;
      if (node) ui.show(node.userData.name, node.userData.text);
    },
  };
}

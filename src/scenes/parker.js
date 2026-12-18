import * as THREE from 'three';

// Parker Solar Probe, built to approximate real proportions (metres). The heat shield faces +z (toward the Sun).
// Sources: NASA/JHU APL fact sheets and cleanroom photos. Shield 2.3 m across and 11.4 cm thick; body about
// 1 m across; magnetometer boom about 3.5 m; four FIELDS antennas about 2 m long.

// Where to read more. Official mission, lab and instrument-team pages only (links, nothing copied).
const LINK = {
  melt: { title: 'Why won’t Parker melt?', source: 'NASA', url: 'https://www.nasa.gov/missions/parker-solar-probe/traveling-to-the-sun-why-wont-parker-solar-probe-melt/' },
  mission: { title: 'Parker Solar Probe mission', source: 'NASA', url: 'https://science.nasa.gov/mission/parker-solar-probe/' },
  cooling: { title: 'How its solar panels stay cool', source: 'Johns Hopkins University', url: 'https://hub.jhu.edu/2017/06/23/nasa-parker-solar-probe-sun-mission-applied-physics-how-to-keep-cool' },
  instruments: { title: 'The four science instruments', source: 'NASA', url: 'https://science.nasa.gov/mission/parker-solar-probe/parker-solar-probe-instruments/' },
  fields: { title: 'The FIELDS instrument', source: 'UC Berkeley Space Sciences Lab', url: 'https://fields.ssl.berkeley.edu/' },
};
export const RESOURCES = [
  LINK.mission,
  LINK.instruments,
  { title: 'NASA’s own 3D model to spin', source: 'NASA', url: 'https://science.nasa.gov/3d-resources/parker-solar-probe/' },
  { title: 'Build a paper model', source: 'Johns Hopkins APL', url: 'https://parkersolarprobe.jhuapl.edu/Participate/Paper-Models/' },
  { title: 'Videos and visualizations', source: 'NASA Scientific Visualization Studio', url: 'https://svs.gsfc.nasa.gov/gallery/parker-solar-probe/' },
  { title: 'The raw science data', source: 'NASA Space Physics Data Facility', url: 'https://cdaweb.gsfc.nasa.gov/pub/data/psp/00readme.html' },
];

const PARTS = {
  shield: { name: 'Heat shield', more: LINK.melt, line: 'This shield is the only thing between the probe and the Sun. Up front it hits around 900 °C. A few centimetres behind it, the instruments sit near room temperature.' },
  bus: { name: 'Spacecraft body', more: LINK.mission, line: 'Computers, radios, batteries and four science instruments, all crammed into the shade.' },
  arrays: { name: 'Solar panels', more: LINK.cooling, line: 'Too much sunlight would cook them, so near the Sun they fold back until only their tips peek out. Water runs through them to carry the heat away.' },
  radiators: { name: 'Radiators', more: LINK.cooling, line: 'The water from the solar panels dumps its heat here, out into the cold of space.' },
  cup: { name: 'Solar Probe Cup', more: LINK.melt, line: 'One instrument sticks out past the shield on purpose: it catches the solar wind directly. It glows red hot and keeps working.' },
  antennas: { name: 'Electric field antennas', more: LINK.fields, line: 'Four thin antennas poke out into the sunlight to feel electric fields in the solar wind.' },
  wispr: { name: 'WISPR camera', more: LINK.instruments, line: 'A camera looking sideways, past the edge of the shield, at the solar wind streaming by.' },
  dish: { name: 'Main antenna', more: LINK.mission, line: 'Sends the science home. Close to the Sun, the probe flies itself: there is no time to wait for instructions from Earth.' },
  boom: { name: 'Magnetometer boom', more: LINK.fields, line: 'Magnetic sensors on a long arm, kept far from the probe’s own electronics.' },
};

// ---------- Procedural textures (made once, shared) ----------

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Crinkled foil: many overlapping faceted patches, the look of multi-layer insulation blankets.
function crinkle(seed) {
  const c = canvas(512, 512), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512, y = r() * 512, s = 6 + r() * 34, v = Math.floor(70 + r() * 120);
    g.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.35})`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * s * 2, y + (r() - 0.3) * s);
    g.lineTo(x + (r() - 0.5) * s, y + (r() - 0.5) * s * 2);
    g.fill();
  }
  // Long wrinkles.
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const v = r() > 0.5 ? 210 : 40;
    g.strokeStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.25})`;
    g.lineWidth = 1 + r() * 2.5;
    g.beginPath();
    let x = r() * 512, y = r() * 512;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 90; y += (r() - 0.5) * 90; g.lineTo(x, y); }
    g.stroke();
  }
  // Blanket seams and tape.
  g.fillStyle = 'rgba(30,30,30,.55)';
  g.fillRect(0, 254, 512, 4); g.fillRect(254, 0, 4, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Solar cells: dark blue rectangles with silver grid fingers and cut corners.
function cells() {
  const c = canvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, 512, 256);
  const cols = 10, rows = 5, w = 512 / cols, h = 256 / rows, cut = 6;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = i * w + 2, y = j * h + 2, W = w - 4, H = h - 4;
    const grad = g.createLinearGradient(x, y, x + W, y + H);
    grad.addColorStop(0, '#16245a'); grad.addColorStop(1, '#0c1640');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x + cut, y); g.lineTo(x + W - cut, y); g.lineTo(x + W, y + cut); g.lineTo(x + W, y + H - cut);
    g.lineTo(x + W - cut, y + H); g.lineTo(x + cut, y + H); g.lineTo(x, y + H - cut); g.lineTo(x, y + cut);
    g.fill();
    g.strokeStyle = 'rgba(170,180,200,.35)'; g.lineWidth = 0.7;
    for (let k = 1; k < 8; k++) { g.beginPath(); g.moveTo(x + 3, y + (H * k) / 8); g.lineTo(x + W - 3, y + (H * k) / 8); g.stroke(); }
    g.strokeStyle = 'rgba(200,205,215,.6)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x + W / 2, y + 2); g.lineTo(x + W / 2, y + H - 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Fine speckle, for carbon composite and ceramic coating.
function speckle(seed, base, spread) {
  const c = canvas(256, 256), g = c.getContext('2d'), r = rng(seed), img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = base + (r() - 0.5) * spread; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// What the metal reflects: black space, a hot white Sun ahead (+z), a faint cool glow elsewhere.
function spaceEnv(withSun) {
  const c = canvas(512, 256), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#3a3d44'); bg.addColorStop(0.45, '#121418'); bg.addColorStop(0.55, '#0e1013'); bg.addColorStop(1, '#2a2620');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
  // three.js equirect: +z sits at u = 0.75.
  const sun = g.createRadialGradient(384, 128, 0, 384, 128, 70);
  sun.addColorStop(0, '#fffaf0'); sun.addColorStop(0.15, '#ffe2b0'); sun.addColorStop(0.5, 'rgba(255,170,90,.25)'); sun.addColorStop(1, 'rgba(0,0,0,0)');
  if (withSun) { g.fillStyle = sun; g.fillRect(0, 0, 512, 256); }
  const fill = g.createRadialGradient(128, 90, 0, 128, 90, 140);
  fill.addColorStop(0, 'rgba(150,165,190,.45)'); fill.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fill; g.fillRect(0, 0, 512, 256);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let shared;
function textures() {
  return (shared ??= { crinkleA: crinkle(7), crinkleB: crinkle(91), cells: cells(), carbon: speckle(3, 120, 70), ceramic: speckle(5, 200, 40), env: spaceEnv(true), envNoSun: spaceEnv(false) });
}

// ---------- Model ----------

/** sunAhead: the Sun sits at +z in world space (the Sun stop). Elsewhere, reflections leave the Sun out. */
export function buildParker({ sunAhead = true } = {}) {
  const tx = textures();
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: sunAhead ? tx.env : tx.envNoSun, envMapIntensity: 1, ...o });
  const tiled = (t, x, y) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  const mat = {
    shieldFront: std({ color: 0xf4f2ec, roughness: 0.85, roughnessMap: tx.ceramic, bumpMap: tx.ceramic, bumpScale: 0.3, emissive: 0xff5a10, emissiveIntensity: 0, envMapIntensity: 0.3 }),
    carbon: std({ color: 0x6a6964, roughness: 0.75, roughnessMap: tiled(tx.carbon, 6, 6), bumpMap: tiled(tx.carbon, 6, 6), bumpScale: 0.6 }),
    goldMli: std({ color: 0xd8a64a, metalness: 1, roughness: 0.42, roughnessMap: tiled(tx.crinkleA, 2, 1), bumpMap: tiled(tx.crinkleA, 2, 1), bumpScale: 2.2, envMapIntensity: 1.6 }),
    blackMli: std({ color: 0x303136, metalness: 0.35, roughness: 0.5, roughnessMap: tiled(tx.crinkleB, 2, 1), bumpMap: tiled(tx.crinkleB, 2, 1), bumpScale: 2.5, envMapIntensity: 1.4 }),
    silverMli: std({ color: 0xd9dde3, metalness: 1, roughness: 0.38, roughnessMap: tiled(tx.crinkleB, 1, 1), bumpMap: tiled(tx.crinkleB, 1, 1), bumpScale: 1.6, envMapIntensity: 1.5 }),
    alu: std({ color: 0xb9bec6, metalness: 0.9, roughness: 0.32 }),
    tube: std({ color: 0x2c2e33, metalness: 0.4, roughness: 0.5 }),
    niobium: std({ color: 0x9fa3aa, metalness: 1, roughness: 0.28, emissive: 0x000000 }),
    cells: std({ color: 0xffffff, map: tx.cells, metalness: 0.35, roughness: 0.22, envMapIntensity: 1.8 }),
    radiator: std({ color: 0xeceeef, metalness: 0.1, roughness: 0.55, envMapIntensity: 0.6 }),
    dish: std({ color: 0xe9e7e0, roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.6 }),
    lens: std({ color: 0x050608, metalness: 0.2, roughness: 0.05, envMapIntensity: 2.5 }),
  };
  const cupMat = mat.niobium.clone();

  const root = new THREE.Group();
  const tag = (obj, part) => { obj.traverse((o) => { o.userData.part = part; }); return obj; };
  const mesh = (geo, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const rod = (from, to, r, m, parent, seg = 8) => {
    const o = mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), seg), m, parent);
    o.position.copy(from).lerp(to, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    o.userData.rod = true;
    // Thin rods are nearly impossible to tap, so each gets a fatter, invisible hit zone.
    if (r < 0.03) {
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, from.distanceTo(to), 6), proxyMat);
      hit.userData.proxy = true;
      o.add(hit);
    }
    return o;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- Heat shield: a thick disc with a rounded rim. White ceramic on the sunward face, grey carbon elsewhere. ---
  const shield = new THREE.Group();
  root.add(shield);
  const R = 1.15, T = 0.115;
  const prof = [[0, -T / 2], [R - 0.03, -T / 2], [R, -T / 2 + 0.03], [R, T / 2 - 0.03], [R - 0.03, T / 2]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(prof, 96).rotateX(Math.PI / 2), mat.carbon, shield);
  mesh(new THREE.CircleGeometry(R - 0.03, 96), mat.shieldFront, shield, 0, 0, T / 2 + 0.001);
  // Back face, with a reinforcing ring and mounting pads.
  mesh(new THREE.TorusGeometry(0.72, 0.018, 8, 96), mat.tube, shield, 0, 0, -T / 2 - 0.01);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16).rotateX(Math.PI / 2), mat.alu, shield, Math.cos(a) * 0.72, Math.sin(a) * 0.72, -T / 2 - 0.02); }
  tag(shield, 'shield');

  // --- Truss: thin carbon tubes in a zigzag from the shield back to the top of the body. ---
  const truss = new THREE.Group();
  const top = (a) => V(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.56);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, pad = V(Math.cos(a) * 0.72, Math.sin(a) * 0.72, -T / 2 - 0.03);
    rod(pad, top(a + Math.PI / 6), 0.016, mat.tube, truss);
    rod(pad, top(a - Math.PI / 6), 0.016, mat.tube, truss);
  }
  root.add(tag(truss, 'shield'));

  // --- Body: a hexagonal prism, wrapped in black and gold insulation blankets. ---
  const bus = new THREE.Group();
  root.add(bus);
  const hex = (r, h, m, z) => mesh(new THREE.CylinderGeometry(r, r, h, 6, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 6), m, bus, 0, 0, z);
  hex(0.5, 0.06, mat.alu, -0.56);                      // top deck
  hex(0.48, 1.0, mat.blackMli, -1.09);                 // body core
  // Side walls: blanket panels, slightly proud of the core, mostly black with gold on two faces.
  const apothem = 0.48 * Math.cos(Math.PI / 6), side = 0.48;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, n = V(Math.cos(a), Math.sin(a), 0);
    const panel = mesh(new THREE.PlaneGeometry(side * 0.97, 0.96), i % 3 === 0 ? mat.goldMli : mat.blackMli, bus);
    panel.position.copy(n).multiplyScalar(apothem + 0.004).setZ(-1.09);
    panel.lookAt(panel.position.clone().add(n));
    panel.rotateZ(Math.PI / 2);
  }
  hex(0.49, 0.05, mat.silverMli, -1.6);                // bottom deck
  tag(bus, 'bus');

  // Instruments on the body: SWEAP electron analysers (SPAN), ISOIS particle sensors, star trackers.
  const greebles = new THREE.Group();
  bus.add(greebles);
  mesh(new THREE.BoxGeometry(0.16, 0.12, 0.2), mat.silverMli, greebles, 0.47, 0.18, -0.85);
  mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2), mat.alu, greebles, 0.55, 0.18, -0.85);
  mesh(new THREE.BoxGeometry(0.16, 0.12, 0.2), mat.silverMli, greebles, -0.47, -0.18, -0.85);
  mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2), mat.alu, greebles, -0.55, -0.18, -0.85);
  for (const [x, y] of [[0.12, 0.42], [-0.08, 0.44]]) {
    mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 16), mat.alu, greebles, x, y + 0.06, -1.25);
    mesh(new THREE.CircleGeometry(0.035, 16).rotateX(-Math.PI / 2), mat.lens, greebles, x, y + 0.131, -1.25);
  }
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.09, 0.09, 0.14), mat.goldMli, greebles, s * 0.2, -0.45, -1.42);

  // --- Radiators: four flat panels around the top deck, edge-on to the Sun so they stay in the shade. ---
  const rad = new THREE.Group();
  root.add(rad);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, n = V(Math.cos(a), Math.sin(a), 0);
    const holder = new THREE.Group();
    holder.position.copy(n).multiplyScalar(0.66).setZ(-0.36);
    holder.lookAt(holder.position.clone().add(n));
    rad.add(holder);
    mesh(new THREE.BoxGeometry(0.44, 0.34, 0.015), mat.radiator, holder);
    for (let k = -2; k <= 2; k++) mesh(new THREE.BoxGeometry(0.44, 0.006, 0.006), mat.alu, holder, 0, k * 0.065, 0.01);
    rod(n.clone().multiplyScalar(0.44).setZ(-0.5), n.clone().multiplyScalar(0.62).setZ(-0.4), 0.01, mat.alu, rad);
  }
  tag(rad, 'radiators');

  // --- Two solar array wings on arms; each swings back into the shield's shadow near the Sun. ---
  const wings = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.46, 0, -0.95);
    root.add(pivot);
    rod(V(0, 0, 0), V(s * 0.34, 0, 0), 0.022, mat.alu, pivot);
    mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16), mat.tube, pivot, s * 0.04, 0, 0);
    const panel = new THREE.Group();
    panel.position.set(s * 0.8, 0, 0);
    pivot.add(panel);
    mesh(new THREE.BoxGeometry(0.92, 0.46, 0.025), mat.alu, panel);                    // platen
    mesh(new THREE.PlaneGeometry(0.88, 0.42), mat.cells, panel, 0, 0, 0.0135);          // sunward face
    mesh(new THREE.PlaneGeometry(0.88, 0.42).rotateY(Math.PI), mat.cells, panel, 0, 0, -0.0135);
    for (const y of [-0.21, 0.21]) mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.92, 6).rotateZ(Math.PI / 2), mat.alu, panel, 0, y, -0.02);
    tag(pivot, 'arrays');
    return { pivot, s };
  });

  // --- Solar Probe Cup: pokes out past the shield edge, staring at the Sun. ---
  const cup = new THREE.Group();
  root.add(cup);
  rod(V(0, -0.45, -0.75), V(0, -1.22, -0.15), 0.018, mat.niobium, cup);
  rod(V(0, -1.22, -0.15), V(0, -1.27, 0.05), 0.018, mat.niobium, cup);
  mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.13, 32).rotateX(Math.PI / 2), cupMat, cup, 0, -1.27, 0.12);
  mesh(new THREE.RingGeometry(0.02, 0.068, 32), mat.tube, cup, 0, -1.27, 0.186);
  tag(cup, 'cup');

  // --- FIELDS: four niobium whip antennas from just behind the shield rim, angled slightly forward. ---
  const whips = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4, base = V(Math.cos(a) * 0.95, Math.sin(a) * 0.95, -0.12);
    rod(base, V(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.1), 0.007, mat.niobium, whips, 6);
    mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), mat.silverMli, whips, base.x, base.y, base.z - 0.02);
  }
  root.add(tag(whips, 'antennas'));

  // --- WISPR: a boxy side-looking camera with a stepped baffle. ---
  const wispr = new THREE.Group();
  wispr.position.set(0.5, -0.32, -0.8);
  wispr.rotation.z = -Math.PI / 6;
  root.add(wispr);
  mesh(new THREE.BoxGeometry(0.14, 0.22, 0.3), mat.blackMli, wispr);
  for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.03, 0.16 + k * 0.03, 0.1 + k * 0.04), mat.tube, wispr, 0.08 + k * 0.02, 0, 0.03);
  mesh(new THREE.CircleGeometry(0.04, 16).rotateY(Math.PI / 2), mat.lens, wispr, 0.136, 0, 0.03);
  tag(wispr, 'wispr');

  // --- High-gain antenna on a short mast at the base. ---
  const dish = new THREE.Group();
  dish.position.set(0.25, 0.3, -1.78);
  root.add(dish);
  rod(V(0, 0, 0.16), V(0, 0, -0.02), 0.02, mat.alu, dish);
  const bowl = mesh(new THREE.SphereGeometry(0.32, 40, 10, 0, Math.PI * 2, 0, 0.62), mat.dish, dish);
  bowl.rotation.x = Math.PI / 2;
  bowl.position.z = -0.32;
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; rod(V(Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.07), V(0, 0, -0.24), 0.005, mat.alu, dish); }
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateX(Math.PI / 2), mat.alu, dish, 0, 0, -0.24);
  tag(dish, 'dish');

  // --- Magnetometer boom: a thin truss arm trailing away from the Sun, sensors along it. ---
  const boom = new THREE.Group();
  const b0 = V(-0.22, -0.22, -1.62), b1 = V(-0.22, -0.22, -5.1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2, o = V(Math.cos(a) * 0.025, Math.sin(a) * 0.025, 0);
    rod(b0.clone().add(o), b1.clone().add(o), 0.006, mat.tube, boom, 5);
  }
  for (let z = -1.8; z > -5.1; z -= 0.3) mesh(new THREE.TorusGeometry(0.025, 0.004, 4, 12), mat.alu, boom, -0.22, -0.22, z);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 16).rotateX(Math.PI / 2), mat.alu, boom, -0.22, -0.22, -2.6);
  for (const z of [-3.6, -4.4, -5.1]) mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), mat.blackMli, boom, -0.22, -0.22, z);
  root.add(tag(boom, 'boom'));

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // Very thin parts cast speckled, aliased shadows; leave them out of the shadow map.
  whips.traverse((o) => { o.castShadow = false; });
  boom.traverse((o) => { o.castShadow = false; });

  // --- Selection: a cyan glow laid over every mesh of one part. ---
  const hlMat = new THREE.MeshBasicMaterial({ color: 0x6ff0ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const byPart = {};
  root.traverse((o) => { if (o.isMesh && o.userData.part && !o.userData.proxy) (byPart[o.userData.part] ??= []).push(o); });
  let overlays = [];
  const box = new THREE.Box3();

  return {
    root,
    parts: PARTS,
    order: ['shield', 'bus', 'arrays', 'radiators', 'cup', 'antennas', 'wispr', 'dish', 'boom'],
    /** Highlight one part (or none). */
    select(part) {
      overlays.forEach((o) => o.removeFromParent());
      overlays = (byPart[part] ?? []).map((m) => {
        const o = new THREE.Mesh(m.geometry, hlMat);
        o.userData.part = part;
        if (m.userData.rod) o.scale.set(3, 1, 3);   // make thin rods' glow visible
        m.add(o);
        return o;
      });
    },
    /** World-space centre of a part. */
    center(part, out = new THREE.Vector3()) {
      box.makeEmpty();
      for (const m of byPart[part] ?? []) box.expandByObject(m);
      return box.getCenter(out);
    },
    pulse(time) { hlMat.opacity = 0.28 + 0.14 * Math.sin(time * 4); },
    /** fold: 0 = arrays fully out, 1 = swung back into the shadow. heat: 0..1 glow on the shield front. */
    set(fold, heat) {
      for (const { pivot, s } of wings) pivot.rotation.y = s * fold * 1.15;
      mat.shieldFront.emissiveIntensity = heat;
      cupMat.emissive.setRGB(heat * 0.6, heat * 0.12, 0);
    },
  };
}

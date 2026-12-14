import * as THREE from 'three';
import { stars, anchor } from './common.js';

// Built from primitives. Proportions are approximate (1 unit ≈ 6 m), not engineering data.
const STEPS = [
  'Solar array deploys, about half an hour after launch.',
  'The sunshield pallets fold down, fore and aft.',
  'The tower extends, lifting the telescope away from the warm spacecraft bus.',
  'Booms slide out sideways and pull the five sunshield layers tight, one by one.',
  'The secondary mirror support swings out in front of the main mirror.',
  'The two mirror wings, three segments each, fold forward and latch.',
];

const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

export function buildJwst({ scene, ui, label }) {
  stars(scene);
  const craft = new THREE.Group();
  scene.add(craft);
  const parts = [];
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.45, side: THREE.DoubleSide, ...extra });
  const gold = mat(0xe6b33c, { metalness: 0.35, roughness: 0.3, emissive: 0x4a3300 });
  const dark = mat(0x23272f);

  function part(parent, name, text, offset, labelAt) {
    const g = new THREE.Group();
    g.userData = { name, text, offset: new THREE.Vector3(...offset) };
    parent.add(g);
    parts.push(g);
    label(name, anchor(g, ...labelAt));
    return g;
  }
  const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // --- Spacecraft bus side (warm) ---
  const bus = part(craft, 'Spacecraft bus', 'Power, computers, thrusters, pointing control and fuel live here, on the warm Sun-facing side. Webb orbits the Sun–Earth L2 point, about 1.5 million km from Earth.', [0, -0.9, 0], [0.42, -0.95, 0.3]);
  mesh(new THREE.BoxGeometry(0.6, 0.3, 0.6), mat(0x8a8f9c), bus, 0, -0.95, 0);
  const dish = mesh(new THREE.SphereGeometry(0.16, 32, 12, 0, Math.PI * 2, 0, 0.9), mat(0xd8dce4), bus, 0.15, -1.3, 0.15);
  dish.rotation.x = Math.PI;
  const arrayPivot = new THREE.Group();
  arrayPivot.position.set(0, -1.05, -0.3);
  bus.add(arrayPivot);
  mesh(new THREE.BoxGeometry(0.4, 0.02, 1.1), mat(0x1c3a78, { emissive: 0x0a1630 }), arrayPivot, 0, 0, -0.55);
  const mast = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 16), mat(0xb0b4bd), bus, 0, 0, 0);

  // --- Sunshield ---
  const shield = part(craft, 'Sunshield', 'Five layers of Kapton film, each thinner than a human hair, spread to roughly 21 by 14 m. The Sun side gets hot enough to boil water; the telescope side sits around −230 °C. That cold is what lets Webb see faint heat from distant galaxies.', [0, -0.6, 0], [1.6, -0.45, 0]);
  shield.position.y = -0.5;
  const outline = new THREE.Shape([[-1.75, 0], [-0.6, -0.9], [0.6, -0.9], [1.75, 0], [0.6, 0.9], [-0.6, 0.9]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 5; i++) {
    const layer = mesh(new THREE.ShapeGeometry(outline), mat(0xc4b3e0, { metalness: 0.25, transparent: true, opacity: 0.85 }), shield, 0, 0.16 - i * 0.07, 0);
    layer.rotation.x = -Math.PI / 2;
    layer.scale.setScalar(1 - i * 0.03);
  }

  // --- Telescope (cold side), raised by the tower ---
  const telescope = new THREE.Group();
  craft.add(telescope);
  mesh(new THREE.BoxGeometry(1.0, 1.0, 0.08), dark, telescope, 0, 0.35, -0.08); // backplane

  const primary = part(telescope, 'Primary mirror', '18 hexagonal segments of beryllium coated in a thin layer of gold, 6.5 m across in total. Gold reflects infrared very well. Small motors behind each segment adjust it in steps far smaller than a hair, so all 18 act as one mirror.', [0, 0.25, 0.5], [-0.75, 0.8, 0]);
  const R = 0.14;
  const hex = new THREE.CylinderGeometry(R * 0.97, R * 0.97, 0.04, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2);
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.x = side * R * 2.25;
    primary.add(pivot);
    return pivot;
  });
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring === 0 || ring > 2) continue;
      const x = R * 1.5 * q, y = R * Math.sqrt(3) * (r + q / 2) + 0.35;
      if (Math.abs(q) === 2) mesh(hex, gold, wings[q > 0 ? 1 : 0], x - Math.sign(q) * R * 2.25, y, 0);
      else mesh(hex, gold, primary, x, y, 0);
    }
  }

  const secondary = part(telescope, 'Secondary mirror', 'A 0.74 m convex mirror held about 7 m in front of the primary by three struts. It sends the light back through the hole in the middle of the primary.', [0, 0.25, 1.1], [0.25, 0.5, 1.0]);
  const smPivot = new THREE.Group();
  smPivot.position.set(0, -0.12, 0.05);
  secondary.add(smPivot);
  const smPos = new THREE.Vector3(0, 0.47, 0.9);
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 32).rotateX(Math.PI / 2), gold, smPivot, smPos.x, smPos.y, smPos.z);
  for (const [x, y] of [[0, 0.95], [-0.45, 0.07], [0.45, 0.07]]) {
    const a = new THREE.Vector3(x, y, 0), b = smPos.clone();
    const strut = mesh(new THREE.CylinderGeometry(0.01, 0.01, a.distanceTo(b)), mat(0x3a3f4b), smPivot);
    strut.position.copy(a).lerp(b, 0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  }

  const isim = part(telescope, 'Instruments', 'Four instruments behind the mirror: NIRCam (the main camera), NIRSpec, MIRI and FGS/NIRISS. Spectrographs split light by wavelength, which reveals what gases are in an exoplanet’s atmosphere. MIRI needs a cryocooler to get below 7 K.', [0, 0.25, -0.9], [0.45, 0.35, -0.35]);
  mesh(new THREE.BoxGeometry(0.55, 0.45, 0.3), dark, isim, 0, 0.35, -0.3);
  mesh(new THREE.BoxGeometry(0.02, 0.5, 0.4), mat(0x9aa0ac), isim, 0.3, 0.35, -0.3); // radiator

  // --- Folding ---
  let progress = 6, playing = false, explode = 0, explodeTarget = 0, lastStep = -1;
  const status = Object.assign(document.createElement('p'), { style: 'width:100%;margin:6px 0 0' });

  function pose() {
    const s = (k) => ease(progress - k);
    arrayPivot.rotation.x = -Math.PI / 2 * (1 - s(0));
    shield.scale.set(0.12 + 0.88 * s(3), 1, 0.25 + 0.75 * s(1));
    shield.visible = true;
    const lift = -0.32 * (1 - s(2));
    telescope.position.y = lift;
    mast.scale.y = 0.15 + 0.32 * s(2);
    mast.position.y = -0.8 + mast.scale.y / 2;
    smPivot.rotation.x = -0.95 * (1 - s(4));
    wings[0].rotation.y = -Math.PI / 2 * (1 - s(5));
    wings[1].rotation.y = Math.PI / 2 * (1 - s(5));
  }

  ui.button('Deployed', () => { playing = false; progress = 6; explodeTarget = 0; status.textContent = ''; }, 'mode').ariaPressed = 'true';
  ui.button('Folded for launch', () => { playing = false; progress = 0; explodeTarget = 0; status.textContent = 'Folded to fit inside a rocket fairing about 5 m wide.'; }, 'mode');
  ui.button('Unfold it', () => { progress = 0; playing = true; explodeTarget = 0; lastStep = -1; }, 'mode');
  ui.button('Take it apart', () => { playing = false; progress = 6; explodeTarget = 1; status.textContent = 'Tap a part.'; }, 'mode');
  ui.controlsBox.append(status);
  ui.show('Parts', 'Tap a part to read about it.');
  pose();

  return {
    update(dt) {
      if (playing) {
        progress = Math.min(6, progress + dt * 0.55);
        const step = Math.min(5, Math.floor(progress));
        if (step !== lastStep) { lastStep = step; status.textContent = `${step + 1} of 6: ${STEPS[step]}`; }
        if (progress >= 6) {
          playing = false;
          status.textContent = 'Done. The real unfolding took about two weeks in January 2022, and it involved hundreds of single points of failure, any of which could have ended the mission.';
        }
      }
      explode += (explodeTarget - explode) * Math.min(1, dt * 4);
      for (const p of parts) p.position.copy(p.userData.base ??= p.position.clone()).addScaledVector(p.userData.offset, explode);
      pose();
    },
    pick(ray) {
      let node = ray.intersectObject(craft)[0]?.object;
      while (node && !node.userData.name) node = node.parent;
      if (node) ui.show(node.userData.name, node.userData.text);
    },
  };
}

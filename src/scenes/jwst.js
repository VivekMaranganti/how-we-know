import * as THREE from 'three';
import { stars, anchor } from './common.js';

// Built from primitives. Proportions are approximate, not engineering data.
export function buildJwst({ scene, ui, label }) {
  stars(scene);
  const craft = new THREE.Group();
  scene.add(craft);
  const parts = [];
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.45, side: THREE.DoubleSide, ...extra });

  function part(name, text, offset, labelAt) {
    const g = new THREE.Group();
    g.userData = { name, text, offset: new THREE.Vector3(...offset) };
    craft.add(g);
    parts.push(g);
    label(name, anchor(g, ...labelAt));
    return g;
  }

  const primary = part('Primary mirror', '18 hexagonal beryllium segments coated in gold, 6.5 m across. Gold reflects infrared very well. Each segment can be nudged so all 18 act as one mirror.', [0, 0.3, 0.5], [-0.75, 0.75, 0]);
  const R = 0.14;
  const hex = new THREE.CylinderGeometry(R * 0.97, R * 0.97, 0.04, 6);
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring === 0 || ring > 2) continue;
      const seg = new THREE.Mesh(hex, mat(0xe6b33c, { metalness: 0.35, roughness: 0.3, emissive: 0x4a3300 }));
      seg.rotation.x = Math.PI / 2;
      seg.position.set(R * 1.5 * q, R * Math.sqrt(3) * (r + q / 2) + 0.35, 0);
      primary.add(seg);
    }
  }

  const secondary = part('Secondary mirror', 'Catches light from the big mirror and sends it back through the hole in the middle toward the instruments.', [0, 0.3, 1.2], [0, 0.45, 1.05]);
  const small = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 32), mat(0xe6b33c));
  small.rotation.x = Math.PI / 2;
  small.position.set(0, 0.35, 0.95);
  secondary.add(small);
  for (const [x, y] of [[0, 0.95], [-0.5, -0.05], [0.5, -0.05]]) {
    const a = new THREE.Vector3(x, y, 0), b = small.position.clone();
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, a.distanceTo(b)), mat(0x333844));
    strut.position.copy(a).lerp(b, 0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    secondary.add(strut);
  }

  const isim = part('Instruments', 'NIRCam, NIRSpec, MIRI and FGS/NIRISS sit behind the mirror. They take images and split light into spectra, which is how Webb reads the chemistry of distant atmospheres.', [0, 0.3, -0.8], [0.45, 0.35, -0.25]);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.3), mat(0x222831));
  box.position.set(0, 0.35, -0.2);
  isim.add(box);

  const shield = part('Sunshield', 'Five thin layers, about 21 by 14 m. It blocks heat from the Sun, Earth and Moon so the telescope stays cold enough to see faint infrared light.', [0, -0.5, 0], [1.5, -0.45, 0]);
  const outline = new THREE.Shape([[-1.7, 0], [-0.6, -0.85], [0.6, -0.85], [1.7, 0], [0.6, 0.85], [-0.6, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 5; i++) {
    const layer = new THREE.Mesh(new THREE.ShapeGeometry(outline), mat(0xb9a8d8, { metalness: 0.2, transparent: true, opacity: 0.85 }));
    layer.rotation.x = -Math.PI / 2;
    layer.position.y = -0.35 - i * 0.07;
    layer.scale.setScalar(1 - i * 0.03);
    shield.add(layer);
  }

  const bus = part('Spacecraft bus and solar panel', 'On the warm, Sun-facing side: power, computers, thrusters, pointing and the radio antenna. Webb orbits the Sun-Earth L2 point, about 1.5 million km away.', [0, -1.2, 0], [0.5, -0.9, 0]);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.55), mat(0x8a8f9c));
  body.position.y = -0.85;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.9), mat(0x1c3a78));
  panel.position.set(0, -0.95, -0.72);
  bus.add(body, panel);

  let target = 0, amount = 0;
  ui.button('Assembled', () => { target = 0; }).ariaPressed = 'true';
  ui.button('Take it apart', () => { target = 1; });
  ui.show('Parts', 'Tap a part, or take it apart first.');

  return {
    update(dt) {
      amount += (target - amount) * Math.min(1, dt * 4);
      for (const p of parts) p.position.copy(p.userData.offset).multiplyScalar(amount);
    },
    pick(ray) {
      let node = ray.intersectObject(craft)[0]?.object;
      while (node && !node.userData.name) node = node.parent;
      if (node) ui.show(node.userData.name, node.userData.text);
    },
  };
}

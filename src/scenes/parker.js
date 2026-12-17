import * as THREE from 'three';

// Parker Solar Probe, built to approximate real proportions (metres). The heat shield faces +z (toward the Sun).
// Sources: NASA/JHU APL fact sheets. About 3 m tall, 685 kg at launch, shield about 2.4 m across.

const PARTS = {
  shield: { name: 'Heat shield', line: 'This shield is the only thing between the probe and the Sun. Up front it hits around 900 °C. A few centimetres behind it, the instruments sit near room temperature.' },
  bus: { name: 'Spacecraft body', line: 'Computers, radios, batteries and four science instruments, all crammed into the shade.' },
  arrays: { name: 'Solar panels', line: 'Too much sunlight would cook them, so near the Sun they fold back until only their tips peek out. Water runs through them to carry the heat away.' },
  cup: { name: 'Solar Probe Cup', line: 'One instrument sticks out past the shield on purpose: it catches the solar wind directly. It glows red hot and keeps working.' },
  antennas: { name: 'Electric field antennas', line: 'Four thin antennas poke out into the sunlight to feel electric fields in the solar wind.' },
  dish: { name: 'Main antenna', line: 'Sends the science home. Close to the Sun, the probe flies itself: there is no time to wait for instructions from Earth.' },
  boom: { name: 'Magnetometer boom', line: 'Magnetic sensors on a long arm, kept far from the probe’s own electronics.' },
};

export function buildParker() {
  const root = new THREE.Group();
  const mat = {
    shieldFront: new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.7, emissive: 0xff5a10, emissiveIntensity: 0 }),
    shieldBody: new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.85 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc89b3c, metalness: 0.85, roughness: 0.35 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 0.8, roughness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x23262d, metalness: 0.3, roughness: 0.6 }),
    cell: new THREE.MeshStandardMaterial({ color: 0x1b2f6b, metalness: 0.6, roughness: 0.25, emissive: 0x050a1a }),
    white: new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.6 }),
  };
  const tag = (obj, part) => { obj.traverse((o) => { o.userData.part = part; }); return obj; };
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };

  // Heat shield: 11.4 cm of carbon foam between carbon-carbon skins, white ceramic coating on the sunward face.
  const shield = new THREE.Group();
  root.add(shield);
  mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.115, 64).rotateX(Math.PI / 2), mat.shieldBody, 0, 0, 0, shield);
  mesh(new THREE.CircleGeometry(1.15, 64), mat.shieldFront, 0, 0, 0.0585, shield);
  tag(shield, 'shield');

  // Struts from shield to body.
  const struts = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, from = new THREE.Vector3(Math.cos(a) * 0.75, Math.sin(a) * 0.75, -0.06), to = new THREE.Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, -0.55);
    const s = mesh(new THREE.CylinderGeometry(0.02, 0.02, from.distanceTo(to), 8), mat.silver, 0, 0, 0, struts);
    s.position.copy(from).lerp(to, 0.5);
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  }
  root.add(tag(struts, 'bus'));

  // Body: a hexagonal prism wrapped in gold and black insulation.
  const bus = new THREE.Group();
  root.add(bus);
  mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 6).rotateX(Math.PI / 2), mat.gold, 0, 0, -1.05, bus);
  mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 6).rotateX(Math.PI / 2), mat.dark, 0, 0, -0.58, bus);
  // Radiators: four panels on the shaded side of the shield.
  for (const [x, y] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) {
    const r = mesh(new THREE.BoxGeometry(0.42, 0.02, 0.32), mat.white, x * 0.9, y > 0 ? 0.62 : -0.62, -0.42, bus);
    r.rotation.z = x * y > 0 ? 0.35 : -0.35;
  }
  tag(bus, 'bus');

  // Two solar array wings. Each pivots so it can swing back behind the shield.
  const wings = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.55, 0, -0.75);
    root.add(pivot);
    mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8).rotateZ(Math.PI / 2), mat.silver, side * 0.15, 0, 0, pivot);
    const panel = mesh(new THREE.BoxGeometry(0.9, 0.03, 0.42), mat.cell, side * 0.75, 0, 0, pivot);
    for (let k = -1; k <= 1; k++) mesh(new THREE.BoxGeometry(0.9, 0.035, 0.012), mat.silver, side * 0.75, 0, k * 0.14, pivot);
    void panel;
    tag(pivot, 'arrays');
    return { pivot, side };
  });

  // Solar Probe Cup peeking past the shield edge, facing the Sun.
  const cup = new THREE.Group();
  root.add(cup);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8).rotateX(Math.PI / 2), mat.silver, 0, -1.05, -0.35, cup);
  mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 24).rotateX(Math.PI / 2), mat.silver, 0, -1.25, 0.1, cup);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), mat.silver, 0, -1.12, 0.05, cup);
  tag(cup, 'cup');

  // Four FIELDS whip antennas, sticking out sideways from just behind the shield.
  const whips = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const w = mesh(new THREE.CylinderGeometry(0.008, 0.008, 2.0, 6), mat.silver, 0, 0, 0, whips);
    w.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, -0.12);
    w.rotation.z = a - Math.PI / 2;
  }
  root.add(tag(whips, 'antennas'));

  // High-gain antenna dish on the back.
  const dish = new THREE.Group();
  dish.position.set(0.35, 0.35, -1.65);
  root.add(dish);
  const bowl = mesh(new THREE.SphereGeometry(0.3, 32, 12, 0, Math.PI * 2, 0, 0.75), mat.white, 0, 0, 0, dish);
  bowl.rotation.x = -Math.PI / 2;
  bowl.material.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.25, 8).rotateX(Math.PI / 2), mat.silver, 0, 0, 0.12, dish);
  tag(dish, 'dish');

  // Magnetometer boom trailing behind.
  const boom = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.0, 8).rotateX(Math.PI / 2), mat.dark, -0.2, -0.2, -3.05, boom);
  for (const z of [-2.3, -3.2, -4.4]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16).rotateX(Math.PI / 2), mat.gold, -0.2, -0.2, z, boom);
  root.add(tag(boom, 'boom'));

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return {
    root,
    parts: PARTS,
    /** fold: 0 = arrays fully out, 1 = swung back into the shadow. heat: 0..1 glow on the shield front. */
    set(fold, heat) {
      for (const { pivot, side } of wings) pivot.rotation.y = side * fold * 1.15;
      mat.shieldFront.emissiveIntensity = heat;
    },
  };
}

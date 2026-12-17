import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, outline } from './toon.js';

// Jubo in 3D: cartoon proportions (big head, small body), flat toon shading and ink outlines. About 1 m tall.
export function buildJubo() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const white = toon(0xf7f9ff), grey = toon(0xaab4c8);
  const flat = (color) => new THREE.MeshBasicMaterial({ color });

  const parts = [];
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, ink = 0.025) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    if (ink) outline(m, ink);
    parts.push(m);
    return m;
  };

  const head = new THREE.Group();
  head.position.y = 0.6;
  bob.add(head);
  add(head, new RoundedBoxGeometry(1.0, 0.76, 0.66, 8, 0.28), white);
  add(head, new RoundedBoxGeometry(0.76, 0.52, 0.06, 6, 0.18), flat(0x1c2440), 0, 0, 0.32, 0);
  const eyes = [-0.17, 0.17].map((x) => {
    const e = add(head, new THREE.CapsuleGeometry(0.06, 0.07, 6, 16), flat(0x6ff0ff), x, 0.04, 0.36, 0);
    e.scale.z = 0.4;
    add(head, new THREE.SphereGeometry(0.022, 12, 8), flat(0xffffff), x + 0.025, 0.09, 0.38, 0);
    return e;
  });
  const mouth = add(head, new THREE.TorusGeometry(0.07, 0.016, 8, 24, Math.PI), flat(0x6ff0ff), 0, -0.1, 0.36, 0);
  mouth.rotation.z = Math.PI;
  for (const x of [-0.29, 0.29]) {
    const cheek = add(head, new THREE.CircleGeometry(0.045, 20), flat(0xff86b4), x, -0.07, 0.356, 0);
    cheek.scale.y = 0.6;
  }
  add(head, new THREE.CylinderGeometry(0.02, 0.02, 0.2), grey, 0, 0.46, 0, 0.012);
  const bulb = add(head, new THREE.SphereGeometry(0.075, 20, 14), flat(0xff9440), 0, 0.6, 0, 0.018);

  add(bob, new THREE.SphereGeometry(0.27, 32, 24), white, 0, 0, 0);
  add(bob, new THREE.SphereGeometry(0.06, 16, 12), flat(0xff9440), 0, 0.02, 0.255, 0.012);
  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.29, 0.08, 0);
    bob.add(pivot);
    add(pivot, new THREE.CapsuleGeometry(0.065, 0.14, 6, 14), white, 0, -0.11, 0);
    pivot.rotation.z = side * 0.3;
    return pivot;
  });
  const flame = add(bob, new THREE.ConeGeometry(0.1, 0.34, 16), flat(0xffc040), 0, -0.42, 0, 0);
  flame.rotation.x = Math.PI;
  const core = add(bob, new THREE.ConeGeometry(0.05, 0.2, 12), flat(0xfff3c0), 0, -0.36, 0, 0);
  core.rotation.x = Math.PI;

  // Soft cartoon shadow on the ground under Jubo (positioned by the scene).
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.MeshBasicMaterial({ color: 0x1b2a14, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.raycast = () => {};
  const meshes = parts;
  for (const m of parts) m.castShadow = m.material.isMeshToonMaterial;
  let talking = false;

  return {
    root,
    shadow,
    meshes,
    setTalking(on) { talking = on; },
    update(time, faceTowards) {
      bob.position.y = Math.sin(time * 2) * 0.07;
      shadow.scale.setScalar(1 - bob.position.y * 1.5);
      bob.rotation.z = Math.sin(time * 1.3) * 0.05;
      if (faceTowards) { const t = faceTowards.clone(); t.y = root.position.y; root.lookAt(t); }
      const blink = (time % 4.2) > 4.05;
      eyes.forEach((e) => { e.scale.y = blink ? 0.12 : 1; });
      mouth.scale.y = talking ? 1 + Math.abs(Math.sin(time * 14)) * 1.4 : 1;
      arms[1].rotation.z = talking ? 0.3 + Math.abs(Math.sin(time * 6)) * 1.0 : 0.3;
      arms[0].rotation.z = -0.3 - Math.sin(time * 1.3) * 0.06;
      bulb.scale.setScalar(1 + Math.sin(time * 4) * 0.12);
      flame.scale.set(1, 0.85 + Math.sin(time * 30) * 0.15, 1);
    },
  };
}

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Jubo in 3D, about 1 m tall. Matches the 2D sprite: white shell, dark screen face, cyan eyes, orange antenna.
export function buildJubo() {
  const root = new THREE.Group();
  const bob = new THREE.Group();
  root.add(bob);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0x262a36, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x8d9bb5, roughness: 0.5, metalness: 0.3 });
  const glow = (color, intensity = 2.5) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity });
  const cyan = glow(0x6ff0ff), orange = glow(0xff9a4a, 2);

  const head = new THREE.Group();
  head.position.y = 0.55;
  bob.add(head);
  head.add(new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.62, 0.55, 6, 0.2), shell));
  const screen = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.43, 0.06, 4, 0.12), new THREE.MeshStandardMaterial({ color: 0x141a2e, roughness: 0.2, metalness: 0.4 }));
  screen.position.z = 0.26;
  head.add(screen);
  const eyes = [-0.15, 0.15].map((x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), cyan);
    e.scale.set(1, 1.35, 0.35);
    e.position.set(x, 0.03, 0.3);
    head.add(e);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(x + 0.02, 0.07, 0.32);
    head.add(shine);
    return e;
  });
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 24, Math.PI), cyan);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.09, 0.3);
  head.add(mouth);
  for (const x of [-0.24, 0.24]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: 0xff7eb0, transparent: true, opacity: 0.7 }));
    cheek.scale.y = 0.6;
    cheek.position.set(x, -0.06, 0.295);
    head.add(cheek);
  }
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16), trim);
  stalk.position.y = 0.38;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), orange);
  bulb.position.y = 0.48;
  head.add(stalk, bulb);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 24), shell);
  body.scale.set(1.1, 0.75, 1);
  bob.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), orange);
  chest.position.set(0, 0, 0.29);
  bob.add(chest);

  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.33, 0.08, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 12), shell);
    arm.position.y = -0.11;
    pivot.add(arm);
    pivot.rotation.z = side * 0.25;
    bob.add(pivot);
    return pivot;
  });

  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.rotation.x = Math.PI;
  flame.position.y = -0.38;
  bob.add(flame);

  const all = [];
  root.traverse((o) => { if (o.isMesh) { all.push(o); o.castShadow = o.material.blending !== THREE.AdditiveBlending; } });
  let talking = false, nextBlink = 2;

  return {
    root,
    meshes: all,
    setTalking(on) { talking = on; },
    update(time, faceTowards) {
      bob.position.y = Math.sin(time * 2) * 0.06;
      if (faceTowards) {
        const t = faceTowards.clone(); t.y = root.position.y;
        root.lookAt(t);
      }
      const blink = (time % 4.5) > 4.35;
      eyes.forEach((e) => { e.scale.y = blink ? 0.15 : 1.35; });
      void nextBlink;
      mouth.scale.y = talking ? 1 + Math.abs(Math.sin(time * 14)) * 1.2 : 1;
      arms[1].rotation.z = talking ? 0.25 + Math.abs(Math.sin(time * 6)) * 0.9 : 0.25;
      arms[0].rotation.z = -0.25 - Math.sin(time * 1.3) * 0.05;
      bulb.material.emissiveIntensity = 1.2 + Math.sin(time * 4) * 0.8;
      flame.scale.y = 0.8 + Math.random() * 0.35;
    },
  };
}

import * as THREE from 'three';
import { cutaway, stars, anchor } from './common.js';

const LAYERS = [
  { name: 'Crust', r: 1, color: 0x3f6f52, text: 'Solid rock, 5 to 70 km thick. Thin under oceans, thick under mountains. The thickness is exaggerated here.' },
  { name: 'Mantle', r: 0.975, color: 0xa8462b, text: 'Solid rock that creeps over millions of years, down to 2,891 km. It is not a sea of lava.' },
  { name: 'Outer core', r: 0.546, color: 0xe8962e, glow: 0.45, text: 'Liquid iron and nickel, 2,891 to 5,150 km. Its motion generates the magnetic field.' },
  { name: 'Inner core', r: 0.192, color: 0xffe08a, glow: 0.7, text: 'Solid iron, about 1,220 km in radius. Roughly as hot as the surface of the Sun, but squeezed too hard to melt.' },
];

export function buildEarth({ scene, ui, label }) {
  stars(scene);
  const earth = cutaway(LAYERS);
  scene.add(earth);
  const at = (r, y) => anchor(earth, r * 0.7, y, 0.01);
  label('Crust', anchor(earth, 0, 1.05, 0));
  label('Mantle', at(0.95, 0.5));
  label('Outer core', at(0.5, 0.22));
  label('Inner core', anchor(earth, 0.08, 0, 0.1));

  // The two large low-velocity provinces: schematic lumps on the core-mantle boundary.
  const blobs = new THREE.Group();
  for (const dir of [[-1, -0.1, 0.25], [1, 0.05, -0.25]]) {
    const geo = new THREE.IcosahedronGeometry(1, 5);
    const p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.18 * Math.sin(v.x * 7) * Math.sin(v.y * 5 + 1) * Math.sin(v.z * 6 + 2);
      p.setXYZ(i, v.x * k * 0.27, v.y * k * 0.2, v.z * k * 0.14);
    }
    geo.computeVertexNormals();
    const blob = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x5b2bd0 }));
    blob.position.set(...dir).normalize().multiplyScalar(0.64);
    blob.lookAt(0, 0, 0);
    blobs.add(blob);
  }
  blobs.visible = false;
  earth.add(blobs);

  ui.button('Layers', () => { setMantle(false); ui.show('Layers', 'Tap a layer to read about it.'); }).ariaPressed = 'true';
  ui.button('The two blobs', () => {
    setMantle(true);
    ui.show('Large low-velocity provinces', 'Two continent-sized regions, under Africa and the Pacific, where shear waves slow down.',
      'Leading ideas: piles of sunken ocean crust, leftovers of an early magma ocean, or even pieces of the body that hit Earth and made the Moon. Shapes here are schematic.');
  });
  function setMantle(ghost) {
    blobs.visible = ghost;
    earth.traverse((o) => {
      const name = o.userData.layer?.name;
      if (name === 'Crust' || name === 'Mantle') {
        o.material.transparent = ghost;
        o.material.opacity = ghost ? 0.18 : 1;
        o.material.depthWrite = !ghost;
      }
    });
  }
  ui.show('Layers', 'Tap a layer to read about it.');

  return {
    pick(ray) {
      const hit = ray.intersectObject(earth).find((h) => h.object.userData.layer && h.object.visible);
      if (hit) ui.show(hit.object.userData.layer.name, hit.object.userData.layer.text);
    },
  };
}

import * as THREE from 'three';
import { stars, anchor, cutaway, NOISE } from './common.js';

// radius in km; colors a/b; bands: 0 = rocky/mottled, 1 = banded
const PLANETS = [
  { name: 'Mercury', km: 2440, a: 0x6b625a, b: 0xb5aca0, bands: 0, in: [0x9a8f84, 0xd8a24a], fact: 'A huge iron core reaching about 85% of the radius, under a thin rocky shell.', mystery: 'Why is the core so big?' },
  { name: 'Venus', km: 6052, a: 0xc9963f, b: 0xf0d9a0, bands: 1, in: [0xa8552f, 0xe8962e], fact: 'Thick carbon dioxide air and a surface near 465 °C.', mystery: 'Was it once habitable, and when did it go wrong?' },
  { name: 'Earth', km: 6371, a: 0x14457a, b: 0x4f8a4b, bands: 0, in: [0xa8462b, 0xe8962e], fact: 'The only known planet with plate tectonics and life.', mystery: 'When and how did plate tectonics start?' },
  { name: 'Mars', km: 3390, a: 0x7a2f17, b: 0xd97b4a, bands: 0, in: [0x8f3d22, 0xd9842f], fact: 'InSight measured its quakes and found a liquid core.', mystery: 'Did life ever start there?' },
  { name: 'Jupiter', km: 69911, a: 0x9c6b47, b: 0xeadbc0, bands: 1, in: [0x6c6f9e, 0xb08a5a], fact: 'Mostly hydrogen and helium. Deep down, hydrogen behaves like a liquid metal.', mystery: 'Juno data suggest a fuzzy, spread-out core. How did it get that way?' },
  { name: 'Saturn', km: 58232, a: 0xb59a66, b: 0xf1e2b6, bands: 1, in: [0x8c84a6, 0xb89a62], rings: true, fact: 'Rings made almost entirely of water ice.', mystery: 'How old are the rings? Estimates range from about 100 million to billions of years.' },
  { name: 'Uranus', km: 25362, a: 0x6fc3cc, b: 0xb9ecef, bands: 1, in: [0x3d7f9e, 0x6b5a4a], fact: 'Tipped about 98°, so it rolls around the Sun on its side.', mystery: 'Why does it give off so little internal heat compared with Neptune?' },
  { name: 'Neptune', km: 24622, a: 0x2743a8, b: 0x5f8ae0, bands: 1, in: [0x2f5f9e, 0x6b5a4a], fact: 'Winds are among the fastest in the solar system.', mystery: 'What powers such strong winds so far from the Sun?' },
];

export const skin = (planet) => new THREE.ShaderMaterial({
  uniforms: { a: { value: new THREE.Color(planet.a) }, b: { value: new THREE.Color(planet.b) }, bands: { value: planet.bands } },
  vertexShader: 'varying vec3 p; varying vec3 n; void main(){ p=normalize(position); n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: NOISE + /* glsl */`
    uniform vec3 a, b; uniform float bands; varying vec3 p; varying vec3 n;
    void main(){
      float t = bands > .5 ? fbm(vec3(p.x, p.y * 9., p.z) + fbm(p * 4.) * .6) : smoothstep(.4, .6, fbm(p * 3.5));
      float light = .12 + .95 * max(dot(n, normalize(vec3(.6,.4,.7))), 0.);
      gl_FragColor = vec4(mix(a, b, smoothstep(.25,.75,t)) * light, 1.);
      #include <colorspace_fragment>
    }`,
});

export function buildPlanets({ scene, ui, label, camera }) {
  stars(scene);
  const holder = new THREE.Group();
  scene.add(holder);
  let body, open, current = PLANETS[2], cut = false, spread = false;
  const extra = [];

  function clear() {
    holder.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose()); });
    holder.clear();
    extra.forEach((o) => { o.visible = false; });
  }

  function single() {
    clear();
    spread = false;
    body = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), skin(current));
    if (cut) {
      open = cutaway([
        { r: 1, color: current.in[0] },
        { r: current.name === 'Mercury' ? 0.84 : 0.55, color: current.in[1], glow: 0.35 },
      ]);
      holder.add(open);
    } else {
      holder.add(body);
    }
    if (current.rings) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 2.25, 128), new THREE.MeshBasicMaterial({ color: 0xcbb98f, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
      ring.rotation.x = -Math.PI / 2 + 0.35;
      holder.add(ring);
    }
    camera.position.set(1.6, 1.2, current.rings ? 5.4 : 3.2);
    ui.show(current.name, `Radius ${current.km.toLocaleString('en-US')} km. ${current.fact}`, `Open question: ${current.mystery}`);
  }

  function compare() {
    clear();
    spread = true;
    let x = 0;
    PLANETS.forEach((planet, i) => {
      const r = planet.km / 69911;
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), skin(planet));
      x += r;
      mesh.position.x = x - 2.9;
      x += r + 0.12;
      holder.add(mesh);
      extra[i].position.set(mesh.position.x, -r - 0.12 - (i % 2) * 0.16, 0);
      extra[i].visible = true;
    });
    camera.position.set(0, 0, 8.5);
    ui.show('To scale', 'Sizes are to scale with each other. Distances are not: at this scale Neptune would be kilometres away.');
  }

  PLANETS.forEach((planet, i) => {
    extra[i] = anchor(scene, 0, 0, 0);
    label(planet.name, extra[i]);
    const b = ui.button(planet.name, () => { current = planet; single(); });
    if (planet === current) b.ariaPressed = 'true';
  });
  ui.button('Cut / uncut', () => { cut = !cut; single(); });
  ui.button('Compare sizes', compare);
  single();

  return { update(dt) { if (!cut && !spread) body.rotation.y += dt * 0.15; } };
}

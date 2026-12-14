import * as THREE from 'three';
import { cutaway, stars, anchor, NOISE } from './common.js';

const LAYERS = [
  { name: 'Photosphere', r: 1, color: 0xffa62b, glow: 0.8, text: 'The visible "surface", about 5,500 °C. A few hundred km thick.' },
  { name: 'Convection zone', r: 0.985, color: 0xd9541e, glow: 0.45, text: 'Outer 29% of the radius. Hot gas rises, cools and sinks, like a boiling pot.' },
  { name: 'Radiative zone', r: 0.71, color: 0xf08c2e, glow: 0.55, text: 'Energy moves as light, absorbed and re-emitted endlessly. Models put the trip out at around 170,000 years, with estimates ranging from tens of thousands to over half a million.' },
  { name: 'Core', r: 0.25, color: 0xfff1c4, glow: 1, text: 'About 15 million °C and 150 times the density of water. Hydrogen fuses into helium here.' },
];

const surface = () => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 }, mode: { value: 0 } },
  vertexShader: /* glsl */`
    uniform float time, mode; varying vec3 p; varying float wave;
    void main(){
      p = normalize(position);
      // One standing oscillation pattern (a spherical harmonic, l=4), greatly exaggerated.
      float c = p.y;
      wave = (35.*c*c*c*c - 30.*c*c + 3.) / 8.;
      vec3 q = position * (1. + mode * .09 * wave * sin(time * 3.));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(q,1.);
    }`,
  fragmentShader: NOISE + /* glsl */`
    uniform float time, mode; varying vec3 p; varying float wave;
    void main(){
      float granules = fbm(p * 28. + time * .25);
      vec3 col = mix(vec3(.85,.25,.02), vec3(1.,.85,.3), granules);
      // Sunspots cluster in two bands either side of the equator.
      float band = smoothstep(.07,.15,abs(p.y)) * (1. - smoothstep(.35,.5,abs(p.y)));
      float spot = smoothstep(.66,.72, fbm(p * 6. + 4.)) * band;
      col = mix(col, vec3(.22,.06,.01), spot);
      float v = wave * sin(time * 3.);
      col = mix(col, v > 0. ? vec3(.2,.45,1.) : vec3(1.,.15,.15), mode * abs(v) * .8);
      gl_FragColor = vec4(col, 1.);
    }`,
});

export function buildSun({ scene, ui, label }) {
  stars(scene);
  const whole = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), surface());
  const inside = cutaway(LAYERS);
  const walk = new THREE.Group();
  scene.add(whole, inside, walk);
  const labelRoot = new THREE.Group();
  inside.add(labelRoot);
  label('Core', anchor(labelRoot, 0.15, 0, 0.05));
  label('Radiative zone', anchor(labelRoot, 0.34, 0.33, 0.01));
  label('Convection zone', anchor(labelRoot, 0.55, 0.65, 0.01));

  // Photon random walk: a 2D cartoon on the cut face.
  const STEPS = 6000, pts = new Float32Array(STEPS * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  walk.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x66e0ff, depthTest: false })));
  let n = 0;
  function restart() {
    let x = 0, y = 0;
    for (let i = 0; i < STEPS; i++) {
      pts.set([x, y, 0.01], i * 3);
      const a = Math.random() * Math.PI * 2;
      if (Math.hypot(x, y) < 0.98) { x += 0.02 * Math.cos(a); y += 0.02 * Math.sin(a); }
    }
    geo.attributes.position.needsUpdate = true;
    n = 0;
  }

  function mode(name) {
    whole.visible = name === 'surface' || name === 'ring';
    inside.visible = walk.visible = false;
    inside.visible = name === 'inside' || name === 'light';
    walk.visible = name === 'light';
    whole.material.uniforms.mode.value = name === 'ring' ? 1 : 0;
    labelRoot.visible = name === 'inside';
    labelRoot.children.forEach((c) => { c.visible = name === 'inside'; });
  }
  ui.button('Surface', () => { mode('surface'); ui.show('Sunspots', 'Dark patches where magnetic fields choke off convection, so less heat arrives. They are still thousands of degrees. Their number rises and falls on a cycle of about 11 years.'); }).ariaPressed = 'true';
  ui.button('Cut it open', () => { mode('inside'); ui.show('Layers', 'Tap a layer to read about it.'); });
  ui.button('Ringing Sun', () => { mode('ring'); ui.show('Helioseismology', 'The surface bobs in and out with a period of about 5 minutes. Millions of overlapping patterns like this one exist, each probing to a different depth.', 'Their frequencies give the sound speed inside the Sun, the same idea as using earthquakes on Earth.'); });
  ui.button('Trapped light', () => { mode('light'); restart(); ui.show('Random walk', 'Light in the Sun travels a tiny distance, gets absorbed and leaves in a random direction. To get N times farther it needs about N² steps.', 'Cartoon only: the real step is around a millimetre, so the real walk is unimaginably longer.'); });
  mode('surface');
  ui.show('Sunspots', 'Dark patches where magnetic fields choke off convection, so less heat arrives. They are still thousands of degrees.');

  return {
    update(dt, time) {
      whole.material.uniforms.time.value = time;
      if (walk.visible) { n = Math.min(STEPS, n + Math.ceil(dt * 700)); geo.setDrawRange(0, n); }
    },
    pick(ray) {
      if (!inside.visible) return;
      const hit = ray.intersectObject(inside).find((h) => h.object.userData.layer);
      if (hit) ui.show(hit.object.userData.layer.name, hit.object.userData.layer.text);
    },
  };
}

import * as THREE from 'three';

// Three dust columns as point clouds. Shapes are artistic, loosely based on the Webb and Hubble images.
const PILLARS = [
  { x: -1.3, z: 0, h: 3.4, r: 0.42, lean: 0.35 },
  { x: 0.25, z: -0.4, h: 2.1, r: 0.3, lean: -0.15 },
  { x: 1.35, z: 0.2, h: 1.6, r: 0.26, lean: 0.25 },
];
const BASE = -1.7;

const vertex = /* glsl */`
  attribute vec3 colorA, colorB; attribute vec2 alpha; attribute float size;
  uniform float mixIR; varying vec4 col;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * (300. / -mv.z);
    col = vec4(mix(colorA, colorB, mixIR), mix(alpha.x, alpha.y, mixIR));
  }`;
const fragment = /* glsl */`
  varying vec4 col;
  void main(){
    float d = length(gl_PointCoord - .5);
    if (d > .5) discard;
    gl_FragColor = vec4(col.rgb, col.a * smoothstep(.5, .1, d));
  }`;

function hash(n) { const s = Math.sin(n) * 43758.5453; return s - Math.floor(s); }
function lumpy(t, a, seed) {
  return 0.75 + 0.18 * Math.sin(a * 3 + t * 9 + seed) + 0.12 * Math.sin(a * 7 - t * 17 + seed * 2) + 0.1 * Math.sin(t * 31 + seed);
}

function spine(p, t) {
  return new THREE.Vector3(p.x + p.lean * t * t + 0.08 * Math.sin(t * 5 + p.x), BASE + p.h * t, p.z);
}
function radius(p, t) {
  return p.r * (1 - 0.6 * t) + p.r * 0.45 * Math.exp(-((t - 0.93) ** 2) / 0.004);
}

export function buildPillars({ scene, ui, camera }) {
  scene.background = new THREE.Color(0x020308);
  const position = [], colorA = [], colorB = [], alpha = [], size = [];
  const add = (v, a, b, alphaVis, alphaIR, s) => {
    position.push(v.x, v.y, v.z); colorA.push(...a); colorB.push(...b); alpha.push(alphaVis, alphaIR); size.push(s);
  };
  const rgb = (hex) => new THREE.Color(hex).toArray();
  const dustVis = rgb(0x3b2a1e), rimVis = rgb(0xffc78f), dustIR = rgb(0xb5562a), rimIR = rgb(0xe8a070);

  // Glowing ionized gas behind the pillars (oxygen blue-green, as in the Hubble palette).
  for (let i = 0; i < 2500; i++) {
    const v = new THREE.Vector3((hash(i) - 0.5) * 9, (hash(i + 0.3) - 0.5) * 6, -2.5 - hash(i + 0.7) * 2);
    const c = rgb(hash(i * 1.7) < 0.6 ? 0x2f8f9a : 0x5a9f6a);
    add(v, c, rgb(0x3a1f3a), 0.06, 0.03, 1.4);
  }
  // Dust columns. Particles near the surface are rim-lit by ultraviolet light from above.
  PILLARS.forEach((p, k) => {
    for (let i = 0; i < 22000 * p.h / 3.4; i++) {
      const t = Math.pow(Math.random(), 0.85), a = Math.random() * Math.PI * 2;
      const rim = Math.sqrt(Math.random());
      const rr = radius(p, t) * lumpy(t, a, k * 4.1) * rim;
      const v = spine(p, t).add(new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
      const lit = Math.max(0, rim * (0.5 + 0.5 * Math.sin(a + 1.2))) ** 3 + (t > 0.9 ? 0.4 * rim : 0);
      const mixc = (x, y) => x.map((c, j) => c + (y[j] - c) * Math.min(1, lit));
      add(v, mixc(dustVis, rimVis), mixc(dustIR, rimIR), 0.5, 0.12, 0.09 + Math.random() * 0.05);
    }
  });
  // Field stars: faint in visible light, many more in the infrared.
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3((hash(i + 9) - 0.5) * 10, (hash(i + 11) - 0.5) * 7, -1.5 - hash(i + 13) * 2.5);
    const bright = hash(i + 17) < 0.12;
    add(v, rgb(0xffffff), rgb(0xfff2e0), bright ? 0.9 : 0, bright ? 1 : 0.85, bright ? 0.12 : 0.06);
  }
  // Newborn stars hidden in the pillar tips.
  const protostars = [];
  PILLARS.forEach((p) => { for (let j = 0; j < 3; j++) protostars.push(spine(p, 0.82 + j * 0.06).add(new THREE.Vector3((Math.random() - 0.5) * 0.15, 0, 0.05))); });
  protostars.forEach((v) => add(v, rgb(0xff6a3a), rgb(0xff4a2a), 0, 1, 0.35));

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('colorA', new THREE.Float32BufferAttribute(colorA, 3));
  g.setAttribute('colorB', new THREE.Float32BufferAttribute(colorB, 3));
  g.setAttribute('alpha', new THREE.Float32BufferAttribute(alpha, 2));
  g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { mixIR: { value: 0 } }, transparent: true, depthWrite: false });
  scene.add(new THREE.Points(g, material));

  // Photoevaporation: gas boiled off the lit surfaces streams away and fades.
  const N = 2500, flow = new Float32Array(N * 3), seeds = [];
  const reseed = (s) => {
    s.p = PILLARS[Math.floor(Math.random() ** 0.7 * 3)];
    s.t = 0.3 + Math.random() * 0.7;
    s.a = -0.4 + Math.random() * 2.2;
    s.age = Math.random() * 3;
  };
  for (let i = 0; i < N; i++) { const s = {}; reseed(s); seeds.push(s); }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(flow, 3));
  const flowMat = new THREE.PointsMaterial({ color: 0x9fe0d0, size: 0.03, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const evaporating = new THREE.Points(fg, flowMat);
  evaporating.frustumCulled = false;
  scene.add(evaporating);

  let target = 0;
  camera.position.set(0, 0.2, 5.6);
  ui.button('Visible light (like Hubble)', () => {
    target = 0;
    ui.show('Visible light', 'Dust blocks visible light, so the pillars look solid and dark. Their edges glow because ultraviolet light from hot young stars above is heating the surface gas.',
      'That gas boils off and streams away (the faint flow you see). This is photoevaporation. The tips last longest because dense knots shield the gas behind them, which is why the pillars point at the stars eroding them.');
  }, 'view').ariaPressed = 'true';
  ui.button('Infrared (like Webb)', () => {
    target = 1;
    ui.show('Infrared', 'Infrared light passes through much of the dust, so the pillars turn translucent and thousands of stars appear.',
      'The red points in the tips are stars still forming. Webb’s image also shows wavy red streaks: jets fired out by stars only a few hundred thousand years old.');
  }, 'view');
  ui.show('Visible light', 'Dust blocks visible light, so the pillars look solid and dark. Their edges glow because ultraviolet light from hot young stars above is heating the surface gas.',
    'That gas boils off and streams away. This is photoevaporation.');

  return {
    update(dt) {
      material.uniforms.mixIR.value += (target - material.uniforms.mixIR.value) * Math.min(1, dt * 3);
      flowMat.opacity = 0.35 * (1 - material.uniforms.mixIR.value * 0.7);
      seeds.forEach((s, i) => {
        s.age += dt;
        if (s.age > 3) reseed(s), (s.age = 0);
        const r = radius(s.p, s.t) * 0.95 + s.age * 0.12;
        const v = spine(s.p, s.t);
        flow.set([v.x + Math.cos(s.a) * r, v.y + s.age * 0.18, v.z + Math.sin(s.a) * r], i * 3);
      });
      fg.attributes.position.needsUpdate = true;
    },
  };
}

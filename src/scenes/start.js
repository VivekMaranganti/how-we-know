import * as THREE from 'three';
import { stars } from './common.js';
import { buildSunBody } from './sunbody.js';
import { buildGlobe } from './globe.js';
import { skin } from './planets.js';
import { BLACK_HOLE } from './dying.js';

// The opening: a fast montage of jumps across the universe, then Earth, where Jubo asks where to go.
// Captions are placeholders.
const SHOTS = [
  { id: 'sun', caption: 'About a million Earths could fit inside it.' },
  { id: 'saturn', caption: 'Its rings would stretch most of the way from Earth to the Moon.' },
  { id: 'comet', caption: 'A mountain of dirty ice with a tail millions of kilometres long.' },
  { id: 'hole', caption: 'Nothing gets out. Not even light.' },
  { id: 'galaxies', caption: 'And almost every galaxy out there is racing away from us.' },
];
const SHOT_LEN = 2.8;

const CSS = `
.caption{position:absolute;left:50%;bottom:14%;transform:translateX(-50%);width:min(90%,760px);text-align:center;color:#fff;font:600 clamp(20px,3.4vw,36px)/1.25 system-ui,sans-serif;text-shadow:0 2px 18px #000;opacity:0;transition:opacity .35s;pointer-events:none}
.caption.on{opacity:1}
.cut{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none}`;

function ringMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      varying vec3 p;
      float h(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main(){
        float r = length(p.xy);                       // in planet radii
        float t = (r - 1.24) / (2.27 - 1.24);
        float bands = .55 + .45 * sin(r * 120.) * sin(r * 37.) + .25 * (h(floor(r * 300.)) - .5);
        float a = smoothstep(0., .04, t) * smoothstep(1., .96, t);
        a *= 1. - .92 * smoothstep(1.92, 1.95, r) * smoothstep(2.03, 2.0, r);   // Cassini Division
        a *= mix(.35, 1., smoothstep(1.5, 1.6, r));                             // fainter inner C ring
        vec3 col = mix(vec3(.75, .66, .52), vec3(.95, .88, .74), bands);
        gl_FragColor = vec4(col, a * clamp(bands, .25, 1.) * .95);
      }`,
  });
}

function comet() {
  const g = new THREE.Group();
  const rock = new THREE.IcosahedronGeometry(0.18, 3), pos = rock.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); v.multiplyScalar(1 + 0.35 * Math.sin(v.x * 20) * Math.cos(v.y * 15) + 0.1 * Math.sin(v.z * 40)); v.x *= 1.5; pos.setXYZ(i, v.x, v.y, v.z); }
  rock.computeVertexNormals();
  g.add(new THREE.Mesh(rock, new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 1 })));
  // Two tails pointing away from the Sun (+x here): a curved yellowish dust tail and a straight blue ion tail.
  const N = 6000, p = new Float32Array(N * 3), c = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push({ ion: i % 3 === 0, age: Math.random(), spread: Math.random(), ang: Math.random() * Math.PI * 2 });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const tails = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.035, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  tails.frustumCulled = false;
  g.add(tails);
  const coma = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xcfe8ff, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
  coma.scale.setScalar(0.55);
  g.add(coma);
  return {
    group: g,
    update(dt) {
      seeds.forEach((s, i) => {
        s.age = (s.age + dt * (s.ion ? 0.35 : 0.18)) % 1;
        const d = s.age * (s.ion ? 9 : 7), w = 0.05 + d * (s.ion ? 0.03 : 0.11) * s.spread;
        const x = d, y = s.ion ? 0 : -d * d * 0.045;          // dust curves, ions go straight
        p.set([x, y + Math.cos(s.ang) * w, Math.sin(s.ang) * w], i * 3);
        const fade = (1 - s.age) * 0.9;
        c.set(s.ion ? [0.35 * fade, 0.6 * fade, 1.2 * fade] : [1.1 * fade, 0.95 * fade, 0.7 * fade], i * 3);
      });
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      g.children[0].rotation.y += dt * 0.3;
    },
  };
}

function galaxies() {
  const N = 2500, p = new Float32Array(N * 3), c = new Float32Array(N * 3), home = [];
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(2 + Math.random() ** 0.6 * 40);
    home.push(v);
    col.setHSL(Math.random() < 0.6 ? 0.08 : 0.6, 0.5, 0.55 + Math.random() * 0.25).toArray(c, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.5, map: glow(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pts.frustumCulled = false;
  // Every galaxy moves away from us at a speed proportional to its distance (Hubble's law), so the pattern
  // simply grows: space itself is stretching.
  let scale = 1;
  return { group: pts, reset() { scale = 1; }, update(dt) { scale *= Math.exp(dt * 0.25); home.forEach((h, i) => p.set([h.x * scale, h.y * scale, h.z * scale], i * 3)); geo.attributes.position.needsUpdate = true; } };
}

let glowTex;
function glow() {
  if (glowTex) return glowTex;
  const cv = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const g = cv.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.25, 'rgba(255,255,255,.45)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return (glowTex = new THREE.CanvasTexture(cv));
}

export function buildStart({ scene, ui, camera, controls }) {
  if (!document.getElementById('start-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'start-css', textContent: CSS }));
  const layer = document.getElementById('labels');
  const caption = Object.assign(document.createElement('div'), { className: 'caption' });
  const cut = Object.assign(document.createElement('div'), { className: 'cut' });
  layer.append(cut, caption);

  const field = new THREE.Group();
  stars(field, 3000, 300);
  scene.add(field);
  const light = new THREE.DirectionalLight(0xffffff, 2.5);
  light.position.set(-5, 2, 3);
  scene.add(light, new THREE.AmbientLight(0x404060, 0.5));

  const sun = buildSunBody();
  const saturn = new THREE.Group();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), skin({ a: 0xb59a66, b: 0xf1e2b6, bands: 1 }));
  planet.scale.y = 0.9;
  const rings = new THREE.Mesh(new THREE.RingGeometry(1.24, 2.27, 256, 8), ringMaterial());
  rings.rotation.x = -Math.PI / 2;
  saturn.add(planet, rings);
  saturn.rotation.z = 0.45;
  const tail = comet();
  const holeMat = new THREE.ShaderMaterial({ ...BLACK_HOLE, uniforms: THREE.UniformsUtils.clone(BLACK_HOLE.uniforms), depthWrite: false, depthTest: false });
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), holeMat);
  hole.frustumCulled = false;
  const gal = galaxies();
  const earth = buildGlobe();
  const groups = { sun: sun.group, saturn, comet: tail.group, hole, galaxies: gal.group, earth: earth.group };
  Object.values(groups).forEach((g) => { g.visible = false; scene.add(g); });

  // Camera paths per shot: from → to, with the look target.
  const paths = {
    sun: [[0.4, 0.3, 4.2], [0.1, 0.15, 2.9], [0, 0, 0]],
    saturn: [[-5.5, 0.9, 5], [-3.6, 0.4, 3.8], [0.3, 0, 0]],
    comet: [[-1.2, 0.7, 2.4], [-0.4, 0.4, 2.1], [1.6, -0.1, 0]],
    hole: [[0, 2.6, 17], [0, 1.4, 12.5], [0, 0, 0]],
    galaxies: [[0, 0, 0.1], [0, 0, 0.1], [0, 0, -1]],
    earth: [[0.6, 0.9, 9], [1.5, 0.9, 3.2], [0, 0, 0]],
  };

  let t = 0, shot = -1, hub = false;
  controls.enabled = false;
  const skip = ui.button('Skip intro', () => { t = SHOTS.length * SHOT_LEN; }, 'intro');

  function show(id) {
    Object.entries(groups).forEach(([k, g]) => { g.visible = k === id; });
    field.visible = id !== 'hole' && id !== 'galaxies';
    if (id === 'galaxies') gal.reset();
  }

  function toHub() {
    hub = true;
    show('earth');
    caption.classList.remove('on');
    skip.hidden = true;
    ui.say({ text: 'Hi, I’m Jubo. That was the quick tour. Where do you want to go first?', choices: [
      { label: 'The Sun', pick: () => ui.go('sun') },
      { label: 'Watch that again', pick: () => { t = 0; shot = -1; hub = false; earthT = 0; controls.enabled = false; skip.hidden = false; ui.guide.hide(); } },
    ] });
  }

  let earthT = 0;
  const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    bloom: { strength: 0.6, radius: 0.5, threshold: 1.0, exposure: 1, neutral: true, grade: 0.25 },
    update(dt, time) {
      t += dt;
      sun.update(time);
      tail.update(dt);
      if (groups.galaxies.visible) gal.update(dt);
      earth.update(dt);
      holeMat.uniforms.time.value = time;

      const index = Math.floor(t / SHOT_LEN);
      if (index < SHOTS.length) {
        if (index !== shot) {
          shot = index;
          show(SHOTS[index].id);
          caption.textContent = SHOTS[index].caption;
          caption.classList.add('on');
        }
        const k = (t % SHOT_LEN) / SHOT_LEN, [a, b, look] = paths[SHOTS[index].id];
        camera.position.copy(from.set(...a)).lerp(to.set(...b), ease(k));
        controls.target.set(...look);
        camera.lookAt(controls.target);
        // Quick dip to black between shots.
        cut.style.opacity = Math.max(0, 1 - k / 0.06, (k - 0.94) / 0.06);
        if (k > 0.85) caption.classList.remove('on');
      } else {
        if (!hub && shot < SHOTS.length) { shot = SHOTS.length; toHub(); }
        earthT += dt;
        cut.style.opacity = Math.max(0, 1 - earthT / 0.4);
        if (earthT < 3) {
          const [a, b, look] = paths.earth;
          camera.position.copy(from.set(...a)).lerp(to.set(...b), ease(earthT / 3));
          controls.target.set(...look);
        } else if (!controls.enabled) {
          controls.enabled = true;
        }
      }
      if (groups.hole.visible) {
        camera.updateMatrixWorld();
        holeMat.uniforms.eye.value.copy(camera.position);
        holeMat.uniforms.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      }
    },
  };
}

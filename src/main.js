import '@fontsource-variable/atkinson-hyperlegible-next';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CHAPTERS } from './chapters.js';
import { createGuide } from './guide.js';
import { createGuide3D } from './guide3d.js';

const view = document.getElementById('view');
// Vite reports a failed preload this way; treat it like any missing file.
addEventListener('vite:preloadError', () => window.__freshReload?.());
// Once the page has loaded fine, drop the cache-busting marker and allow a future fresh reload.
addEventListener('load', () => {
  setTimeout(() => sessionStorage.removeItem('hwk-fresh-reload'), 3000);
  const u = new URL(location.href);
  if (u.searchParams.has('v')) { u.searchParams.delete('v'); history.replaceState(null, '', u.href); }
});
// Scene controls float over the view; there is no side panel.
const tools = Object.assign(document.createElement('div'), { id: 'tools' });
const nav = document.getElementById('nav');
const labelLayer = document.getElementById('labels');
const guide = createGuide(view);
view.append(tools);

const renderer = new THREE.WebGLRenderer({ antialias: true });
const guide3d = createGuide3D(renderer, guide, view);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
view.prepend(renderer.domElement);
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Scenes that ask for bloom render through a composer with filmic tone mapping.
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(new THREE.Scene(), null);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.9);
composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
// Final grade, in display space: cool shadows, warm highlights, a gentle S-curve, vignette and film grain.
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, amount: { value: 0 }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float amount, time; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(.299, .587, .114));
      c += vec3(-.03, -.005, .06) * (1. - l) * (1. - l) * amount;
      c += vec3(.05, .02, -.035) * l * l * amount;
      c = mix(c, c * c * (3. - 2. * c), .3 * amount);
      c = mix(vec3(dot(c, vec3(.299, .587, .114))), c, 1. - .06 * amount);
      vec2 q = vUv - .5;
      c *= 1. - dot(q, q) * .75 * amount;
      c += (hash(vUv * 1200. + fract(time) * 50.) - .5) * .035 * amount;
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(gradePass);
const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 2000);
const controls = new OrbitControls(camera, renderer.domElement);
if (import.meta.env.DEV) window.__three = { camera, controls };
controls.enableDamping = true;

let current = null;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

// Each scene gets this small API for the side panel and on-screen labels.
function makeUi() {
  const controlsBox = el('div', { className: 'controls' });
  const info = el('div');
  return {
    controlsBox, info,
    // Buttons in the same group act like radio buttons.
    button(text, onClick, group = 'main') {
      const b = el('button', { textContent: text, type: 'button' });
      b.dataset.group = group;
      b.onclick = () => {
        for (const o of controlsBox.querySelectorAll(`button[data-group="${group}"]`)) o.ariaPressed = String(o === b);
        onClick();
      };
      controlsBox.append(b);
      return b;
    },
    slider(label, min, max, step, value, onInput) {
      const out = el('span');
      const input = el('input', { type: 'range', min, max, step, value });
      input.oninput = () => { out.textContent = onInput(Number(input.value)); };
      controlsBox.append(el('label', { style: 'width:100%' }, `${label}: `, out, input));
      input.oninput();
      return input;
    },
    show(title, ...paragraphs) {
      info.replaceChildren(el('h2', { textContent: title }), ...paragraphs.map((t) => el('p', { textContent: t })));
    },
  };
}

let token = 0;
async function open(chapter) {
  const mine = ++token;
  // Record where we're going first: if this chapter's file turns out to be missing, the fresh reload lands here.
  history.replaceState(null, '', `#${chapter.id}`);
  let build;
  try {
    build = await chapter.load();
  } catch (err) {
    // The file for this chapter is gone (the site was updated since this page loaded): fetch a fresh copy.
    window.__freshReload?.();
    throw err;
  }
  if (mine !== token) return;
  current?.dispose();
  labelLayer.replaceChildren();
  for (const b of nav.children) b.ariaPressed = String(b.textContent === chapter.name);

  const ui = makeUi();
  ui.say = guide.say;
  ui.go = (id) => open(CHAPTERS.find((c) => c.id === id));
  ui.guide = guide;
  guide.hide();
  tools.replaceChildren(ui.controlsBox);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 4, 5);
  scene.add(sun);
  camera.position.set(...(chapter.camera ?? [0, 0, 4]));
  controls.target.set(0, 0, 0);
  Object.assign(controls, { enableZoom: true, enablePan: true, enableRotate: true, minPolarAngle: 0, maxPolarAngle: Math.PI, rotateSpeed: 1 });

  const labels = [];
  const label = (text, object) => {
    const node = el('div', { className: 'label', textContent: text });
    labelLayer.append(node);
    labels.push({ node, object });
    return node;
  };
  camera.near = 0.01;
  camera.far = 2000;
  camera.updateProjectionMatrix();
  const { update, pick, bloom, cleanup } = build({ scene, ui, label, camera, controls, renderer });

  current = {
    scene, labels, update, pick, bloom,
    dispose() {
      cleanup?.();
      controls.enabled = true;
      scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose()); });
    },
  };
  location.hash = chapter.id;
}

const ray = new THREE.Raycaster();
let downAt = [0, 0];
renderer.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  if (guide3d.hit(e.clientX, e.clientY)) { guide.advance(); return; }
  if (!current?.pick) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  current.pick(ray);
});

function resize() {
  const { clientWidth: w, clientHeight: h } = view;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  camera.aspect = w / h;
  // Keep the whole model in frame on tall screens.
  camera.zoom = Math.min(1, camera.aspect);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(view);

const clock = new THREE.Timer();
const v = new THREE.Vector3();
renderer.setAnimationLoop((now) => {
  clock.update(now);
  const dt = Math.min(clock.getDelta(), 0.05);
  controls.update();
  if (!current) return;
  current.update?.(dt, clock.getElapsed());
  guide3d.update(dt, clock.getElapsed());
  if (current.bloom) {
    renderer.toneMapping = current.bloom.neutral ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
    gradePass.uniforms.amount.value = current.bloom.grade ?? 0;
    gradePass.uniforms.time.value = now / 1000;
    renderer.toneMappingExposure = current.bloom.exposure ?? 1;
    renderPass.scene = current.scene;
    renderPass.camera = camera;
    Object.assign(bloomPass, current.bloom);
    composer.render();
    guide3d.render();
  } else {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.render(current.scene, camera);
    guide3d.render();
  }
  for (const { node, object } of current.labels) {
    // Labels whose object was removed from the scene stay hidden.
    let root = object, shown = object.visible;
    while (root.parent) { root = root.parent; shown &&= root.visible; }
    object.getWorldPosition(v).project(camera);
    node.hidden = v.z > 1 || !shown || root !== current.scene;
    node.style.left = `${(v.x + 1) / 2 * view.clientWidth}px`;
    node.style.top = `${(1 - v.y) / 2 * view.clientHeight}px`;
  }
});

for (const c of CHAPTERS.filter((x) => !x.legacy)) {
  const b = el('button', { textContent: c.name, type: 'button' });
  b.onclick = () => open(c);
  nav.append(b);
}
resize();
open(CHAPTERS.find((c) => `#${c.id}` === location.hash) ?? CHAPTERS[0]);

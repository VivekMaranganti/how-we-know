import * as THREE from 'three';
import { stars } from './common.js';
import { buildSunBody } from './sunbody.js';
import { buildParker } from './parker.js';
import { orbit, stateAt, shieldTemp, PARKER, R_SUN, AU } from '../physics/kepler.js';

const ORBIT = orbit(PARKER);
const DAY = 86400;
const HUD_CSS = `
.parts{display:flex;align-items:center;gap:6px;width:100%;margin-top:4px}
.parts span{flex:1;text-align:center;color:#eaf6ff;font-size:14px}
.parts button{min-width:40px;min-height:40px;font-size:20px;line-height:1}
.part-tag{position:absolute;transform:translate(-50%,-150%);padding:3px 10px;border-radius:999px;background:rgba(10,16,32,.6);border:1px solid rgba(111,240,255,.6);color:#6ff0ff;font:600 13px/1.4 system-ui,sans-serif;box-shadow:0 0 12px rgba(111,240,255,.3);pointer-events:none;white-space:nowrap;backdrop-filter:blur(6px)}
.hud{position:absolute;left:14px;top:14px;display:grid;grid-template-columns:auto auto;gap:2px 14px;padding:10px 14px;border-radius:12px;background:#0b0e18cc;backdrop-filter:blur(6px);font:13px/1.5 system-ui,sans-serif;color:#cfd6e6;pointer-events:none}
.hud b{font:600 17px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:#fff;text-align:right}
.hud span{align-self:center}
.hud .hot{color:#ffb070}
@media (max-width:600px){.hud{font-size:11px;padding:8px 10px}.hud b{font-size:14px}}`;

export function buildSunStop({ scene, ui, camera, controls, renderer }) {
  stars(scene, 3000, 30000);
  scene.add(new THREE.AmbientLight(0x404858, 0.35));
  const t = { now: -14 * DAY, speed: 2 * DAY };   // simulated seconds; start two weeks before closest approach
  const state = { view: 'ride' };

  // --- Ride-along view: the probe at the origin (metres), the Sun drawn at its true apparent size. ---
  const ride = new THREE.Group();
  scene.add(ride);
  const probe = buildParker();
  ride.add(probe.root);
  const sun = buildSunBody();
  ride.add(sun.group);
  const sunlight = new THREE.DirectionalLight(0xfff1dc, 3);
  // Everything behind the shield is in shade, so two soft fills (no shadows) keep the shapes readable.
  const fill = new THREE.DirectionalLight(0xc9d6ff, 1.9);
  fill.position.set(-1, 0.8, -1.2);
  const bounce = new THREE.DirectionalLight(0xffcf9e, 0.8);
  bounce.position.set(1.2, -0.6, -0.4);
  ride.add(fill, bounce);
  sunlight.position.set(0, 0, 50);
  // The shield's shadow is the point of the whole design, so the Sun casts a real one.
  sunlight.castShadow = true;
  Object.assign(sunlight.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: 40, far: 60 });
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.bias = -0.0004;
  sunlight.shadow.normalBias = 0.015;
  ride.add(sunlight);
  const SUN_DIST = 9000;   // scene units from the probe; the Sun is scaled so its apparent size is exact
  sun.group.position.set(0, 0, SUN_DIST);

  // Solar wind streaming past the probe.
  const N = 1800, wind = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push({ x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30, z: Math.random() * 60 - 30, v: 0.6 + Math.random() * 0.8 });
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute('position', new THREE.BufferAttribute(wind, 3));
  const windMat = new THREE.PointsMaterial({ color: 0xffc890, size: 0.05, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const windPts = new THREE.Points(windGeo, windMat);
  windPts.frustumCulled = false;
  ride.add(windPts);

  // --- Orbit view: true to scale, in solar radii. The Sun really is that small here. ---
  const map = new THREE.Group();
  scene.add(map);
  const k = 1 / R_SUN;
  const ring = (radiusKm, color, opacity = 0.5) => {
    const pts = [];
    for (let i = 0; i <= 256; i++) { const a = (i / 256) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * radiusKm * k, 0, Math.sin(a) * radiusKm * k)); }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  };
  map.add(ring(0.387 * AU, 0x8b8f99, 0.35), ring(0.723 * AU, 0xd9b77a, 0.45), ring(AU, 0x5ea8ff, 0.5));
  const parkerPath = [];
  for (let i = 0; i <= 512; i++) { const s = stateAt(ORBIT, (i / 512) * ORBIT.period); parkerPath.push(new THREE.Vector3(s.x * k, 0, -s.y * k)); }
  map.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(parkerPath), new THREE.LineBasicMaterial({ color: 0xffb070 })));
  const mapSun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
  const mapGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false }));
  mapGlow.scale.setScalar(22);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  map.add(mapSun, mapGlow, dot);
  const tags = [];
  const tagEl = (text, color) => { const e = Object.assign(document.createElement('div'), { className: 'label', textContent: text }); e.style.color = color; document.getElementById('labels').append(e); tags.push(e); return e; };
  const mapLabels = [
    { el: tagEl('Mercury’s orbit', '#aab0bb'), pos: new THREE.Vector3(0, 0, -0.387 * AU * k) },
    { el: tagEl('Venus’s orbit', '#e6c890'), pos: new THREE.Vector3(0, 0, 0.723 * AU * k) },
    { el: tagEl('Earth’s orbit', '#8cc2ff'), pos: new THREE.Vector3(-AU * k, 0, 0) },
    { el: tagEl('Sun, to scale', '#ffd9a0'), pos: new THREE.Vector3(0, 0, 0) },
    { el: tagEl('Parker', '#ffffff'), pos: dot.position, dy: -30 },
  ];

  // --- Readouts ---
  if (!document.getElementById('hud-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'hud-css', textContent: HUD_CSS }));
  const hud = Object.assign(document.createElement('div'), { className: 'hud' });
  hud.innerHTML = '<span>Above the Sun</span><b data-k="dist"></b><span>Speed</span><b data-k="speed"></b><span>Heat shield</span><b data-k="temp" class="hot"></b><span>Sun looks</span><b data-k="size"></b>';
  document.getElementById('labels').append(hud);
  const out = Object.fromEntries([...hud.querySelectorAll('b')].map((b) => [b.dataset.k, b]));

  // --- Controls ---
  ui.button('Ride along', () => setView('ride'), 'view').ariaPressed = 'true';
  ui.button('Orbit map', () => setView('map'), 'view');
  ui.button('Skip to closest pass', () => { t.now = -1.5 * DAY; t.speed = 0.25 * DAY; ui.say('Here it comes. Watch the speed.'); }, 'jump');
  // Parts: step through them one by one, or tap them on the model.
  const stepper = Object.assign(document.createElement('div'), { className: 'parts' });
  stepper.innerHTML = '<button type="button" aria-label="Previous part">‹</button><span>Tap a part</span><button type="button" aria-label="Next part">›</button>';
  const [prevB, nextB] = stepper.querySelectorAll('button'), stepName = stepper.querySelector('span');
  prevB.onclick = () => stepPart(-1);
  nextB.onclick = () => stepPart(1);
  ui.controlsBox.append(stepper);
  ui.slider('Time', 0, 4, 1, 2, (v) => { t.speed = [0.05, 0.25, 2, 6, 15][v] * DAY; return ['1 hour/s', '6 hours/s', '2 days/s', '6 days/s', '15 days/s'][v]; });

  function setView(v) {
    state.view = v;
    ride.visible = v === 'ride';
    map.visible = v === 'map';
    tags.forEach((e) => { e.hidden = v !== 'map'; });
    controls.target.set(0, 0, 0);
    if (v === 'ride') {
      camera.near = 0.05; camera.far = 50000; camera.position.set(-3.2, 1.1, -6.8);
      controls.target.set(0, 0, 0.4);
      Object.assign(controls, { minDistance: 3, maxDistance: 25 });
    } else {
      camera.near = 0.5; camera.far = 50000; camera.position.set(40, 380, 160);
      Object.assign(controls, { minDistance: 40, maxDistance: 900 });
    }
    camera.updateProjectionMatrix();
  }
  setView('ride');

  // Placeholder lines. They answer the question the opening challenge leaves you with.
  ui.say('This is Parker Solar Probe. It got where you just tried to go.',
    'It didn’t do it with one giant push. It launched on one of the biggest rockets around, then flew past Venus seven times.',
    'Every pass stole a little of its sideways speed, and each orbit dipped closer.',
    'Drag to look around it. Tap any part.');

  // --- Selecting parts ---
  const partTag = Object.assign(document.createElement('div'), { className: 'part-tag', hidden: true });
  document.getElementById('labels').append(partTag);
  let selected = null, focusT = 0;
  const focus = new THREE.Vector3(), partPos = new THREE.Vector3();
  function selectPart(id) {
    selected = id;
    probe.select(id);
    partTag.hidden = !id;
    stepName.textContent = id ? probe.parts[id].name : 'Tap a part';
    if (!id) return;
    if (state.view !== 'ride') setView('ride');
    partTag.textContent = probe.parts[id].name;
    ui.say(probe.parts[id].line);
    probe.center(id, focus);
    focusT = 1.2;   // ease the camera's focus onto the part
  }
  function stepPart(d) {
    const order = probe.order, i = order.indexOf(selected);
    selectPart(order[(i + d + order.length) % order.length] ?? order[0]);
  }
  const partAt = (ray) => ray.intersectObject(probe.root, true)[0]?.object.userData.part ?? null;
  // Hover (mouse only): the cursor tells you a part can be picked.
  const canvas = renderer.domElement, hoverRay = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hover(e) {
    if (e.pointerType !== 'mouse' || state.view !== 'ride' || e.buttons) return;
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    hoverRay.setFromCamera(ndc, camera);
    canvas.style.cursor = partAt(hoverRay) ? 'pointer' : '';
  }
  canvas.addEventListener('pointermove', hover);

  const v3 = new THREE.Vector3();
  let lastHud = 0;
  return {
    bloom: { strength: 0.55, radius: 0.5, threshold: 1.05, exposure: 1, neutral: true, grade: 0.25 },
    update(dt, time) {
      t.now += dt * t.speed;
      const s = stateAt(ORBIT, t.now);
      const temp = shieldTemp(s.r);

      // Sun at its true apparent size from the probe's distance.
      const apparent = R_SUN / s.r;
      sun.group.scale.setScalar(SUN_DIST * apparent);
      sun.update(time);
      probe.set(1 - THREE.MathUtils.smoothstep(s.r, 0.08 * AU, 0.25 * AU), THREE.MathUtils.clamp((temp - 450) / 600, 0, 1) * 1.6);
      // Solar wind gets denser and faster close in.
      const close = THREE.MathUtils.clamp((0.3 * AU - s.r) / (0.3 * AU), 0, 1);
      windMat.opacity = 0.15 + 0.6 * close;
      seeds.forEach((p, i) => {
        p.z -= dt * p.v * (8 + 50 * close);
        if (p.z < -30) p.z += 60;
        wind[i * 3] = p.x; wind[i * 3 + 1] = p.y; wind[i * 3 + 2] = p.z;
      });
      windGeo.attributes.position.needsUpdate = true;

      dot.position.set(s.x / R_SUN, 0, -s.y / R_SUN);

      probe.pulse(time);
      if (focusT > 0) {
        focusT -= dt;
        controls.target.lerp(focus, Math.min(1, dt * 4));
      }
      if (selected && state.view === 'ride') {
        probe.center(selected, partPos).project(camera);
        const view = document.getElementById('view');
        partTag.hidden = partPos.z > 1;
        partTag.style.left = `${(partPos.x + 1) / 2 * view.clientWidth}px`;
        partTag.style.top = `${(1 - partPos.y) / 2 * view.clientHeight}px`;
      } else partTag.hidden = true;
      if (state.view === 'map') {
        const view = document.getElementById('view');
        for (const l of mapLabels) {
          v3.copy(l.pos).project(camera);
          l.el.style.left = `${(v3.x + 1) / 2 * view.clientWidth}px`;
          l.el.style.top = `${(1 - v3.y) / 2 * view.clientHeight + (l.dy ?? 16)}px`;
        }
      }

      if (time - lastHud > 0.1) {
        lastHud = time;
        out.dist.textContent = `${((s.r - R_SUN) / 1e6).toFixed(1)} million km`;
        out.speed.textContent = `${Math.round(s.speed * 3600).toLocaleString('en-US')} km/h`;
        out.temp.textContent = `${Math.round(temp)} °C`;
        out.size.textContent = `${(AU / s.r).toFixed(1)}× wider than from Earth`;
      }
    },
    pick(ray) {
      if (state.view !== 'ride') return;
      selectPart(partAt(ray));
    },
    cleanup() {
      canvas.removeEventListener('pointermove', hover);
      canvas.style.cursor = '';
    },
  };
}

function glowTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.2, 'rgba(255,255,255,.5)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

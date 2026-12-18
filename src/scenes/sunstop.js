import * as THREE from 'three';
import { stars } from './common.js';
import { buildSunBody } from './sunbody.js';
import { buildParker, RESOURCES } from './parker.js';
import { orbit, stateAt, shieldTemp, PARKER, R_SUN, AU } from '../physics/kepler.js';

const ORBIT = orbit(PARKER);
const DAY = 86400;
const HUD_CSS = `
.rail{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.seg{display:flex;align-items:stretch;border-radius:999px;background:rgba(10,14,26,.46);border:1px solid rgba(190,215,255,.16);backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);overflow:hidden}
.seg>*+*{border-left:1px solid rgba(190,215,255,.14)}
.seg button{background:none;border:0;border-radius:0;color:#c9d4e8;padding:0 14px;min-height:38px;font:inherit;font-size:14px;cursor:pointer}
.seg button:hover{color:#fff;background:rgba(255,255,255,.06)}
.seg button[aria-pressed="true"]{color:#05121a;background:#6ff0ff}
.seg button:focus-visible{outline:2px solid #6ff0ff;outline-offset:-2px}
.seg output,.seg .name{display:flex;align-items:center;justify-content:center;padding:0 12px;min-width:7.5em;font-size:14px;color:#f2f6ff;font-variant-numeric:tabular-nums}
.seg .step{font-size:18px;padding:0 13px}
.part-tag{position:absolute;transform:translate(-50%,-160%);padding:3px 11px;border-radius:999px;background:rgba(10,14,26,.55);border:1px solid rgba(111,240,255,.6);color:#6ff0ff;font-size:14px;line-height:1.4;box-shadow:0 0 14px rgba(111,240,255,.28);pointer-events:none;white-space:nowrap;backdrop-filter:blur(6px)}
.hud{position:absolute;left:20px;top:16px;display:grid;grid-template-columns:auto auto;gap:0 16px;align-items:baseline;pointer-events:none;color:#93a3bf;font-size:13px;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 12px rgba(0,0,0,.6)}
.hud b{font-size:19px;font-weight:600;color:#f2f6ff;text-align:right;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.hud .hot{color:#ffb070}
.pm{display:flex;flex-direction:column;align-items:flex-end;gap:6px}
.pm-toggle{border-radius:999px;background:rgba(10,14,26,.46);border:1px solid rgba(190,215,255,.16);backdrop-filter:blur(10px);color:#f2f6ff;padding:0 16px;min-height:38px;font:inherit;font-size:14px;cursor:pointer}
.pm-toggle[aria-expanded="true"]{border-color:rgba(111,240,255,.5)}
.pm-panel{width:min(250px,calc(100vw - 24px));max-height:min(540px,calc(100dvh - 330px));overflow:auto;overscroll-behavior:contain;scrollbar-width:none}
.pm-panel[hidden]{display:none}
.pm-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:1px}
.pm-list li{border-radius:10px;border:1px solid transparent;transition:background .2s,border-color .2s}
.pm-list li:has(> [aria-expanded="true"]){background:rgba(10,14,26,.6);border-color:rgba(190,215,255,.16);backdrop-filter:blur(12px) saturate(140%);-webkit-backdrop-filter:blur(12px) saturate(140%)}
.pm-item{display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;background:none;border:0;border-radius:10px;padding:3px 10px;min-height:28px;color:rgba(225,233,247,.72);font:inherit;font-size:13.5px;text-align:left;cursor:pointer;text-shadow:0 1px 2px rgba(0,0,0,.95),0 0 10px rgba(0,0,0,.7)}
.pm-item:hover{color:#fff}
.pm-item:focus-visible{outline:2px solid #6ff0ff;outline-offset:-2px}
.pm-item::after{content:"";flex:none;width:9px;height:9px;opacity:.65;
  background:linear-gradient(currentColor,currentColor) center/9px 1.5px no-repeat,linear-gradient(currentColor,currentColor) center/1.5px 9px no-repeat;transition:transform .2s}
.pm-item[aria-expanded="true"]{color:#6ff0ff;text-shadow:none;padding-top:7px}
.pm-item[aria-expanded="true"]::after{transform:rotate(45deg);opacity:1}
.pm-res{margin-top:6px}
.pm-body{padding:2px 10px 11px;font-size:13.5px;line-height:1.5;color:#dfe6f3}
.pm-body[hidden]{display:none}
.pm-body p{margin:0}
.pm-body a{display:block;margin-top:8px;color:#6ff0ff;text-decoration:none}
.pm-body a:hover{text-decoration:underline}
.pm-body a small{display:block;color:#93a3bf;font-size:12px}
.orbitmini{position:absolute;left:14px;top:130px;width:156px;height:104px;pointer-events:auto;cursor:pointer;opacity:.9}
.orbitmini:hover{opacity:1}
#tools:has(.pm){z-index:6}
@media (max-width:600px){.pm-panel{max-height:calc(100dvh - 440px)}.orbitmini{left:6px;top:84px;width:120px;height:80px}#tools:has(.rail){top:110px}.hud{left:12px;top:10px;font-size:11px;gap:0 10px}.hud b{font-size:14.5px}.seg button{padding:0 11px;min-height:36px;font-size:13px}.seg output,.seg .name{min-width:6.5em;font-size:13px;padding:0 8px}}`;

export function buildSunStop({ scene, ui, camera, controls, renderer }) {
  // The sky is the stars, fixed. The probe really travels its orbit, so the view turns as it swings round.
  const sky = new THREE.Group();
  scene.add(sky);
  sky.add(stars(new THREE.Group(), 3000, 4000));
  const bright = stars(new THREE.Group(), 260, 3900);
  bright.material.size = 2.4;
  bright.material.color.set(0xdfe6ff);
  sky.add(bright);
  scene.add(new THREE.AmbientLight(0x404858, 0.35));
  const t = { now: -14 * DAY, speed: 2 * DAY };   // simulated seconds; start two weeks before closest approach
  const state = { view: 'ride' };

  // --- Ride-along view: one scene in solar radii, Sun at the centre and to scale. The probe flies its real
  // orbit but is drawn far bigger than life (a 2 m shield would be invisible next to the Sun). ---
  const PS = 0.12;   // solar radii per metre of spacecraft, at its smallest
  const ride = new THREE.Group();
  scene.add(ride);
  const ship = new THREE.Group();   // position on the orbit; always turned shield-first to the Sun
  ride.add(ship);
  const probe = buildParker();
  probe.root.position.z = 1.2;      // centre the model (shield at +z, boom trailing behind)
  ship.add(probe.root);
  const sun = buildSunBody();
  ride.add(sun.group);
  const sunlight = new THREE.DirectionalLight(0xfff1dc, 3);
  // The shield's shadow is the point of the whole design, so the Sun casts a real one.
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.bias = -0.0004;
  sunlight.target = ship;
  ride.add(sunlight);
  // Everything behind the shield is in shade, so two soft fills (no shadows) keep the shapes readable.
  // They ride with the probe, so they keep the same angles to it all the way round.
  const fill = new THREE.DirectionalLight(0xc9d6ff, 1.9);
  fill.position.set(-1, 0.8, -1.2);
  const bounce = new THREE.DirectionalLight(0xffcf9e, 0.8);
  bounce.position.set(1.2, -0.6, -0.4);
  fill.target = bounce.target = ship;
  ship.add(fill, bounce);

  // Solar wind streaming past the probe, straight out from the Sun (the probe's -z).
  const N = 1800, wind = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push({ x: (Math.random() - 0.5) * 30, y: (Math.random() - 0.5) * 30, z: Math.random() * 60 - 30, v: 0.6 + Math.random() * 0.8 });
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute('position', new THREE.BufferAttribute(wind, 3));
  const windMat = new THREE.PointsMaterial({ color: 0xffc890, size: 0.05, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  const windPts = new THREE.Points(windGeo, windMat);
  windPts.frustumCulled = false;
  ship.add(windPts);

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
  hud.innerHTML = '<span>Above the Sun</span><b data-k="dist"></b><span>Speed</span><b data-k="speed"></b><span>Heat shield</span><b data-k="temp" class="hot"></b><span>The Sun looks</span><b data-k="size"></b>';
  document.getElementById('labels').append(hud);
  const out = Object.fromEntries([...hud.querySelectorAll('b')].map((b) => [b.dataset.k, b]));

  // --- Controls: one slim rail, top right. ---
  const SPEEDS = [[0.05, '1 hour/s'], [0.25, '6 hours/s'], [2, '2 days/s'], [6, '6 days/s'], [15, '15 days/s']];
  let speedI = 2;
  const rail = Object.assign(document.createElement('div'), { className: 'rail' });
  rail.innerHTML = `
    <div class="seg" role="group" aria-label="View"><button type="button" data-v="ride" aria-pressed="true">Ride along</button><button type="button" data-v="map" aria-pressed="false">Orbit map</button></div>
    <div class="seg" role="group" aria-label="Time"><button type="button" class="step" data-t="-1" aria-label="Slower">−</button><output aria-live="polite"></output><button type="button" class="step" data-t="1" aria-label="Faster">+</button><button type="button" data-jump>Closest pass</button></div>`;
  ui.controlsBox.append(rail);
  const viewBtns = rail.querySelectorAll('[data-v]'), speedOut = rail.querySelector('output');

  // Parts menu: floats under the rail. Each part expands to say what it does and highlights it on the model.
  const menu = Object.assign(document.createElement('aside'), { className: 'pm' });
  menu.setAttribute('aria-label', 'Parts of the spacecraft');
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const link = (l) => `<a href="${l.url}" target="_blank" rel="noopener">${esc(l.title)}<small>${esc(l.source)}</small></a>`;
  menu.innerHTML = `<button type="button" class="pm-toggle" aria-expanded="false" aria-controls="pm-panel">Parts</button>
    <div class="pm-panel" id="pm-panel" hidden><ul class="pm-list">
      ${probe.order.map((id) => `<li><button type="button" class="pm-item" data-part="${id}" aria-expanded="false">${esc(probe.parts[id].name)}</button>
        <div class="pm-body" hidden><p>${esc(probe.parts[id].line)}</p>${link(probe.parts[id].more)}</div></li>`).join('')}
      <li class="pm-res"><button type="button" class="pm-item" data-res aria-expanded="false">Learn more about Parker</button>
        <div class="pm-body" hidden>${RESOURCES.map(link).join('')}</div></li>
    </ul></div>`;
  rail.append(menu);
  const pmToggle = menu.querySelector('.pm-toggle'), pmPanel = menu.querySelector('.pm-panel');
  const openMenu = (open) => { pmPanel.hidden = !open; pmToggle.ariaExpanded = String(open); };
  openMenu(innerWidth >= 800);
  pmToggle.onclick = () => openMenu(pmPanel.hidden);
  menu.querySelectorAll('[data-part]').forEach((b) => { b.onclick = () => selectPart(selected === b.dataset.part ? null : b.dataset.part); });
  const resBtn = menu.querySelector('[data-res]');
  resBtn.onclick = () => {
    const open = resBtn.ariaExpanded !== 'true';
    resBtn.ariaExpanded = String(open);
    resBtn.nextElementSibling.hidden = !open;
    if (open) resBtn.nextElementSibling.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const setSpeed = (i) => { speedI = THREE.MathUtils.clamp(i, 0, SPEEDS.length - 1); t.speed = SPEEDS[speedI][0] * DAY; speedOut.textContent = SPEEDS[speedI][1]; };
  setSpeed(speedI);
  viewBtns.forEach((b) => { b.onclick = () => setView(b.dataset.v); });
  rail.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => setSpeed(speedI + Number(b.dataset.t)); });
  rail.querySelector('[data-jump]').onclick = () => { t.now = -1.5 * DAY; setSpeed(1); ui.say('Here it comes. Watch the speed.'); };

  // Camera rig for the ride-along view. Riding along, the pivot is the probe and the camera turns with it.
  // From the final approach until it's well on its way out, the pivot hands over to the Sun and the camera
  // holds still, so you watch the probe swing around the Sun and head away.
  const rig = { init: true, w: 0, userZoom: 1, lastSet: 0, prevR: 0, prevDir: new THREE.Vector3(), pivotOff: new THREE.Vector3() };
  function setView(v) {
    state.view = v;
    viewBtns.forEach((b) => { b.ariaPressed = String(b.dataset.v === v); });
    menu.hidden = v !== 'ride';
    ride.visible = v === 'ride';
    map.visible = v === 'map';
    tags.forEach((e) => { e.hidden = v !== 'map'; });
    controls.target.set(0, 0, 0);
    if (v === 'ride') {
      camera.near = 0.002; camera.far = 12000;
      Object.assign(controls, { minDistance: 0.001, maxDistance: 1e5 });
      rig.init = true;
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
    for (const b of menu.querySelectorAll('[data-part]')) {
      const on = b.dataset.part === id;
      b.ariaExpanded = String(on);
      b.nextElementSibling.hidden = !on;
      if (on) { openMenu(true); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }
    if (!id) return;
    if (state.view !== 'ride') setView('ride');
    partTag.textContent = probe.parts[id].name;
    probe.center(id, focus);
    focusT = 1.2;   // ease the camera's focus onto the part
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

  // Mini orbit map under the readouts: where Parker is on its loop right now. Tap it for the full map.
  const NS = 'http://www.w3.org/2000/svg', mini = document.createElementNS(NS, 'svg');
  mini.classList.add('orbitmini');
  mini.setAttribute('role', 'button');
  mini.setAttribute('aria-label', 'Open the orbit map');
  const pts = Array.from({ length: 240 }, (_, i) => stateAt(ORBIT, (i / 240) * ORBIT.period));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), pad = 0.12 * (Math.max(...xs) - Math.min(...xs));
  const vb = [Math.min(...xs) - pad, -(Math.max(...ys) + pad), Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 2 * pad];
  mini.setAttribute('viewBox', vb.join(' '));
  const unit = vb[2] / 156;   // one screen pixel, in orbit units
  const venus = 0.723 * AU;
  mini.innerHTML = `<circle cx="0" cy="0" r="${venus}" fill="none" stroke="#d9b77a" stroke-opacity=".35" stroke-width="${unit}"/>
    <path d="M${pts.map((p) => `${p.x} ${-p.y}`).join('L')}Z" fill="none" stroke="#9fb6d9" stroke-opacity=".7" stroke-width="${unit * 1.2}"/>
    <circle cx="0" cy="0" r="${unit * 4}" fill="#ffb25a"/>
    <circle class="me" r="${unit * 3.5}" fill="#6ff0ff"/>`;
  const me = mini.querySelector('.me');
  mini.onclick = () => setView('map');
  document.getElementById('labels').append(mini);

  const v3 = new THREE.Vector3();
  let lastHud = 0;
  const ORIGIN = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qI = new THREE.Quaternion();
  const off = new THREE.Vector3(), dir = new THREE.Vector3(), lift = new THREE.Vector3(), goal = new THREE.Vector3();
  if (import.meta.env.DEV) window.__sun = { ship, rig, camera, controls };
  function driveCamera(s, dt) {
    const rR = s.r / R_SUN, here = dir.copy(ship.position).normalize();
    if (rig.init) {
      // Start just behind and beside the probe, as before.
      camera.position.copy(ship.localToWorld(v3.set(-3.2, 1.1, -6.8)));
      controls.target.copy(ship.position);
      rig.pivotOff.set(0, 0, 0);
      rig.prevDir.copy(here); rig.prevR = s.r; rig.w = 0; rig.userZoom = 1; rig.lastSet = 0;
      rig.init = false;
    }
    // Who's the pivot: the Sun from the final approach until it's well on its way out.
    const out = s.r > rig.prevR;
    const wGoal = (!out && s.r < 0.1 * AU) || (out && s.r < 0.45 * AU) ? 1 : 0;
    rig.w += (wGoal - rig.w) * Math.min(1, dt * 1.4);
    const e = rig.w * rig.w * (3 - 2 * rig.w);
    // The probe (or the selected part) as the near pivot. Only the shift to a part is smoothed; the probe
    // itself moves far too fast for a lagging camera to keep up.
    goal.set(0, 0, 0);
    if (selected) probe.center(selected, goal).sub(ship.position);
    rig.pivotOff.lerp(goal, Math.min(1, dt * 4));
    // Pick up whatever the user did since last frame: rotation is in the offset, zoom in its length.
    off.copy(camera.position).sub(controls.target);
    if (rig.lastSet) rig.userZoom = THREE.MathUtils.clamp(rig.userZoom * off.length() / rig.lastSet, 0.25, 5);
    // Riding along, the camera turns with the probe as it swings; with the Sun as pivot, it holds still.
    q.setFromUnitVectors(rig.prevDir, here);
    off.applyQuaternion(qI.identity().slerp(q, 1 - e));
    off.normalize();
    // Handing over to the Sun, rise above the orbit so the loop reads as a loop. Handing back to the
    // probe, settle in behind it again, where the camera started.
    if (wGoal === 1 && rig.w < 0.98) {
      lift.copy(off).setY(0).normalize().multiplyScalar(0.6).add(UP).normalize();
      off.lerp(lift, Math.min(1, dt * 1.2)).normalize();
    } else if (wGoal === 0 && rig.w > 0.02) {
      lift.set(-3.2, 1.1, -8).normalize().applyQuaternion(ship.quaternion);
      off.lerp(lift, Math.min(1, dt * 1.5)).normalize();
    }
    const dist = THREE.MathUtils.lerp(7.5 * PS, Math.max(40, 2.4 * rR), e) * rig.userZoom;
    controls.target.copy(ship.position).add(rig.pivotOff).lerp(ORIGIN, e);
    camera.position.copy(controls.target).addScaledVector(off, dist);
    camera.lookAt(controls.target);
    rig.lastSet = dist;
    rig.prevDir.copy(here);
    rig.prevR = s.r;
  }
  return {
    bloom: { strength: 0.55, radius: 0.5, threshold: 1.05, exposure: 1, neutral: true, grade: 0.25 },
    update(dt, time) {
      t.now += dt * t.speed;
      const s = stateAt(ORBIT, t.now);
      const temp = shieldTemp(s.r);

      // The probe on its orbit (solar radii), shield to the Sun.
      ship.position.set(s.x / R_SUN, 0, -s.y / R_SUN);
      ship.lookAt(0, 0, 0);
      sun.group.lookAt(camera.position);
      sun.update(time);
      probe.set(1 - THREE.MathUtils.smoothstep(s.r, 0.08 * AU, 0.25 * AU), THREE.MathUtils.clamp((temp - 450) / 600, 0, 1) * 0.8);
      // Never let the probe shrink below a readable size on screen.
      const view = document.getElementById('view');
      const perPx = (d) => d * 2 * Math.tan((camera.fov * Math.PI) / 360) / camera.zoom / view.clientHeight;
      const sc = Math.max(PS, perPx(camera.position.distanceTo(ship.position)) * 44 / 2.3);
      ship.scale.setScalar(sc);
      ship.updateMatrixWorld(true);   // part positions are read below; they must be this frame's, not last frame's
      // Sunlight and its shadow, sized to the probe.
      sunlight.position.copy(ship.position).addScaledVector(v3.copy(ship.position).negate().normalize(), 10 * sc);
      Object.assign(sunlight.shadow.camera, { left: -3.4 * sc, right: 3.4 * sc, top: 3.4 * sc, bottom: -3.4 * sc, near: 4 * sc, far: 16 * sc });
      sunlight.shadow.camera.updateProjectionMatrix();
      sunlight.shadow.normalBias = 0.015 * sc;
      windMat.size = 0.05 * sc;
      // Solar wind gets denser and faster close in.
      const close = THREE.MathUtils.clamp((0.3 * AU - s.r) / (0.3 * AU), 0, 1);
      windMat.opacity = 0.15 + 0.6 * close;
      seeds.forEach((p, i) => {
        p.z -= dt * p.v * (8 + 50 * close);
        if (p.z < -30) p.z += 60;
        wind[i * 3] = p.x; wind[i * 3 + 1] = p.y; wind[i * 3 + 2] = p.z;
      });
      windGeo.attributes.position.needsUpdate = true;
      if (state.view === 'ride') driveCamera(s, dt);

      dot.position.set(s.x / R_SUN, 0, -s.y / R_SUN);
      me.setAttribute('cx', s.x); me.setAttribute('cy', -s.y);
      mini.style.display = state.view === 'ride' ? '' : 'none';

      probe.pulse(time);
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

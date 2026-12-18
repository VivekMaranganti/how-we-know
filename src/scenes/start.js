import * as THREE from 'three';
import { stars } from './common.js';
import { buildSunBody } from './sunbody.js';
import { buildGlobe } from './globe.js';
import { buildParker } from './parker.js';
import { GM, KMS, EARTH_SPEED, step, perihelion, pushToEscape } from '../physics/sundive.js';

// The opening is a challenge: get a probe into the Sun. It sounds easy and isn't, because the probe is
// already moving sideways with Earth at ~30 km/s. Units: AU and days. Jubo's lines are placeholders.
//
// The camera tells the story: up close next to Earth while you aim, pulling back to follow the flight,
// then either wide to show the whole miss or in tight against the Sun when you make it.

const CORONA = 0.0459;            // ~9.9 solar radii, as deep as Parker Solar Probe goes
const DAYS_PER_SECOND = 32;
const MAX_PUSH = 40;              // km/s
const UP = new THREE.Vector3(0, 1, 0);

const CSS = `
.push{position:absolute;transform:translate(-50%,-190%);padding:4px 9px;border-radius:8px;background:rgba(10,16,32,.6);border:1px solid rgba(255,176,112,.5);color:#ffd2a8;font:600 14px/1.3 ui-monospace,Menlo,monospace;pointer-events:none;white-space:nowrap}
.dist{position:absolute;top:18px;left:50%;transform:translateX(-50%);color:#ffe2b0;font:600 22px/1.2 ui-monospace,Menlo,monospace;text-shadow:0 0 12px rgba(255,170,80,.5);pointer-events:none;white-space:nowrap;transition:opacity .6s}
.dist small{display:block;text-align:center;font-size:12px;color:#9fb3cc;letter-spacing:.06em;text-transform:uppercase}
.hint{position:absolute;pointer-events:none;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:2px solid rgba(111,240,255,.8);animation:hint 1.6s ease-out infinite}
@keyframes hint{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.6);opacity:0}}
#view{touch-action:none}
@media (prefers-reduced-motion:reduce){.hint{animation:none}}`;

// A solid arrow lying in the orbit plane, drawn on top of everything.
function arrow(color) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false });
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0), m);
  const head = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16).translate(0, 0.5, 0), m);
  g.add(shaft, head);
  g.renderOrder = 10;
  g.traverse((o) => { o.renderOrder = 10; });
  g.visible = false;
  g.set = (from, dir, len, width) => {
    g.visible = len > width * 2;
    if (!g.visible) return;
    const hl = Math.min(len * 0.35, width * 5);
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(UP, dir);
    shaft.scale.set(width, len - hl, width);
    head.position.y = len - hl;
    head.scale.set(width * 2.6, hl, width * 2.6);
  };
  return g;
}

export function buildStart({ scene, ui, camera, controls, renderer }) {
  if (!document.getElementById('start-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'start-css', textContent: CSS }));
  const layer = document.getElementById('labels');
  stars(scene, 4000, 300);
  scene.add(new THREE.AmbientLight(0x50586a, 0.5));
  scene.add(new THREE.PointLight(0xfff1dc, 3.2, 0, 0));
  const fill = new THREE.DirectionalLight(0xc9d6ff, 1.3);
  fill.position.set(0.3, 1, 0.2);
  scene.add(fill);

  // The Sun, drawn as big as Parker's closest distance: reaching the glow counts as making it.
  const sun = buildSunBody();
  // Drawn at its true size (radius 0.00465 AU) for the flight, so it starts as a dot; at game size
  // (as big as Parker's closest distance) for the challenge.
  const SUN_TRUE = 0.00465, SUN_GAME = CORONA / 1.6;
  let sunScale = SUN_TRUE;
  sun.group.scale.setScalar(sunScale);
  scene.add(sun.group);
  const ring = (r, color, opacity) => {
    const pts = [];
    for (let i = 0; i <= 512; i++) { const a = (i / 512) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  };
  scene.add(ring(0.387, 0x8b8f99, 0.25), ring(0.723, 0xd9b77a, 0.3), ring(1, 0x5ea8ff, 0.35));

  const ARC_N = 160, arcPos = new Float32Array(ARC_N * 3);
  const arc = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.9 }));
  arc.geometry.setAttribute('position', new THREE.BufferAttribute(arcPos, 3));
  arc.geometry.setDrawRange(0, 0);
  arc.frustumCulled = false;
  scene.add(arc);
  const earth = buildGlobe(new THREE.Vector3(-1, 0, 0));
  earth.group.scale.setScalar(0.035);
  scene.add(earth.group);

  // The probe: the real Parker model, kept at a readable size on screen wherever the camera is.
  const parker = buildParker({ sunAhead: false });
  parker.root.position.z = 1.2;   // centre the model (shield at +z, boom trailing far behind)
  const probe = new THREE.Group();
  probe.add(parker.root);
  scene.add(probe);
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xffb070, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  scene.add(puff);

  const TRAIL = 1500, trailPos = new Float32Array(TRAIL * 3);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.75 }));
  trail.geometry.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trail.frustumCulled = false;
  scene.add(trail);

  const velArrow = arrow(0x6dff9a), pushArrow = arrow(0xffa050), resultArrow = arrow(0xffe36b);
  scene.add(velArrow, pushArrow, resultArrow);
  const pushTag = Object.assign(document.createElement('div'), { className: 'push', hidden: true });
  const hint = Object.assign(document.createElement('div'), { className: 'hint', hidden: true });
  const dist = Object.assign(document.createElement('div'), { className: 'dist', hidden: true });
  layer.append(pushTag, hint, dist);

  controls.enabled = false;
  camera.near = 0.0005; camera.far = 2000; camera.updateProjectionMatrix();

  const world = (st, out = new THREE.Vector3()) => out.set(st.x, 0, -st.y);
  // Earth starts here for the intro, then travels along its orbit to where the launch happens.
  const A_START = 0.9, A_LAUNCH = A_START + 1.4, ORBIT_SECS = 5.5;
  let earthAngle = A_START;
  const earthAt = (a) => ({ x: Math.cos(a), y: Math.sin(a), vx: -Math.sin(a) * EARTH_SPEED, vy: Math.cos(a) * EARTH_SPEED });
  const startState = () => earthAt(earthAngle + 0.05);

  let mode = 'earth', attempts = 0, showVelocity = false, s = startState(), simDays = 0, trailN = 0, passedClosest = false, lastPush = 0, puffT = 9;
  let drag = null, aimT = 0;
  const parked = () => mode === 'earth' || mode === 'toSun' || mode === 'aim';
  const launchFrame = { u: new THREE.Vector3(1, 0, 0), t: new THREE.Vector3(0, 0, -1) };

  function reset() {
    mode = 'aim';
    dist.hidden = true;
    aimT = 0;
    ui.guide.hide();
    earthAngle = A_LAUNCH;
    s = startState();
    trailN = 0;
    trail.geometry.setDrawRange(0, 0);
    trail.visible = true;
    passedClosest = false;
    probe.visible = true;
    pushArrow.visible = resultArrow.visible = false;
    parker.set(0, 0);
    hint.hidden = false;
  }

  function launch(pvx, pvy) {
    world(s, launchFrame.u).normalize();
    launchFrame.t.set(s.vx, 0, -s.vy).normalize();
    s.vx += pvx; s.vy += pvy;
    lastPush = Math.hypot(pvx, pvy) * KMS;
    if (import.meta.env.DEV) console.log('launch', lastPush.toFixed(1), 'km/s, perihelion', perihelion(s).toFixed(3), 'AU');
    puff.position.copy(probe.position);
    puffT = 0;
    mode = 'flying';
    simDays = 0;
    attempts++;
    hint.hidden = true;
    velArrow.visible = pushArrow.visible = resultArrow.visible = false;
    ui.guide.hide();
  }

  function missed() {
    mode = 'missed';
    if (!showVelocity && attempts >= 2) {
      showVelocity = true;
      ui.say('Missed again. It keeps swinging around the Sun instead of falling in.',
        'Here’s what you couldn’t see: the probe started out moving with Earth. That green arrow is its speed: about 30 km/s, sideways.',
        { text: 'Your push gets added to that. Try cancelling the sideways part.', choices: [{ label: 'Try again', pick: reset }] });
    } else if (!showVelocity) {
      ui.say({ text: 'Huh. It swung right around the Sun.', choices: [{ label: 'Try again', pick: reset }] });
    } else {
      ui.say({ text: 'Closer. Drag so the yellow arrow, where you’ll end up going, gets as short as you can.', choices: [{ label: 'Try again', pick: reset }] });
    }
  }

  function escaped() {
    mode = 'escaped';
    ui.say({ text: `That push threw it right out of the solar system. Took only ${lastPush.toFixed(0)} km/s, too.`, choices: [{ label: 'Try again', pick: reset }] });
  }

  function arrived() {
    mode = 'arrived';
    // Park the probe at the edge of the glow, shield first, heat shield glowing.
    world(s, probe.position).normalize().multiplyScalar(CORONA * 1.25);
    s.vx = s.vy = 0;
    parker.set(1, 1.4);
    trail.visible = false;
    setTimeout(() => {
      const escape = pushToEscape();
      ui.say('You made it. That’s as deep into the Sun’s atmosphere as any spacecraft has ever gone.',
        `Your push: ${lastPush.toFixed(0)} km/s. Leaving the solar system for good would take only about ${escape.toFixed(0)}.`,
        { text: 'No rocket can carry that much fuel. So how did a real spacecraft get there?', choices: [
          { label: 'Find out', pick: () => ui.go('sun') },
          { label: 'Play again', pick: reset },
        ] });
    }, 1600);
  }

  // --- Screen helpers ---
  const canvas = renderer.domElement, ray = new THREE.Raycaster(), plane = new THREE.Plane(UP, 0), hit = new THREE.Vector3(), v3 = new THREE.Vector3();
  const rect = () => canvas.getBoundingClientRect();
  const screenOf = (p) => { v3.copy(p).project(camera); const r = rect(); return [(v3.x + 1) / 2 * r.width, (1 - v3.y) / 2 * r.height]; };
  const worldPerPx = (p) => camera.position.distanceTo(p) * 2 * Math.tan((camera.fov * Math.PI) / 360) / camera.zoom / rect().height;
  // A full-strength push (40 km/s) is a drag across ~45% of the shorter side of the screen.
  const worldPerKms = () => worldPerPx(probe.position) * (Math.min(rect().width, rect().height) * 0.45) / MAX_PUSH;
  const toWorld = (e) => {
    const r = rect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  };
  const dirOf = (vx, vy) => new THREE.Vector3(vx, 0, -vy).normalize();
  const showArrow = (a, vx, vy) => {
    const w = worldPerKms();
    a.set(probe.position, dirOf(vx, vy), Math.hypot(vx, vy) * KMS * w, w * 0.55);
  };

  // --- Dragging sets the push: the arrow runs from the probe toward your finger. ---
  // Listens on the whole view, so a drag that starts on top of Jubo's bubble still counts.
  const view = canvas.parentElement;
  let settled = false;
  function down(e) {
    if (mode !== 'aim' || (!settled && aimT < 1.2) || e.target.closest('button')) return;
    drag = { id: e.pointerId };
    view.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
    ui.guide.hide();
  }
  // Direction comes from where your finger points on the orbit plane; strength from how far you dragged
  // on screen, so pushing "into" the screen (toward the Sun) isn't hypersensitive.
  function move(e) {
    if (!drag) return;
    const p = toWorld(e);
    if (!p) return;
    const r0 = rect(), [sx, sy] = screenOf(probe.position);
    const px = Math.hypot(e.clientX - r0.left - sx, e.clientY - r0.top - sy);
    const km = Math.min(MAX_PUSH, px / (Math.min(r0.width, r0.height) * 0.45) * MAX_PUSH);
    const dx = p.x - probe.position.x, dy = -(p.z - probe.position.z), len = Math.hypot(dx, dy) || 1;
    const pvx = (dx / len) * km / KMS, pvy = (dy / len) * km / KMS;
    showArrow(pushArrow, pvx, pvy);
    if (showVelocity) showArrow(resultArrow, s.vx + pvx, s.vy + pvy);
    pushTag.hidden = false;
    const r = rect();
    pushTag.style.left = `${e.clientX - r.left}px`;
    pushTag.style.top = `${e.clientY - r.top}px`;
    pushTag.textContent = `${km.toFixed(1)} km/s`;
    drag.push = [pvx, pvy];
    drag.px = px;
    if (px < 28) { pushArrow.visible = resultArrow.visible = false; pushTag.hidden = true; return; }
  }
  function up() {
    if (!drag) return;
    const push = drag.push, drag0 = drag.px ?? 0;
    drag = null;
    pushTag.hidden = true;
    // A tap or a jitter isn't a launch: it takes a real drag.
    if (push && drag0 > 28) launch(...push);
    else pushArrow.visible = resultArrow.visible = false;
  }
  view.addEventListener('pointerdown', down, true);
  view.addEventListener('pointermove', move);
  view.addEventListener('pointerup', up);
  view.addEventListener('pointercancel', up);

  // --- The intro, in camera moves. Placeholder lines; each one drives the next shot. ---
  // 1. Close on Earth.  2. Turn around and fly all the way to the Sun.  3. Pull back out and watch Earth
  // travel along its orbit until it stops.  4. Zoom in on the probe for the launch.
  const fly = { t: 0, pos0: new THREE.Vector3(), yaw0: 0, pitch0: 0, done: false };
  const TURN = 1.8, TRAVEL = 7;
  let sysT = 0, sysDone = false;
  function startFlight() {
    mode = 'toSun';
    fly.t = 0; fly.done = false;
    fly.pos0.copy(camera.position);
    const d = look.copy(controls.target).sub(camera.position).normalize();
    fly.yaw0 = Math.atan2(d.x, d.z); fly.pitch0 = Math.asin(d.y);
  }
  function startOrbit() { mode = 'system'; sysT = 0; sysDone = false; dist.style.opacity = 0; }
  function challenge() {
    ui.say({ text: 'See the probe parked next to Earth? Your job: get it into the Sun.', choices: [{ label: 'Easy', pick: () => {
      reset();
      ui.say('Drag in the direction you want to push it. Longer drag, harder push. Let go to fire.');
    } }] });
  }
  ui.say({ text: 'Hi, I’m Jubo. That’s home.', on: () => { mode = 'earth'; } },
    { text: 'See that tiny dot? That’s the Sun. Let’s go there.', on: startFlight });

  // --- Camera rig: each mode has a shot; the camera eases toward it. ---
  const want = { pos: new THREE.Vector3(), target: new THREE.Vector3() }, look = new THREE.Vector3();
  const tmp = { u: new THREE.Vector3(), t: new THREE.Vector3(), d: new THREE.Vector3() };
  let snapped = false, probePx = 16;
  function shot() {
    const P = probe.position, r = P.length();
    const u = tmp.u.copy(P).normalize(), t = tmp.t.set(s.vx, 0, -s.vy);
    if (t.lengthSq() < 1e-12) t.copy(launchFrame.t); else t.normalize();
    const E = earth.group.position, uE = look.copy(E).normalize();
    if (mode === 'toSun') {
      // Turn from Earth to face the Sun, then fly the whole way, slow-fast-slow.
      const toEnd = tmp.d.set(Math.cos(A_START), 0, -Math.sin(A_START));   // Sun → Earth direction
      const end = look.copy(toEnd).multiplyScalar(0.026).addScaledVector(UP, 0.004);
      const b = THREE.MathUtils.clamp((fly.t - TURN * 0.7) / TRAVEL, 0, 1);
      const e = b < 0.5 ? 4 * b * b * b : 1 - Math.pow(-2 * b + 2, 3) / 2;
      want.pos.copy(fly.pos0).lerp(end, e);
      // Look direction: yaw/pitch eased from "at Earth" to "at the Sun", so the turn stays level.
      const dS = look.copy(want.pos).negate().normalize();
      const a = THREE.MathUtils.smoothstep(fly.t, 0, TURN);
      let dy = Math.atan2(dS.x, dS.z) - fly.yaw0;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const yaw = fly.yaw0 + dy * a, pitch = fly.pitch0 + (Math.asin(dS.y) - fly.pitch0) * a;
      want.target.copy(want.pos).add(look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(0.1));
      // The counter: how far from Earth we've come.
      dist.hidden = b <= 0;
      dist.style.opacity = 1;
      dist.innerHTML = `${(e * 149.6).toFixed(1)} million km<small>from Earth</small>`;
    } else if (mode === 'earth') {
      // Close on Earth's day side, from the Sun's direction. The probe is a speck by its edge.
      want.pos.copy(E).addScaledVector(uE, -0.085).addScaledVector(UP, 0.025).addScaledVector(t, 0.03);
      want.target.copy(E).addScaledVector(t, 0.012);
    } else if (mode === 'system') {
      // Way out, and held still, so you can watch Earth (and the probe beside it) move along its orbit.
      const mid = (A_START + A_LAUNCH) / 2, um = tmp.d.set(Math.cos(mid), 0, -Math.sin(mid));
      // From across the Sun, so Earth's path runs along the top of the screen, clear of Jubo.
      want.target.copy(um).multiplyScalar(0.42);
      want.pos.copy(want.target).addScaledVector(um.multiplyScalar(-0.55).addScaledVector(UP, 1).normalize(), 1.9);
    } else if (mode === 'aim') {
      // Back in, above and behind the probe: Earth beside it, the Sun up ahead, the direction of travel
      // running across the screen so pushing against it reads clearly.
      // Wide screens have less vertical room, so the camera sits lower to keep the Sun in frame.
      const tall = camera.aspect < 1;
      want.pos.copy(P).addScaledVector(u, tall ? 0.1 : 0.085).addScaledVector(UP, tall ? 0.105 : 0.055).addScaledVector(t, tall ? -0.02 : -0.035);
      // Aim between the probe, Earth and the Sun so all three stay in frame on any screen shape.
      const c = tmp.d.copy(P).sub(want.pos).normalize().multiplyScalar(0.45);
      c.addScaledVector(look.copy(E).sub(want.pos).normalize(), 0.25);
      c.addScaledVector(look.copy(want.pos).negate().normalize(), 0.3);
      want.target.copy(want.pos).addScaledVector(c.normalize(), 0.1);
    } else if (mode === 'flying') {
      // Pull back to keep both the probe and the Sun in frame; closer as it falls in.
      want.target.copy(P).multiplyScalar(0.5);
      const dist = 0.3 + r * 1.35;
      tmp.d.copy(launchFrame.u).multiplyScalar(0.55).addScaledVector(UP, 1).addScaledVector(launchFrame.t, -0.2).normalize();
      want.pos.copy(want.target).addScaledVector(tmp.d, dist);
    } else if (mode === 'missed' || mode === 'escaped') {
      // Wide, nearly top-down: the whole swing around the Sun is the answer to "what happened?"
      want.target.set(0, 0, 0).lerp(P, 0.25);
      tmp.d.copy(launchFrame.u).multiplyScalar(0.4).addScaledVector(UP, 1).normalize();
      want.pos.copy(want.target).addScaledVector(tmp.d, mode === 'escaped' ? 4.2 : 2.9);
    } else if (mode === 'arrived') {
      // In tight: the probe in front, the Sun filling everything behind it.
      want.target.copy(P).lerp(look.set(0, 0, 0), 0.15);
      want.pos.copy(P).addScaledVector(u, 0.05).addScaledVector(UP, 0.018).addScaledVector(t.copy(launchFrame.t), 0.03);
    }
  }

  // Test hook (dev builds only): where the probe is on screen, and where its velocity arrow points.
  if (import.meta.env.DEV) window.__start = () => {
    const tip = probe.position.clone().addScaledVector(dirOf(s.vx, s.vy), Math.hypot(s.vx, s.vy) * KMS * worldPerKms());
    return { probe: screenOf(probe.position), tip: screenOf(tip), sun: screenOf(new THREE.Vector3()), mode, settled, flown: fly.done, orbited: sysDone, flyT: fly.t };
  };

  return {
    bloom: { strength: 0.6, radius: 0.5, threshold: 1.1, exposure: 1, neutral: true, grade: 0.2 },
    update(dt, time) {
      sun.update(time);
      sun.group.lookAt(camera.position);
      earth.update(dt);
      const days = dt * DAYS_PER_SECOND;
      // Time stands still until you fire, so the target never slides away under your finger.
      if (mode === 'system') {
        // Earth runs along its orbit, leaving a trail, eases to a stop, then the challenge appears.
        sysT += dt;
        const f = Math.min(1, sysT / ORBIT_SECS);
        earthAngle = A_START + (A_LAUNCH - A_START) * (f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2);
        const n = Math.max(2, Math.round(ARC_N * (earthAngle - A_START) / (A_LAUNCH - A_START)));
        for (let i = 0; i < n; i++) { const a = A_START + (earthAngle - A_START) * (i / (n - 1)); arcPos.set([Math.cos(a), 0, -Math.sin(a)], i * 3); }
        arc.geometry.setDrawRange(0, n);
        arc.geometry.attributes.position.needsUpdate = true;
        if (f >= 1 && !sysDone) { sysDone = true; challenge(); }
      } else if (!parked()) earthAngle += days * Math.sqrt(GM);
      if (mode === 'toSun') {
        fly.t += dt;
        if (fly.t > TURN * 0.7 + TRAVEL + 0.3 && !fly.done) {
          fly.done = true;
          ui.say('That’s 150 million kilometres. Even light takes eight minutes to cross it.',
            { text: 'And Earth doesn’t sit still while you look.', on: startOrbit });
        }
      }
      world(earthAt(earthAngle), earth.group.position);
      // Earth is drawn bigger in the wide view so you can follow it; the trail fades once it has stopped.
      const eGoal = mode === 'system' ? 0.075 : 0.035;
      earth.group.scale.setScalar(earth.group.scale.x + (eGoal - earth.group.scale.x) * Math.min(1, dt * 2));
      arc.material.opacity = mode === 'system' ? 0.9 : Math.max(0, arc.material.opacity - dt);
      // Sun: true size for the flight, game size after, never swallowing the camera while it grows.
      const sGoal = mode === 'earth' || mode === 'toSun' ? SUN_TRUE : SUN_GAME;
      sunScale += (sGoal - sunScale) * Math.min(1, dt * 1.5);
      sun.group.scale.setScalar(Math.min(sunScale, camera.position.length() * 0.3));
      earth.setSun(look.copy(earth.group.position).negate());

      if (mode === 'aim') aimT += dt;
      if (parked() || mode === 'system') {
        s = startState();
        world(s, probe.position);
        if (showVelocity && mode === 'aim' && !drag && settled) showArrow(velArrow, s.vx, s.vy);
      } else if (mode !== 'arrived') {
        const radialBefore = s.x * s.vx + s.y * s.vy;
        step(s, days);
        simDays += days;
        world(s, probe.position);
        if (trailN < TRAIL) { probe.position.toArray(trailPos, trailN * 3); trailN++; trail.geometry.setDrawRange(0, trailN); trail.geometry.attributes.position.needsUpdate = true; }
        const r = Math.hypot(s.x, s.y), radial = s.x * s.vx + s.y * s.vy;
        parker.set(1 - THREE.MathUtils.smoothstep(r, 0.15, 0.5), 0);
        if (mode === 'flying') {
          if (r < CORONA) arrived();
          else if (r > 2.4) escaped();
          else if (radialBefore < 0 && radial >= 0 && !passedClosest) {
            passedClosest = true;
            // Near the Sun it moves too fast to check frame by frame, so use the orbit's true closest point.
            if (perihelion(s) > CORONA) setTimeout(() => mode === 'flying' && missed(), 700);
            else arrived();
          } else if (simDays > 500) missed();
        }
      }

      // Shield always faces the Sun, as Parker's does.
      probe.lookAt(0, 0, 0);

      shot();
      const k = !snapped || mode === 'toSun' ? 1 : 1 - Math.exp(-dt * (mode === 'flying' ? 3 : mode === 'system' ? 1.2 : 2));
      snapped = true;
      camera.position.lerp(want.pos, k);
      controls.target.lerp(want.target, k);
      camera.lookAt(controls.target);
      settled = camera.position.distanceTo(want.pos) < 0.03 * camera.position.distanceTo(probe.position);

      // Keep the probe readable: big up close, a small but real spacecraft during the flight.
      const r = rect();
      // Small next to Earth: a speck from orbit, modest up close.
      const goalPx = mode === 'aim' ? Math.min(r.height * 0.15, r.width * 0.2)
        : mode === 'earth' || mode === 'system' || mode === 'toSun' ? 16
        : mode === 'arrived' ? Math.min(r.height * 0.2, r.width * 0.28) : 44;
      probePx += (goalPx - probePx) * Math.min(1, dt * 3);
      probe.scale.setScalar(worldPerPx(probe.position) * probePx / 3.2);

      if ((mode === 'aim' && !drag && settled) || (mode === 'system' && sysDone)) {
        const [hx, hy] = screenOf(probe.position);
        hint.style.left = `${hx}px`; hint.style.top = `${hy}px`;
        hint.hidden = false;
      } else hint.hidden = true;

      puffT += dt;
      puff.material.opacity = Math.max(0, 1 - puffT / 0.7);
      puff.scale.setScalar(worldPerPx(puff.position) * (40 + puffT * 260));
    },
    cleanup() {
      view.removeEventListener('pointerdown', down, true);
      view.removeEventListener('pointermove', move);
      view.removeEventListener('pointerup', up);
      view.removeEventListener('pointercancel', up);
    },
  };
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

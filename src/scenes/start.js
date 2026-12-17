import * as THREE from 'three';
import { stars } from './common.js';
import { buildSunBody } from './sunbody.js';
import { buildGlobe } from './globe.js';
import { GM, KMS, EARTH_SPEED, step, perihelion, pushToEscape } from '../physics/sundive.js';

// The opening is a challenge: get a probe into the Sun. It sounds easy and isn't, because the probe is
// already moving sideways with Earth at ~30 km/s. Units: AU and days. Jubo's lines are placeholders.

const CORONA = 0.0459;            // ~9.9 solar radii, as deep as Parker Solar Probe goes
const DAYS_PER_SECOND = 32;
const ARROW_SCALE = 0.014;        // AU of arrow per km/s
const MAX_PUSH = 40;              // km/s

const CSS = `
.push{position:absolute;transform:translate(14px,-50%);padding:4px 9px;border-radius:8px;background:rgba(10,16,32,.6);border:1px solid rgba(255,176,112,.5);color:#ffd2a8;font:600 14px/1.3 ui-monospace,Menlo,monospace;pointer-events:none;white-space:nowrap}
.hint{position:absolute;pointer-events:none;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:2px solid rgba(111,240,255,.8);animation:hint 1.6s ease-out infinite}
@keyframes hint{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.6);opacity:0}}
@media (prefers-reduced-motion:reduce){.hint{animation:none}}`;

function arrow(color) {
  const a = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, color, 0.05, 0.03);
  a.line.material.linewidth = 2;
  a.visible = false;
  return a;
}
function setArrow(a, from, vx, vy) {
  const len = Math.hypot(vx, vy) * KMS * ARROW_SCALE;
  a.visible = len > 0.01;
  if (!a.visible) return;
  a.position.copy(from);
  a.setDirection(new THREE.Vector3(vx, 0, -vy).normalize());
  a.setLength(len, Math.min(0.06, len * 0.4), Math.min(0.035, len * 0.25));
}

export function buildStart({ scene, ui, camera, controls, renderer }) {
  if (!document.getElementById('start-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'start-css', textContent: CSS }));
  const layer = document.getElementById('labels');
  stars(scene, 3000, 300);
  scene.add(new THREE.AmbientLight(0x404858, 0.4));
  const light = new THREE.PointLight(0xfff1dc, 6, 0, 0);
  scene.add(light);

  // The Sun, drawn as big as its corona out to where Parker flies: that is the target.
  const sun = buildSunBody();
  sun.group.scale.setScalar(CORONA / 1.6);
  scene.add(sun.group);
  const ring = (r, color, opacity) => {
    const pts = [];
    for (let i = 0; i <= 256; i++) { const a = (i / 256) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  };
  scene.add(ring(0.387, 0x8b8f99, 0.25), ring(0.723, 0xd9b77a, 0.3), ring(1, 0x5ea8ff, 0.45));

  const earth = buildGlobe(new THREE.Vector3(-1, 0, 0));
  earth.group.scale.setScalar(0.035);
  scene.add(earth.group);

  const probe = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x9fe8ff, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(0.09);
  probe.add(halo);
  scene.add(probe);
  const TRAIL = 1500, trailPos = new Float32Array(TRAIL * 3);
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.7 }));
  trail.geometry.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trail.frustumCulled = false;
  scene.add(trail);

  const velArrow = arrow(0x6dff9a), pushArrow = arrow(0xffa050), resultArrow = arrow(0xffe36b);
  scene.add(velArrow, pushArrow, resultArrow);
  const pushTag = Object.assign(document.createElement('div'), { className: 'push', hidden: true });
  const hint = Object.assign(document.createElement('div'), { className: 'hint', hidden: true });
  layer.append(pushTag, hint);

  // Top-down view of the inner solar system, slightly tilted.
  camera.position.set(0, 2.5, 1.25);
  controls.target.set(0, 0, 0);
  controls.enabled = false;
  camera.near = 0.01; camera.far = 2000; camera.updateProjectionMatrix();

  const world = (s, out = new THREE.Vector3()) => out.set(s.x, 0, -s.y);
  let earthAngle = 0;
  const earthAt = (a) => ({ x: Math.cos(a), y: Math.sin(a), vx: -Math.sin(a) * EARTH_SPEED, vy: Math.cos(a) * EARTH_SPEED });

  let mode = 'wait', attempts = 0, showVelocity = false, s = null, simDays = 0, trailN = 0, passedClosest = false, lastPush = 0;
  let drag = null;

  function reset() {
    mode = 'aim';
    s = earthAt(earthAngle);
    trailN = 0;
    trail.geometry.setDrawRange(0, 0);
    passedClosest = false;
    pushArrow.visible = resultArrow.visible = false;
    hint.hidden = false;
  }

  function launch(pvx, pvy) {
    s.vx += pvx; s.vy += pvy;
    lastPush = Math.hypot(pvx, pvy) * KMS;
    if (import.meta.env.DEV) console.log('launch', lastPush.toFixed(1), 'km/s, perihelion', perihelion(s).toFixed(3), 'AU');
    mode = 'flying';
    simDays = 0;
    attempts++;
    hint.hidden = true;
    velArrow.visible = pushArrow.visible = resultArrow.visible = false;
    ui.guide.hide();
  }

  function missed() {
    mode = 'done';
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
    mode = 'done';
    ui.say({ text: `That push threw it right out of the solar system. Took only ${lastPush.toFixed(0)} km/s, too.`, choices: [{ label: 'Try again', pick: reset }] });
  }

  function arrived() {
    mode = 'done';
    const escape = pushToEscape();
    ui.say('You made it. That’s as deep into the Sun’s atmosphere as any spacecraft has ever gone.',
      `Your push: ${lastPush.toFixed(0)} km/s. Leaving the solar system for good would take only about ${escape.toFixed(0)}.`,
      { text: 'No rocket can carry that much fuel. So how did a real spacecraft get there?', choices: [
        { label: 'Find out', pick: () => ui.go('sun') },
        { label: 'Play again', pick: reset },
      ] });
  }

  // --- Dragging from the probe sets the push. ---
  const canvas = renderer.domElement, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), v3 = new THREE.Vector3();
  const toWorld = (e) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  };
  const screenOf = (p) => { v3.copy(p).project(camera); const r = canvas.getBoundingClientRect(); return [(v3.x + 1) / 2 * r.width, (1 - v3.y) / 2 * r.height]; };
  const pushFrom = (p) => {
    let dx = p.x - probe.position.x, dy = -(p.z - probe.position.z);
    const km = Math.hypot(dx, dy) / ARROW_SCALE;
    if (km > MAX_PUSH) { dx *= MAX_PUSH / km; dy *= MAX_PUSH / km; }
    return [dx / ARROW_SCALE / KMS, dy / ARROW_SCALE / KMS];
  };
  function down(e) {
    if (mode !== 'aim') return;
    const [sx, sy] = screenOf(probe.position), r = canvas.getBoundingClientRect();
    if (Math.hypot(e.clientX - r.left - sx, e.clientY - r.top - sy) > 44) return;
    drag = { id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    e.stopPropagation();
  }
  function move(e) {
    if (!drag) return;
    const p = toWorld(e);
    if (!p) return;
    const [pvx, pvy] = pushFrom(p);
    setArrow(pushArrow, probe.position, pvx, pvy);
    if (showVelocity) setArrow(resultArrow, probe.position, s.vx + pvx, s.vy + pvy);
    pushTag.hidden = false;
    const r = canvas.getBoundingClientRect();
    pushTag.style.left = `${e.clientX - r.left}px`;
    pushTag.style.top = `${e.clientY - r.top}px`;
    pushTag.textContent = `${(Math.hypot(pvx, pvy) * KMS).toFixed(1)} km/s`;
    drag.push = [pvx, pvy];
  }
  function up() {
    if (!drag) return;
    const push = drag.push;
    drag = null;
    pushTag.hidden = true;
    if (push && Math.hypot(...push) * KMS > 0.5) launch(...push);
    else { pushArrow.visible = resultArrow.visible = false; }
  }
  canvas.addEventListener('pointerdown', down, true);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  ui.say('Hi, I’m Jubo.',
    { text: 'See the little probe next to Earth? Your job: get it into the Sun.', choices: [{ label: 'Easy', pick: () => {
      reset();
      ui.say('Drag from the probe in the direction you want to push it. The longer the drag, the harder the push. Let go to fire.');
    } }] });

  const pos = new THREE.Vector3();
  // Test hook (dev builds only): where the probe is on screen, and where its velocity arrow points.
  if (import.meta.env.DEV) window.__start = () => {
    const tip = probe.position.clone().add(new THREE.Vector3(s.vx, 0, -s.vy).multiplyScalar(KMS * ARROW_SCALE));
    return { probe: screenOf(probe.position), tip: screenOf(tip), mode };
  };
  return {
    bloom: { strength: 0.7, radius: 0.5, threshold: 1.0, exposure: 1, neutral: true, grade: 0.2 },
    update(dt, time) {
      sun.update(time);
      sun.group.lookAt(camera.position);
      earth.update(dt);
      const days = dt * DAYS_PER_SECOND;
      // Time stands still while you aim, so the target doesn't slide away under your finger.
      if (mode !== 'aim') earthAngle += (mode === 'wait' ? days * 0.15 : days) * Math.sqrt(GM);
      const e = earthAt(earthAngle);
      earth.group.position.copy(world(e, pos));

      if (mode === 'aim' || mode === 'wait') {
        s = mode === 'aim' ? earthAt(earthAngle + 0.05) : s;
        probe.visible = mode === 'aim';
        if (s) {
          world(s, probe.position);
          const [hx, hy] = screenOf(probe.position);
          hint.style.left = `${hx}px`; hint.style.top = `${hy}px`;
          if (showVelocity && !drag) setArrow(velArrow, probe.position, s.vx, s.vy);
        }
      } else if (mode === 'flying' || mode === 'done') {
        const radialBefore = s.x * s.vx + s.y * s.vy;
        step(s, days);
        simDays += days;
        world(s, probe.position);
        if (trailN < TRAIL) { probe.position.toArray(trailPos, trailN * 3); trailN++; trail.geometry.setDrawRange(0, trailN); trail.geometry.attributes.position.needsUpdate = true; }
        const r = Math.hypot(s.x, s.y), radial = s.x * s.vx + s.y * s.vy;
        if (mode === 'flying') {
          if (r < CORONA) { arrived(); s.vx = s.vy = 0; s.x = s.y = 0; probe.visible = false; }
          else if (r > 2.4) escaped();
          else if (radialBefore < 0 && radial >= 0 && !passedClosest) {
            passedClosest = true;
            // Check the whole orbit, not just this frame: did it reach the corona?
            // Near the Sun it moves too fast to check frame by frame, so use the orbit's true closest point.
            if (perihelion(s) > CORONA) setTimeout(() => mode === 'flying' && missed(), 900);
            else { arrived(); s.vx = s.vy = 0; s.x = s.y = 0; probe.visible = false; }
          } else if (simDays > 500) missed();
        }
      }
    },
    cleanup() {
      canvas.removeEventListener('pointerdown', down, true);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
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

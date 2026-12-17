import * as THREE from 'three';
import { fate, schwarzschildKm } from '../physics/remnants.js';
import { stars, anchor, NOISE } from './common.js';

const glow = (color, r) => new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.MeshBasicMaterial({ color }));

function cloud(count, color, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
}

// Bends light around a Schwarzschild black hole. Units: horizon radius = 1.
export const BLACK_HOLE = {
  uniforms: { eye: { value: new THREE.Vector3() }, inv: { value: new THREE.Matrix4() }, time: { value: 0 } },
  vertexShader: 'varying vec2 uv2; void main(){ uv2 = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: NOISE + /* glsl */`
    uniform vec3 eye; uniform mat4 inv; uniform float time; varying vec2 uv2;
    void main(){
      vec4 far = inv * vec4(uv2, 1., 1.);
      vec3 pos = eye, dir = normalize(far.xyz / far.w - eye);
      vec3 h = cross(pos, dir); float h2 = dot(h, h);
      vec3 col = vec3(0.); float alpha = 0.; bool fell = false;
      for (int i = 0; i < 300; i++) {
        float r = length(pos);
        if (r < 1.) { fell = true; break; }
        if (r > 60.) break;
        float step = clamp(r * .06, .03, 2.);
        dir += -1.5 * h2 * pos / pow(r, 5.) * step;
        vec3 next = pos + dir * step;
        if (pos.y * next.y < 0.) {
          vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
          float d = length(hit.xz);
          if (d > 3. && d < 9.) {
            float a = atan(hit.z, hit.x) - time * 4. / pow(d, 1.5);
            float n = fbm(vec3(cos(a) * d, sin(a) * d, d * 2.));
            float f = smoothstep(9., 4., d) * smoothstep(3., 3.4, d);
            col += (1. - alpha) * mix(vec3(1.,.35,.05), vec3(1.,.95,.8), smoothstep(6.,3.,d)) * (.4 + n * 1.4) * f;
            alpha += (1. - alpha) * f * .85;
          }
        }
        pos = next;
      }
      if (!fell) {
        vec3 d = normalize(dir);
        col += (1. - alpha) * vec3(step(.985, noise(d * 90.))) * .8;
      }
      gl_FragColor = vec4(col, 1.);
    }`,
};

export function buildDying({ scene, ui, label, camera }) {
  const sky = new THREE.Group();
  scene.add(sky);
  stars(sky);
  const group = new THREE.Group();
  scene.add(group);
  let tick = () => {};
  const tags = ['Proton', 'Electron'].map((t, i) => { const a = anchor(scene, i ? 0.5 : 0, i ? 0.35 : -0.35, 0); label(t, a); return a; });

  function reset(distance = 4) {
    group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    group.clear();
    sky.visible = true;
    tags.forEach((t) => { t.visible = false; });
    camera.position.set(0, distance * 0.25, distance);
    tick = () => {};
  }

  function whiteDwarf() {
    reset();
    group.add(glow(0xdfe9ff, 0.7));
    ui.show('White dwarf', 'About the size of Earth with around 60% of the Sun’s mass. No fusion, just leftover heat.',
      'What holds it up: no two electrons can occupy the same quantum state (the Pauli exclusion principle). Squeeze them and they are forced into faster and faster states, which pushes back. This is electron degeneracy pressure, not electric repulsion.',
      'Limit: about 1.4 Suns (the Chandrasekhar limit).');
  }

  // Schematic: electrons are captured by protons, leaving neutrons.
  function capture() {
    reset(3.4);
    sky.visible = false;
    const nuclei = [], electrons = [];
    for (let i = 0; i < 40; i++) {
      const home = new THREE.Vector3((i % 8) - 3.5, Math.floor(i / 8) - 2, 0).multiplyScalar(0.36);
      const p = glow(0xff6b5e, 0.075), e = glow(0x5eb8ff, 0.03);
      p.position.copy(home);
      group.add(p, e);
      nuclei.push(p);
      electrons.push({ e, home, phase: i * 2.4 });
    }
    let squeeze = 0;
    ui.slider('Squeeze the core', 0, 100, 1, 0, (v) => { squeeze = v / 100; return v < 70 ? 'electrons resisting' : 'electron capture'; });
    ui.show('Electron capture', 'Once the core passes about 1.4 solar masses, electron pressure loses. It becomes energetically cheaper for an electron to merge with a proton: p + e⁻ → n + neutrino.',
      'The neutrinos escape and carry off energy, which speeds the collapse. In a fraction of a second an Earth-sized core shrinks to about 20 km across.',
      'Red: proton. Blue: electron. Grey: neutron. Not to scale.');
    tick = (dt, time) => {
      const done = Math.max(0, (squeeze - 0.7) / 0.3);
      nuclei.forEach((p, i) => {
        p.position.copy(electrons[i].home).multiplyScalar(1 - 0.45 * squeeze);
        p.material.color.setHex((i * 17) % 40 < done * 40 ? 0xaab0bd : 0xff6b5e);
      });
      electrons.forEach(({ e, phase }, i) => {
        const orbit = 0.15 * (1 - squeeze);
        const speed = 2 + 10 * squeeze;
        e.visible = !((i * 17) % 40 < done * 40);
        e.position.copy(nuclei[i].position).add(new THREE.Vector3(Math.cos(time * speed + phase) * orbit, Math.sin(time * speed + phase) * orbit, 0.02));
      });
    };
  }

  function neutronStar() {
    reset();
    const tilt = new THREE.Group(), spin = new THREE.Group(), star = glow(0x9fc4ff, 0.45);
    tilt.rotation.z = 0.3;
    for (const s of [1, -1]) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x66aaff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = 1.5 * s;
      beam.rotation.z = s > 0 ? Math.PI : 0;
      const axis = new THREE.Group();
      axis.rotation.z = 0.6;
      axis.add(beam);
      spin.add(axis);
    }
    spin.add(star);
    tilt.add(spin);
    group.add(tilt);
    ui.show('Neutron star', 'More than the Sun’s mass in a ball about 20 km across. A teaspoon would weigh around a billion tonnes.',
      'Held up by neutron degeneracy pressure and the strong force pushing back at short range.',
      'If its magnetic axis is tilted, the beams sweep like a lighthouse: a pulsar. The spin is slowed down here.',
      'Open question: what is in the very centre? Neutrons, or something stranger such as free quarks?');
    tick = (dt) => { spin.rotation.y += dt * 2.5; };
  }

  function supernova() {
    reset(7);
    const N = 5000, dirs = [], points = cloud(N, 0xffa04a, 0.05), core = glow(0xffd9a0, 1);
    for (let i = 0; i < N; i++) dirs.push(new THREE.Vector3().randomDirection().multiplyScalar(0.7 + Math.random() * 0.5 + 0.25 * Math.sin(i)));
    group.add(core, points);
    let t = 0;
    ui.button('Explode again', () => { t = 0; });
    ui.show('Core-collapse supernova', 'The collapsing core stops abruptly at nuclear density. Infalling gas bounces off it, a shock forms, and neutrinos re-energise the shock enough to blow the star apart.',
      'We know neutrinos are involved: detectors caught about two dozen from supernova 1987A.',
      'Open question: exactly how the stalled shock revives, and which stars fail to explode.');
    tick = (dt) => {
      t += dt;
      const collapse = Math.max(0.08, 1 - t * 0.9), blast = Math.max(0, t - 1);
      core.scale.setScalar(t < 1.02 ? collapse : 0.1);
      const pos = points.geometry.attributes.position;
      dirs.forEach((d, i) => {
        const r = blast > 0 ? 0.1 + Math.log1p(blast * 1.6) * 1.6 * d.length() : collapse;
        const k = r / d.length();
        pos.setXYZ(i, d.x * k, d.y * k, d.z * k);
      });
      pos.needsUpdate = true;
      points.material.opacity = Math.max(0.15, 1 - blast / 8);
    };
  }

  function blackHole() {
    reset();
    sky.visible = false;
    camera.position.set(0, 3, 16);
    const material = new THREE.ShaderMaterial({ ...BLACK_HOLE, uniforms: THREE.UniformsUtils.clone(BLACK_HOLE.uniforms), depthWrite: false, depthTest: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    group.add(quad);
    ui.show('Black hole', 'Past the maximum neutron star mass, somewhere around 2 to 2.5 Suns, nothing known can hold the core up.',
      `The point of no return is the event horizon. Its radius is about 3 km per solar mass, so ${schwarzschildKm(10).toFixed(0)} km for a 10-Sun black hole.`,
      'Drag to orbit. The arc over the top is the far side of the disc, its light bent around the hole. Doppler brightening is left out.',
      'Open question: what happens at the centre, where general relativity stops making sense.');
    tick = (dt, time) => {
      camera.updateMatrixWorld();
      if (camera.position.length() < 5) camera.position.setLength(5);
      material.uniforms.eye.value.copy(camera.position);
      material.uniforms.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      material.uniforms.time.value = time;
    };
  }

  function choose(mass) {
    const f = fate(mass);
    ui.show(`${mass} Suns: ${f.kind}`, f.note);
    return `${mass} Suns → ${f.kind}`;
  }

  const modes = [['Which star?', () => { reset(); const star = glow(0xffffff, 1); group.add(star);
      ui.slider('Birth mass', 0.5, 40, 0.5, 1, (m) => {
        star.scale.setScalar(0.25 + Math.sqrt(m) * 0.2);
        star.material.color.setHex(m < 0.8 ? 0xff7a4a : m < 1.5 ? 0xffd27a : m < 3 ? 0xf4f4ff : 0x9db8ff);
        return choose(m);
      }); }],
    ['White dwarf', whiteDwarf], ['Collapse', capture], ['Supernova', supernova], ['Neutron star', neutronStar], ['Black hole', blackHole]];

  // Rebuild the button row each time so scene-specific sliders don't pile up.
  function select(index) {
    ui.controlsBox.replaceChildren();
    modes.forEach(([name], i) => { const b = ui.button(name, () => select(i)); b.ariaPressed = String(i === index); });
    modes[index][1]();
  }
  select(0);

  return { update(dt, time) { tick(dt, time); } };
}

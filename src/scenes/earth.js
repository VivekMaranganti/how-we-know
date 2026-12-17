import * as THREE from 'three';
import { stars } from './common.js';
import { buildGround, heightAt, FOG } from './ground.js';
import { buildJubo } from './jubo3d.js';

// Lit surface: day map, city lights on the night side, shiny oceans and a blue rim.
const surfaceMaterial = (maps) => new THREE.ShaderMaterial({
  uniforms: { day: { value: maps.day }, night: { value: maps.night }, spec: { value: maps.spec }, sun: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vN, vV;
    void main(){
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.);
      vN = normalize(mat3(modelMatrix) * normal);
      vV = normalize(cameraPosition - wp.xyz);
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D day, night, spec; uniform vec3 sun;
    varying vec2 vUv; varying vec3 vN, vV;
    void main(){
      vec3 n = normalize(vN), v = normalize(vV);
      float d = dot(n, sun), lit = smoothstep(-.12, .25, d);
      vec3 base = texture2D(day, vUv).rgb;
      vec3 col = base * (max(d, 0.) * 1.15 + .01);
      col += texture2D(night, vUv).rgb * vec3(1., .72, .4) * (1. - lit) * 1.6;
      col += texture2D(spec, vUv).r * pow(max(dot(n, normalize(sun + v)), 0.), 300.) * .35 * lit;
      col += vec3(.2, .45, 1.) * pow(1. - max(dot(n, v), 0.), 3.) * .8 * smoothstep(-.2, .6, d);
      gl_FragColor = vec4(col, 1.);
    }`,
});

const cloudMaterial = (map) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { map: { value: map }, sun: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vN;
    void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: /* glsl */`
    uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vN;
    void main(){
      float a = texture2D(map, vUv).r, d = dot(normalize(vN), sun);
      gl_FragColor = vec4(vec3(1.) * (max(d, 0.) * 1.3 + .02), a * .9);
    }`,
});

const haloMaterial = () => new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { sun: { value: new THREE.Vector3() } },
  vertexShader: 'varying vec3 vN, vW; void main(){ vN = normalize(normalMatrix * normal); vW = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: /* glsl */`
    uniform vec3 sun; varying vec3 vN, vW;
    void main(){
      float i = pow(max(.58 + dot(vN, vec3(0., 0., 1.)), 0.), 6.);
      gl_FragColor = vec4(vec3(.3, .6, 1.) * i * 1.1 * smoothstep(-.5, .5, dot(vW, sun)), 1.);
    }`,
});

export function buildEarth({ scene, ui, camera, controls }) {
  const space = new THREE.Group();
  scene.add(space);
  stars(space, 2500, 300);
  const loader = new THREE.TextureLoader();
  const tex = (name, srgb = true) => {
    const t = loader.load(`./textures/${name}`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const maps = { day: tex('earth_day.jpg'), night: tex('earth_night.jpg'), spec: tex('earth_specular.jpg', false), clouds: tex('earth_clouds.jpg', false) };

  const earth = new THREE.Group();
  space.add(earth);
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), surfaceMaterial(maps));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 96), cloudMaterial(maps.clouds));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), haloMaterial());
  earth.add(surface, clouds, halo);

  const sun = new THREE.Vector3(-0.85, 0.3, 0.45).normalize();
  for (const m of [surface, clouds, halo]) m.material.uniforms.sun.value.copy(sun);

  // Cape Canaveral, where the next part of the story starts. Direction on the unrotated sphere
  // (three.js sphere UVs: longitude -180° at u = 0).
  const cape = (() => {
    const lat = THREE.MathUtils.degToRad(28.5), phi = THREE.MathUtils.degToRad(-80.6 + 180);
    return new THREE.Vector3(-Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat));
  })();
  const azimuth = (v) => Math.atan2(v.x, v.z);

  // --- Opening: standing in a field, then flying up to see the whole planet. ---
  const groundSun = new THREE.Vector3(0.45, 0.8, -0.55).normalize();
  const ground = buildGround(groundSun);
  scene.add(ground.group);
  // Jubo stands in the field with you, a few metres ahead and to the left.
  const jubo = buildJubo();
  const juboHome = new THREE.Vector3(-1.7, heightAt(-1.7, -5.5) + 1.05, -5.5);
  jubo.root.position.copy(juboHome);
  scene.add(jubo.root);
  jubo.shadow.position.set(juboHome.x, heightAt(juboHome.x, juboHome.z) + 0.03, juboHome.z);
  ground.group.add(jubo.shadow);
  const juboOffset = new THREE.Vector3(-1.5, -0.6, -5); // in camera space, during the flight up
  const tmpV = new THREE.Vector3();
  const fade = Object.assign(document.createElement('div'), { style: 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none' });
  document.getElementById('labels').append(fade);

  const bloom = { strength: 0, radius: 0.5, threshold: 1, exposure: 1, neutral: true, grade: 0.3 };
  const eye = new THREE.Vector3(0, heightAt(0, 0) + 1.7, 0);
  const spaceView = new THREE.Vector3(1.7, 1.1, 2.9);
  let stage = 'ground', flight = 0, tour = 0, spunUp = false, spinBase = 0;
  const endDir = new THREE.Vector3(), startDir = new THREE.Vector3();
  const look = (pitch) => controls.target.copy(camera.position).add(new THREE.Vector3(0, Math.sin(pitch) * 0.1, -Math.cos(pitch) * 0.1));
  const setLens = (near, far) => { camera.near = near; camera.far = far; camera.updateProjectionMatrix(); };

  function toGround() {
    stage = 'ground';
    jubo.root.visible = true;
    jubo.root.position.copy(juboHome);
    space.visible = false;
    ground.group.visible = true;
    setLens(0.05, 40000);
    camera.position.copy(eye);
    look(0.05);
    // Dragging looks around instead of orbiting.
    Object.assign(controls, { enableZoom: false, enablePan: false, rotateSpeed: -0.35, minPolarAngle: 1.2, maxPolarAngle: 2.05 });
    Object.assign(bloom, { strength: 0, radius: 0.5, threshold: 1, exposure: 1, neutral: true, grade: 0.3 });
    scene.fog = new THREE.FogExp2(FOG, 0.0002);
    skip.hidden = false;
  }

  function arrive() {
    jubo.root.visible = false;
    ui.guide.unplace();
    ground.group.visible = false;
    scene.fog = null;
    space.visible = true;
    setLens(0.01, 2000);
    controls.target.set(0, 0, 0);
    Object.assign(controls, { enabled: true, enableZoom: true, enablePan: true, rotateSpeed: 1, minPolarAngle: 0, maxPolarAngle: Math.PI });
    Object.assign(bloom, { strength: 0.5, radius: 0.35, threshold: 0.8, exposure: 1, neutral: false, grade: 0.35 });
    skip.hidden = true;
    const facing = azimuth(sun.clone().multiplyScalar(1.6).add(spaceView.clone().normalize()));
    surface.rotation.y = clouds.rotation.y = facing - azimuth(cape);
  }

  function fly() {
    if (stage !== 'ground') return;
    stage = 'flying';
    flight = 0;
    controls.enabled = false;
    ui.say('Hold on!');
  }

  const skip = ui.button('Skip to space', () => { fly(); flight = 3.6; }, 'intro');

  const ask = (reply) => {
    ui.say(reply,
      'Here’s the wild part: the deepest hole anyone has ever dug goes about 12 km down. That’s not even 1% of the way to the centre.',
      { text: 'So how could we possibly know what’s down there? Let’s get some altitude and look at the whole thing.', choices: [{ label: 'Take me up ↑', pick: fly }] });
  };

  toGround();
  ui.say('Hey, I’m Jubo. Welcome to the ground floor.',
    'Look around. Grass, dirt, sky, the Sun getting low. Pretty normal, right?',
    'The ground feels completely still. It isn’t. You’re spinning along with the planet at up to 1,670 km/h, faster than a jet airliner.',
    'And it looks flat as far as you can see. It isn’t that either. It curves away, just too gently to notice from down here.',
    { text: 'Okay, a question. If you started digging right here and never stopped, what do you think you’d hit?', choices: [
      { label: 'Rock all the way down', pick: () => ask('Good guess, and partly right! It’s rock for thousands of kilometres. Keep going, though, and you hit something much stranger.') },
      { label: 'Lava', pick: () => ask('That’s what most people guess! There’s molten rock in a few places near the surface, but most of the deep Earth is actually solid. The surprise is further down.') },
      { label: 'No idea', pick: () => ask('Honest answer. Nobody really knew for a long time either.') },
    ] });

  return {
    bloom,
    update(dt, time) {
      ground.update(time);
      if (stage === 'flying') {
        flight += dt;
        if (flight < 3.6) {
          const k = flight / 3.6, e = k * k * (3 - 2 * k);
          camera.position.set(0, heightAt(0, 0) + 1.7 * (3000 / 1.7) ** e, 0);
          look(0.05 - 1.25 * e);
          fade.style.opacity = Math.max(0, (k - 0.7) / 0.3);
        } else {
          if (space.visible === false) arrive();
          const k = Math.min(1, (flight - 3.6) / 2.6), e = 1 - (1 - k) ** 3;
          camera.position.copy(spaceView).setLength(1.22 + (spaceView.length() - 1.22) * e);
          fade.style.opacity = Math.max(0, 1 - k * 2.5);
          if (k >= 1) {
            stage = 'tour';
            tour = 0;
            spinBase = surface.rotation.y;
            controls.enabled = false;
            ui.say('There it is. Home.');
          }
        }
      }
      // Zoom out, turn the planet exactly once (one day), then zoom in toward Florida.
      if (stage === 'tour') {
        tour += dt;
        const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
        const start = spaceView.length(), far = 9, near = 2.05;
        surface.rotation.y = clouds.rotation.y = spinBase + Math.PI * 2 * ease((tour - 2.5) / 3.5);
        if (tour < 6.2) {
          camera.position.copy(spaceView).setLength(start + (far - start) * ease(tour / 2.5));
        } else {
          const k = ease((tour - 6.2) / 3.2);
          startDir.copy(spaceView).normalize();
          endDir.copy(cape).applyAxisAngle(new THREE.Vector3(0, 1, 0), surface.rotation.y);
          camera.position.copy(startDir.lerp(endDir, k).normalize()).multiplyScalar(far + (near - far) * k);
        }
        if (tour > 2.4 && !spunUp) { spunUp = true; ui.say('Watch this.'); }
        if (tour >= 9.6) {
          stage = 'globe';
          controls.enabled = true;
          ui.say('That was one full turn: one day.', 'See that coast? That’s Florida. There’s a launch pad down there.');
        }
      } else {
        surface.rotation.y += dt * 0.004;
        clouds.rotation.y += dt * 0.006;
      }
      if (jubo.root.visible) {
        camera.updateMatrixWorld();
        if (stage === 'flying') jubo.root.position.copy(juboOffset).applyMatrix4(camera.matrixWorld);
        jubo.setTalking(ui.guide.talking);
        jubo.update(time, camera.position);
        jubo.root.updateMatrixWorld();
        // Pin the speech bubble just right of Jubo's head.
        tmpV.set(0.45, 0.85, 0).applyMatrix4(jubo.root.matrixWorld).project(camera);
        const view = document.getElementById('view');
        if (tmpV.z < 1) ui.guide.place((tmpV.x + 1) / 2 * view.clientWidth, (1 - tmpV.y) / 2 * view.clientHeight);
      }
    },
    pick(ray) {
      if (jubo.root.visible && ray.intersectObjects(jubo.meshes).length) ui.guide.advance();
    },
  };
}

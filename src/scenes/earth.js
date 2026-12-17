import * as THREE from 'three';
import { stars, anchor, NOISE } from './common.js';
import { buildGround, heightAt, FOG } from './ground.js';
import { buildJubo } from './jubo3d.js';

// Radii as a fraction of Earth's radius (PREM boundaries). The crust is drawn thicker than it is.
const IC = 1221 / 6371, OC = 3480 / 6371, LM = 1 - 660 / 6371, CR = 0.985;

const LAYERS = [
  { name: 'Crust', to: 1, jubo: 'The crust! If Earth were an apple, this would be thinner than the skin.',  text: 'Solid rock, 5 to 70 km thick: thin under oceans, thick under mountains. Drawn thicker here than it really is.' },
  { name: 'Upper mantle', to: CR, jubo: 'Solid rock that still flows, just really, really slowly. The plates we live on slide around on top of it.',  text: 'Rock down to 660 km. Hot enough to flow very slowly, about as fast as your fingernails grow. The tectonic plates ride on top of it.' },
  { name: 'Lower mantle', to: LM, jubo: 'See the glowing streaks? Those are hot plumes rising off the core over millions of years.',  text: 'Solid rock down to 2,891 km, squeezed into denser minerals. It still churns over millions of years: hot plumes rise, cold slabs of old seafloor sink.' },
  { name: 'Outer core', to: OC, jubo: 'An ocean of liquid metal, swirling around. It’s the reason compasses point north!',  text: 'Liquid iron and nickel, 2,891 to 5,150 km down, around 4,000 to 5,000 °C. It swirls, and that moving metal generates Earth’s magnetic field.' },
  { name: 'Inner core', to: IC, jubo: 'Hotter than the surface of the Sun, but still solid. The pressure down here is that extreme.',  text: 'A solid iron ball 2,440 km across, roughly as hot as the surface of the Sun. It stays solid only because the pressure is so enormous.' },
];
const layerAt = (r) => LAYERS.findLast((l) => r <= l.to + 1e-6) ?? LAYERS[0];

// Lit surface: day map, city lights on the night side, shiny oceans and a blue rim.
const surfaceMaterial = (maps, planes) => new THREE.ShaderMaterial({
  clipping: true, clippingPlanes: planes,
  uniforms: { day: { value: maps.day }, night: { value: maps.night }, spec: { value: maps.spec }, sun: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */`
    #include <clipping_planes_pars_vertex>
    varying vec2 vUv; varying vec3 vN, vV;
    void main(){
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.);
      vN = normalize(mat3(modelMatrix) * normal);
      vV = normalize(cameraPosition - wp.xyz);
      vec4 mvPosition = viewMatrix * wp;
      #include <clipping_planes_vertex>
      gl_Position = projectionMatrix * mvPosition;
    }`,
  fragmentShader: /* glsl */`
    #include <clipping_planes_pars_fragment>
    uniform sampler2D day, night, spec; uniform vec3 sun;
    varying vec2 vUv; varying vec3 vN, vV;
    void main(){
      #include <clipping_planes_fragment>
      vec3 n = normalize(vN), v = normalize(vV);
      float d = dot(n, sun), lit = smoothstep(-.12, .25, d);
      vec3 base = texture2D(day, vUv).rgb;
      vec3 col = base * (max(d, 0.) * 1.15 + .01);
      col += texture2D(night, vUv).rgb * vec3(1., .72, .4) * (1. - lit) * 1.6;
      col += texture2D(spec, vUv).r * pow(max(dot(n, normalize(sun + v)), 0.), 70.) * .3 * lit;
      col += vec3(.2, .45, 1.) * pow(1. - max(dot(n, v), 0.), 3.) * .8 * smoothstep(-.2, .6, d);
      gl_FragColor = vec4(col, 1.);
    }`,
});

const cloudMaterial = (map, planes) => new THREE.ShaderMaterial({
  clipping: true, clippingPlanes: planes, transparent: true, depthWrite: false,
  uniforms: { map: { value: map }, sun: { value: new THREE.Vector3() } },
  vertexShader: /* glsl */`
    #include <clipping_planes_pars_vertex>
    varying vec2 vUv; varying vec3 vN;
    void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
      #include <clipping_planes_vertex>
      gl_Position = projectionMatrix * mvPosition; }`,
  fragmentShader: /* glsl */`
    #include <clipping_planes_pars_fragment>
    uniform sampler2D map; uniform vec3 sun; varying vec2 vUv; varying vec3 vN;
    void main(){
      #include <clipping_planes_fragment>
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

// The two cut faces: rock, churning mantle, swirling liquid metal and a glowing inner core.
const interiorMaterial = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: { time: { value: 0 }, blobs: { value: 0 } },
  vertexShader: 'varying vec3 p; void main(){ p = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }',
  fragmentShader: NOISE + /* glsl */`
    uniform float time, blobs; varying vec3 p;
    const float IC = ${IC.toFixed(4)}, OC = ${OC.toFixed(4)}, LM = ${LM.toFixed(4)}, CR = ${CR.toFixed(4)};
    float edge(float r, float b){ return 1. - smoothstep(0., .005, abs(r - b)); }
    // Large low-velocity provinces: domes on the core-mantle boundary.
    float dome(vec3 q, vec3 dir, float width){
      float a = acos(clamp(dot(normalize(q), dir), -1., 1.));
      float h = .17 * (1. - pow(a / width, 2.)) + .02 * (fbm(q * 9.) - .5);
      return step(OC, length(q)) * step(length(q) - OC, h);
    }
    void main(){
      float r = length(p);
      vec3 c;
      if (r < IC) {
        float n = smoothstep(.3, .75, fbm(p * 26. + time * .02));
        c = mix(vec3(.85, .55, .2), vec3(1.25, .95, .55), n) * (1.05 - r / IC * .2);
      } else if (r < OC) {
        vec3 w = p * 4.; w += vec3(fbm(w + time * .1), fbm(w + 3.1 - time * .08), fbm(w + 7.3)) * 2.2;
        float n = smoothstep(.25, .8, fbm(w * 1.6 + time * .03)), t = (r - IC) / (OC - IC);
        c = mix(vec3(.95, .42, .08), vec3(.5, .12, .02), t) * (.35 + 1.1 * n);
      } else if (r < LM) {
        float t = (r - OC) / (LM - OC);
        // Plumes: noise stretched along the radius, so features rise and sink.
        vec3 dir = normalize(p);
        float n = fbm(dir * 6. + (r * 1.6 - time * .02) + fbm(dir * 3. + r * 2.) * .8);
        float heat = clamp((1. - t) * .9 + (n - .5) * 1.4, 0., 1.);
        c = mix(vec3(.06, .012, .006), vec3(.42, .08, .015), heat * heat);
        float lv = max(dome(p, normalize(vec3(1., -.45, 0.)), .5), dome(p, normalize(vec3(0., .35, 1.)), .45));
        c = mix(c, vec3(.22, .06, .38) * (.6 + .8 * n), lv * blobs * .9);
      } else if (r < CR) {
        float t = (r - LM) / (CR - LM);
        c = mix(vec3(.09, .022, .01), vec3(.05, .018, .01), t) * (.7 + .6 * fbm(p * 16.));
      } else {
        c = mix(vec3(.05, .045, .04), vec3(.13, .11, .09), fbm(p * 60.));
      }
      c += vec3(1., .7, .4) * .15 * (edge(r, IC) + edge(r, OC) + edge(r, LM) * .6 + edge(r, CR) * .5);
      gl_FragColor = vec4(c * (.75 + .25 * smoothstep(1., .9, r)), 1.);
    }`,
});

export function buildEarth({ scene, ui, label, camera, controls }) {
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

  // A wedge opens between azimuth 0 (+x) and `angle` (toward +z). Clipping removes the region inside both planes.
  const planeA = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const planeB = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const planes = [planeA, planeB];

  const earth = new THREE.Group();
  space.add(earth);
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), surfaceMaterial(maps, planes));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 96), cloudMaterial(maps.clouds, planes));
  for (const m of [surface.material, clouds.material]) m.clipIntersection = true;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), haloMaterial());
  earth.add(surface, clouds, halo);

  const inside = interiorMaterial();
  const half = new THREE.CircleGeometry(1, 192, -Math.PI / 2, Math.PI);
  const faceA = new THREE.Mesh(half, inside), faceB = new THREE.Mesh(half, inside);
  earth.add(faceA, faceB);

  const sun = new THREE.Vector3(-0.85, 0.3, 0.45).normalize();
  for (const m of [surface, clouds, halo]) m.material.uniforms.sun.value.copy(sun);

  const tags = new THREE.Group();
  earth.add(tags);
  const mid = (a, b) => (a + b) / 2;
  const tag = (text, r, a) => label(text, anchor(tags, r * Math.cos(a), r * Math.sin(a), 0.01));
  tag('Inner core', IC * 0.55, -1.25);
  tag('Outer core', mid(IC, OC), 1.05);
  tag('Lower mantle', mid(OC, LM) + 0.03, -0.35);
  tag('Upper mantle', 0.945, 0.95);
  tag('Crust', 1.06, 1.25);

  let angle = 0, target = 0, blobTarget = 0;
  const setWedge = (a) => {
    planeB.normal.set(-Math.sin(a), 0, Math.cos(a));
    faceB.rotation.y = -a;
    faceA.visible = faceB.visible = a > 0.01;
    tags.visible = a > 1.2;
  };

  const modeButtons = [];
  modeButtons.push(ui.button('Cut it open', () => {
    target = Math.PI / 2; blobTarget = 0;
    ui.say('Whoa. That’s what’s under your feet.', 'Notice the mantle: glowing hot, but solid rock, not lava. The only big liquid layer is the outer core, and it’s liquid metal.', 'Tap any layer and I’ll tell you about it. You can drag to spin the planet too.');
    ui.show('Layers', 'Tap a layer to read about it. Drag to turn the planet.'); }, 'mode'));
  modeButtons.push(ui.button('Whole planet', () => {
    target = 0; blobTarget = 0;
    ui.say('All sealed up again. From out here you’d never guess there’s a ball of liquid metal inside.');
    ui.show('The surface', 'City lights on the night side, sunlight glinting off the oceans, and a thin blue line of atmosphere. Everything below this skin we have only seen indirectly.'); }, 'mode'));
  modeButtons.push(ui.button('The two blobs', () => {
    target = Math.PI / 2; blobTarget = 1;
    ui.say('See the purple domes sitting on the core? Each one is bigger than a continent.', 'Scientists found them years ago, and they still argue about what they are. This is one of my favourite mysteries.');
    ui.show('Two continent-sized blobs', 'Under Africa and under the Pacific, two huge regions sit on top of the core, up to about 1,000 km tall. Earthquake waves slow down when they pass through them, so they must be hotter, denser or made of different rock.',
      'Nobody knows what they are. Leftover ocean crust that sank over billions of years? Remains of an early ocean of magma? Even buried pieces of the planet that hit Earth and made the Moon?',
      'Their shapes here are illustrative.');
  }, 'mode'));
  setWedge(0);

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
  let stage = 'ground', flight = 0, tour = 0, spunUp = false;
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
    modeButtons.forEach((b) => { b.hidden = true; });
    skip.hidden = false;
    ui.show('On the ground', 'Drag to look around.');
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
  }

  function fly() {
    if (stage !== 'ground') return;
    stage = 'flying';
    flight = 0;
    controls.enabled = false;
    ui.say('Hold on!');
    ui.show('Going up', 'Leaving the ground.');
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
            controls.enabled = false;
            ui.say('There it is. Home.');
          }
        }
      }
      // Zoom out, spin the planet hard, then zoom back in.
      let spin = 0.02;
      if (stage === 'tour') {
        tour += dt;
        const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
        const start = spaceView.length(), far = 9, near = 2.3;
        const dist = tour < 7.5 ? start + (far - start) * ease(tour / 2.5) : far + (near - far) * ease((tour - 7.5) / 2.8);
        camera.position.copy(spaceView).setLength(dist);
        spin += 22 * ease((tour - 2.2) / 1.6) * (1 - ease((tour - 5.4) / 1.8));
        if (tour > 2.4 && !spunUp) { spunUp = true; ui.say('Watch this.'); }
        if (tour >= 10.3) {
          stage = 'globe';
          controls.enabled = true;
          modeButtons.forEach((b) => { b.hidden = false; });
          ui.say('That’s one day, about 24 hours, squeezed into a few seconds.',
            { text: 'Next stop: what’s inside.', choices: [{ label: 'Cut it open', pick: () => modeButtons[0].click() }] });
        }
      }
      angle += (target - angle) * Math.min(1, dt * 3.5);
      setWedge(angle);
      inside.uniforms.time.value = time;
      inside.uniforms.blobs.value += (blobTarget - inside.uniforms.blobs.value) * Math.min(1, dt * 3);
      surface.rotation.y += dt * spin;
      clouds.rotation.y += dt * spin * 1.3;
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
      if (jubo.root.visible && ray.intersectObjects(jubo.meshes).length) { ui.guide.advance(); return; }
      const hit = ray.intersectObjects([faceA, faceB])[0];
      if (!hit) return;
      const r = hit.point.length();
      if (inside.uniforms.blobs.value > 0.5 && r > OC && r < OC + 0.18) return;
      const layer = layerAt(r);
      ui.show(layer.name, layer.text);
      ui.say(layer.jubo);
    },
  };
}

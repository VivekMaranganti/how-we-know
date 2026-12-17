import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE } from './common.js';

// A meadow at golden hour, art-directed: one warm painterly palette, haze that turns the hills into
// layered silhouettes, trees in clumps with open space between them, a hero tree framing the right of
// the view and long shadows from a low sun. Units are metres. The camera looks toward -z.

function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, n = 5) { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; }
function ridged(x, z) { let s = 0, a = 0.5; for (let i = 0; i < 5; i++) { s += a * (1 - Math.abs(noise(x, z) * 2 - 1)) ** 2; x *= 2.1; z *= 2.1; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const hills = (fbm(x / 420, z / 420) - 0.5) * 110 + (fbm(x / 70, z / 70) - 0.5) * 8;
  const near = (fbm(x / 9, z / 9, 3) - 0.5) * 0.3;
  const mountains = smooth(1800, 5000, d) * ridged(x / 2600 + 3, z / 2600) * 1600;
  return hills * smooth(20, 160, d) + near + mountains;
}

// Palette, in linear colour. Everything in the scene is picked from these.
const P = {
  zenith: new THREE.Color(0.16, 0.27, 0.5),
  warm: new THREE.Color(1.0, 0.6, 0.33),
  cool: new THREE.Color(0.62, 0.5, 0.62),
  grass: new THREE.Color(0x5f6e2e), grassLight: new THREE.Color(0x8c8a3e), straw: new THREE.Color(0xb08f4c),
  soil: new THREE.Color(0x5a4230), shadowGreen: new THREE.Color(0x2f3a22), rock: new THREE.Color(0x7a6a5e), snow: new THREE.Color(0xf3e6dc),
};
export const FOG = new THREE.Color().copy(P.cool).lerp(P.warm, 0.42);

function sky(sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(30000, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone() }, zenith: { value: P.zenith }, warm: { value: P.warm }, cool: { value: P.cool } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: NOISE + /* glsl */`
      uniform vec3 sun, zenith, warm, cool; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y, toSun = max(dot(d, sun), 0.);
        float side = max(dot(normalize(d.xz), normalize(sun.xz)), 0.);
        vec3 horizon = mix(cool, warm, pow(side, 2.2));
        vec3 col = mix(horizon * .85, zenith, pow(clamp(h, 0., 1.), .42));
        if (h < 0.) col = horizon;
        // Painted cloud bands, lit warm on the sun side.
        vec2 q = d.xz / (h + .12);
        float n = fbm(vec3(q.x * .9, q.y * 2.6, 1.7));
        float band = smoothstep(.02, .1, h) * (1. - smoothstep(.25, .45, h));
        float cloud = smoothstep(.52, .66, n) * band;
        col = mix(col, mix(vec3(.75, .58, .66), vec3(1.15, .78, .5), pow(side, 1.5)), cloud * .8);
        // Sun and its glow.
        col += warm * (pow(toSun, 10.) * .5 + pow(toSun, 90.) * 1.1 + pow(toSun, 600.) * 2.5);
        col += vec3(1.6, 1.4, 1.1) * smoothstep(.9993, .9996, toSun) * 4.;
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
}

// Polar grid: dense under your feet, coarse on the horizon.
function terrain() {
  const rings = 170, segs = 360, pos = [], col = [], idx = [];
  const radius = (i) => (i === 0 ? 0 : 0.6 * 1.058 ** i);
  const c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = radius(i);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
      pos.push(x, y, z);
      const slope = Math.abs(heightAt(x + 3, z) - y) + Math.abs(heightAt(x, z + 3) - y);
      c.copy(P.grass).lerp(P.grassLight, smooth(0.35, 0.7, fbm(x / 120, z / 120)));
      c.lerp(P.straw, smooth(0.5, 0.72, fbm(x / 380 + 9, z / 380)) * 0.75);
      c.lerp(P.soil, smooth(0.64, 0.76, fbm(x / 30, z / 30)) * 0.5);
      c.lerp(P.rock, smooth(2, 8, slope) * smooth(1200, 2500, r));
      c.lerp(P.snow, smooth(800, 1150, y) * smooth(0.35, 0.55, fbm(x / 200, z / 200)));
      c.toArray(col, col.length);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * segs + j, b = i * segs + (j + 1) % segs, c2 = a + segs, d = b + segs;
      idx.push(a, b, c2, b, d, c2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function blob(radius, detail, seed, amount) {
  const base = new THREE.IcosahedronGeometry(radius, detail);
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const g = mergeVertices(base);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + (fbm(v.x * 2 + seed, v.z * 2 + v.y * 1.5, 3) - 0.5) * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// Two species: a broadleaf with a soft rounded crown and a conifer, so groves read as different from a distance.
function species() {
  const bark = new THREE.MeshLambertMaterial({ color: 0x4a3324 });
  const leaf = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const trunkB = new THREE.CylinderGeometry(0.16, 0.32, 3.4, 8).translate(0, 1.7, 0);
  const crownB = mergeGeometries([
    blob(2.4, 3, 1, 0.35).scale(1, 0.85, 1).translate(0, 4.8, 0),
    blob(1.7, 3, 2, 0.35).translate(1.5, 4.0, 0.5),
    blob(1.8, 3, 3, 0.35).translate(-1.4, 4.2, -0.4),
    blob(1.5, 3, 4, 0.35).translate(0.3, 6.1, 0.3),
  ]);
  const trunkP = new THREE.CylinderGeometry(0.1, 0.22, 2.2, 6).translate(0, 1.1, 0);
  const crownP = mergeGeometries([0, 1, 2, 3].map((i) => new THREE.ConeGeometry(2.1 - i * 0.45, 3.2, 9).translate(0, 2.8 + i * 1.75, 0)));
  for (const g of [trunkB, trunkP, crownP]) g.deleteAttribute('uv');
  return { broadleaf: [trunkB, crownB], pine: [trunkP, crownP], bark, leaf };
}

function forest(rand) {
  const kinds = species();
  const placed = { broadleaf: [], pine: [] };
  const add = (kind, x, z, k, hue) => placed[kind].push({ x, z, k, hue });
  const inView = (x, z) => Math.abs(Math.atan2(x, -z)) < 0.22;  // keep the centre of the view open toward the mountains

  // Hero tree framing the right of the shot, and a smaller one behind Jubo on the left.
  add('broadleaf', 17, -40, 1.45, 0.27);
  add('broadleaf', -30, -62, 1.1, 0.25);

  // Groves: few, dense, with clear meadow between them.
  for (let g = 0; g < 34; g++) {
    const r = 70 + rand() ** 1.3 * 2600, a = rand() * Math.PI * 2;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (inView(cx, cz) && r < 900) continue;
    const kind = r > 500 || rand() < 0.35 ? 'pine' : 'broadleaf';
    const n = Math.floor(6 + rand() * 26 + r / 120);
    const spread = 12 + rand() * 40 + r * 0.02;
    const hue = 0.22 + rand() * 0.07;
    for (let i = 0; i < n; i++) {
      const u = rand(), w = rand() * Math.PI * 2, d = spread * Math.sqrt(-2 * Math.log(1 - u * 0.95)) * 0.6;
      const x = cx + Math.cos(w) * d, z = cz + Math.sin(w) * d;
      if (Math.hypot(x, z) < 18) continue;
      add(kind, x, z, 0.65 + rand() * 0.7, hue + (rand() - 0.5) * 0.03);
    }
  }

  const meshes = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  for (const kind of ['broadleaf', 'pine']) {
    const list = placed[kind], [trunkG, crownG] = kinds[kind];
    const trunks = new THREE.InstancedMesh(trunkG, kinds.bark, list.length);
    const crowns = new THREE.InstancedMesh(crownG, kinds.leaf, list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, rand() * 6.3);
      m.compose(p.set(t.x, heightAt(t.x, t.z) - 0.2, t.z), q, s.set(t.k, t.k * (0.9 + rand() * 0.3), t.k));
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      crowns.setColorAt(i, c.setHSL(t.hue + (kind === 'pine' ? 0.06 : 0), kind === 'pine' ? 0.38 : 0.42, kind === 'pine' ? 0.13 : 0.2 + rand() * 0.04));
    });
    for (const mesh of [trunks, crowns]) { mesh.castShadow = true; mesh.receiveShadow = true; meshes.push(mesh); }
  }
  return meshes;
}

function rocks(rand) {
  const g = blob(1, 1, 7, 0.6);
  const N = 70, mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
  // A few outcrops, each a small group of boulders, rather than an even sprinkle.
  const outcrops = [[-30, -70], [55, -40], [-90, 20], [40, 60], [140, -160], [-160, -120]];
  for (let i = 0; i < N; i++) {
    const [ox, oz] = outcrops[i % outcrops.length];
    const x = ox + (rand() - 0.5) * 14, z = oz + (rand() - 0.5) * 14, k = 0.3 + rand() ** 2.5 * 2.2;
    q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3));
    m.compose(p.set(x, heightAt(x, z) - k * 0.35, z), q, s.set(k * (1 + rand() * 0.6), k * 0.7, k));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.copy(P.rock).multiplyScalar(0.8 + rand() * 0.4));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Grass uses the standard lit material so it picks up the tree shadows; the sway is injected into its vertex shader.
function grass(rand, time) {
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.02, 0, 0, 0.02, 0, 0, -0.013, 0.45, 0, 0.013, 0.45, 0, 0, 1, 0], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(15).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const dark = [0.05, 0.07, 0.025], mid = [0.24, 0.27, 0.09], tip = [0.66, 0.56, 0.22];
  blade.setAttribute('color', new THREE.Float32BufferAttribute([...dark, ...dark, ...mid, ...mid, ...tip], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <project_vertex>', /* glsl */`
      vec4 mvPosition = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float gust = sin(time * .6 + mvPosition.x * .04 + mvPosition.z * .03) * .5 + .5;
      float sway = sin(time * 1.7 + mvPosition.x * .4 + mvPosition.z * .25) * (.35 + gust * .65) + sin(time * 3.1 + mvPosition.x * 1.3) * .12;
      mvPosition.xz += vec2(.9, .45) * sway * .2 * position.y * position.y;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const N = 80000, mesh = new THREE.InstancedMesh(blade, material, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const r = 1.8 + rand() ** 1.5 * 65, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    // Clumps: tall where the noise is high, short and sparse elsewhere.
    const clump = fbm(x / 4, z / 4, 3);
    const h = 0.18 + rand() * 0.25 + smooth(0.45, 0.7, clump) * 0.45;
    q.setFromAxisAngle(up, rand() * Math.PI);
    m.compose(p.set(x, heightAt(x, z) - 0.03, z), q, s.set(1, h, 1));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setRGB(1, 1, 1).lerp(new THREE.Color(1.25, 1.05, 0.8), smooth(0.5, 0.75, fbm(x / 40 + 5, z / 40))));
  }
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

function flowers(rand) {
  const pos = [], col = [], c = new THREE.Color();
  const palette = [0xf4e3b0, 0xe8b84a, 0xb79ad6, 0xf0f0e6];
  // Flowers grow in drifts.
  for (let i = 0; i < 6000; i++) {
    const r = 3 + rand() ** 1.4 * 45, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (fbm(x / 9 + 3, z / 9, 3) < 0.58) continue;
    pos.push(x, heightAt(x, z) + 0.3 + rand() * 0.25, z);
    c.setHex(palette[Math.floor(fbm(x / 20, z / 20, 2) * 6) % palette.length]).toArray(col, col.length);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, vertexColors: true }));
}

export function buildGround(sunDir) {
  const group = new THREE.Group();
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const time = { value: 0 };

  group.add(sky(sunDir), terrain(), ...forest(rand), rocks(rand), grass(rand, time), flowers(rand));

  // Warm key light from the low sun, cool fill from the sky.
  group.add(new THREE.HemisphereLight(0x8fa6d8, 0x4a3a28, 1.05));
  const sun = new THREE.DirectionalLight(0xffc58a, 4.2);
  sun.position.copy(sunDir).multiplyScalar(160);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 500 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  sun.shadow.camera.updateProjectionMatrix();
  group.add(sun, sun.target);

  return { group, update(t) { time.value = t; } };
}

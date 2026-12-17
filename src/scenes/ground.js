import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A meadow at golden hour: rolling hills, tree clumps, rocks, flowers and distant mountains. Units are metres.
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
  const hills = (fbm(x / 420, z / 420) - 0.5) * 110 + (fbm(x / 70, z / 70) - 0.5) * 10;
  const near = (fbm(x / 9, z / 9, 3) - 0.5) * 0.35;
  const mountains = smooth(2200, 5200, d) * ridged(x / 2600 + 3, z / 2600) * 1500;
  return hills * smooth(20, 160, d) + near + mountains;
}

// Polar grid: dense under your feet, coarse on the horizon.
function terrain() {
  const rings = 170, segs = 360, pos = [], col = [], idx = [];
  const radius = (i) => (i === 0 ? 0 : 0.6 * 1.058 ** i);
  const grassA = new THREE.Color(0x4f7a2c), grassB = new THREE.Color(0x8a9440), dry = new THREE.Color(0xa8954f), soil = new THREE.Color(0x5c4630);
  const rock = new THREE.Color(0x6d6a66), snow = new THREE.Color(0xe8edf2), forest = new THREE.Color(0x2c4a22), c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = radius(i);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
      pos.push(x, y, z);
      const slope = Math.abs(heightAt(x + 3, z) - y) + Math.abs(heightAt(x, z + 3) - y);
      c.copy(grassA).lerp(grassB, fbm(x / 90, z / 90)).lerp(dry, smooth(0.5, 0.75, fbm(x / 400 + 9, z / 400)) * 0.7);
      c.lerp(soil, smooth(0.62, 0.75, fbm(x / 25, z / 25)) * 0.6);
      c.lerp(forest, smooth(0.55, 0.7, fbm(x / 300 + 4, z / 300 - 2)) * smooth(60, 400, r) * 0.8);
      c.lerp(rock, smooth(2, 9, slope) * smooth(1500, 3000, r));
      c.lerp(snow, smooth(650, 1000, y) * smooth(0.3, 0.6, fbm(x / 200, z / 200)));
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
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
}

function lumpy(radius, detail, seed, amount) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + (fbm(v.x * 3 + seed, v.z * 3 + v.y * 2, 3) - 0.5) * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  return g;
}

function trees(count, rand) {
  const trunk = new THREE.CylinderGeometry(0.18, 0.3, 3.2, 7).translate(0, 1.6, 0);
  trunk.deleteAttribute('uv');
  const crown = mergeGeometries([
    lumpy(2.2, 2, 1, 0.5).translate(0, 4.6, 0),
    lumpy(1.6, 2, 2, 0.5).translate(1.3, 3.9, 0.4),
    lumpy(1.7, 2, 3, 0.5).translate(-1.2, 4.0, -0.3),
    lumpy(1.4, 2, 4, 0.5).translate(0.2, 5.9, 0.2),
  ]);
  const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), count);
  const crowns = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 40; tries++) {
    const r = 40 + rand() ** 1.6 * 2600, a = rand() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // Trees grow in clumps and along the forested patches.
    if (fbm(x / 300 + 4, z / 300 - 2) < 0.5 && rand() > 0.06) continue;
    const k = 0.7 + rand() * 0.8;
    q.setFromAxisAngle(up, rand() * 6.3);
    m.compose(p.set(x, heightAt(x, z) - 0.2, z), q, s.set(k, k * (0.85 + rand() * 0.4), k));
    trunks.setMatrixAt(n, m);
    crowns.setMatrixAt(n, m);
    crowns.setColorAt(n, c.setHSL(0.24 + rand() * 0.07, 0.45 + rand() * 0.2, 0.16 + rand() * 0.1));
    n++;
  }
  trunks.count = crowns.count = n;
  return [trunks, crowns];
}

function rocks(count, rand) {
  const g = lumpy(1, 1, 7, 0.7);
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    const r = 14 + rand() ** 2 * 400, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const k = 0.15 + rand() ** 3 * 1.6;
    q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3));
    m.compose(p.set(x, heightAt(x, z) - k * 0.3, z), q, s.set(k * (1 + rand()), k * 0.6, k));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setHSL(0.08, 0.06, 0.32 + rand() * 0.18));
  }
  return mesh;
}

function grass(sunDir, rand) {
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.018, 0, 0, 0.018, 0, 0, -0.012, 0.45, 0, 0.012, 0.45, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, sun: { value: sunDir.clone() } },
    vertexShader: /* glsl */`
      uniform float time; varying float vH; varying vec3 vW; varying float vTint;
      void main(){
        vH = position.y;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        vTint = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        float gust = sin(time * .7 + w.x * .05 + w.z * .03) * .5 + .5;
        float sway = sin(time * 1.8 + w.x * .4 + w.z * .25) * (.4 + gust * .6) + sin(time * 3.3 + w.x * 1.4) * .15;
        w.xz += vec2(.9, .45) * sway * .22 * vH * vH;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sun; varying float vH; varying vec3 vW; varying float vTint;
      void main(){
        vec3 tip = mix(vec3(.42, .55, .14), vec3(.62, .6, .22), vTint * vTint);
        vec3 col = mix(vec3(.06, .11, .03), tip, vH);
        vec3 toCam = normalize(cameraPosition - vW);
        float back = pow(max(dot(-toCam, sun), 0.), 4.);        // light shining through blades
        col += vec3(.9, .7, .25) * back * vH * vH * .9;
        col *= .85 + .3 * vTint;
        float fog = 1. - exp(-pow(length(vW - cameraPosition) * .011, 2.));
        gl_FragColor = vec4(mix(col, vec3(.34, .4, .42), fog * .55), 1.);
      }`,
  });
  const N = 90000, mesh = new THREE.InstancedMesh(blade, material, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const r = 1.6 + rand() ** 1.5 * 70, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.22 + rand() * 0.5 * (0.5 + fbm(x / 5, z / 5, 3));
    q.setFromAxisAngle(up, rand() * Math.PI);
    m.compose(p.set(x, heightAt(x, z) - 0.03, z), q, s.set(1, h, 1));
    mesh.setMatrixAt(i, m);
  }
  mesh.frustumCulled = false;
  return mesh;
}

function flowers(rand) {
  const N = 5000, pos = [], col = [], c = new THREE.Color();
  const palette = [0xfff6c2, 0xffd23f, 0xb48cff, 0xff8fb0, 0xffffff];
  for (let i = 0; i < N; i++) {
    const r = 1 + rand() ** 1.5 * 45, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (fbm(x / 7 + 3, z / 7, 3) < 0.5) continue;
    pos.push(x, heightAt(x, z) + 0.25 + rand() * 0.25, z);
    c.setHex(palette[Math.floor(rand() * palette.length)]).toArray(col, col.length);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.07, vertexColors: true }));
}

export function buildGround(sunDir) {
  const group = new THREE.Group();
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const sky = new Sky();
  sky.scale.setScalar(30000);
  const u = sky.material.uniforms;
  u.turbidity.value = 3; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(sunDir).multiplyScalar(10000);
  group.add(sky);

  group.add(terrain(), ...trees(900, rand), rocks(260, rand), flowers(rand));
  const blades = grass(sunDir, rand);
  group.add(blades);

  group.add(new THREE.HemisphereLight(0xa8c4f0, 0x3a2e1a, 1.3));
  const light = new THREE.DirectionalLight(0xffd29a, 4.8);
  light.position.copy(sunDir).multiplyScalar(100);
  group.add(light);

  return { group, update(time) { blades.material.uniforms.time.value = time; } };
}

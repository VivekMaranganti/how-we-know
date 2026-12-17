import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline } from './toon.js';

// A sunny cartoon meadow: clear blue sky with the sun high up, puffy clouds, rounded hills,
// toon-shaded trees with ink outlines, short grass tufts and flowers. Units are metres; the camera looks toward -z.

function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, n = 5) { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; }
function ridged(x, z) { let s = 0, a = 0.5; for (let i = 0; i < 4; i++) { s += a * (1 - Math.abs(noise(x, z) * 2 - 1)) ** 2; x *= 2.1; z *= 2.1; a *= 0.5; } return s; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Smooth, rounded hills (fewer octaves than before, so nothing looks noisy).
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const hills = (fbm(x / 380, z / 380, 3) - 0.5) * 100;
  const mountains = smooth(1800, 5000, d) * ridged(x / 2800 + 3, z / 2800) * 1500;
  return hills * smooth(25, 180, d) + mountains;
}

export const FOG = new THREE.Color(0xc4e2fb);

function sky(sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform vec3 sun; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 col = mix(vec3(.76, .88, .98), vec3(.12, .42, .92), pow(h, .55));
        float s = max(dot(d, sun), 0.);
        col += vec3(1., .95, .8) * (pow(s, 40.) * .35 + smoothstep(.9985, .999, s) * 1.2);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
}

function terrain() {
  const rings = 160, segs = 320, pos = [], col = [], idx = [];
  const radius = (i) => (i === 0 ? 0 : 0.8 * 1.06 ** i);
  const grassA = new THREE.Color(0x5aa83f), grassB = new THREE.Color(0x79b84c), meadowDark = new THREE.Color(0x468f36);
  const rock = new THREE.Color(0x8f97b0), snow = new THREE.Color(0xffffff), c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = radius(i);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
      pos.push(x, y, z);
      // Big, calm patches of colour rather than speckle.
      c.copy(grassA).lerp(grassB, smooth(0.45, 0.6, fbm(x / 160, z / 160, 2))).lerp(meadowDark, smooth(0.55, 0.65, fbm(x / 300 + 7, z / 300, 2)) * 0.6);
      c.lerp(rock, smooth(300, 600, y));
      c.lerp(snow, smooth(850, 950, y));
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
  const mesh = new THREE.Mesh(g, toon(0xffffff, { vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function ball(radius, w = 24, h = 16) {
  const g = new THREE.SphereGeometry(radius, w, h);
  g.deleteAttribute('uv');
  return g;
}

// Cartoon trees: a round, puffy broadleaf and a stacked-cone pine. One silhouette each, read from any distance.
function trees(rand) {
  const trunk = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 10).translate(0, 1.3, 0);
  const puff = mergeGeometries([
    ball(1.9).translate(0, 4.1, 0),
    ball(1.35).translate(1.3, 3.5, 0.3),
    ball(1.4).translate(-1.25, 3.6, -0.2),
    ball(1.2).translate(0.1, 3.4, 1.2),
  ]);
  const pine = mergeGeometries([0, 1, 2].map((i) => new THREE.ConeGeometry(1.9 - i * 0.5, 2.6, 12).translate(0, 2.4 + i * 1.45, 0)));
  trunk.deleteAttribute('uv'); pine.deleteAttribute('uv');

  const spots = [];
  const inView = (x, z) => Math.abs(Math.atan2(x, -z)) < 0.25;
  spots.push({ kind: 'puff', x: 14, z: -30, k: 1.3 });
  spots.push({ kind: 'puff', x: -26, z: -52, k: 1.0 });
  for (let g = 0; g < 30; g++) {
    const r = 70 + rand() ** 1.3 * 2400, a = rand() * Math.PI * 2, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (inView(cx, cz) && r < 900) continue;
    const kind = rand() < 0.45 ? 'pine' : 'puff';
    const n = Math.floor(5 + rand() * 16 + r / 200), spread = 14 + rand() * 30 + r * 0.02;
    for (let i = 0; i < n; i++) {
      const w = rand() * Math.PI * 2, d = spread * Math.sqrt(rand());
      const x = cx + Math.cos(w) * d, z = cz + Math.sin(w) * d;
      if (Math.hypot(x, z) > 20) spots.push({ kind, x, z, k: 0.75 + rand() * 0.5 });
    }
  }
  const out = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const greens = { puff: [0x4cb04a, 0x5fc252, 0x3f9e46], pine: [0x2f8a4e, 0x2a7a48] };
  for (const kind of ['puff', 'pine']) {
    const list = spots.filter((t) => t.kind === kind);
    const trunks = new THREE.InstancedMesh(trunk, toon(0x8a5a3a), list.length);
    const crowns = new THREE.InstancedMesh(kind === 'puff' ? puff : pine, toon(0xffffff), list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, rand() * 6.3);
      m.compose(p.set(t.x, heightAt(t.x, t.z) - 0.1, t.z), q, s.set(t.k, t.k, t.k));
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      const pal = greens[kind];
      crowns.setColorAt(i, c.setHex(pal[Math.floor(rand() * pal.length)]));
    });
    for (const mesh of [trunks, crowns]) {
      mesh.castShadow = true;
      out.push(mesh, outline(mesh, 0.07));
    }
  }
  return out;
}

function clouds(rand) {
  const parts = [];
  for (let n = 0; n < 22; n++) {
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.6 + (rand() < 0.3 ? Math.PI : 0), r = 900 + rand() * 2600;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = 380 + rand() * 500, size = 50 + rand() * 70;
    const blobs = 4 + Math.floor(rand() * 4);
    for (let i = 0; i < blobs; i++) {
      const t = i / (blobs - 1) - 0.5, rr = size * (0.55 + 0.45 * Math.cos(t * Math.PI)) * (0.8 + rand() * 0.3);
      const g = ball(rr, 20, 14);
      g.scale(1, 0.75, 0.85);
      parts.push(g.translate(cx + t * size * 2.4, cy + rr * 0.25, cz + (rand() - 0.5) * size * 0.5));
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), toon(0xffffff, { emissive: 0x9fb4d0 }));
  return [mesh];
}

// Short cartoon tufts: three blades fanned out, sitting in calm clusters rather than a carpet.
function tufts(rand, time) {
  const blades = [];
  for (const [angle, h] of [[-0.35, 0.22], [0, 0.3], [0.35, 0.22]]) {
    const b = new THREE.ConeGeometry(0.035, h, 3).translate(0, h / 2, 0).rotateZ(angle);
    b.deleteAttribute('uv');
    blades.push(b);
  }
  const g = mergeGeometries(blades);
  const material = toon(0x4a9536);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.x += sin(time * 1.6 + instanceMatrix[3].x * .5 + instanceMatrix[3].z * .3) * .05 * transformed.y / .3;`);
  };
  const N = 2500, mesh = new THREE.InstancedMesh(g, material, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let i = 0; n < N && i < N * 6; i++) {
    const r = 2 + rand() ** 1.4 * 55, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const k = 0.7 + rand() * 0.6;
    q.setFromAxisAngle(up, rand() * Math.PI);
    m.compose(p.set(x, heightAt(x, z) - 0.02, z), q, s.set(k, k, k));
    mesh.setMatrixAt(n, m);
    mesh.setColorAt(n, c.setHex(rand() < 0.5 ? 0x4a9536 : 0x559f3c));
    n++;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function flowers(rand) {
  const head = mergeGeometries([0, 1, 2, 3, 4].map((i) => ball(0.045, 8, 6).translate(Math.cos(i * 1.257) * 0.05, 0, Math.sin(i * 1.257) * 0.05)));
  const N = 1600, mesh = new THREE.InstancedMesh(head, toon(0xffffff), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), c = new THREE.Color();
  const palette = [0xffffff, 0xffd84a, 0xff8fb8, 0xb69cff];
  let n = 0;
  for (let i = 0; n < N && i < N * 10; i++) {
    const r = 3 + rand() ** 1.3 * 40, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (fbm(x / 10 + 3, z / 10, 2) < 0.56) continue;
    m.compose(p.set(x, heightAt(x, z) + 0.2, z), q, s);
    mesh.setMatrixAt(n, m);
    mesh.setColorAt(n, c.setHex(palette[Math.floor(fbm(x / 25, z / 25, 2) * 7) % palette.length]));
    n++;
  }
  mesh.count = n;
  return mesh;
}

function rocks(rand) {
  const N = 24, mesh = new THREE.InstancedMesh(mergeVertices(ball(1, 12, 8)), toon(0xa3a9b8), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  const spots = [[-34, -70], [48, -46], [-80, 18]];
  for (let i = 0; i < N; i++) {
    const [ox, oz] = spots[i % spots.length], x = ox + (rand() - 0.5) * 10, z = oz + (rand() - 0.5) * 10, k = 0.4 + rand() ** 2 * 1.6;
    q.setFromEuler(e.set(0, rand() * 6, 0));
    m.compose(p.set(x, heightAt(x, z) - k * 0.3, z), q, s.set(k * 1.3, k * 0.8, k));
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true;
  return [mesh, outline(mesh, 0.05)];
}

export function buildGround(sunDir) {
  const group = new THREE.Group();
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const time = { value: 0 };

  group.add(sky(sunDir), terrain(), ...trees(rand), ...clouds(rand), ...rocks(rand), tufts(rand, time), flowers(rand));

  group.add(new THREE.HemisphereLight(0xcfe6ff, 0x5a7a40, 1.0));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.copy(sunDir).multiplyScalar(160);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  sun.shadow.camera.updateProjectionMatrix();
  group.add(sun, sun.target);

  return { group, update(t) { time.value = t; } };
}

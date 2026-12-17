import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE } from './common.js';

// A natural meadow at midday: blue sky with the sun high up, soft cumulus clouds, rolling hills that fade
// into haze, trees in groves, short even grass. Only Jubo is cartoon. Units are metres; the camera looks toward -z.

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
  const hills = (fbm(x / 400, z / 400, 4) - 0.5) * 100 + (fbm(x / 80, z / 80, 3) - 0.5) * 6;
  const mountains = smooth(1800, 5000, d) * ridged(x / 2700 + 3, z / 2700) * 1600;
  return hills * smooth(25, 180, d) + mountains;
}

export const FOG = new THREE.Color(0xb9cfe4);

// Natural greens (all close in value, so grass and ground blend into each other).
const GRASS = new THREE.Color(0x5b7d33), GRASS_LIGHT = new THREE.Color(0x7a9443), GRASS_DRY = new THREE.Color(0x92925a);

function sky(sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: NOISE + /* glsl */`
      uniform vec3 sun; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.);
        vec3 col = mix(vec3(.66, .78, .9), vec3(.17, .38, .76), pow(h, .5));
        // Cumulus: noise projected on a cloud layer, bright tops and greyer bases.
        vec2 q = d.xz / (d.y + .08) * 1.3;
        float n = fbm(vec3(q * .9, 0.)) + .5 * fbm(vec3(q * 2.7, 3.));
        float cover = smoothstep(.78, 1.02, n) * smoothstep(.02, .12, d.y);
        float shade = smoothstep(.78, 1.15, fbm(vec3(q * .9 + .08, 0.)) + .5 * fbm(vec3(q * 2.7 + .1, 3.)));
        vec3 cloud = mix(vec3(.74, .77, .82), vec3(1.), shade);
        col = mix(col, cloud, cover * .95);
        float s = max(dot(d, sun), 0.);
        col += vec3(1., .96, .88) * (pow(s, 60.) * .4 + smoothstep(.9988, .9992, s) * 2.);
        gl_FragColor = vec4(col, 1.);
      }`,
  }));
}

// Ground: vertex colours for the big patches, plus fine noise in the shader so it never looks flat up close.
function terrain() {
  const rings = 170, segs = 360, pos = [], col = [], idx = [];
  const radius = (i) => (i === 0 ? 0 : 0.6 * 1.058 ** i);
  const rock = new THREE.Color(0x7d776e), snow = new THREE.Color(0xf2f4f6), forestFloor = new THREE.Color(0x3f5a2a), c = new THREE.Color();
  for (let i = 0; i <= rings; i++) {
    const r = radius(i);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
      pos.push(x, y, z);
      const slope = Math.abs(heightAt(x + 3, z) - y) + Math.abs(heightAt(x, z + 3) - y);
      c.copy(GRASS).lerp(GRASS_LIGHT, smooth(0.4, 0.65, fbm(x / 140, z / 140, 3)));
      c.lerp(GRASS_DRY, smooth(0.55, 0.72, fbm(x / 420 + 9, z / 420, 3)) * 0.6);
      c.lerp(forestFloor, smooth(0.6, 0.75, fbm(x / 600 + 2, z / 600 - 5, 3)) * smooth(300, 900, r) * 0.7);
      c.lerp(rock, smooth(2.5, 8, slope) * smooth(1200, 2400, r));
      c.lerp(snow, smooth(900, 1100, y) * smooth(0.3, 0.55, fbm(x / 220, z / 220, 3)));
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
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fine = fbm(vec3(vWorld.xz * .35, 0.)) * .6 + fbm(vec3(vWorld.xz * 2.2, 1.)) * .4;
        float fade = 1. - smoothstep(30., 300., length(vWorld - cameraPosition));
        diffuseColor.rgb *= mix(1., .78 + fine * .45, fade);`);
  };
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

// Darken toward the inside of a crown so it reads as a mass of leaves with depth, lighter on top.
function shadeCrown(g, center, radius) {
  const p = g.attributes.position, colors = [], v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(center);
    const depth = Math.min(1, v.length() / radius), top = THREE.MathUtils.clamp(v.y / radius * 0.5 + 0.5, 0, 1);
    const k = 0.45 + 0.4 * depth + 0.25 * top;
    colors.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function leafClump(r, seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, 1).deleteAttribute('uv').deleteAttribute('normal'));
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.8 + 0.4 * hash(v.x * 13 + seed, v.y * 17 + v.z * 7)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

// Broadleaf: a trunk with a few limbs and a crown built from many small leaf clumps, not a few big blobs.
function broadleaf(rand) {
  const parts = [], wood = [];
  wood.push(new THREE.CylinderGeometry(0.18, 0.32, 3.6, 8).translate(0, 1.8, 0));
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6 + 0.4, limb = new THREE.CylinderGeometry(0.06, 0.12, 2.2, 6).translate(0, 1.1, 0);
    limb.rotateZ(0.7).rotateY(a).translate(0, 2.8 + i * 0.35, 0);
    wood.push(limb);
  }
  const center = new THREE.Vector3(0, 5, 0);
  for (let i = 0; i < 46; i++) {
    const u = rand(), th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1), rr = 2.6 * Math.cbrt(u);
    const x = Math.sin(ph) * Math.cos(th) * rr * 1.1, y = Math.cos(ph) * rr * 0.8, z = Math.sin(ph) * Math.sin(th) * rr * 1.1;
    parts.push(leafClump(0.7 + rand() * 0.6, i).translate(center.x + x, center.y + y, center.z + z));
  }
  const crown = shadeCrown(mergeGeometries(parts), center, 3.2);
  const trunk = mergeGeometries(wood.map((w) => w.deleteAttribute('uv')));
  return { trunk, crown };
}

// Conifer: ragged drooping tiers, darker inside.
function conifer(rand) {
  const tiers = [];
  for (let i = 0; i < 7; i++) {
    const r = 2.1 * (1 - i / 7.5), h = 2.0;
    const cone = new THREE.ConeGeometry(r, h, 11, 2, true).deleteAttribute('uv');
    const p = cone.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k);
      if (y < 0) { const j = 0.75 + rand() * 0.5; p.setXYZ(k, p.getX(k) * j, y - rand() * 0.35, p.getZ(k) * j); }
    }
    cone.computeVertexNormals();
    tiers.push(cone.translate(0, 2.2 + i * 1.15, 0));
  }
  const crown = shadeCrown(mergeGeometries(tiers), new THREE.Vector3(0, 5.5, 0), 4);
  const trunk = new THREE.CylinderGeometry(0.12, 0.24, 3, 7).translate(0, 1.5, 0).deleteAttribute('uv');
  return { trunk, crown };
}

function trees(rand) {
  const kinds = { broadleaf: broadleaf(rand), conifer: conifer(rand) };
  const spots = [];
  const inView = (x, z) => Math.abs(Math.atan2(x, -z)) < 0.24;
  spots.push({ kind: 'broadleaf', x: 16, z: -38, k: 1.35 });
  spots.push({ kind: 'broadleaf', x: -28, z: -60, k: 1.05 });
  for (let g = 0; g < 34; g++) {
    const r = 70 + rand() ** 1.3 * 2500, a = rand() * Math.PI * 2, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (inView(cx, cz) && r < 900) continue;
    const kind = r > 500 || rand() < 0.4 ? 'conifer' : 'broadleaf';
    const n = Math.floor(6 + rand() * 22 + r / 150), spread = 14 + rand() * 35 + r * 0.02;
    for (let i = 0; i < n; i++) {
      const w = rand() * Math.PI * 2, d = spread * Math.sqrt(-2 * Math.log(1 - rand() * 0.95)) * 0.55;
      const x = cx + Math.cos(w) * d, z = cz + Math.sin(w) * d;
      if (Math.hypot(x, z) > 20) spots.push({ kind, x, z, k: 0.7 + rand() * 0.6 });
    }
  }
  const out = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const leafColors = { broadleaf: [0x4f6e2c, 0x5c7a33, 0x46652a], conifer: [0x2f4a2a, 0x34522c] };
  for (const kind of ['broadleaf', 'conifer']) {
    const list = spots.filter((t) => t.kind === kind), { trunk, crown } = kinds[kind];
    const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x4d3a2a, roughness: 1 }), list.length);
    const crowns = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85 }), list.length);
    list.forEach((t, i) => {
      q.setFromAxisAngle(up, rand() * 6.3);
      m.compose(p.set(t.x, heightAt(t.x, t.z) - 0.15, t.z), q, s.set(t.k, t.k * (0.9 + rand() * 0.25), t.k));
      trunks.setMatrixAt(i, m);
      crowns.setMatrixAt(i, m);
      const pal = leafColors[kind];
      crowns.setColorAt(i, c.setHex(pal[Math.floor(rand() * pal.length)]));
    });
    for (const mesh of [trunks, crowns]) { mesh.castShadow = true; mesh.receiveShadow = true; out.push(mesh); }
  }
  return out;
}

function rocks(rand) {
  const base = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal'));
  const pp = base.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); v.multiplyScalar(0.8 + 0.35 * fbm(v.x * 2 + 5, v.z * 2 + v.y * 2, 3)); pp.setXYZ(i, v.x, v.y, v.z); }
  base.computeVertexNormals();
  const N = 40, mesh = new THREE.InstancedMesh(base, new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.9 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), e = new THREE.Euler();
  const spots = [[-34, -72], [50, -48], [-82, 18], [120, -150]];
  for (let i = 0; i < N; i++) {
    const [ox, oz] = spots[i % spots.length], x = ox + (rand() - 0.5) * 12, z = oz + (rand() - 0.5) * 12, k = 0.3 + rand() ** 2.5 * 1.8;
    q.setFromEuler(e.set(rand() * 0.4, rand() * 6, rand() * 0.4));
    m.compose(p.set(x, heightAt(x, z) - k * 0.35, z), q, s.set(k * 1.3, k * 0.7, k));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setScalar(0.85 + rand() * 0.3));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Short, even meadow grass whose colours match the ground, so it fades out without a seam.
function grass(rand, time) {
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, -0.007, 0.5, 0, 0.007, 0.5, 0, 0, 1, 0], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  blade.setAttribute('color', new THREE.Float32BufferAttribute([0.55, 0.6, 0.5, 0.55, 0.6, 0.5, 0.85, 0.9, 0.8, 0.85, 0.9, 0.8, 1.1, 1.1, 0.95], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = 'uniform float time;\n' + shader.vertexShader.replace('#include <project_vertex>', /* glsl */`
      vec4 mvPosition = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float sway = sin(time * 1.4 + mvPosition.x * .3 + mvPosition.z * .2) * .6 + sin(time * 2.6 + mvPosition.x * 1.1) * .2;
      mvPosition.xz += vec2(.9, .45) * sway * .05 * position.y * position.y;
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const N = 120000, mesh = new THREE.InstancedMesh(blade, material, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), e = new THREE.Euler();
  for (let i = 0; i < N; i++) {
    const r = 2.5 + rand() ** 1.6 * 40, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.1 + rand() * 0.14 + fbm(x / 5, z / 5, 2) * 0.1;
    q.setFromEuler(e.set((rand() - 0.5) * 0.4, rand() * Math.PI, (rand() - 0.5) * 0.4));
    m.compose(p.set(x, heightAt(x, z) - 0.01, z), q, s.set(1, h, 1));
    mesh.setMatrixAt(i, m);
    // Same colour logic as the ground under it.
    c.copy(GRASS).lerp(GRASS_LIGHT, smooth(0.4, 0.65, fbm(x / 140, z / 140, 3))).lerp(GRASS_DRY, smooth(0.55, 0.72, fbm(x / 420 + 9, z / 420, 3)) * 0.6);
    mesh.setColorAt(i, c.multiplyScalar(0.9 + rand() * 0.2));
  }
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

function flowers(rand) {
  const pos = [], col = [], c = new THREE.Color();
  const palette = [0xf5f2e8, 0xf0d04a, 0xb9a3e0];
  for (let i = 0; i < 4000; i++) {
    const r = 3 + rand() ** 1.4 * 35, a = rand() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (fbm(x / 9 + 3, z / 9, 3) < 0.6) continue;
    pos.push(x, heightAt(x, z) + 0.18 + rand() * 0.1, z);
    c.setHex(palette[Math.floor(fbm(x / 20, z / 20, 2) * 5) % palette.length]).toArray(col, col.length);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.045, vertexColors: true }));
}

export function buildGround(sunDir) {
  const group = new THREE.Group();
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const time = { value: 0 };

  group.add(sky(sunDir), terrain(), ...trees(rand), rocks(rand), grass(rand, time), flowers(rand));

  group.add(new THREE.HemisphereLight(0xb8d4f5, 0x4d5a34, 1.15));
  const sun = new THREE.DirectionalLight(0xfff3e2, 3.2);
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

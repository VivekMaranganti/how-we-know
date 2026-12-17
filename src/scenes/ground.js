import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

// A grassy field at late afternoon. Units are metres.
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { let s = 0, a = 0.5; for (let i = 0; i < 5; i++) { s += a * noise(x, z); x *= 2.03; z *= 2.03; a *= 0.5; } return s; }

// Gentle rolling hills, flattened around where you stand.
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const hills = (fbm(x / 420, z / 420) - 0.5) * 90 + (fbm(x / 60, z / 60) - 0.5) * 6;
  return hills * Math.min(1, d / 120) + (fbm(x / 8, z / 8) - 0.5) * 0.3;
}

export function buildGround(sunDir) {
  const group = new THREE.Group();

  const sky = new Sky();
  sky.scale.setScalar(20000);
  Object.assign(sky.material.uniforms, {});
  const u = sky.material.uniforms;
  u.turbidity.value = 2.5; u.rayleigh.value = 1.2; u.mieCoefficient.value = 0.003; u.mieDirectionalG.value = 0.85;
  u.sunPosition.value.copy(sunDir).multiplyScalar(10000);
  group.add(sky);

  // Terrain.
  const size = 8000, seg = 320;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, colors = [];
  const grass = new THREE.Color(0x3f6b2a), dry = new THREE.Color(0x8a8a4a), dirt = new THREE.Color(0x5a4a32), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, heightAt(x, z));
    c.copy(grass).lerp(dry, fbm(x / 300 + 7, z / 300) * 0.9).lerp(dirt, Math.max(0, fbm(x / 40, z / 40) - 0.62) * 2);
    c.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  group.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));

  // Grass blades near the viewer, swaying in the wind.
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.02, 0, 0, 0.02, 0, 0, -0.012, 0.5, 0, 0.012, 0.5, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, sun: { value: sunDir.clone() } },
    vertexShader: /* glsl */`
      uniform float time; varying float vH; varying vec3 vW;
      void main(){
        vH = position.y;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
        float sway = sin(time * 1.6 + w.x * .35 + w.z * .2) * .5 + sin(time * 3.1 + w.x * 1.3) * .2;
        w.xz += vec2(.9, .4) * sway * .18 * vH * vH;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sun; varying float vH; varying vec3 vW;
      void main(){
        vec3 base = mix(vec3(.07, .13, .03), vec3(.36, .5, .13), vH);
        base += vec3(.35, .25, .05) * pow(vH, 3.) * .6;   // sunlit tips
        float fog = 1. - exp(-pow(length(vW - cameraPosition) * .012, 2.));
        gl_FragColor = vec4(mix(base, vec3(.32, .38, .45), fog * .6), 1.);
      }`,
  });
  const N = 40000, blades = new THREE.InstancedMesh(blade, grassMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const r = 1.2 + Math.sqrt(Math.random()) * 45, a = Math.random() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.25 + Math.random() * 0.45 * (0.6 + fbm(x / 6, z / 6));
    q.setFromAxisAngle(up, Math.random() * Math.PI);
    s.set(1, h, 1);
    m.compose(p.set(x, heightAt(x, z) - 0.02, z), q, s);
    blades.setMatrixAt(i, m);
  }
  blades.frustumCulled = false;
  group.add(blades);

  group.add(new THREE.HemisphereLight(0x9cb8e8, 0x3a2e1a, 1.4));
  const light = new THREE.DirectionalLight(0xffd9a8, 4.6);
  light.position.copy(sunDir).multiplyScalar(100);
  group.add(light);

  return { group, update(time) { grassMat.uniforms.time.value = time; } };
}

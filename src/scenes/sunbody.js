import * as THREE from 'three';
import { NOISE } from './common.js';

// The Sun as seen up close: boiling granulation, sunspots, limb darkening, a glowing corona and prominences.
// Radius 1; scale the returned group. Colours go above 1 so bloom picks them up.

const photosphere = () => new THREE.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec3 p, n, v; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: NOISE + /* glsl */`
    uniform float time; varying vec3 p, n, v;
    void main(){
      vec3 q = normalize(p);
      // Granulation: cells of rising hot gas with darker lanes between them.
      float cells = fbm(q * 40. + vec3(0., time * .03, 0.));
      float lanes = smoothstep(.35, .65, fbm(q * 90. - time * .05));
      float g = cells * .65 + lanes * .35;
      // Supergranulation and active regions at larger scale.
      float region = smoothstep(.55, .75, fbm(q * 4. + 11.)) * (1. - smoothstep(.45, .6, abs(q.y)));
      float spot = smoothstep(.62, .7, fbm(q * 9. + 3.)) * region;
      vec3 col = mix(vec3(.95, .28, .04), vec3(1.55, .85, .3), g);
      col = mix(col, vec3(1.8, 1.25, .6), region * .3 * (1. - spot));   // bright faculae around spots
      col = mix(col, vec3(.25, .05, .01), spot);
      float mu = max(dot(n, v), 0.);
      col *= .35 + .65 * pow(mu, .55);                                   // limb darkening
      gl_FragColor = vec4(col, 1.);
    }`,
});

// Corona: a camera-facing disc with soft glow and streamer rays.
const coronaMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0., 0.)); }',
  fragmentShader: NOISE + /* glsl */`
    uniform float time; varying vec2 vUv;
    void main(){
      float r = length(vUv) * 4.;          // disc spans 4 solar radii
      if (r < .98) discard;
      float a = atan(vUv.y, vUv.x);
      float rays = fbm(vec3(cos(a) * 3., sin(a) * 3., time * .02)) * .7 + fbm(vec3(cos(a) * 11., sin(a) * 11., r * .3 - time * .05)) * .5;
      float glow = pow(1. / r, 4.) * .9 + pow(1. / r, 1.8) * .22 * rays;
      glow *= smoothstep(4., 2.5, r);
      gl_FragColor = vec4(vec3(1., .72, .42) * glow, 1.);
    }`,
});

const prominenceMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying vec3 p; void main(){ vUv = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: NOISE + /* glsl */`
    uniform float time; varying vec2 vUv; varying vec3 p;
    void main(){
      float n = fbm(p * 14. + vec3(0., -time * .25, time * .1));
      float edge = sin(vUv.y * 3.14159);
      float a = smoothstep(.35, .75, n) * edge;
      gl_FragColor = vec4(vec3(2.2, .7, .25) * a, a);
    }`,
});

function loop(from, to, height, width) {
  const a = from.clone().normalize(), b = to.clone().normalize();
  const mid = a.clone().add(b).normalize().multiplyScalar(1 + height);
  const curve = new THREE.QuadraticBezierCurve3(a.multiplyScalar(0.99), mid, b.multiplyScalar(0.99));
  return new THREE.TubeGeometry(curve, 64, width, 12, false);
}

export function buildSunBody() {
  const group = new THREE.Group();
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), photosphere());
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), coronaMat());
  corona.scale.setScalar(8);
  corona.frustumCulled = false;
  const proms = [
    loop(new THREE.Vector3(1, 0.25, 0.2), new THREE.Vector3(0.9, 0.45, 0.45), 0.22, 0.018),
    loop(new THREE.Vector3(-0.6, -0.2, 0.8), new THREE.Vector3(-0.85, -0.05, 0.55), 0.16, 0.014),
    loop(new THREE.Vector3(0.2, 0.9, 0.4), new THREE.Vector3(0.45, 0.85, 0.3), 0.12, 0.012),
  ].map((g) => new THREE.Mesh(g, prominenceMat()));
  group.add(surface, corona, ...proms);
  const mats = [surface.material, corona.material, ...proms.map((m) => m.material)];
  return {
    group,
    surface,
    update(time) {
      for (const m of mats) m.uniforms.time.value = time;
      surface.rotation.y = time * 0.01;
    },
  };
}

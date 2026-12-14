import * as THREE from 'three';
import { stars as starfield, NOISE } from './common.js';
import { STARS, luminosity, blackbody } from '../physics/stars.js';

const starMaterial = (temp) => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(...blackbody(temp)) }, time: { value: 0 }, scale: { value: temp < 4000 ? 6 : 22 } },
  vertexShader: 'varying vec3 p; varying vec3 n; varying vec3 v; void main(){ p = normalize(position); n = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.); v = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: NOISE + /* glsl */`
    uniform vec3 color; uniform float time, scale; varying vec3 p; varying vec3 n; varying vec3 v;
    void main(){
      float mu = max(dot(n, v), 0.);
      float limb = .4 + .6 * mu;                        // limb darkening: edges look dimmer
      float cells = .75 + .5 * fbm(p * scale + time * .15);  // convection cells; giants have a few huge ones
      gl_FragColor = vec4(color * limb * cells * 1.15, 1.);
    }`,
});

export function buildStars({ scene, ui, camera, controls }) {
  starfield(scene, 2500, 20000);
  const meshes = [];
  let x = 0;
  for (const s of STARS) {
    x += s.radius * 1.15;
    const m = new THREE.Mesh(new THREE.SphereGeometry(s.radius, 96, 64), starMaterial(s.temp));
    m.position.x = x;
    x += s.radius * 1.15;
    scene.add(m);
    meshes.push(m);
  }
  const custom = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), starMaterial(5772));
  custom.visible = false;
  scene.add(custom);
  const sliders = [];

  const to = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  function frame(center, r) {
    to.target.copy(center);
    to.pos.copy(center).add(new THREE.Vector3(r * 0.4, r * 0.5, r * 3.4));
  }

  function select(i) {
    custom.visible = false;
    meshes.forEach((m) => { m.visible = true; });
    sliders.forEach((s) => { s.parentElement.hidden = true; });
    const s = STARS[i];
    frame(meshes[i].position, Math.max(s.radius, i > 0 ? STARS[i - 1].radius * 2 : 0));
    const L = luminosity(s.radius, s.temp);
    ui.show(s.name, s.text, `${s.radius} × the Sun’s radius, ${s.temp.toLocaleString('en-US')} K at the surface, so about ${L < 0.01 ? L.toFixed(4) : L < 100 ? L.toFixed(1) : Math.round(L).toLocaleString('en-US')} times the Sun’s power output.`);
  }

  STARS.forEach((s, i) => { const b = ui.button(s.name, () => select(i), 'star'); if (i === 1) b.ariaPressed = 'true'; });
  let R = 1, T = 5772;
  const refresh = () => {
    custom.scale.setScalar(R);
    custom.material.uniforms.color.value.setRGB(...blackbody(T));
    custom.material.uniforms.scale.value = T < 4000 ? 6 : 22;
    const L = luminosity(R, T);
    ui.show('Build a star', `Power output: ${L < 0.01 ? L.toFixed(4) : L < 100 ? L.toFixed(2) : Math.round(L).toLocaleString('en-US')} Suns.`,
      'Power grows with the square of the size and the fourth power of the temperature. Double the temperature and a star puts out 16 times the power.',
      'Astronomers run this backwards: color gives the temperature, brightness and distance give the power, and the formula gives the size.');
  };
  ui.button('Build a star', () => {
    meshes.forEach((m) => { m.visible = false; });
    custom.visible = true;
    custom.position.set(0, 0, 0);
    sliders.forEach((s) => { s.parentElement.hidden = false; });
    frame(custom.position, 4);
    refresh();
  }, 'star');
  sliders.push(ui.slider('Surface temperature', 2500, 40000, 100, 5772, (v) => { T = v; refresh(); return `${v.toLocaleString('en-US')} K`; }));
  sliders.push(ui.slider('Radius', -1, 1.6, 0.01, 0, (v) => { R = 10 ** v; refresh(); return `${R < 1 ? R.toFixed(2) : R.toFixed(1)} × Sun`; }));
  select(1);
  camera.position.copy(to.pos);
  controls.target.copy(to.target);

  return {
    update(dt, time) {
      for (const m of [...meshes, custom]) m.material.uniforms.time.value = time;
      const k = Math.min(1, dt * 2.5);
      camera.position.lerp(to.pos, k);
      controls.target.lerp(to.target, k);
      const d = camera.position.distanceTo(controls.target);
      camera.near = d * 0.01;
      camera.far = d * 200;
      camera.updateProjectionMatrix();
    },
  };
}

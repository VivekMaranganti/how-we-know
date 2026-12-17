import * as THREE from 'three';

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


// Earth: textured day side, city lights at night, clouds and a thin blue atmosphere. Radius 1.
export function buildGlobe(sunDir = new THREE.Vector3(-0.85, 0.3, 0.45).normalize()) {
  const loader = new THREE.TextureLoader();
  const tex = (name, srgb = true) => {
    const t = loader.load(`./textures/${name}`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const maps = { day: tex('earth_day.jpg'), night: tex('earth_night.jpg'), spec: tex('earth_specular.jpg', false), clouds: tex('earth_clouds.jpg', false) };
  const group = new THREE.Group();
  const surface = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), surfaceMaterial(maps));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 96), cloudMaterial(maps.clouds));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), haloMaterial());
  group.add(surface, clouds, halo);
  for (const m of [surface, clouds, halo]) m.material.uniforms.sun.value.copy(sunDir);
  return {
    group, surface, clouds,
    update(dt) { surface.rotation.y += dt * 0.01; clouds.rotation.y += dt * 0.013; },
    setSun(dir) { for (const m of [surface, clouds, halo]) m.material.uniforms.sun.value.copy(dir).normalize(); },
  };
}

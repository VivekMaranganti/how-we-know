import * as THREE from 'three';

export const NOISE = /* glsl */`
float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float noise(vec3 p){
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=.5; } return s; }
`;

/** A sphere with a wedge removed, with flat rings on the cut faces. */
export function cutaway(layers) {
  const group = new THREE.Group();
  const GAP = Math.PI / 2;            // removed wedge faces the camera (+x, +z)
  const start = Math.PI, length = 2 * Math.PI - GAP;
  layers.forEach((layer, i) => {
    const inner = layers[i + 1]?.r ?? 0;
    const material = new THREE.MeshStandardMaterial({ color: layer.color, emissive: layer.color, emissiveIntensity: layer.glow ?? 0.12, roughness: 0.9, side: THREE.DoubleSide });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(layer.r, 96, 64, start, length), material);
    shell.userData.layer = layer;
    group.add(shell);
    for (const rotation of [0, -Math.PI / 2]) {
      const face = new THREE.Mesh(new THREE.RingGeometry(inner, layer.r, 96, 1, -Math.PI / 2, Math.PI), material);
      face.rotation.y = rotation;
      face.userData.layer = layer;
      group.add(face);
    }
  });
  group.rotation.y = 0;
  return group;
}

export function stars(scene, count = 1500, radius = 300) {
  const pos = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) v.randomDirection().multiplyScalar(radius).toArray(pos, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8890a8, size: 1, sizeAttenuation: false }));
  scene.add(points);
  return points;
}

export function anchor(parent, x, y, z) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

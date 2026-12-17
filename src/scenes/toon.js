import * as THREE from 'three';

// Shared pieces for the cartoon look: a three-step light ramp and black ink outlines.
let ramp;
export function toonRamp() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}

export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), ...extra });

const ink = new THREE.MeshBasicMaterial({ color: 0x1b1d2a, side: THREE.BackSide });

/** Outline a mesh: a slightly fattened copy drawn inside-out in black behind it. */
export function outline(mesh, thickness = 0.03) {
  const geo = mesh.geometry.clone();
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    pos.setXYZ(i, pos.getX(i) + nor.getX(i) * thickness, pos.getY(i) + nor.getY(i) * thickness, pos.getZ(i) + nor.getZ(i) * thickness);
  }
  const shell = mesh.isInstancedMesh ? new THREE.InstancedMesh(geo, ink, mesh.count) : new THREE.Mesh(geo, ink);
  if (mesh.isInstancedMesh) { shell.instanceMatrix = mesh.instanceMatrix; shell.count = mesh.count; }
  shell.position.copy(mesh.position); shell.rotation.copy(mesh.rotation); shell.scale.copy(mesh.scale);
  shell.raycast = () => {};
  mesh.parent ? mesh.parent.add(shell) : mesh.userData.outline = shell;
  return shell;
}

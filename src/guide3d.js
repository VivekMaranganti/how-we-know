import * as THREE from 'three';
import { buildJubo } from './scenes/jubo3d.js';

// Jubo in 3D, drawn in his own layer on top of whatever scene is showing, so his size and lighting
// never change between scenes. An orthographic camera measured in CSS pixels pins him to the corner.
export function createGuide3D(renderer, guide, view) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000);
  scene.add(new THREE.HemisphereLight(0xdfeaff, 0x30384a, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-1, 1.5, 2);
  scene.add(key);

  const jubo = buildJubo();
  scene.add(jubo.root);
  jubo.root.traverse((o) => { o.castShadow = false; });

  let w = 1, h = 1, size = 90, enter = 0;
  const pointer = new THREE.Vector2(0.3, 0.6);
  addEventListener('pointermove', (e) => { const r = view.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
  const ray = new THREE.Raycaster();

  function layout() {
    w = view.clientWidth; h = view.clientHeight;
    Object.assign(camera, { left: 0, right: w, top: h, bottom: 0 });
    camera.updateProjectionMatrix();
    size = w < 800 ? 56 : 78;
  }

  return {
    get shown() { return guide.shown; },
    resize: layout,
    update(dt, time) {
      if (!guide.shown) { enter = 0; return; }
      if (w !== view.clientWidth || h !== view.clientHeight) layout();
      enter = Math.min(1, enter + dt * 2.5);
      const pop = 1 - (1 - enter) ** 3;
      const x = size * 0.85, y = size * 1.15;
      jubo.root.position.set(x, y - (1 - pop) * size * 2, 0);
      jubo.root.scale.setScalar(size * pop);
      jubo.setTalking(guide.talking);
      jubo.update(time, null);
      // Turn a little toward the pointer, as if he is watching what you do.
      const yaw = THREE.MathUtils.clamp((pointer.x - 0.15) * 0.9, -0.35, 0.7);
      const pitch = THREE.MathUtils.clamp((pointer.y - 0.7) * 0.4, -0.25, 0.2);
      jubo.root.rotation.y += (yaw - jubo.root.rotation.y) * Math.min(1, dt * 4);
      jubo.root.rotation.x += (pitch - jubo.root.rotation.x) * Math.min(1, dt * 4);
      // Speech bubble just right of his head.
      guide.place(x + size * 0.8);   // subtitles start just right of him
    },
    render() {
      if (!guide.shown) return;
      const tm = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
      renderer.toneMapping = tm;
    },
    /** True if a click at client coordinates hit Jubo. */
    hit(clientX, clientY) {
      if (!guide.shown) return false;
      const r = view.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2((clientX - r.left) / r.width * 2 - 1, 1 - (clientY - r.top) / r.height * 2), camera);
      return ray.intersectObjects(jubo.meshes, false).length > 0;
    },
  };
}

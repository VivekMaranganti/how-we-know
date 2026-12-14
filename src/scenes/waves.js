import * as THREE from 'three';
import { trace, R } from '../physics/seismic.js';
import { anchor } from './common.js';

const xy = (angle, radius) => new THREE.Vector3(radius / R * Math.sin(angle), radius / R * Math.cos(angle), 0);

export function buildWaves({ scene, ui, label }) {
  for (const [r, color] of [[6371, 0x24382c], [2891 + 3480 - 2891, 0x5a3a14], [1221, 0x6b5a26]]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r / R, 128), new THREE.MeshBasicMaterial({ color }));
    disc.position.z = -0.01 + (R - r) * 1e-7;
    scene.add(disc);
  }
  label('Quake', anchor(scene, 0, 1.07, 0));
  label('Liquid outer core', anchor(scene, 0, -0.38, 0));

  let group = new THREE.Group();
  let paths = [], t = 0, wave = 'P';
  scene.add(group);

  function draw() {
    group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    group.clear();
    paths = [];
    const color = wave === 'P' ? 0x7fd4ff : 0xff9ec4;
    for (let takeoff = 1; takeoff < 88; takeoff += 2.5) {
      for (const side of [1, -1]) {
        const ray = trace(takeoff, wave);
        const points = ray.points.map(([a, r]) => xy(a * side, r));
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        group.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: ray.blocked ? 0.3 : 0.75 })));
        paths.push({ geometry, total: points.length, time: ray.time });
      }
    }
    t = 0;
  }

  const pick = (w) => () => {
    wave = w;
    draw();
    ui.show(w === 'P' ? 'P waves (push-pull)' : 'S waves (side to side)',
      w === 'P'
        ? 'Rays bend as speed changes with depth, and kink sharply at the core. Almost none surface between about 105° and 140° from the quake: the shadow zone.'
        : 'S waves need something rigid to shake. They stop at the outer core, which is how we know it is liquid.',
      'This model traces rays through simplified PREM velocities. It omits reflections and diffraction, which in the real Earth leak weak signals into the shadow.');
  };
  ui.button('P waves', pick('P')).ariaPressed = 'true';
  ui.button('S waves', pick('S'));
  ui.button('Replay', () => { t = 0; });
  pick('P')();

  return {
    update(dt) {
      t += dt * 150; // simulated seconds per real second
      for (const { geometry, total, time } of paths) {
        geometry.setDrawRange(0, Math.max(2, Math.ceil(total * Math.min(1, t / time))));
      }
    },
  };
}

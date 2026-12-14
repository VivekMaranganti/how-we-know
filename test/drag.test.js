import test from 'node:test';
import assert from 'node:assert/strict';
import { density, lifetime, CD } from '../src/physics/drag.js';

test('density matches the table at base altitudes', () => {
  assert.equal(density(400), 3.725e-12);
  assert.ok(density(401) < density(400));
});

test('low orbits decay in months, high orbits last decades', () => {
  const B = CD * 0.01;
  assert.ok(lifetime(300, B) < 1, `300 km: ${lifetime(300, B)} years`);
  assert.ok(lifetime(800, B) > 20, `800 km: ${lifetime(800, B)} years`);
});

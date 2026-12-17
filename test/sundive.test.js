import test from 'node:test';
import assert from 'node:assert/strict';
import { step, perihelion, pushToReach, pushToEscape, EARTH_SPEED, KMS } from '../src/physics/sundive.js';

test('Earth moves at about 29.8 km/s', () => assert.ok(Math.abs(EARTH_SPEED * KMS - 29.78) < 0.05));

test('a circular orbit stays circular for a year', () => {
  const s = step({ x: 1, y: 0, vx: 0, vy: EARTH_SPEED }, 365.25);
  assert.ok(Math.abs(Math.hypot(s.x, s.y) - 1) < 1e-3);
});

test('pushing straight at the Sun only makes an ellipse that misses it', () => {
  const s = { x: 1, y: 0, vx: -10 / KMS, vy: EARTH_SPEED };   // a 10 km/s shove toward the Sun
  assert.ok(perihelion(s) > 0.5);
});

test('reaching Parker depth costs more than leaving the solar system', () => {
  const dive = pushToReach(0.0459), escape = pushToEscape();
  assert.ok(Math.abs(escape - 12.3) < 0.1, `escape ${escape}`);
  assert.ok(dive > 20 && dive > 1.6 * escape, `dive ${dive}`);
});

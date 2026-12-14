import test from 'node:test';
import assert from 'node:assert/strict';
import { luminosity, blackbody, STARS } from '../src/physics/stars.js';

test('the Sun has luminosity 1', () => assert.equal(luminosity(1, 5772), 1));

test('Rigel comes out near its published ~120,000 Suns', () => {
  const r = STARS.find((s) => s.name === 'Rigel');
  const L = luminosity(r.radius, r.temp);
  assert.ok(L > 100000 && L < 140000, `got ${L}`);
});

test('cool stars are red, hot stars are blue', () => {
  const [r1, , b1] = blackbody(3000), [r2, , b2] = blackbody(15000);
  assert.ok(r1 > b1 && b2 > r2);
});

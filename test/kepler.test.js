import test from 'node:test';
import assert from 'node:assert/strict';
import { orbit, stateAt, speedAt, shieldTemp, PARKER } from '../src/physics/kepler.js';

const o = orbit(PARKER);

test('Parker orbit takes about 88 days', () => {
  const days = o.period / 86400;
  assert.ok(Math.abs(days - 88) < 1.5, `got ${days}`);
});

test('top speed is about 692,000 km/h, as NASA reported', () => {
  const kmh = speedAt(o, PARKER.perihelion) * 3600;
  assert.ok(Math.abs(kmh - 692000) / 692000 < 0.02, `got ${kmh}`);
});

test('position at perihelion and aphelion', () => {
  assert.ok(Math.abs(stateAt(o, 0).r - PARKER.perihelion) < 1);
  assert.ok(Math.abs(stateAt(o, o.period / 2).r - PARKER.aphelion) < 1);
});

test('Kepler second law: faster when closer', () => {
  assert.ok(stateAt(o, 0).speed > 8 * stateAt(o, o.period / 2).speed);
});

test('shield cools farther out', () => {
  assert.ok(shieldTemp(PARKER.perihelion) > 890 && shieldTemp(PARKER.aphelion) < 100);
});

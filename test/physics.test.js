import test from 'node:test';
import assert from 'node:assert/strict';
import { trace } from '../src/physics/seismic.js';
import { fate, schwarzschildKm } from '../src/physics/remnants.js';

test('P wave through the centre takes about 20 minutes', () => {
  const t = trace(0, 'P').time;
  assert.ok(t > 1190 && t < 1230, `got ${t}`);
});

test('S waves cannot cross the liquid outer core', () => {
  assert.equal(trace(0, 'S').blocked, true);
});

test('P waves have a shadow zone', () => {
  const d = [];
  for (let a = 0.05; a < 89; a += 0.05) d.push(trace(a, 'P').distance);
  const inShadow = d.filter((x) => x > 108 && x < 138).length;
  assert.ok(inShadow / d.length < 0.01, `${inShadow} of ${d.length} rays land in the shadow`);
  assert.ok(d.some((x) => x > 145));
});

test('remnant basics', () => {
  assert.equal(fate(1).kind, 'white dwarf');
  assert.equal(fate(15).kind, 'neutron star');
  assert.equal(fate(30).kind, 'uncertain');
  assert.ok(Math.abs(schwarzschildKm(1) - 2.953) < 1e-9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { toElements, position, period, drift } from '../src/physics/orbits.js';
import { count, breakup, makeRng } from '../src/physics/breakup.js';

const r0 = [7000, 0, 0], v0 = [0, 7.5 * Math.cos(0.9), 7.5 * Math.sin(0.9)];
const close = (a, b, tol) => a.every((x, k) => Math.abs(x - b[k]) < tol);

test('elements round-trip to the starting position', () => {
  const el = toElements(r0, v0);
  assert.ok(close(position(el, 0, [], 0, false), r0, 1e-6));
});

test('returns to the start after one period without J2', () => {
  const el = toElements(r0, v0);
  assert.ok(close(position(el, period(el.a), [], 0, false), r0, 1e-3));
});

test('ISS-like orbit precesses about 5 degrees west per day', () => {
  const perDay = drift({ a: 6798, e: 0, i: 51.64 * Math.PI / 180 }).raanDot * 86400 * 180 / Math.PI;
  assert.ok(Math.abs(perDay + 4.96) < 0.05, `got ${perDay}`);
});

test('breakup model fragment count', () => {
  assert.ok(Math.abs(count('collision', 0.1, 1000) - 912) < 1);
});

test('fragment sizes follow the power law', () => {
  const pieces = breakup({ kind: 'collision', mass: 1e5, rng: makeRng(3) });
  const big = pieces.filter((p) => p.lc > 0.2).length / pieces.length;
  assert.ok(Math.abs(big - 0.2917) < 0.02, `got ${big}`);
  assert.ok(pieces.every((p) => p.lc >= 0.1 && p.lc <= 1));
});

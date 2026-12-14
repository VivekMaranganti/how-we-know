import test from 'node:test';
import assert from 'node:assert/strict';
import { deltaV, stackDeltaV, SATURN_V } from '../src/physics/rocket.js';

test('rocket equation', () => {
  assert.ok(Math.abs(deltaV(300, Math.E, 1) - 2941.995) < 1e-3);
});

test('Saturn V has about the 12.5 km/s needed for orbit plus the trip to the Moon', () => {
  const total = stackDeltaV(SATURN_V).reduce((s, x) => s + x.dv, 0);
  assert.ok(total > 12000 && total < 13200, `got ${total}`);
});

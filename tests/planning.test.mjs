import test from 'node:test';
import assert from 'node:assert/strict';
import { distributeHours } from '../filuma/planning.mjs';

test('the example respects capacity, busy days, and its preferred margin in every supported week', () => {
  for (let mask = 0; mask < 128; mask++) {
    const busy = Array.from({ length: 7 }, (_, day) => day).filter(day => mask & (1 << day));
    for (let hours = 1; hours <= 10; hours++) {
      for (const safeZone of [false, true]) {
        const plan = distributeHours(hours, busy, safeZone);
        const context = JSON.stringify({ busy, hours, safeZone });
        assert.ok(plan.loads.every(load => Number.isInteger(load) && load >= 0 && load <= 2), context);
        assert.ok(busy.every(day => plan.loads[day] === 0), context);
        assert.equal(plan.placed, Math.min(hours, (7 - busy.length) * 2), context);
        assert.equal(plan.loads.reduce((sum, load) => sum + load, 0) + plan.shortfall, hours, context);
        const preferredDays = 6 - busy.filter(day => day < 6).length;
        if (safeZone && preferredDays * 2 >= hours) assert.equal(plan.loads[6], 0, context);
        assert.equal(plan.usedSafeZone, safeZone && plan.loads[6] > 0, context);
      }
    }
  }
});

test('space across available days, then use the margin when needed, and explain insufficient capacity', () => {
  assert.equal(distributeHours(4).loads.filter(Boolean).length, 4);
  assert.equal(distributeHours(8, [1, 3, 4]).usedSafeZone, true);
  assert.equal(distributeHours(10, [0, 1, 2, 3, 4, 5]).shortfall, 8);
  assert.equal(distributeHours(4, [0, 1, 2, 3, 4, 5, 6]).placed, 0);
});

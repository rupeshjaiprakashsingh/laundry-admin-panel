import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBulkSlotPreset,
  getSlotOverrideEntry,
  parseHomeLivePromo,
  parseSlotOverrides,
  setSlotOverrideEntry,
} from './slotOverridesHelper.ts';

test('setSlotOverrideEntry and getSlotOverrideEntry handle default and date-specific slot overrides', () => {
  let cfg = parseSlotOverrides(null);
  cfg = setSlotOverrideEntry(cfg, '8 AM - 9 AM', '', { markFull: true, reservedCount: 20 });
  cfg = setSlotOverrideEntry(cfg, '5 PM - 6 PM', '2026-12-27', { markFull: false, reservedCount: 17 });

  assert.deepEqual(getSlotOverrideEntry(cfg, '8 AM - 9 AM', ''), { markFull: true, reservedCount: 20 });
  assert.deepEqual(getSlotOverrideEntry(cfg, '5 PM - 6 PM', '2026-12-27'), { markFull: false, reservedCount: 17 });
  assert.deepEqual(getSlotOverrideEntry(cfg, '6 PM - 7 PM', ''), { markFull: false, reservedCount: 0 });
});

test('applyBulkSlotPreset supports HIGH_DEMAND, ALL_FULL, and RESET modes', () => {
  const slots = [
    { slotName: '8 AM - 9 AM', maxCapacity: 20 },
    { slotName: '9 AM - 10 AM', maxCapacity: 20 },
    { slotName: '10 AM - 11 AM', maxCapacity: 20 },
    { slotName: '5 PM - 6 PM', maxCapacity: 20 },
  ];

  const highDemand = applyBulkSlotPreset(parseSlotOverrides(null), slots, '', 'HIGH_DEMAND');
  assert.equal(getSlotOverrideEntry(highDemand, '8 AM - 9 AM', '').markFull, true);
  assert.equal(getSlotOverrideEntry(highDemand, '9 AM - 10 AM', '').markFull, true);
  assert.equal(getSlotOverrideEntry(highDemand, '10 AM - 11 AM', '').markFull, false);
  assert.ok(getSlotOverrideEntry(highDemand, '10 AM - 11 AM', '').reservedCount >= 15);

  const allFull = applyBulkSlotPreset(highDemand, slots, '2026-12-27', 'ALL_FULL');
  assert.equal(getSlotOverrideEntry(allFull, '5 PM - 6 PM', '2026-12-27').markFull, true);

  const reset = applyBulkSlotPreset(allFull, slots, '2026-12-27', 'RESET');
  assert.deepEqual(getSlotOverrideEntry(reset, '5 PM - 6 PM', '2026-12-27'), { markFull: false, reservedCount: 0 });
});

test('parseHomeLivePromo merges valid JSON and sanitizes negative offsets', () => {
  const promo = parseHomeLivePromo(
    JSON.stringify({
      enabled: true,
      badgeText: 'LIVE NOW',
      headline: 'Book fast!',
      activeCustomersBase: -10,
      ordersTodayBase: 12,
    }),
  );
  assert.equal(promo.badgeText, 'LIVE NOW');
  assert.equal(promo.activeCustomersBase, 0);
  assert.equal(promo.ordersTodayBase, 12);
});

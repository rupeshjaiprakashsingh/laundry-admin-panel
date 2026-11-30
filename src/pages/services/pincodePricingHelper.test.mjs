import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBulkPreviewRows,
  buildPincodeSummaryList,
  calculateAdjustedPrice,
  getOfficialSheetDefaultPrice,
} from './pincodePricingHelper.ts';

test('calculateAdjustedPrice increases and decreases default prices by percentage accurately', () => {
  assert.equal(calculateAdjustedPrice(100, 10), 110);
  assert.equal(calculateAdjustedPrice(100, -15), 85);
  assert.equal(calculateAdjustedPrice(15, 10), 16.5);
  assert.equal(calculateAdjustedPrice(15, -10), 13.5);
  assert.equal(calculateAdjustedPrice(50, 0), 50);
});

test('buildPincodeSummaryList groups rules by pincode and detects percentage adjustment vs DEFAULT', () => {
  const prices = [
    { id: 1, serviceId: 1, productId: 10, pincode: 'DEFAULT', price: 100, isActive: true },
    { id: 2, serviceId: 1, productId: 20, pincode: 'DEFAULT', price: 200, isActive: true },
    { id: 3, serviceId: 1, productId: 10, pincode: '421103', price: 110, isActive: true },
    { id: 4, serviceId: 1, productId: 20, pincode: '421103', price: 220, isActive: true },
    { id: 5, serviceId: 1, productId: 10, pincode: '400078', price: 80, isActive: true },
  ];

  const summaries = buildPincodeSummaryList(prices);
  assert.equal(summaries.length, 3);
  assert.equal(summaries[0].pincode, 'DEFAULT');
  assert.equal(summaries[0].isDefault, true);

  const pin400078 = summaries.find((s) => s.pincode === '400078');
  assert.equal(pin400078.estimatedPercentageVsDefault, -20);

  const pin421103 = summaries.find((s) => s.pincode === '421103');
  assert.equal(pin421103.rulesCount, 2);
  assert.equal(pin421103.estimatedPercentageVsDefault, 10);
});

test('buildBulkPreviewRows computes before/after prices and diff amounts for all selected services and products', () => {
  const services = [
    { id: 1, serviceName: 'Steam Press', serviceType: 'Ironing', price: 15, isActive: true },
    { id: 2, serviceName: 'Dry Cleaning', serviceType: 'Dry Cleaning', price: 100, isActive: true },
  ];
  const products = [
    { id: 10, name: 'Shirt', emoji: '👔', isActive: true },
    { id: 20, name: 'Saree', emoji: '🥻', isActive: true },
  ];
  const prices = [
    { id: 1, serviceId: 1, productId: 10, pincode: 'DEFAULT', price: 20, isActive: true },
    { id: 2, serviceId: 2, productId: 20, pincode: 'DEFAULT', price: 200, isActive: true },
  ];

  const rows = buildBulkPreviewRows(services, products, prices, [1, 2], [10, 20], -10);
  assert.equal(rows.length, 4);

  const pressShirt = rows.find((r) => r.serviceId === 1 && r.productId === 10);
  assert.equal(pressShirt.basePrice, 20);
  assert.equal(pressShirt.diffAmount, -2);
  assert.equal(pressShirt.newPrice, 18);

  const drySaree = rows.find((r) => r.serviceId === 2 && r.productId === 20);
  assert.equal(drySaree.basePrice, 200);
  assert.equal(drySaree.diffAmount, -20);
  assert.equal(drySaree.newPrice, 180);
});

test('buildBulkPreviewRows supports inline Default Price and New Pincode Price editing with 0% or +% adjustment', () => {
  const services = [
    { id: 1, serviceName: 'Press / Ironing', serviceType: 'Ironing', price: 15, isActive: true },
  ];
  const products = [
    { id: 10, name: 'Shirt', emoji: '', isActive: true },
    { id: 20, name: 'Suit / Blazer', emoji: '', isActive: true },
  ];
  const prices = [];

  // Admin edits Shirt Default Price to 13 and Suit/Blazer Default Price to 110, then sets 0% increase
  const rowsAtZeroPct = buildBulkPreviewRows(
    services,
    products,
    prices,
    [1],
    [10, 20],
    0,
    { '1_10': 13, '1_20': 110 },
    {},
  );
  assert.equal(rowsAtZeroPct[0].basePrice, 13);
  assert.equal(rowsAtZeroPct[0].newPrice, 13);
  assert.equal(rowsAtZeroPct[0].isBaseOverridden, true);

  assert.equal(rowsAtZeroPct[1].basePrice, 110);
  assert.equal(rowsAtZeroPct[1].newPrice, 110);

  // Admin changes percentage to +10% -> edited Default Prices (13 and 110) automatically adjust to 14.3 and 121
  const rowsAtTenPct = buildBulkPreviewRows(
    services,
    products,
    prices,
    [1],
    [10, 20],
    10,
    { '1_10': 13, '1_20': 110 },
    {},
  );
  assert.equal(rowsAtTenPct[0].newPrice, 14.3);
  assert.equal(rowsAtTenPct[1].newPrice, 121);
});

test('getOfficialSheetDefaultPrice resolves official Pricing-Nov2026 G-Price for Ironing, Priority, and Dry Cleaning', () => {
  assert.equal(getOfficialSheetDefaultPrice('Steam Press', 'Press / Ironing', 'Shirt'), 13);
  assert.equal(getOfficialSheetDefaultPrice('Steam Press', 'Press / Ironing', 'Suit / Blazer'), 110);
  assert.equal(getOfficialSheetDefaultPrice('Steam Press', 'Press / Ironing', 'Sweater'), 40);
  assert.equal(getOfficialSheetDefaultPrice('Grivana Priority', 'Grivana Priority', 'Shirt'), 18);
  assert.equal(getOfficialSheetDefaultPrice('Dry Cleaning', 'Dry Cleaning', 'Saree'), 310);
});

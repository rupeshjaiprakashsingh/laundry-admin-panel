import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSwappedBannerOrders,
  formatOrdinalPosition,
  normalizeBannerImageUrl,
  sortBannersByDisplayOrder,
} from './bannerHelper.ts';

test('normalizeBannerImageUrl converts Google Drive /file/d/<ID>/view links to direct image stream URLs', () => {
  assert.equal(
    normalizeBannerImageUrl('https://drive.google.com/file/d/10Qckmer7JECsZty4nqEDqy5HKMnFk0pF/view'),
    'https://lh3.googleusercontent.com/d/10Qckmer7JECsZty4nqEDqy5HKMnFk0pF',
  );
  assert.equal(
    normalizeBannerImageUrl('https://drive.google.com/open?id=10Qckmer7JECsZty4nqEDqy5HKMnFk0pF'),
    'https://lh3.googleusercontent.com/d/10Qckmer7JECsZty4nqEDqy5HKMnFk0pF',
  );
  assert.equal(
    normalizeBannerImageUrl('data:image/jpeg;base64,/9j/4AAQ='),
    'data:image/jpeg;base64,/9j/4AAQ=',
  );
});

test('sortBannersByDisplayOrder orders banners from 1st to last by displayOrder and id', () => {
  const list = [
    { id: 3, title: 'TAT Banner', imageUrl: 'a', displayOrder: 3, isActive: true, createdDate: '' },
    { id: 1, title: 'First Time Offer', imageUrl: 'b', displayOrder: 1, isActive: true, createdDate: '' },
    { id: 2, title: 'Free Delivery', imageUrl: 'c', displayOrder: 2, isActive: true, createdDate: '' },
  ];
  const sorted = sortBannersByDisplayOrder(list);
  assert.deepEqual(
    sorted.map((b) => b.title),
    ['First Time Offer', 'Free Delivery', 'TAT Banner'],
  );
});

test('formatOrdinalPosition formats 1st, 2nd, and Last banner position labels', () => {
  assert.equal(formatOrdinalPosition(1, 3), '#1 · Displays 1st');
  assert.equal(formatOrdinalPosition(2, 3), '#2 · Displays 2nd');
  assert.equal(formatOrdinalPosition(3, 3), '#3 · Displays Last');
});

test('buildSwappedBannerOrders re-indexes displayOrder sequentially when moving a banner earlier or later', () => {
  const sorted = [
    { id: 10, title: 'A', imageUrl: '', displayOrder: 1, isActive: true, createdDate: '' },
    { id: 20, title: 'B', imageUrl: '', displayOrder: 2, isActive: true, createdDate: '' },
    { id: 30, title: 'C', imageUrl: '', displayOrder: 3, isActive: true, createdDate: '' },
  ];
  const swapped = buildSwappedBannerOrders(sorted, 2, 0);
  assert.deepEqual(swapped, [
    { id: 30, displayOrder: 1 },
    { id: 10, displayOrder: 2 },
    { id: 20, displayOrder: 3 },
  ]);
});

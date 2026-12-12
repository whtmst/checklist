const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('аналитика делит кредит поровну, если у позиций нет цены', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'A', price: 0, checked: true, checkedAt: '2026-12-01T10:00:00.000Z' },
      { id: 'i2', title: 'B', price: 0, checked: true, checkedAt: '2026-12-02T10:00:00.000Z' }
    ] }],
    creditBundles: [{ id: 'b1', itemIds: ['i1', 'i2'], totalAmount: 100 }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: 0, toMs: 0 });
  assert.strictEqual(a.creditTotal, 100);
  assert.strictEqual(a.cashTotal, 0);
  assert.strictEqual(a.grandTotal, 100);
  assert.strictEqual(a.byCategory[0].total, 100);
  assert.strictEqual(a.byCategory[0].count, 2);
});

test('аналитика относит позицию без категории к общей', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'A', price: 10, checked: true, checkedAt: '2026-12-01T10:00:00.000Z' }
    ] }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: 0, toMs: 0 });
  assert.strictEqual(a.byCategory.length, 1);
  assert.strictEqual(a.byCategory[0].id, 'common_general');
  assert.strictEqual(a.byTab[0].id, 't1');
  assert.strictEqual(a.byTab[0].total, 10);
});

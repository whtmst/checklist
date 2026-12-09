const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('дефолтное состояние валидно и содержит Main', () => {
  const WM = bootWM();
  const st = WM.storage.load();
  assert.strictEqual(st.version, 4);
  assert.strictEqual(st.tabs.length, 1);
  assert.ok(Array.isArray(st.subscriptions));
});

test('sanitizeState чинит битые поля и не пускает опасные ссылки', () => {
  const WM = bootWM();
  const clean = WM.storage.replaceState({
    version: 4,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', link: 'javascript:alert(1)', images: ['javascript:1'] }] }]
  });
  assert.strictEqual(clean.tabs[0].items[0].link, '');
  assert.deepStrictEqual(clean.tabs[0].items[0].images, []);
});

test('tabTotals не считает позицию в кредите дважды', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', name: 'B', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 12, totalAmount: 120 }]
  });
  const totals = WM.storage.calculateTabTotals(st.tabs[0]);
  assert.strictEqual(totals.plannedTotal, 120);
  assert.strictEqual(totals.plannedCredit, 120);
});

const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('calculateAllTabsTotals считает деньги и кредиты по всем вкладкам', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [{ id: 'i1', title: 'Cash', price: 100, checked: true }] },
      { id: 't2', name: 'B', categories: [], items: [{ id: 'i2', title: 'Credit', price: 50, checked: true }] }
    ],
    creditBundles: [{ id: 'b1', itemIds: ['i2'], months: 10, monthlyPayment: 12, totalAmount: 120, checked: true }]
  });
  const t = WM.storage.calculateAllTabsTotals();
  assert.strictEqual(t.plannedCash, 100);
  assert.strictEqual(t.plannedCredit, 120);
  assert.strictEqual(t.plannedTotal, 220);
  assert.strictEqual(t.spentCash, 100);
  assert.strictEqual(t.spentCredit, 120);
  assert.strictEqual(t.monthlyCreditTotal, 12);
  assert.strictEqual(t.activeCreditsCount, 1);
  assert.strictEqual(t.checkedItemsCount, 2);
  assert.strictEqual(t.totalItemsCount, 2);
});

test('calculateTabTotals делит кредит между вкладками по цене позиций', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [{ id: 'i1', title: 'A', price: 100 }] },
      { id: 't2', name: 'B', categories: [], items: [{ id: 'i2', title: 'B', price: 50 }] }
    ],
    creditBundles: [{ id: 'b1', itemIds: ['i1', 'i2'], months: 10, monthlyPayment: 12, totalAmount: 120 }]
  });
  const st = WM.storage.getState();
  assert.strictEqual(WM.storage.calculateTabTotals(st.tabs[0]).plannedCredit, 80);
  assert.strictEqual(WM.storage.calculateTabTotals(st.tabs[1]).plannedCredit, 40);
});

test('getBundleDetails помечает кросс-вкладочный и одиночный кредит', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [{ id: 'i1', title: 'A', price: 100 }] },
      { id: 't2', name: 'B', categories: [], items: [{ id: 'i2', title: 'B', price: 50 }] }
    ],
    creditBundles: [{ id: 'b1', itemIds: ['i1', 'i2'], totalAmount: 120 }]
  });
  const cross = WM.storage.getBundleDetails(WM.storage.getState().creditBundles[0]);
  assert.strictEqual(cross.isCrossTab, true);
  assert.strictEqual(cross.isSingleItem, false);
  assert.strictEqual(cross.baseSum, 150);
  assert.deepStrictEqual(cross.tabNames.sort(), ['A', 'B']);

  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'A', categories: [], items: [{ id: 'i1', title: 'A', price: 100 }] }],
    creditBundles: [{ id: 'b1', itemIds: ['i1'], totalAmount: 120 }]
  });
  const single = WM.storage.getBundleDetails(WM.storage.getState().creditBundles[0]);
  assert.strictEqual(single.isSingleItem, true);
  assert.strictEqual(single.isCrossTab, false);
  assert.deepStrictEqual(single.tabNames, ['A']);
});

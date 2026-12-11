const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('нагрузка считает кредиты и подписки вместе', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    monthlyIncome: 1000,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 100, totalAmount: 120, checked: true }],
    subscriptions: [{ id: 's1', name: 'Music', amount: 120, period: 'year', active: true }]
  });
  const r = WM.storage.calculateIncomeLoad();
  assert.strictEqual(r.income, 1000);
  assert.strictEqual(r.obligations, 110);
  assert.strictEqual(r.loadPct, 11);
  assert.strictEqual(r.left, 890);
});

test('без дохода нагрузка не считается', () => {
  const WM = bootWM();
  WM.storage.replaceState({ monthlyIncome: 0, tabs: [{ id: 't1', name: 'T', categories: [], items: [] }] });
  const r = WM.storage.calculateIncomeLoad();
  assert.strictEqual(r.hasIncome, false);
  assert.strictEqual(r.loadPct, 0);
});

test('доход меньше обязательств: остаток отрицательный', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    monthlyIncome: 50,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 100, totalAmount: 120, checked: true }]
  });
  const r = WM.storage.calculateIncomeLoad();
  assert.strictEqual(r.left, -50);
  assert.strictEqual(r.loadPct, 200);
});

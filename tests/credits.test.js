const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

function bootWithItem(extra) {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [
      Object.assign({ id: 'i1', categoryId: 'c1', title: 'Чехол', price: 100 }, extra || {})
    ] }]
  });
  return WM;
}

test('saveCreditBundle отклоняет пустой выбор позиций', () => {
  const WM = bootWithItem();
  assert.strictEqual(WM.storage.saveCreditBundle({ itemIds: [] }), null);
  assert.strictEqual(WM.storage.getState().creditBundles.length, 0);
});

test('saveCreditBundle берёт имя позиции и привязывает её к кредиту', () => {
  const WM = bootWithItem();
  const bundle = WM.storage.saveCreditBundle({ itemIds: ['i1'], checked: true });
  assert.strictEqual(bundle.name, 'Чехол');
  const item = WM.storage.findItemAcrossTabs('i1').item;
  assert.strictEqual(item.bundleId, bundle.id);
  assert.strictEqual(item.checked, true);
  assert.ok(item.checkedAt);
});

test('saveCreditBundle для льготного периода обнуляет месяцы и платёж', () => {
  const WM = bootWithItem();
  const bundle = WM.storage.saveCreditBundle({
    itemIds: ['i1'], type: 'grace', months: 12, monthlyPayment: 50, dueDate: '2027-01-10'
  });
  assert.strictEqual(bundle.months, 0);
  assert.strictEqual(bundle.monthlyPayment, 0);
  assert.strictEqual(bundle.dueDate, '2027-01-10');
});

test('saveCreditBundle переносит позицию из старого кредита и помечает старый удалённым', () => {
  const WM = bootWithItem();
  const first = WM.storage.saveCreditBundle({ itemIds: ['i1'] });
  const second = WM.storage.saveCreditBundle({ itemIds: ['i1'] });
  const st = WM.storage.getState();
  assert.strictEqual(st.creditBundles.length, 1);
  assert.strictEqual(st.creditBundles[0].id, second.id);
  assert.ok(st.deleted[first.id]);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.bundleId, second.id);
});

test('toggleBundlePaidOff погашает кредит и его позиции', () => {
  const WM = bootWithItem({ checked: true });
  WM.storage.saveCreditBundle({ itemIds: ['i1'], totalAmount: 120, monthlyPayment: 12, checked: true });
  const bundleId = WM.storage.getState().creditBundles[0].id;
  assert.strictEqual(WM.storage.toggleBundlePaidOff(bundleId, true), true);
  const bundle = WM.storage.getState().creditBundles[0];
  assert.strictEqual(bundle.paidOff, true);
  assert.ok(bundle.paidOffAt);
  assert.strictEqual(bundle.checked, true);
  const globals = WM.storage.calculateGlobalCredits();
  assert.strictEqual(globals.paidOffCount, 1);
  assert.strictEqual(globals.records[0].remainingAmount, 0);
  assert.strictEqual(globals.monthlyTotal, 0);
  WM.storage.toggleBundlePaidOff(bundleId, false);
  assert.strictEqual(WM.storage.getState().creditBundles[0].paidOffAt, '');
});

test('calculateGlobalCredits считает переплату, лимит карты и остаток', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    cardLimit: 1000,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', name: 'B', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 50, totalAmount: 300, checked: true }]
  });
  const g = WM.storage.calculateGlobalCredits();
  assert.strictEqual(g.records[0].overpay, 200);
  assert.strictEqual(g.monthlyTotal, 50);
  assert.strictEqual(g.totalDebtRemaining, 300);
  assert.strictEqual(g.cardLimit, 1000);
  assert.strictEqual(g.cardAvailable, 700);
  assert.strictEqual(g.limitPct, 30);
  assert.strictEqual(g.activeCount, 1);
});

test('calculateGlobalCredits не кладёт льготный период в месячный платёж', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 100 }] }],
    creditBundles: [{
      id: 'b1', name: 'Grace', type: 'grace', itemIds: ['i1'], monthlyPayment: 100,
      totalAmount: 500, dueDate: '2027-01-01', checked: true
    }]
  });
  const g = WM.storage.calculateGlobalCredits();
  assert.strictEqual(g.records[0].monthlyPayment, 0);
  assert.strictEqual(g.monthlyTotal, 0);
  assert.strictEqual(g.graceTotal, 500);
  assert.strictEqual(g.nearestGrace.dueDate, '2027-01-01');
});

test('удаление последней позиции кредита прячет кредит в корзину, восстановление возвращает связку', () => {
  const WM = bootWithItem();
  WM.storage.saveCreditBundle({ itemIds: ['i1'], totalAmount: 120 });
  const bundleId = WM.storage.getState().creditBundles[0].id;
  const itemEntry = WM.storage.moveItemToTrash('i1');
  assert.strictEqual(itemEntry.previousBundleId, bundleId);
  assert.strictEqual(WM.storage.getState().creditBundles.length, 0);
  assert.ok(WM.storage.getTrash().some((e) => e.kind === 'bundle' && e.entityId === bundleId));

  assert.strictEqual(WM.storage.restoreTrashEntry(itemEntry.id), true);
  const bundles = WM.storage.getState().creditBundles;
  assert.strictEqual(bundles.length, 1);
  assert.deepStrictEqual(bundles[0].itemIds, ['i1']);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.bundleId, bundleId);
  assert.ok(!WM.storage.getTrash().some((e) => e.kind === 'bundle' && e.entityId === bundleId));
});

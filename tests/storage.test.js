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

test('бюджет категории сохраняется и чистится', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: '500' }], items: [] }]
  });
  assert.strictEqual(st.tabs[0].categories[0].budget, 500);

  const bad = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: 'javascript' }], items: [] }]
  });
  assert.strictEqual(bad.tabs[0].categories[0].budget, 0);
});

test('бюджет категории переносится в другую вкладку', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C', budget: 500 }], items: [] },
      { id: 't2', name: 'B', categories: [], items: [] }
    ]
  });
  const ok = WM.storage.transferCategory('c1', 't2', 'move');
  assert.strictEqual(ok, true);
  const dst = WM.storage.getState().tabs.find((t) => t.id === 't2');
  assert.strictEqual(dst.categories[0].budget, 500);
});

test('слияние оставляет бюджет более новой категории', () => {
  const WM = bootWM();
  const older = {
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: 100, updatedAt: '2026-01-01T00:00:00.000Z' }], items: [] }]
  };
  const newer = {
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: 200, updatedAt: '2026-02-01T00:00:00.000Z' }], items: [] }]
  };
  const merged = WM.storage.mergeStates(older, newer);
  assert.strictEqual(merged.tabs[0].categories[0].budget, 200);
});

test('восстановление категории из корзины возвращает бюджет', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: 500 }], items: [] }]
  });
  WM.storage.moveCategoryToTrash('c1');
  const entry = WM.storage.getTrash().find((e) => e.kind === 'category');
  assert.ok(entry);
  WM.storage.restoreTrashEntry(entry.id);
  assert.strictEqual(WM.storage.getState().tabs[0].categories[0].budget, 500);
});

test('sanitizeState отбрасывает несуществующие даты и оставляет високосные', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X' }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], startDate: '2026-02-31', firstPaymentDate: '2026-13-01' }],
    subscriptions: [{ id: 's1', name: 'S', amount: 1, period: 'month', nextDate: '2026-04-31' }]
  });
  assert.strictEqual(st.creditBundles[0].startDate, '');
  assert.strictEqual(st.creditBundles[0].firstPaymentDate, '');
  assert.strictEqual(st.subscriptions[0].nextDate, '');

  const ok = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X' }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], startDate: '2028-02-29' }]
  });
  assert.strictEqual(ok.creditBundles[0].startDate, '2028-02-29');
});

test('перенос категории перезаписывает бюджет одноимённой целевой', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C', budget: 500 }], items: [] },
      { id: 't2', name: 'B', categories: [{ id: 'c2', name: 'C', budget: 200 }], items: [] }
    ]
  });
  WM.storage.transferCategory('c1', 't2', 'move');
  const dst = WM.storage.getState().tabs.find((t) => t.id === 't2');
  assert.strictEqual(dst.categories[0].budget, 500);
});

test('копирование категории не трогает бюджет одноимённой целевой', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C', budget: 500 }], items: [] },
      { id: 't2', name: 'B', categories: [{ id: 'c2', name: 'C', budget: 200 }], items: [] }
    ]
  });
  WM.storage.transferCategory('c1', 't2', 'copy');
  const dst = WM.storage.getState().tabs.find((t) => t.id === 't2');
  assert.strictEqual(dst.categories[0].budget, 200);
});

test('checkedAt ставится при отметке и очищается при снятии', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }]
  });
  WM.storage.toggleItemChecked('i1', true);
  assert.ok(st.tabs[0].items[0].checkedAt);
  WM.storage.toggleItemChecked('i1', false);
  assert.strictEqual(st.tabs[0].items[0].checkedAt, '');
});

test('старая отмеченная позиция получает checkedAt из updatedAt', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', checked: true, updatedAt: '2026-11-01T10:00:00.000Z' }] }]
  });
  assert.strictEqual(st.tabs[0].items[0].checkedAt, '2026-11-01T10:00:00.000Z');
});

test('отметка кредита ставит и снимает checkedAt у его позиций', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 10 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 1, totalAmount: 12 }]
  });
  WM.storage.toggleBundleChecked('b1', true);
  assert.ok(WM.storage.findItemAcrossTabs('i1').item.checkedAt);
  WM.storage.toggleBundleChecked('b1', false);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.checkedAt, '');
});

test('восстановление позиции из корзины не теряет checkedAt', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [
      { id: 'i1', categoryId: 'c1', title: 'X', price: 10, checked: true, checkedAt: '2026-11-05T10:00:00.000Z' }
    ] }]
  });
  WM.storage.moveItemToTrash('i1');
  const entry = WM.storage.getTrash().find((e) => e.kind === 'item');
  WM.storage.restoreTrashEntry(entry.id);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.checkedAt, '2026-11-05T10:00:00.000Z');
});

test('архивная позиция не попадает в итоги сводки', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [
      { id: 'i1', categoryId: 'c1', title: 'Archived', price: 100, archived: true },
      { id: 'i2', categoryId: 'c1', title: 'Live', price: 100 }
    ] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1', 'i2'], months: 10, monthlyPayment: 25, totalAmount: 250, checked: true }]
  });
  const tabTotals = WM.storage.calculateTabTotals(st.tabs[0]);
  assert.strictEqual(tabTotals.totalItemsCount, 1);
  assert.strictEqual(tabTotals.plannedCredit, 125);

  const allTotals = WM.storage.calculateAllTabsTotals();
  assert.strictEqual(allTotals.totalItemsCount, 1);
  assert.strictEqual(allTotals.plannedCredit, 125);

  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Archived', price: 100, archived: true }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 12, totalAmount: 120, checked: true }]
  });
  assert.strictEqual(WM.storage.calculateTabTotals(WM.storage.getState().tabs[0]).plannedCredit, 0);
  assert.strictEqual(WM.storage.calculateAllTabsTotals().plannedCredit, 0);
});

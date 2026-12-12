const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const TAB = { id: 't1', name: 'T', categories: [], items: [] };

test('sanitizeState мигрирует кредит старой позиции в глобальный реестр', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{
      id: 'i1', title: 'X', price: 100, checked: true,
      credit: { enabled: true, type: 'installment', months: 10, monthlyPayment: 12, totalAmount: 120 }
    }] }]
  });
  assert.strictEqual(st.creditBundles.length, 1);
  assert.deepStrictEqual(st.creditBundles[0].itemIds, ['i1']);
  assert.strictEqual(st.creditBundles[0].totalAmount, 120);
  assert.strictEqual(st.creditBundles[0].checked, true);
  assert.strictEqual(st.tabs[0].items[0].bundleId, st.creditBundles[0].id);
});

test('sanitizeState переносит кредиты вкладки в глобальный реестр без дублей', () => {
  const WM = bootWM();
  let st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X' }],
      creditBundles: [{ id: 'b1', itemIds: ['i1'], totalAmount: 10 }] }],
    creditBundles: [{ id: 'b1', itemIds: ['i1'], totalAmount: 20 }]
  });
  assert.deepStrictEqual(st.creditBundles.map((b) => b.id), ['b1']);
  assert.strictEqual(st.creditBundles[0].totalAmount, 20);

  st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X' }],
      creditBundles: [{ id: 'b2', itemIds: ['i1'], totalAmount: 30 }] }]
  });
  assert.deepStrictEqual(st.creditBundles.map((b) => b.id), ['b2']);
});

test('sanitizeState отбрасывает кредит без живых позиций', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [TAB],
    creditBundles: [{ id: 'b1', itemIds: ['missing'], totalAmount: 100 }]
  });
  assert.deepStrictEqual(st.creditBundles, []);
});

test('sanitizeState сохраняет режим Все как активную вкладку', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({ activeTabId: '__all__', tabs: [TAB] });
  assert.strictEqual(st.activeTabId, '__all__');
  assert.strictEqual(WM.storage.isAllTabActive(), true);
});

test('load читает сохранённое состояние из localStorage', () => {
  const WM = bootWM();
  WM.storage.replaceState({ monthlyIncome: 42, tabs: [{ id: 't1', name: 'Saved', categories: [], items: [] }] });
  const loaded = WM.storage.load();
  assert.strictEqual(loaded.monthlyIncome, 42);
  assert.strictEqual(loaded.tabs[0].name, 'Saved');
});

test('moveTab и reorderTab двигают вкладку в пределах списка', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [] },
      { id: 't2', name: 'B', categories: [], items: [] },
      { id: 't3', name: 'C', categories: [], items: [] }
    ]
  });
  assert.strictEqual(WM.storage.moveTab('t1', 1), true);
  assert.deepStrictEqual(WM.storage.getState().tabs.map((t) => t.id), ['t2', 't1', 't3']);
  assert.strictEqual(WM.storage.moveTab('t3', 1), false);
  assert.strictEqual(WM.storage.reorderTab(0, 2), true);
  assert.deepStrictEqual(WM.storage.getState().tabs.map((t) => t.id), ['t1', 't3', 't2']);
  assert.strictEqual(WM.storage.reorderTab(-1, 0), false);
});

test('moveTabToTrash не удаляет последнюю вкладку', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.moveTabToTrash(WM.storage.getState().tabs[0].id), null);
  WM.storage.addTab('Second');
  const second = WM.storage.getState().tabs[1];
  assert.ok(WM.storage.moveTabToTrash(second.id));
  assert.strictEqual(WM.storage.getState().tabs.length, 1);
});

test('getLastNonAllTabId помнит последнюю обычную вкладку из режима Все', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [] },
      { id: 't2', name: 'B', categories: [], items: [] }
    ]
  });
  WM.storage.setActiveTab('t2');
  WM.storage.setActiveTab('__all__');
  assert.strictEqual(WM.storage.getLastNonAllTabId(), 't2');
});

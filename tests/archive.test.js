const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('archiveCheckedItems архивирует только отмеченные и пропускает уже архивные', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'A', price: 10, checked: true },
      { id: 'i2', title: 'B', price: 10, checked: false },
      { id: 'i3', title: 'C', price: 10, checked: true, archived: true }
    ] }]
  });
  const count = WM.storage.archiveCheckedItems();
  assert.strictEqual(count, 1);
  const items = WM.storage.getState().tabs[0].items;
  const byId = (id) => items.find((it) => it.id === id);
  assert.strictEqual(byId('i1').archived, true);
  assert.ok(byId('i1').archivedAt);
  assert.strictEqual(byId('i2').archived, false);
  assert.strictEqual(byId('i3').archived, true);
});

test('archiveCheckedItems фильтрует по вкладке', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [{ id: 'i1', title: 'A', checked: true }] },
      { id: 't2', name: 'B', categories: [], items: [{ id: 'i2', title: 'B', checked: true }] }
    ]
  });
  assert.strictEqual(WM.storage.archiveCheckedItems({ tabId: 't1' }), 1);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.archived, true);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i2').item.archived, false);
});

test('archiveCheckedItems фильтрует по оплате: кредит и деньги', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'Cash', price: 10, checked: true },
      { id: 'i2', title: 'Credit', price: 20, checked: true }
    ] }],
    creditBundles: [{ id: 'b1', itemIds: ['i2'], totalAmount: 20 }]
  });
  assert.strictEqual(WM.storage.archiveCheckedItems({ pay: 'credit' }), 1);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.archived, false);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i2').item.archived, true);

  assert.strictEqual(WM.storage.unarchiveAll({ pay: 'credit' }), 1);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i2').item.archived, false);
});

test('unarchiveAll фильтрует по статусу отметки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'Checked', checked: true, archived: true },
      { id: 'i2', title: 'Unchecked', checked: false, archived: true }
    ] }]
  });
  assert.strictEqual(WM.storage.unarchiveAll({ status: 'unchecked' }), 1);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i2').item.archived, false);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.archived, true);

  assert.strictEqual(WM.storage.unarchiveAll({ status: 'checked' }), 1);
  assert.strictEqual(WM.storage.findItemAcrossTabs('i1').item.archived, false);
});

test('unarchiveAll без фильтра возвращает всё из архива', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [
      { id: 'i1', title: 'A', archived: true },
      { id: 'i2', title: 'B', archived: true },
      { id: 'i3', title: 'C' }
    ] }]
  });
  assert.strictEqual(WM.storage.unarchiveAll(), 2);
  assert.strictEqual(WM.storage.getState().tabs[0].items.filter((it) => it.archived).length, 0);
});

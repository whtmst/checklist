const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

function makeLocalStorage() {
  const mem = {};
  return {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { Object.keys(mem).forEach((k) => delete mem[k]); }
  };
}

/* Две вкладки одного браузера: общий localStorage, но своя копия состояния в памяти */
function bootTab(storage) {
  const WM = bootWM(storage);
  WM.storage.load();
  return WM;
}

test('две вкладки добавляют разные позиции: в localStorage союз без потерь', () => {
  const storage = makeLocalStorage();
  const tabA = bootTab(storage);
  const tabB = bootTab(storage);

  const itemA = tabA.storage.saveItem({ title: 'From A', categoryId: '', price: 1 });
  const itemB = tabB.storage.saveItem({ title: 'From B', categoryId: '', price: 2 });

  const saved = JSON.parse(storage.getItem(tabA.CONFIG.STORAGE_KEY));
  const ids = saved.tabs.flatMap((t) => t.items.map((it) => it.id));
  assert.ok(ids.includes(itemA.id), 'позиция вкладки A сохранена');
  assert.ok(ids.includes(itemB.id), 'позиция вкладки B сохранена');
});

test('очистка в одной вкладке не воскресает записью другой', () => {
  const storage = makeLocalStorage();
  const tabA = bootTab(storage);
  const oldItem = tabA.storage.saveItem({ title: 'Old', categoryId: '', price: 1 });
  const tabB = bootTab(storage);

  tabA.storage.resetAll();
  tabB.storage.saveItem({ title: 'Late', categoryId: '', price: 2 });

  const saved = JSON.parse(storage.getItem(tabA.CONFIG.STORAGE_KEY));
  const ids = saved.tabs.flatMap((t) => t.items.map((it) => it.id));
  assert.ok(!ids.includes(oldItem.id), 'удалённая позиция не вернулась');
});

test('сброс в одной вкладке не стирает более новую правку другой', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const reset = WM.storage.resetAll();
  // Другая вкладка успела сохранить позицию позже сброса
  const disk = JSON.parse(JSON.stringify(reset));
  disk.tabs[0].items.push({ id: 'late', title: 'Late', price: 5, updatedAt: new Date(Date.parse(reset.updatedAt) + 1000).toISOString() });
  disk.updatedAt = new Date(Date.parse(reset.updatedAt) + 1000).toISOString();
  global.localStorage.setItem('wm_checklist_state_v1', JSON.stringify(disk));

  const merged = WM.storage.reapplyNewerThanReset(reset, disk);
  assert.strictEqual(merged.tabs[0].items.some((i) => i.id === 'late'), true);
});

test('в local-режиме сброс не оставляет CLEAR_PENDING', () => {
  const WM = bootWM();
  WM.sync = { getProvider: () => 'local' };
  WM.storage.resetAll();
  assert.strictEqual(WM.storage.hasClearPending(), false);
});

test('с подключённым облаком сброс ставит CLEAR_PENDING', () => {
  const WM = bootWM();
  WM.sync = { getProvider: () => 'github' };
  WM.storage.resetAll();
  assert.strictEqual(WM.storage.hasClearPending(), true);
});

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

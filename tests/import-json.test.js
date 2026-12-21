const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

function bootSync() {
  const WM = bootWM();
  delete require.cache[require.resolve('../js/sync.js')];
  require('../js/sync.js');
  return WM;
}

const FILE = JSON.stringify({ tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'From file', price: 10 }] }] });

test('слияние сохраняет локальное и добавляет файл, настройки остаются локальными', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    prefs: { currency: '$' },
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item', updatedAt: '2026-12-01T00:00:00.000Z' }] }]
  });
  WM.storage.mergeImportedState({
    prefs: { currency: '€' },
    tabs: [{ id: 't1', name: 'File', categories: [], items: [{ id: 'i1', title: 'From file', updatedAt: '2026-12-02T00:00:00.000Z' }] }]
  });
  const titles = WM.storage.getState().tabs.flatMap((t) => t.items.map((i) => i.title)).sort();
  assert.deepStrictEqual(titles, ['From file', 'Old item']);
  assert.strictEqual(WM.storage.getCurrency(), '$');
});

test('старый tombstone файла не удаляет более новую локальную позицию', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Newer local', updatedAt: '2026-12-10T00:00:00.000Z' }] }]
  });
  WM.storage.mergeImportedState({
    deleted: { x: '2026-12-01T00:00:00.000Z' },
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [] }]
  });
  assert.strictEqual(WM.storage.getState().tabs[0].items.length, 1);
});

test('слияние сохраняет локальные мета-настройки и активную вкладку', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    activeTabId: 't0',
    cardLimit: 50,
    monthlyIncome: 100,
    prefs: { currency: '€' },
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [] }]
  });
  WM.storage.mergeImportedState({
    activeTabId: 't1',
    cardLimit: 999,
    monthlyIncome: 999,
    updatedAt: '2099-01-01T00:00:00.000Z',
    metaUpdatedAt: '2099-01-01T00:00:00.000Z',
    prefs: { currency: '$' },
    tabs: [{ id: 't1', name: 'File', categories: [], items: [] }]
  });
  const st = WM.storage.getState();
  assert.strictEqual(WM.storage.getCurrency(), '€');
  assert.strictEqual(st.cardLimit, 50);
  assert.strictEqual(st.monthlyIncome, 100);
  assert.strictEqual(st.activeTabId, 't0');
});

test('replace заменяет состояние', () => {
  const WM = bootSync();
  WM.storage.replaceState({ tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item' }] }] });
  WM.sync.importJsonText(FILE, 'replace');
  assert.strictEqual(WM.storage.getState().tabs[0].items[0].title, 'From file');
});

test('merge сохраняет оба набора', () => {
  const WM = bootSync();
  WM.storage.replaceState({ tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item', updatedAt: '2026-12-01T00:00:00.000Z' }] }] });
  WM.sync.importJsonText(FILE, 'merge');
  const titles = WM.storage.getState().tabs.flatMap((t) => t.items.map((i) => i.title)).sort();
  assert.deepStrictEqual(titles, ['From file', 'Old item']);
});

test('битый JSON и JSON без tabs отклоняются', () => {
  const WM = bootSync();
  assert.throws(() => WM.sync.importJsonText('{'), /./);
  assert.throws(() => WM.sync.importJsonText('{"hello":1}'), /./);
});

test('слияние уведомляет подписчиков, чтобы данные ушли в облако', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't0', name: 'Old', categories: [], items: [] }] });
  let notified = 0;
  WM.storage.onChange(function () { notified++; });
  WM.storage.mergeImportedState({ tabs: [{ id: 't1', name: 'File', categories: [], items: [] }] });
  assert.strictEqual(notified, 1);
});

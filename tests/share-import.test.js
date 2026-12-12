const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

function makeSnap(items, overrides) {
  return Object.assign({
    v: 1,
    n: 'Main',
    cur: '₼',
    c: [{ n: 'C', i: items }]
  }, overrides || {});
}

const ITEM = { t: 'X', p: 1, q: '', l: '', s: '', g: [], k: 0, r: 'medium' };

test('импорт создаёт новую вкладку и санитизирует поля', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const snap = makeSnap([
    { t: 'X', p: '5', q: 'n', l: 'javascript:alert(1)', s: '', g: ['https://a/1.png', 'dbx://photos/x'], k: 1, r: 'critical' }
  ]);
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 'new', mode: 'author' });
  const tab = WM.storage.getState().tabs.find((t) => t.id === res.tabId);
  assert.strictEqual(tab.name, 'Main (импорт)');
  assert.strictEqual(tab.items[0].link, '');
  assert.deepStrictEqual(tab.items[0].images, ['https://a/1.png']);
  assert.strictEqual(tab.items[0].priority, 'critical');
  assert.ok(tab.items[0].checkedAt);
});

test('импорт в существующую категорию не трогает кредиты и настройки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'Main', categories: [{ id: 'c1', name: 'Mine' }], items: [{ id: 'i1', categoryId: 'c1', title: 'Own', price: 3 }] }],
    creditBundles: [{ id: 'b1', name: 'Credit', type: 'installment', itemIds: ['i1'], totalAmount: 10 }],
    monthlyIncome: 100,
    prefs: { currency: '€' }
  });
  const snap = makeSnap([ITEM]);
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 't1', mode: 'merge', mergeCategoryId: 'c1' });
  assert.strictEqual(res.tabId, 't1');
  assert.strictEqual(WM.storage.getState().tabs[0].categories.length, 1);
  assert.strictEqual(WM.storage.getState().tabs[0].items.length, 2);
  assert.strictEqual(WM.storage.getState().creditBundles.length, 1);
  assert.deepStrictEqual(WM.storage.getState().creditBundles[0].itemIds, ['i1']);
  assert.strictEqual(WM.storage.getState().monthlyIncome, 100);
  assert.strictEqual(WM.storage.getCurrency(), '€');
});

test('повторный импорт добавляет номер к имени новой вкладки', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const first = WM.storage.importSharedSnapshot(makeSnap([ITEM]), { targetTabId: 'new', mode: 'author' });
  const second = WM.storage.importSharedSnapshot(makeSnap([ITEM]), { targetTabId: 'new', mode: 'author' });
  const names = WM.storage.getState().tabs.map((t) => t.name);
  assert.ok(names.includes('Main (импорт)'));
  assert.ok(names.includes('Main (импорт 2)'));
  assert.notStrictEqual(first.tabId, second.tabId);
});

test('одноимённые категории получают суффикс импорта', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [{ id: 'c1', name: 'C' }], items: [] }] });
  const snap = makeSnap([ITEM], { c: [{ n: 'C', i: [ITEM] }, { n: 'C', i: [ITEM] }] });
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 't1', mode: 'author' });
  const tab = WM.storage.getState().tabs[0];
  const imported = tab.categories.filter((c) => res.categoryIds.includes(c.id));
  assert.deepStrictEqual(imported.map((c) => c.name), ['C (импорт)', 'C (импорт 2)']);
});

test('импорт всегда создаёт новые ID и не тянет настройки из снимка', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }],
    prefs: { currency: '€' },
    cardLimit: 50,
    monthlyIncome: 100
  });
  const snap = makeSnap([
    Object.assign({}, ITEM, { id: 'evil', categoryId: 'evilcat', bundleId: 'evilbundle' })
  ], {
    prefs: { currency: '$' },
    cardLimit: 999,
    monthlyIncome: 999,
    creditBundles: [{ id: 'evilbundle', itemIds: ['evil'] }],
    subscriptions: [{ id: 'evil', name: 'Evil', amount: 1 }]
  });
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 'new', mode: 'author' });
  const st = WM.storage.getState();
  const tab = st.tabs.find((t) => t.id === res.tabId);
  const item = tab.items[0];
  assert.notStrictEqual(item.id, 'evil');
  assert.ok(item.id.startsWith('item_'));
  assert.notStrictEqual(tab.categories[0].id, 'evilcat');
  assert.ok(tab.categories[0].id.startsWith('cat_'));
  assert.strictEqual(item.bundleId, null);
  assert.strictEqual(st.creditBundles.length, 0);
  assert.strictEqual(st.subscriptions.length, 0);
  assert.strictEqual(st.cardLimit, 50);
  assert.strictEqual(st.monthlyIncome, 100);
  assert.strictEqual(st.prefs.currency, '€');
});

test('невалидный снимок и пропавшая целевая вкладка возвращают null', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  assert.strictEqual(WM.storage.importSharedSnapshot(null, { targetTabId: 'new' }), null);
  assert.strictEqual(WM.storage.importSharedSnapshot({ v: 2, n: 'X', c: [] }, { targetTabId: 'new' }), null);
  assert.strictEqual(WM.storage.importSharedSnapshot({ v: 1, n: 'X' }, { targetTabId: 'new' }), null);
  assert.strictEqual(WM.storage.importSharedSnapshot(makeSnap([ITEM]), { targetTabId: 'missing', mode: 'author' }), null);
  assert.strictEqual(WM.storage.getState().tabs.length, 1);
});

test('пустой снимок не создаёт пустую вкладку', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const res = WM.storage.importSharedSnapshot(makeSnap([], { c: [{ n: 'C', i: [] }] }), { targetTabId: 'new', mode: 'author' });
  assert.strictEqual(res, null);
  assert.strictEqual(WM.storage.getState().tabs.length, 1);
});

test('режим слияния без категории создаёт её и чистит невалидные поля', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const res = WM.storage.importSharedSnapshot(
    makeSnap([Object.assign({}, ITEM, { r: 'nope', k: 0, l: 'javascript:x', g: ['dbx://photos/a', 'https://a/1.png', 'https://a/2.png'] })]),
    { targetTabId: 't1', mode: 'merge', mergeCategoryId: 'gone' }
  );
  const tab = WM.storage.getState().tabs[0];
  assert.strictEqual(tab.categories.length, 1);
  assert.strictEqual(tab.categories[0].id, res.categoryIds[0]);
  const item = tab.items[0];
  assert.strictEqual(item.priority, 'medium');
  assert.strictEqual(item.checked, false);
  assert.strictEqual(item.checkedAt, '');
  assert.deepStrictEqual(item.images, ['https://a/1.png']);
});

test('импорт без имени вкладки берёт локализованное имя по умолчанию', () => {
  const WM = bootWM();
  WM.i18n._injectCacheForTest('en', { share_default_tab_name: 'Default tab' });
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const res = WM.storage.importSharedSnapshot(makeSnap([ITEM], { n: '' }), { targetTabId: 'new', mode: 'author' });
  const tab = WM.storage.getState().tabs.find((t) => t.id === res.tabId);
  assert.strictEqual(tab.name, 'Default tab');
});

test('импорт ограничен 200 позициями', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const many = [];
  for (let i = 0; i < 260; i++) many.push(Object.assign({}, ITEM, { t: 'X' + i }));
  const res = WM.storage.importSharedSnapshot(makeSnap(many), { targetTabId: 'new', mode: 'author' });
  const tab = WM.storage.getState().tabs.find((t) => t.id === res.tabId);
  assert.strictEqual(tab.items.length, 200);
});

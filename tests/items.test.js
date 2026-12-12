const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('saveItem обновляет позицию и сохраняет дату покупки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [
      { id: 'i1', categoryId: 'c1', title: 'Old', price: 10, checked: true, checkedAt: '2026-11-01T00:00:00.000Z' }
    ] }]
  });
  const saved = WM.storage.saveItem({
    id: 'i1', title: ' New ', categoryId: 'c1', price: '12.34', checked: true,
    priority: 'critical', store: 'Shop', link: 'javascript:x', note: ' n ',
    images: ['javascript:1', 'https://a/1.png']
  });
  assert.strictEqual(saved.id, 'i1');
  assert.strictEqual(saved.title, 'New');
  assert.strictEqual(saved.price, 12.34);
  assert.strictEqual(saved.checkedAt, '2026-11-01T00:00:00.000Z');
  assert.strictEqual(saved.priority, 'critical');
  assert.strictEqual(saved.store, 'Shop');
  assert.strictEqual(saved.link, '');
  assert.strictEqual(saved.note, 'n');
  assert.deepStrictEqual(saved.images, ['https://a/1.png']);
});

test('saveItem создаёт отмеченную позицию с датой покупки', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [] }] });
  const item = WM.storage.saveItem({ title: 'X', categoryId: 'c1', price: 5, checked: true });
  assert.ok(item.id.startsWith('item_'));
  assert.strictEqual(item.checked, true);
  assert.ok(item.checkedAt);
  assert.strictEqual(WM.storage.getState().tabs[0].items.length, 1);
});

test('saveItem снимает дату покупки при снятии галочки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [
      { id: 'i1', categoryId: 'c1', title: 'X', price: 5, checked: true, checkedAt: '2026-11-01T00:00:00.000Z' }
    ] }]
  });
  const saved = WM.storage.saveItem({ id: 'i1', title: 'X', categoryId: 'c1', price: 5, checked: false });
  assert.strictEqual(saved.checkedAt, '');
});

test('transferItem переносит позицию в одноимённую категорию другой вкладки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 5 }] },
      { id: 't2', name: 'B', categories: [], items: [] }
    ]
  });
  assert.strictEqual(WM.storage.transferItem('i1', 't2', '__create_same__', 'move'), true);
  const st = WM.storage.getState();
  const src = st.tabs.find((t) => t.id === 't1');
  const dst = st.tabs.find((t) => t.id === 't2');
  assert.strictEqual(src.items.length, 0);
  assert.strictEqual(dst.categories.length, 1);
  assert.strictEqual(dst.categories[0].name, 'C');
  assert.strictEqual(dst.items.length, 1);
  assert.strictEqual(dst.items[0].id, 'i1');
  assert.strictEqual(dst.items[0].categoryId, dst.categories[0].id);
});

test('transferItem в режиме копии создаёт новый ID и не трогает исходник', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 5 }] },
      { id: 't2', name: 'B', categories: [{ id: 'c2', name: 'D' }], items: [] }
    ]
  });
  assert.strictEqual(WM.storage.transferItem('i1', 't2', 'c2', 'copy'), true);
  const st = WM.storage.getState();
  assert.strictEqual(st.tabs.find((t) => t.id === 't1').items.length, 1);
  const copied = st.tabs.find((t) => t.id === 't2').items[0];
  assert.notStrictEqual(copied.id, 'i1');
  assert.strictEqual(copied.categoryId, 'c2');
});

test('transferCategory в режиме копии дублирует позиции с новыми ID', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'A', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 5 }] },
      { id: 't2', name: 'B', categories: [], items: [] }
    ]
  });
  assert.strictEqual(WM.storage.transferCategory('c1', 't2', 'copy'), true);
  const st = WM.storage.getState();
  assert.strictEqual(st.tabs.find((t) => t.id === 't1').items.length, 1);
  const copied = st.tabs.find((t) => t.id === 't2').items[0];
  assert.notStrictEqual(copied.id, 'i1');
  assert.strictEqual(copied.title, 'X');
});

test('hasTabName и hasCategoryName сравнивают без учёта регистра и пробелов', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: ' Main ', categories: [{ id: 'c1', name: 'Food' }], items: [] }]
  });
  assert.strictEqual(WM.storage.hasTabName(' main '), true);
  assert.strictEqual(WM.storage.hasTabName('main', 't1'), false);
  assert.strictEqual(WM.storage.hasCategoryName(' food ', null, 't1'), true);
  assert.strictEqual(WM.storage.hasCategoryName('food', 'c1', 't1'), false);
  assert.strictEqual(WM.storage.hasCategoryName(''), false);
});

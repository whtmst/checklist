const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const TAB = { id: 't1', name: 'T', categories: [], items: [] };
const DAY = 24 * 60 * 60 * 1000;

test('sanitizeTrash разворачивает старую запись категории в отдельные сущности', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [TAB],
    trash: [{
      id: 'tr1',
      kind: 'category',
      entityId: 'c1',
      deletedAt: '2026-12-01T00:00:00.000Z',
      origin: { tabId: 't1', tabName: 'T' },
      payload: {
        category: { id: 'c1', name: 'C', budget: 100 },
        items: [{ id: 'i1', title: 'X', price: 5 }]
      }
    }]
  });
  const trash = WM.storage.getTrash();
  const cat = trash.find((e) => e.kind === 'category');
  const item = trash.find((e) => e.kind === 'item');
  assert.ok(cat);
  assert.ok(item);
  assert.strictEqual(cat.entityId, 'c1');
  assert.strictEqual(cat.payload.budget, 100);
  assert.strictEqual(item.entityId, 'i1');
  assert.strictEqual(item.groupId, cat.groupId);
});

test('sanitizeTrash оставляет более новую запись той же сущности', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [TAB],
    trash: [
      { id: 'tr1', kind: 'item', entityId: 'i1', deletedAt: '2026-12-01T00:00:00.000Z', payload: { id: 'i1', title: 'Old' } },
      { id: 'tr2', kind: 'item', entityId: 'i1', deletedAt: '2026-12-02T00:00:00.000Z', payload: { id: 'i1', title: 'New' } }
    ]
  });
  const trash = WM.storage.getTrash();
  assert.strictEqual(trash.length, 1);
  assert.strictEqual(trash[0].payload.title, 'New');
});

test('purgeExpiredTrash удаляет старые записи и возвращает фото', () => {
  const WM = bootWM();
  const old = new Date(Date.now() - 40 * DAY).toISOString();
  WM.storage.replaceState({
    tabs: [TAB],
    trash: [
      { id: 'tr1', kind: 'item', entityId: 'i1', deletedAt: old, payload: { id: 'i1', images: ['https://a/1.png'] } },
      { id: 'tr2', kind: 'subscription', entityId: 's1', payload: { id: 's1', name: 'S' } }
    ]
  });
  const refs = WM.storage.purgeExpiredTrash(Date.now());
  assert.deepStrictEqual(refs, ['https://a/1.png']);
  const trash = WM.storage.getTrash();
  assert.strictEqual(trash.length, 1);
  assert.strictEqual(trash[0].kind, 'subscription');
});

test('emptyTrash по фильтру не ставит общую отметку очистки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [TAB],
    trash: [
      { id: 'tr1', kind: 'item', entityId: 'i1', payload: { id: 'i1' } },
      { id: 'tr2', kind: 'subscription', entityId: 's1', payload: { id: 's1', name: 'S' } }
    ]
  });
  WM.storage.emptyTrash(['item']);
  assert.strictEqual(WM.storage.getTrash().length, 1);
  assert.strictEqual(WM.storage.getTrash()[0].kind, 'subscription');
  assert.strictEqual(WM.storage.getState().trashClearedAt, '');

  WM.storage.emptyTrash();
  assert.strictEqual(WM.storage.getTrash().length, 0);
  assert.ok(WM.storage.getState().trashClearedAt);
});

test('setTrashRetentionDays принимает только известные сроки', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.getTrashRetentionDays(), 30);
  assert.strictEqual(WM.storage.setTrashRetentionDays(10), false);
  assert.strictEqual(WM.storage.getTrashRetentionDays(), 30);
  assert.strictEqual(WM.storage.setTrashRetentionDays(7), true);
  assert.strictEqual(WM.storage.getTrashRetentionDays(), 7);
  assert.strictEqual(WM.storage.setTrashRetentionDays(365), true);
  assert.strictEqual(WM.storage.getTrashRetentionDays(), 365);
});

test('restoreTrashGroup возвращает вкладку с категорией и позицией', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [
      { id: 't1', name: 'Main', categories: [], items: [] },
      { id: 't2', name: 'Work', categories: [{ id: 'c2', name: 'C' }], items: [{ id: 'i2', categoryId: 'c2', title: 'X', price: 5 }] }
    ]
  });
  const tabEntry = WM.storage.moveTabToTrash('t2');
  assert.ok(tabEntry);
  assert.strictEqual(WM.storage.getState().tabs.length, 1);

  const res = WM.storage.restoreTrashGroup(tabEntry.groupId);
  assert.strictEqual(res.restored, true);
  const tab = WM.storage.getState().tabs.find((t) => t.id === 't2');
  assert.ok(tab);
  assert.strictEqual(tab.categories.length, 1);
  assert.strictEqual(tab.items.length, 1);
  assert.strictEqual(tab.items[0].categoryId, tab.categories[0].id);
});

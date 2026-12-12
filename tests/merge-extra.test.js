const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const FEB = '2026-02-01T00:00:00.000Z';
const JAN = '2026-01-01T00:00:00.000Z';

test('слияние склеивает одноимённые категории и переносит позиции на оставшуюся', () => {
  const WM = bootWM();
  const local = {
    updatedAt: FEB,
    tabs: [{
      id: 't1', name: 'Home', updatedAt: FEB,
      categories: [{ id: 'c1', name: 'Cats', updatedAt: FEB }],
      items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 5, updatedAt: FEB }]
    }]
  };
  const remote = {
    updatedAt: JAN,
    tabs: [{
      id: 't1', name: 'Home', updatedAt: JAN,
      categories: [{ id: 'c2', name: 'Cats', updatedAt: JAN }],
      items: []
    }]
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs.length, 1);
  assert.strictEqual(merged.tabs[0].categories.length, 1);
  assert.strictEqual(merged.tabs[0].categories[0].id, 'c1');
  assert.strictEqual(merged.tabs[0].items[0].categoryId, 'c1');
  assert.ok(merged.deleted['c2']);
});

test('слияние склеивает одноимённые вкладки и сохраняет их позиции', () => {
  const WM = bootWM();
  const local = { updatedAt: FEB, tabs: [{ id: 't1', name: 'Home', categories: [], items: [], updatedAt: FEB }] };
  const remote = {
    updatedAt: JAN,
    tabs: [{ id: 't2', name: 'Home', categories: [], items: [{ id: 'i1', title: 'X', price: 5, updatedAt: JAN }], updatedAt: JAN }]
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs.length, 1);
  assert.strictEqual(merged.tabs[0].id, 't1');
  assert.strictEqual(merged.tabs[0].items.length, 1);
  assert.strictEqual(merged.tabs[0].items[0].id, 'i1');
});

test('слияние переносит активную вкладку при склейке по имени', () => {
  const WM = bootWM();
  const local = {
    updatedAt: JAN,
    activeTabId: 't2',
    tabs: [
      { id: 't1', name: 'A', categories: [], items: [], updatedAt: JAN },
      { id: 't2', name: 'Home', categories: [], items: [], updatedAt: JAN }
    ]
  };
  const remote = {
    updatedAt: FEB,
    tabs: [{ id: 't3', name: 'Home', categories: [], items: [], updatedAt: FEB }]
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs.length, 2);
  assert.strictEqual(merged.activeTabId, 't3');
});

test('слияние не воскрешает очищенную корзину, но оставляет более новые записи', () => {
  const WM = bootWM();
  const local = {
    updatedAt: FEB,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [] }],
    trash: [
      { id: 'tr1', kind: 'item', entityId: 'i9', deletedAt: '2026-01-01T00:00:00.000Z', payload: { id: 'i9' } },
      { id: 'tr2', kind: 'item', entityId: 'i10', deletedAt: '2026-03-01T00:00:00.000Z', payload: { id: 'i10' } }
    ]
  };
  const remote = {
    updatedAt: FEB,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [] }],
    trashPurged: { 'item:i9': '2026-02-01T00:00:00.000Z' }
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.ok(!merged.trash.some((e) => e.entityId === 'i9'));
  assert.ok(merged.trash.some((e) => e.entityId === 'i10'));
});

test('слияние учитывает общую отметку очистки корзины', () => {
  const WM = bootWM();
  const local = {
    updatedAt: FEB,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [] }],
    trash: [{ id: 'tr1', kind: 'item', entityId: 'i9', deletedAt: '2026-01-01T00:00:00.000Z', payload: { id: 'i9' } }]
  };
  const remote = {
    updatedAt: FEB,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [] }],
    trashClearedAt: '2026-02-01T00:00:00.000Z'
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.deepStrictEqual(merged.trash, []);
});

test('слияние берёт метаданные с более новой стороны', () => {
  const WM = bootWM();
  const tab = { id: 't1', name: 'T', categories: [], items: [] };
  const newerLocal = WM.storage.mergeStates(
    { updatedAt: FEB, metaUpdatedAt: FEB, cardLimit: 100, monthlyIncome: 500, tabs: [tab] },
    { updatedAt: JAN, metaUpdatedAt: JAN, cardLimit: 50, monthlyIncome: 100, tabs: [tab] }
  );
  assert.strictEqual(newerLocal.cardLimit, 100);
  assert.strictEqual(newerLocal.monthlyIncome, 500);

  const newerRemote = WM.storage.mergeStates(
    { updatedAt: JAN, metaUpdatedAt: JAN, cardLimit: 100, monthlyIncome: 500, tabs: [tab] },
    { updatedAt: FEB, metaUpdatedAt: FEB, cardLimit: 50, monthlyIncome: 100, tabs: [tab] }
  );
  assert.strictEqual(newerRemote.cardLimit, 50);
  assert.strictEqual(newerRemote.monthlyIncome, 100);
});

test('слияние снимает tombstone живой сущности', () => {
  const WM = bootWM();
  const local = {
    updatedAt: FEB,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Live', price: 5, updatedAt: FEB }] }]
  };
  const remote = {
    updatedAt: JAN,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Old', price: 5, updatedAt: JAN }] }],
    deleted: { i1: JAN }
  };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs[0].items.length, 1);
  assert.strictEqual(merged.tabs[0].items[0].title, 'Live');
  assert.strictEqual(merged.deleted['i1'], undefined);
});

test('слияние кредитов оставляет более новую версию', () => {
  const WM = bootWM();
  const tab = { id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 5 }] };
  const merged = WM.storage.mergeStates(
    { updatedAt: FEB, tabs: [tab], creditBundles: [{ id: 'b1', itemIds: ['i1'], totalAmount: 100, updatedAt: FEB }] },
    { updatedAt: JAN, tabs: [tab], creditBundles: [{ id: 'b1', itemIds: ['i1'], totalAmount: 50, updatedAt: JAN }] }
  );
  assert.strictEqual(merged.creditBundles.length, 1);
  assert.strictEqual(merged.creditBundles[0].totalAmount, 100);
});

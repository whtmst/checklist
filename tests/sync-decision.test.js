const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

function bootSync() {
  const WM = bootWM();
  delete require.cache[require.resolve('../js/sync.js')];
  require('../js/sync.js');
  return WM;
}

test('isResetState: пустое состояние - сброс, с данными - нет', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.isResetState(WM.storage.getState()), true);
  assert.strictEqual(WM.storage.isResetState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'X' }] }] }), false);
  assert.strictEqual(WM.storage.isResetState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }], creditBundles: [{ id: 'b1', itemIds: ['x'] }] }), false);
});

test('decidePullAction: правила', () => {
  const WM = bootSync();
  const decide = WM.sync.decidePullAction;
  assert.strictEqual(decide({ hasRemote: false }), 'skip');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: true }), 'skip');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: false, remoteLooksReset: false }), 'merge');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: false, remoteLooksReset: true }), 'replace');
});

test('равные updatedAt пропускают пул: локальное считается актуальным', () => {
  const WM = bootSync();
  assert.strictEqual(WM.sync.decidePullAction({ hasRemote: true, sameUpdatedAt: true, remoteLooksReset: false }), 'skip');
});

test('офлайн: пул не запускается', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1', autoSync: true });
  const original = Object.getOwnPropertyDescriptor(global, 'navigator');
  const originalDoc = global.document;
  Object.defineProperty(global, 'navigator', { value: { onLine: false }, configurable: true, writable: true });
  global.document = { hidden: false };
  const calls = [];
  mockFetch({ updatedAt: '2030-01-01T00:00:00.000Z', tabs: [] }, calls, WM.CONFIG.GIST_FILENAME);
  try {
    const result = await WM.sync.checkForRemoteUpdates(true);
    assert.strictEqual(result, false);
    assert.deepStrictEqual(calls, []);
  } finally {
    if (original) Object.defineProperty(global, 'navigator', original);
    else delete global.navigator;
    if (originalDoc) global.document = originalDoc;
    else delete global.document;
  }
});

test('isResetState: tombstone, мусор и не-массивы не считаются сбросом', () => {
  const WM = bootWM();
  const emptyTab = { tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] };
  assert.strictEqual(WM.storage.isResetState({ ...emptyTab, deleted: { i1: '2026-01-01T00:00:00.000Z' } }), false);
  assert.strictEqual(WM.storage.isResetState({ ...emptyTab, trashPurged: { 'item:i1': '2026-01-01T00:00:00.000Z' } }), false);
  assert.strictEqual(WM.storage.isResetState({ ...emptyTab, trashClearedAt: '2026-01-01T00:00:00.000Z' }), false);
  assert.strictEqual(WM.storage.isResetState({ ...emptyTab, creditBundles: { b1: true } }), false);
  assert.strictEqual(WM.storage.isResetState({}), false);
});

function mockFetch(remoteState, calls, filename) {
  global.fetch = async (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    calls.push(method);
    const headers = { get: () => null };
    if (method === 'PATCH' || method === 'POST') {
      return { ok: true, status: 200, headers, json: async () => ({ id: 'g1' }) };
    }
    return {
      ok: true,
      status: 200,
      headers,
      json: async () => ({ files: { [filename]: { content: JSON.stringify(remoteState) } } })
    };
  };
}

test('checkForRemoteUpdates: обычное удалённое изменение сливается и отправляется одним push', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  const calls = [];
  mockFetch({
    updatedAt: '2026-01-01T00:00:00.000Z',
    tabs: [{ id: 'tr', name: 'Remote', categories: [], items: [{ id: 'ir', title: 'Remote item', price: 5, updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
  const items = WM.storage.getState().tabs.flatMap((t) => t.items);
  assert.ok(items.some((it) => it.id === 'ir'));
});

test('checkForRemoteUpdates: удалённая очистка заменяет локальное без push', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, true);
  const calls = [];
  mockFetch({
    updatedAt: '2030-01-01T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET']);
  assert.strictEqual(WM.storage.getState().tabs[0].items.length, 0);
});

test('checkForRemoteUpdates: одинаковый updatedAt пропускает пул', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  const calls = [];
  const local = WM.storage.getState();
  mockFetch({ updatedAt: local.updatedAt, tabs: local.tabs }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, false);
  assert.deepStrictEqual(calls, ['GET']);
});

test('checkForRemoteUpdates: не отправляет повторно, если облако новее локального', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    updatedAt: '2026-01-01T00:00:00.000Z',
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, true);
  const calls = [];
  mockFetch({
    updatedAt: '2026-01-02T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [{ id: 'i2', title: 'Remote', updatedAt: '2026-01-02T00:00:00.000Z' }] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const first = await WM.sync.checkForRemoteUpdates(true);
  const second = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(first, true);
  assert.strictEqual(second, false);
  assert.deepStrictEqual(calls, ['GET', 'GET']);
  const items = WM.storage.getState().tabs.flatMap((t) => t.items);
  assert.ok(items.some((it) => it.id === 'i1'));
  assert.ok(items.some((it) => it.id === 'i2'));
});

test('checkForRemoteUpdates: очистка в облаке не стирает локальные правки с pending', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, true);
  global.localStorage.setItem('wm_checklist_pending_sync_v1', '1');
  const calls = [];
  mockFetch({
    updatedAt: '2030-01-01T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
  const items = WM.storage.getState().tabs.flatMap((t) => t.items);
  assert.ok(items.some((it) => it.id === 'i1'));
});

test('pushToCloud: очистка уходит в облако без предварительного чтения', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  WM.storage.resetAll();
  const calls = [];
  mockFetch({
    updatedAt: '2030-01-01T00:00:00.000Z',
    tabs: [{ id: 'tr', name: 'Remote', categories: [], items: [{ id: 'ir', title: 'Remote', updatedAt: '2030-01-01T00:00:00.000Z' }] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  await WM.sync.pushToCloud(true);

  assert.deepStrictEqual(calls, ['PATCH']);
  assert.strictEqual(WM.storage.hasClearPending(), false);
});

test('pushToCloud: без маркера очистки сначала читает облако', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, true);
  const calls = [];
  mockFetch({
    updatedAt: '2026-06-01T00:00:00.000Z',
    tabs: [{ id: 'tr', name: 'Remote', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  await WM.sync.pushToCloud(true);

  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
});

test('pushToCloud: маркер очистки остаётся при ошибке отправки', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  WM.storage.resetAll();
  global.fetch = async () => ({
    ok: false,
    status: 500,
    headers: { get: () => null },
    text: async () => 'boom',
    json: async () => ({})
  });

  await assert.rejects(WM.sync.pushToCloud(true));
  assert.strictEqual(WM.storage.hasClearPending(), true);
});

test('scheduleAutoPush: local-провайдер не ставит pending', () => {
  const WM = bootSync();
  assert.strictEqual(WM.sync.hasPendingChanges(), false);

  WM.sync.scheduleAutoPush();

  assert.strictEqual(WM.sync.hasPendingChanges(), false);
});

test('checkForRemoteUpdates: удалённая очистка старше локальной правки не стирает данные', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    updatedAt: '2031-01-01T00:00:00.000Z',
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2031-01-01T00:00:00.000Z' }] }]
  }, true);
  const calls = [];
  mockFetch({
    updatedAt: '2030-01-01T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
  const items = WM.storage.getState().tabs.flatMap((t) => t.items);
  assert.ok(items.some((it) => it.id === 'i1'));
});

test('checkForRemoteUpdates: старая очистка не сбрасывает настройки и не добавляет пустую вкладку', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    updatedAt: '2026-01-05T00:00:00.000Z',
    metaUpdatedAt: '2026-01-01T00:00:00.000Z',
    prefs: { currency: 'EUR' },
    tabs: [{ id: 't1', name: 'Groceries', categories: [], items: [{ id: 'i1', title: 'Milk', updatedAt: '2026-01-05T00:00:00.000Z' }] }]
  }, true);
  const calls = [];
  mockFetch({
    updatedAt: '2026-01-02T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
  assert.strictEqual(WM.storage.getCurrency(), 'EUR');
  assert.strictEqual(WM.storage.getState().tabs.length, 1);
});

test('pushToCloud: очистка в облаке не сбрасывает настройки при отправке локальных правок', async () => {
  const WM = bootSync();
  WM.sync.saveSettings({ provider: 'github', token: 't', gistId: 'g1' });
  global.document = { hidden: false };
  WM.storage.replaceState({
    updatedAt: '2026-01-01T00:00:00.000Z',
    metaUpdatedAt: '2026-01-01T00:00:00.000Z',
    prefs: { currency: 'EUR' },
    tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'Local', updatedAt: '2026-01-01T00:00:00.000Z' }] }]
  }, true);
  global.localStorage.setItem('wm_checklist_pending_sync_v1', '1');
  const calls = [];
  mockFetch({
    updatedAt: '2030-01-01T00:00:00.000Z',
    metaUpdatedAt: '2030-01-01T00:00:00.000Z',
    tabs: [{ id: 't2', name: 'Main', categories: [], items: [] }]
  }, calls, WM.CONFIG.GIST_FILENAME);

  const changed = await WM.sync.checkForRemoteUpdates(true);

  assert.strictEqual(changed, true);
  assert.deepStrictEqual(calls, ['GET', 'PATCH']);
  assert.strictEqual(WM.storage.getCurrency(), 'EUR');
  assert.strictEqual(WM.storage.getState().tabs.length, 1);
});

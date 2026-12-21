const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const PENDING_KEY = 'wm_checklist_pending_sync_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

function makeLocalStorage() {
  const mem = {};
  return {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { Object.keys(mem).forEach((k) => delete mem[k]); }
  };
}

/* Общее облако и журнал запросов: устройства видят один remote */
let remote = null;
let calls = [];

function installFetchMock(WM) {
  const filename = WM.CONFIG.GIST_FILENAME;
  global.fetch = async (url, opts) => {
    const method = (opts && opts.method) || 'GET';
    calls.push(method);
    const headers = { get: () => null };
    if (method === 'PATCH' || method === 'POST') {
      const body = JSON.parse(opts.body);
      remote = JSON.parse(body.files[filename].content);
      return { ok: true, status: 200, headers, json: async () => ({ id: 'g1' }) };
    }
    return {
      ok: true,
      status: 200,
      headers,
      json: async () => ({ files: { [filename]: { content: JSON.stringify(remote) } } })
    };
  };
}

/* Одно устройство: свой WM, свой localStorage, свой экземпляр sync.js */
function bootDevice() {
  const storage = makeLocalStorage();
  const WM = bootWM(storage);
  WM.storage.load();
  delete require.cache[require.resolve('../js/sync.js')];
  require('../js/sync.js');
  WM.sync.saveSettings({ provider: 'github', token: 'test-token', gistId: 'g1' });
  return { WM, storage };
}

/* Действие от имени устройства: подменяем общие localStorage и document */
async function act(dev, fn) {
  global.localStorage = dev.storage;
  global.document = { hidden: false };
  return await fn();
}

function ts(daysAgo) {
  return new Date(Date.now() - daysAgo * DAY_MS).toISOString();
}

function baseItem(id, title, daysAgo) {
  return {
    id,
    categoryId: 'c1',
    title,
    price: 10,
    checked: false,
    archived: false,
    priority: 'medium',
    store: 'Store',
    createdAt: ts(40),
    updatedAt: ts(daysAgo === undefined ? 30 : daysAgo)
  };
}

function baseline(items) {
  return {
    updatedAt: ts(30),
    metaUpdatedAt: ts(30),
    tabs: [{
      id: 't1',
      name: 'Main',
      updatedAt: ts(30),
      categories: [{ id: 'c1', name: 'General', collapsed: false, budget: 0, updatedAt: ts(30) }],
      items: items || []
    }]
  };
}

async function seed(dev, raw) {
  return act(dev, () => dev.WM.storage.replaceState(JSON.parse(JSON.stringify(raw)), true));
}

/* Два синхронизированных устройства и одно облако */
async function startDevices(raw) {
  const A = bootDevice();
  const B = bootDevice();
  installFetchMock(A.WM);
  calls = [];
  remote = null;
  await seed(A, raw);
  remote = JSON.parse(JSON.stringify(A.WM.storage.getState()));
  await seed(B, remote);
  return { A, B };
}

/* Явный timestamp: результат не зависит от скорости машины */
async function stamp(dev, fn) {
  return act(dev, () => {
    const s = dev.WM.storage.getState();
    fn(s);
    dev.WM.storage.replaceState(s, true);
  });
}

function setPending(dev) {
  dev.storage.setItem(PENDING_KEY, '1');
}

/* «Выход в сеть»: авто-проверка облака */
async function online(dev) {
  return act(dev, () => dev.WM.sync.checkForRemoteUpdates(true));
}

function allItems(WM) {
  return WM.storage.getState().tabs.flatMap((t) => t.items);
}

function remoteItems() {
  return remote.tabs.flatMap((t) => t.items);
}

function findItem(WM, id) {
  return allItems(WM).find((it) => it.id === id);
}

test('сценарий 1: правки A и B на разных позициях обе живы после выхода A в сеть', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'First'), baseItem('i2', 'Second')]));

  await act(B, () => B.WM.storage.saveItem({ id: 'i2', title: 'B edit', categoryId: 'c1', price: 10 }));
  setPending(B);
  await online(B);

  await act(A, () => A.WM.storage.saveItem({ id: 'i1', title: 'A edit', categoryId: 'c1', price: 10 }));
  setPending(A);
  await online(A);

  /* Явный timestamp: иначе два слияния в одну миллисекунду дают равный updatedAt и пул пропускается */
  await stamp(B, (s) => { s.updatedAt = ts(25); });
  await online(B);

  [
    ['A', allItems(A.WM)],
    ['B', allItems(B.WM)],
    ['remote', remoteItems()]
  ].forEach(([where, list]) => {
    assert.ok(list.some((it) => it.id === 'i1' && it.title === 'A edit'), where + ': правка A жива');
    assert.ok(list.some((it) => it.id === 'i2' && it.title === 'B edit'), where + ': правка B жива');
  });
});

test('сценарий 2: удаление на A не воскрешает старую правку B', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Original', 20)]));

  await act(B, () => B.WM.storage.saveItem({ id: 'i1', title: 'B old edit', categoryId: 'c1', price: 10 }));
  await stamp(B, (s) => {
    s.updatedAt = ts(19);
    s.tabs[0].items[0].updatedAt = ts(19);
  });

  await act(A, () => A.WM.storage.moveItemToTrash('i1'));
  setPending(A);
  await online(A);

  await online(B);

  assert.strictEqual(findItem(A.WM, 'i1'), undefined, 'A: позиция удалена');
  assert.strictEqual(findItem(B.WM, 'i1'), undefined, 'B: старая правка не воскресла');
  assert.ok(!remoteItems().some((it) => it.id === 'i1'), 'remote: позиция удалена');
});

test('сценарий 3: более новая правка B побеждает удаление A', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Original', 30)]));

  await act(A, () => A.WM.storage.moveItemToTrash('i1'));
  await stamp(A, (s) => {
    s.updatedAt = ts(10);
    s.deleted.i1 = ts(10);
  });
  setPending(A);
  await online(A);

  await act(B, () => B.WM.storage.saveItem({ id: 'i1', title: 'B newer', categoryId: 'c1', price: 10 }));
  await stamp(B, (s) => {
    s.updatedAt = ts(9);
    s.tabs[0].items[0].updatedAt = ts(9);
  });
  setPending(B);
  await online(B);

  /* Явный timestamp: не зависим от совпадения миллисекунд у двух слияний */
  await stamp(A, (s) => { s.updatedAt = ts(12); });
  await online(A);

  assert.strictEqual(findItem(A.WM, 'i1').title, 'B newer', 'A: правка вернулась');
  assert.strictEqual(findItem(B.WM, 'i1').title, 'B newer', 'B: правка на месте');
  assert.strictEqual(remoteItems().find((it) => it.id === 'i1').title, 'B newer', 'remote: правка B');
});

test('сценарий 4: при правке одного товара побеждает более новый updatedAt', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Base', 30)]));

  await act(A, () => A.WM.storage.saveItem({ id: 'i1', title: 'A version', categoryId: 'c1', price: 10 }));
  await stamp(A, (s) => {
    s.updatedAt = ts(10);
    s.tabs[0].items[0].updatedAt = ts(10);
  });
  setPending(A);
  await online(A);

  await act(B, () => B.WM.storage.saveItem({ id: 'i1', title: 'B version', categoryId: 'c1', price: 10 }));
  await stamp(B, (s) => {
    s.updatedAt = ts(9);
    s.tabs[0].items[0].updatedAt = ts(9);
  });
  setPending(B);
  await online(B);

  /* Явный timestamp: не зависим от совпадения миллисекунд у двух слияний */
  await stamp(A, (s) => { s.updatedAt = ts(12); });
  await online(A);

  assert.strictEqual(findItem(A.WM, 'i1').title, 'B version', 'A: версия B');
  assert.strictEqual(findItem(B.WM, 'i1').title, 'B version', 'B: версия B');
  assert.strictEqual(remoteItems().find((it) => it.id === 'i1').title, 'B version', 'remote: версия B');
});

test('сценарий 5: перенос позиции в другую вкладку не дублирует её', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Movable', 30)]));

  const second = await act(A, () => A.WM.storage.addTab('Second'));
  const secondId = second.id;
  await act(A, () => A.WM.storage.transferItem('i1', secondId, '__create_same__', 'move'));
  await stamp(A, (s) => {
    const tab = s.tabs.find((t) => t.id === secondId);
    tab.items.forEach((it) => { it.updatedAt = ts(5); });
    s.updatedAt = ts(5);
  });
  setPending(A);
  await online(A);

  await online(B);

  assert.strictEqual(allItems(A.WM).filter((it) => it.id === 'i1').length, 1, 'A: одна копия');
  assert.strictEqual(allItems(B.WM).filter((it) => it.id === 'i1').length, 1, 'B: одна копия');
  assert.strictEqual(
    B.WM.storage.getState().tabs.find((t) => t.id === secondId).items.filter((it) => it.id === 'i1').length,
    1,
    'B: позиция в новой вкладке'
  );
  assert.strictEqual(remoteItems().filter((it) => it.id === 'i1').length, 1, 'remote: одна копия');
});

test('сценарий 6: очистка B применяется на A без изменений', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Data', 30)]));

  calls = [];
  await act(B, () => B.WM.storage.resetAll());
  setPending(B);
  await online(B);
  assert.deepStrictEqual(calls, ['PATCH'], 'очистка отправляется без чтения облака');

  await online(A);

  assert.strictEqual(allItems(A.WM).length, 0, 'A: очищено');
  assert.strictEqual(allItems(B.WM).length, 0, 'B: очищено');
  assert.strictEqual(remoteItems().length, 0, 'remote: очищено');
});

test('сценарий 7: очистка B не стирает pending-правки A, A отправляет их обратно', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'Shared', 30)]));

  await act(A, () => A.WM.storage.saveItem({ id: 'i1', title: 'A keep', categoryId: 'c1', price: 10 }));
  setPending(A);

  await act(B, () => B.WM.storage.resetAll());
  setPending(B);
  await online(B);

  await online(A);

  assert.ok(allItems(A.WM).some((it) => it.title === 'A keep'), 'A: правка сохранена');
  assert.ok(remoteItems().some((it) => it.title === 'A keep'), 'remote: правка A отправлена обратно');
  assert.strictEqual(allItems(B.WM).length, 0, 'B: остаётся очищенным');
});

test('сценарий 8: восстановление на A переживает окончательную очистку корзины на B', async () => {
  const { A, B } = await startDevices(baseline([baseItem('i1', 'To delete', 30)]));

  /* B удаляет позицию и отправляет tombstone более старый, чем будущее восстановление */
  await act(B, () => B.WM.storage.moveItemToTrash('i1'));
  await stamp(B, (s) => {
    s.updatedAt = ts(20);
    s.deleted.i1 = ts(20);
  });
  setPending(B);
  await online(B);

  /* A получает удаление */
  await online(A);
  assert.strictEqual(findItem(A.WM, 'i1'), undefined, 'A: удаление получено');

  /* A восстанавливает позицию из корзины, восстановление новее tombstone */
  const aEntry = A.WM.storage.getTrash().find((e) => e.kind === 'item' && e.entityId === 'i1');
  await act(A, () => A.WM.storage.restoreTrashEntry(aEntry.id));
  await stamp(A, (s) => {
    s.updatedAt = ts(5);
    s.tabs.flatMap((t) => t.items).filter((it) => it.id === 'i1').forEach((it) => { it.updatedAt = ts(5); });
  });
  setPending(A);
  await online(A);

  /* B окончательно очищает корзину */
  const bEntry = B.WM.storage.getTrash().find((e) => e.kind === 'item' && e.entityId === 'i1');
  await act(B, () => B.WM.storage.purgeTrashEntry(bEntry.id));
  setPending(B);
  await online(B);

  await online(A);

  assert.ok(findItem(A.WM, 'i1'), 'A: восстановленная позиция жива');
  assert.ok(findItem(B.WM, 'i1'), 'B: после пула позиция вернулась');
  assert.ok(remoteItems().some((it) => it.id === 'i1'), 'remote: позиция жива');
});

const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('слияние не воскрешает удалённую позицию', () => {
  const WM = bootWM();
  const local = { tabs: [{ id: 't1', name: 'T', categories: [], items: [] }], deleted: { i1: new Date().toISOString() } };
  const remote = { tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Old', updatedAt: '2026-01-01T00:00:00.000Z' }] }] };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs[0].items.length, 0);
});

test('слияние склеивает одноимённые вкладки', () => {
  const WM = bootWM();
  const local = { tabs: [{ id: 't1', name: 'Home', categories: [], items: [] }] };
  const remote = { tabs: [{ id: 't2', name: 'Home', categories: [], items: [] }] };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs.length, 1);
});

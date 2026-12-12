const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const TAB = { id: 't1', name: 'T', categories: [], items: [] };

test('подписки: только активные, месячный и годовой эквивалент, ближайшая дата', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [TAB],
    subscriptions: [
      { id: 's1', name: 'A', amount: 10, period: 'month', nextDate: '2026-05-01', active: true },
      { id: 's2', name: 'B', amount: 120, period: 'year', nextDate: '2026-04-01', active: true },
      { id: 's3', name: 'C', amount: 99, period: 'month', nextDate: '2026-03-01', active: false }
    ]
  });
  const totals = WM.storage.calculateSubscriptionTotals();
  assert.strictEqual(totals.monthly, 20);
  assert.strictEqual(totals.yearly, 240);
  assert.strictEqual(totals.activeCount, 2);
  assert.strictEqual(totals.totalCount, 3);
  assert.strictEqual(totals.nearestDate, '2026-04-01');
});

test('недельная подписка переводится в месячный эквивалент', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcSubscriptionMonthly(12, 'week'), 52);
  assert.strictEqual(WM.utils.calcSubscriptionMonthly(120, 'year'), 10);
  assert.strictEqual(WM.utils.calcSubscriptionMonthly(5, 'month'), 5);
  assert.strictEqual(WM.utils.calcSubscriptionMonthly('5', 'unknown'), 5);
});

test('добавление подписки санитизирует поля и включает по умолчанию', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [TAB] });
  const sub = WM.storage.addSubscription({ name: '  Netflix  ', amount: '9.999', period: 'year', nextDate: '2026-13-40' });
  assert.strictEqual(sub.name, 'Netflix');
  assert.strictEqual(sub.amount, 10);
  assert.strictEqual(sub.period, 'year');
  assert.strictEqual(sub.nextDate, '');
  assert.strictEqual(sub.active, true);
  assert.strictEqual(WM.storage.getSubscriptions().length, 1);
});

test('обновление подписки меняет только переданные поля и чинит период', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [TAB] });
  const sub = WM.storage.addSubscription({ name: 'Music', amount: 10, period: 'month' });
  const updated = WM.storage.updateSubscription(sub.id, { amount: 5, period: 'bad' });
  assert.strictEqual(updated.name, 'Music');
  assert.strictEqual(updated.amount, 5);
  assert.strictEqual(updated.period, 'month');
  assert.strictEqual(WM.storage.updateSubscription('missing', { amount: 1 }), null);
});

test('переключатель активности подписки меняет флаг', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [TAB] });
  const sub = WM.storage.addSubscription({ name: 'Music', amount: 10 });
  assert.strictEqual(WM.storage.toggleSubscriptionActive(sub.id), true);
  assert.strictEqual(WM.storage.getSubscriptions()[0].active, false);
  assert.strictEqual(WM.storage.toggleSubscriptionActive('missing'), false);
});

test('удалённая подписка уходит в корзину и восстанавливается', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [TAB] });
  const sub = WM.storage.addSubscription({ name: 'Music', amount: 10, period: 'year' });
  const entry = WM.storage.deleteSubscription(sub.id);
  assert.strictEqual(entry.kind, 'subscription');
  assert.strictEqual(WM.storage.getSubscriptions().length, 0);
  assert.strictEqual(WM.storage.restoreTrashEntry(entry.id), true);
  const restored = WM.storage.getSubscriptions();
  assert.strictEqual(restored.length, 1);
  assert.strictEqual(restored[0].name, 'Music');
  assert.strictEqual(restored[0].amount, 10);
  assert.strictEqual(restored[0].period, 'year');
});

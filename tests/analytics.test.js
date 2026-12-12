const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

const DEC_FROM = Date.parse('2026-12-01T00:00:00.000Z');
const DEC_TO = Date.parse('2026-12-31T23:59:59.999Z');

test('аналитика разносит позиции по категориям и не дублирует кредит', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{
      id: 't1', name: 'Home',
      categories: [{ id: 'c1', name: 'Gear' }, { id: 'c2', name: 'Food' }],
      items: [
        { id: 'i1', categoryId: 'c1', title: 'A', price: 100, checked: true, checkedAt: '2026-12-01T10:00:00.000Z' },
        { id: 'i2', categoryId: 'c2', title: 'B', price: 50, checked: true, checkedAt: '2026-12-02T10:00:00.000Z' },
        { id: 'i3', categoryId: 'c1', title: 'C', price: 30, checked: false }
      ]
    }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 12, totalAmount: 120 }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: DEC_FROM, toMs: DEC_TO });
  assert.strictEqual(a.itemsCount, 2);
  assert.strictEqual(a.grandTotal, 170);
  assert.strictEqual(a.cashTotal, 50);
  assert.strictEqual(a.creditTotal, 120);
  const gear = a.byCategory.find((x) => x.name === 'Gear');
  assert.strictEqual(gear.total, 120);
});

test('архивная купленная позиция участвует в аналитике', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{
      id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }],
      items: [{ id: 'i1', categoryId: 'c1', title: 'A', price: 100, checked: true, archived: true, checkedAt: '2026-12-05T10:00:00.000Z' }]
    }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: DEC_FROM, toMs: DEC_TO });
  assert.strictEqual(a.itemsCount, 1);
  assert.strictEqual(a.grandTotal, 100);
});

test('пустой диапазон возвращает нули и пустые списки', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'A', price: 100, checked: true, checkedAt: '2026-11-05T10:00:00.000Z' }] }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: DEC_FROM, toMs: DEC_TO });
  assert.strictEqual(a.itemsCount, 0);
  assert.strictEqual(a.grandTotal, 0);
  assert.deepStrictEqual(a.byCategory, []);
  assert.deepStrictEqual(a.byTab, []);
});

test('границы месяца считаются по локальной дате', () => {
  const WM = bootWM();
  const from = new Date(2026, 11, 1).getTime();
  const to = new Date(2026, 11, 31, 23, 59, 59, 999).getTime();
  const firstDay = new Date(2026, 11, 1, 0, 30).toISOString();
  const lastDay = new Date(2026, 11, 31, 23, 30).toISOString();
  WM.storage.replaceState({
    tabs: [{
      id: 't1', name: 'T', categories: [],
      items: [
        { id: 'i1', title: 'First', price: 10, checked: true, checkedAt: firstDay },
        { id: 'i2', title: 'Last', price: 20, checked: true, checkedAt: lastDay }
      ]
    }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: from, toMs: to });
  assert.strictEqual(a.itemsCount, 2);
  assert.strictEqual(a.grandTotal, 30);
});

test('нулевые границы диапазона означают всё время', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Old', price: 70, checked: true, checkedAt: '2024-01-05T10:00:00.000Z' }] }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: 0, toMs: 0 });
  assert.strictEqual(a.itemsCount, 1);
  assert.strictEqual(a.grandTotal, 70);
});

test('снятая галочка исключает позицию даже с сохранённой датой', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'A', price: 100, checked: false, checkedAt: '2026-12-05T10:00:00.000Z' }] }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: DEC_FROM, toMs: DEC_TO });
  assert.strictEqual(a.itemsCount, 0);
  assert.strictEqual(a.grandTotal, 0);
});

test('подписки группируются по имени и считаются в месячном эквиваленте', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [] }],
    subscriptions: [
      { id: 's1', name: 'Spotify', amount: 10, period: 'month', active: true },
      { id: 's2', name: 'Spotify', amount: 120, period: 'year', active: true },
      { id: 's3', name: 'Netflix', amount: 15, period: 'month', active: false }
    ]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: 0, toMs: 0 });
  assert.strictEqual(a.subsMonthly, 20);
  assert.strictEqual(a.subscriptions.length, 1);
  assert.strictEqual(a.subscriptions[0].name, 'Spotify');
  assert.strictEqual(a.subscriptions[0].monthly, 20);
});

test('analyticsRange: локальные границы месяца, прошлого месяца и всё время', () => {
  const WM = bootWM();
  const dec = new Date(2026, 11, 12, 15, 30);
  const month = WM.utils.analyticsRange('month', dec);
  assert.strictEqual(month.fromMs, new Date(2026, 11, 1).getTime());
  assert.strictEqual(month.toMs, new Date(2026, 11, 31, 23, 59, 59, 999).getTime());

  const prev = WM.utils.analyticsRange('prev', new Date(2027, 0, 5));
  assert.strictEqual(prev.fromMs, new Date(2026, 11, 1).getTime());
  assert.strictEqual(prev.toMs, new Date(2026, 11, 31, 23, 59, 59, 999).getTime());

  assert.deepStrictEqual(WM.utils.analyticsRange('all', dec), { fromMs: 0, toMs: 0 });
});

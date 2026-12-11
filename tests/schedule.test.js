const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('график на 10 месяцев считает процент и конец', () => {
  const WM = bootWM();
  const s = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000);
  assert.strictEqual(s.totalMonths, 10);
  // Проверяем ISO-дату, а не подпись: подпись зависит от языка интерфейса
  assert.strictEqual(s.endDate, '2026-11-15');
  assert.strictEqual(s.elapsedMonths + s.remainingMonths, s.totalMonths);
  assert.strictEqual(s.isFinished, s.remainingMonths === 0);
  assert.ok(s.paidPct >= 0 && s.paidPct <= 100);
});

test('без даты старта график не строится', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcCreditSchedule('', 10, 100, 1000), null);
});

test('firstPaymentDate сохраняется как дата и чистится от мусора', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], firstPaymentDate: '2027-02-01' }]
  });
  assert.strictEqual(st.creditBundles[0].firstPaymentDate, '2027-02-01');

  const bad = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], firstPaymentDate: 'javascript:x' }]
  });
  assert.strictEqual(bad.creditBundles[0].firstPaymentDate, '');
});

test('будущий первый платёж: 0 прошедших месяцев и полный остаток', () => {
  const WM = bootWM();
  const future = new Date(); future.setMonth(future.getMonth() + 2);
  const d = future.toISOString().slice(0, 10);
  const s = WM.utils.calcCreditSchedule('2026-01-01', 12, 100, 1200, d);
  assert.strictEqual(s.elapsedMonths, 0);
  assert.strictEqual(s.remainingMonths, 12);
  assert.strictEqual(s.remainingAmount, 1200);
});

test('дата первого платежа в прошлом: прошедшие месяцы считаются от неё', () => {
  const WM = bootWM();
  const past = new Date(); past.setMonth(past.getMonth() - 3);
  const d = past.toISOString().slice(0, 10);
  const s = WM.utils.calcCreditSchedule('2025-01-01', 12, 100, 1200, d);
  assert.ok(s.elapsedMonths >= 2 && s.elapsedMonths <= 4);
});

test('без firstPaymentDate график прежний', () => {
  const WM = bootWM();
  const a = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000);
  const b = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000, '');
  assert.deepStrictEqual(a, b);
});

test('без даты оформления график строится от даты первого платежа', () => {
  const WM = bootWM();
  const future = new Date(); future.setMonth(future.getMonth() + 2);
  const d = future.toISOString().slice(0, 10);
  const s = WM.utils.calcCreditSchedule('', 12, 100, 1200, d);
  assert.ok(s);
  assert.strictEqual(s.totalMonths, 12);
  assert.strictEqual(s.startFormatted, WM.utils.formatDate(d));
});

test('конец месяца зажимается: 31 января + 1 месяц = 28/29 февраля', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcCreditSchedule('2026-01-01', 2, 100, 200, '2026-01-31').endDate, '2026-02-28');
  assert.strictEqual(WM.utils.calcCreditSchedule('2028-01-01', 2, 100, 200, '2028-01-31').endDate, '2028-02-29');
});

test('платёж сегодня ещё не считается прошедшим', () => {
  const WM = bootWM();
  const now = new Date();
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  const today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const s = WM.utils.calcCreditSchedule('2026-01-01', 3, 100, 300, today);
  assert.strictEqual(s.elapsedMonths, 0);
  assert.strictEqual(s.remainingMonths, 3);
  assert.strictEqual(s.paidPct, 0);
});

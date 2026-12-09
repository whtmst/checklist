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

const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

/* Локальная дата со сдвигом в днях: тест не зависит от часового пояса машины */
function localIso(offsetDays) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

test('льготный период: пустая или битая дата даёт null', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcGraceStatus(''), null);
  assert.strictEqual(WM.utils.calcGraceStatus('2026-12'), null);
  assert.strictEqual(WM.utils.calcGraceStatus('not-a-date'), null);
});

test('льготный период: сегодня не просрочен, но срочный', () => {
  const WM = bootWM();
  const today = localIso(0);
  const s = WM.utils.calcGraceStatus(today);
  assert.strictEqual(s.daysLeft, 0);
  assert.strictEqual(s.isOverdue, false);
  assert.strictEqual(s.isUrgent, true);
  assert.strictEqual(s.dueDate, today);
  assert.strictEqual(s.dueFormatted, WM.utils.formatDate(today));
});

test('льготный период: завтра срочный, через 8 дней уже нет', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcGraceStatus(localIso(1)).isUrgent, true);
  assert.strictEqual(WM.utils.calcGraceStatus(localIso(7)).isUrgent, true);
  const far = WM.utils.calcGraceStatus(localIso(8));
  assert.strictEqual(far.daysLeft, 8);
  assert.strictEqual(far.isUrgent, false);
  assert.strictEqual(far.isOverdue, false);
});

test('льготный период: вчера уже просрочен', () => {
  const WM = bootWM();
  const s = WM.utils.calcGraceStatus(localIso(-1));
  assert.strictEqual(s.daysLeft, -1);
  assert.strictEqual(s.isOverdue, true);
  assert.strictEqual(s.isUrgent, false);
});

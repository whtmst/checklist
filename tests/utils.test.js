const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('sanitizeUrl пропускает только http и https', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.sanitizeUrl('https://example.com/x'), 'https://example.com/x');
  assert.strictEqual(WM.utils.sanitizeUrl('javascript:alert(1)'), '');
  assert.strictEqual(WM.utils.sanitizeUrl('data:text/html,x'), '');
});

test('sanitizeImageUrl пропускает dbx-путь и отбрасывает обход каталога', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.sanitizeImageUrl('dbx://photos/itm_1/a.webp'), 'dbx://photos/itm_1/a.webp');
  assert.strictEqual(WM.utils.sanitizeImageUrl('dbx://photos/../secret'), '');
});

test('toNumber округляет и не пускает отрицательные', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.toNumber('12.345'), 12.35);
  assert.strictEqual(WM.utils.toNumber(-5), 0);
  assert.strictEqual(WM.utils.toNumber('abc'), 0);
});

test('monthlyFinanceTotal складывает кредиты и подписки без ошибок округления', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.monthlyFinanceTotal(0.1, 0.2), 0.3);
  assert.strictEqual(WM.utils.monthlyFinanceTotal(1500, 49.99), 1549.99);
  assert.strictEqual(WM.utils.monthlyFinanceTotal(0, 0), 0);
  assert.strictEqual(WM.utils.monthlyFinanceTotal('abc', 10), 10);
});

test('nextCreditPaymentDate: ближайший платёж не раньше сегодня', () => {
  const WM = bootWM();
  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();
  const todayIso = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  // Платёж сегодня ещё не прошедший - возвращается сегодняшняя дата
  assert.strictEqual(WM.utils.nextCreditPaymentDate(todayIso, 12), todayIso);
  assert.strictEqual(WM.utils.nextCreditPaymentDate('', 12), '');
  assert.strictEqual(WM.utils.nextCreditPaymentDate('2020-01-01', 12), '');
  const future = new Date(); future.setMonth(future.getMonth() + 2);
  const futureIso = future.toISOString().slice(0, 10);
  assert.strictEqual(WM.utils.nextCreditPaymentDate(futureIso, 12), futureIso);
});

test('donutLengths: доли не выходят за окружность, сумма равна окружности', () => {
  const WM = bootWM();
  const lens = WM.utils.donutLengths([10, 10, 10], 100);
  assert.strictEqual(lens.length, 3);
  assert.ok(lens.every((v) => v >= 0));
  assert.ok(Math.abs(lens.reduce((s, v) => s + v, 0) - 100) < 1e-9);
  assert.deepStrictEqual(WM.utils.donutLengths([0, 5], 100), [0, 100]);
});

test('shareLengthLevel: пороги 1900 и 8000', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.shareLengthLevel(1900), 'ok');
  assert.strictEqual(WM.utils.shareLengthLevel(1901), 'over');
  assert.strictEqual(WM.utils.shareLengthLevel(8000), 'over');
  assert.strictEqual(WM.utils.shareLengthLevel(8001), 'blocked');
});

test('isActivationKey: Enter и пробел активируют, остальное нет', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.isActivationKey('Enter'), true);
  assert.strictEqual(WM.utils.isActivationKey(' '), true);
  assert.strictEqual(WM.utils.isActivationKey('Spacebar'), true);
  assert.strictEqual(WM.utils.isActivationKey('Escape'), false);
  assert.strictEqual(WM.utils.isActivationKey('Tab'), false);
});

test('shareLengthLevel берёт пороги из WM.CONFIG', () => {
  const WM = bootWM();
  assert.strictEqual(WM.CONFIG.SHARE_SOFT_LIMIT, 1900);
  assert.strictEqual(WM.CONFIG.SHARE_HARD_LIMIT, 8000);
  WM.CONFIG.SHARE_SOFT_LIMIT = 100;
  WM.CONFIG.SHARE_HARD_LIMIT = 200;
  assert.strictEqual(WM.utils.shareLengthLevel(100), 'ok');
  assert.strictEqual(WM.utils.shareLengthLevel(101), 'over');
  assert.strictEqual(WM.utils.shareLengthLevel(201), 'blocked');
});

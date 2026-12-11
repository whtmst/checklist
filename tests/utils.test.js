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

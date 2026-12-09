const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./wm-env');

test('все модули загружаются и WM собран', () => {
  const WM = bootWM();
  assert.ok(WM.storage);
  assert.ok(WM.utils);
  assert.ok(WM.i18n);
});

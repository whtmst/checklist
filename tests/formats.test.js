const test = require('node:test');
const assert = require('node:assert');

function boot(lang) {
  global.window = {};
  const mem = {};
  global.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; }
  };
  delete require.cache[require.resolve('../js/config.js')];
  require('../js/config.js');
  const WM = global.window.WMChecklist;
  WM.i18n = { getLang: () => lang, t: (k) => k };
  WM.storage = { getCurrency: () => '₼' };
  return WM;
}

test('по умолчанию все форматы в режиме auto', () => {
  const WM = boot('ru');
  assert.deepStrictEqual(WM.utils.getFormatPrefs(), {
    number: 'auto', date: 'auto', time: 'auto', currencyPosition: 'auto'
  });
});

test('переопределение сохраняется и читается заново', () => {
  const WM = boot('ru');
  WM.utils.setFormatPrefs({ number: 'comma_dot', time: '12h' });
  assert.strictEqual(WM.utils.getFormatPrefs().number, 'comma_dot');
  assert.strictEqual(WM.utils.getFormatPrefs().time, '12h');
  assert.strictEqual(WM.utils.getFormatPrefs().date, 'auto');
});

test('деньги: русский формат по умолчанию', () => {
  const WM = boot('ru');
  assert.strictEqual(WM.utils.formatMoney(1234.5), '1 234,50 ₼');
  assert.strictEqual(WM.utils.formatMoney(0), '0,00 ₼');
  assert.strictEqual(WM.utils.formatMoney(-1234.5), '-1 234,50 ₼');
});

test('деньги: английский формат ставит символ вперёд', () => {
  const WM = boot('en');
  WM.storage = { getCurrency: () => '$' };
  assert.strictEqual(WM.utils.formatMoney(1234.5), '$\u20091,234.50');
});

test('деньги: переданный символ валюты важнее текущего', () => {
  const WM = boot('en');
  WM.storage = { getCurrency: () => '₼' };
  assert.strictEqual(WM.utils.formatMoney(1234.5, '$'), '$\u20091,234.50');
});

test('деньги: азербайджанский формат', () => {
  const WM = boot('az');
  assert.strictEqual(WM.utils.formatMoney(1234.5), '1.234,50 ₼');
});

test('даты: ДД.ММ.ГГГГ, ММ/ДД/ГГГГ и снова ДД.ММ.ГГГГ', () => {
  assert.strictEqual(boot('ru').utils.formatDate('2026-12-09'), '09.12.2026');
  assert.strictEqual(boot('en').utils.formatDate('2026-12-09'), '12/09/2026');
  assert.strictEqual(boot('az').utils.formatDate('2026-12-09'), '09.12.2026');
  assert.strictEqual(boot('ru').utils.formatDate(''), '');
});

test('время: 24 часа и 12 часов с полуночью', () => {
  assert.strictEqual(boot('ru').utils.formatTime('2026-12-09T22:21:00'), '22:21');
  assert.strictEqual(boot('en').utils.formatTime('2026-12-09T22:21:00'), '10:21 PM');
  assert.strictEqual(boot('en').utils.formatTime('2026-12-09T00:10:00'), '12:10 AM');
  assert.strictEqual(boot('en').utils.formatTime('2026-12-09T12:10:00'), '12:10 PM');
});

test('переопределение формата важнее языка', () => {
  const WM = boot('ru');
  WM.utils.setFormatPrefs({ number: 'comma_dot', date: 'mdy_slash', time: '12h', currencyPosition: 'before' });
  assert.strictEqual(WM.utils.formatMoney(1234.5), '₼\u20091,234.50');
  assert.strictEqual(WM.utils.formatDate('2026-12-09'), '12/09/2026');
});

test('деньги: префиксный символ отделяется микроотступом', () => {
  const WM = boot('en');
  WM.storage = { getCurrency: () => '₼' };
  assert.strictEqual(WM.utils.formatMoney(1234.5), '₼\u20091,234.50');
  WM.storage = { getCurrency: () => '$' };
  assert.strictEqual(WM.utils.formatMoney(1234.5), '$\u20091,234.50');
});

test('деньги: минус стоит до символа валюты', () => {
  const WM = boot('en');
  WM.storage = { getCurrency: () => '$' };
  assert.strictEqual(WM.utils.formatMoney(-1234.5), '-$\u20091,234.50');
});

test('деньги: пустой и длинный символ валюты', () => {
  const WM = boot('ru');
  WM.utils.getCurrency = () => '';
  assert.strictEqual(WM.utils.formatMoney(12.5), '12,50');
  WM.utils.getCurrency = () => 'USDT';
  assert.strictEqual(WM.utils.formatMoney(1234.5), '1 234,50 USDT');
});

test('смена языка после старта меняет формат без перезагрузки', () => {
  const WM = boot('ru');
  assert.strictEqual(WM.utils.formatMoney(1234.5), '1 234,50 ₼');
  WM.i18n.getLang = () => 'en';
  assert.strictEqual(WM.utils.formatMoney(1234.5), '₼\u20091,234.50');
});

test('дата: пресет ГГГГ-ММ-ДД и невалидные значения', () => {
  const WM = boot('ru');
  WM.utils.setFormatPrefs({ date: 'ymd_dash' });
  assert.strictEqual(WM.utils.formatDate('2026-12-09'), '2026-12-09');
  assert.strictEqual(WM.utils.formatDate('2026-12-9'), '');
  assert.strictEqual(WM.utils.formatDate('not-a-date'), '');
});

test('setFormatPrefs игнорирует неизвестные и пустые значения', () => {
  const WM = boot('ru');
  WM.utils.setFormatPrefs({ number: 'nonsense', date: '', time: '12h' });
  assert.strictEqual(WM.utils.getFormatPrefs().number, 'auto');
  assert.strictEqual(WM.utils.getFormatPrefs().date, 'auto');
  assert.strictEqual(WM.utils.getFormatPrefs().time, '12h');
});

test('разделители чисел следуют выбранному формату', () => {
  const WM = boot('ru');
  assert.deepStrictEqual(WM.utils.getNumberSeparators(), { group: ' ', decimal: ',' });
  WM.i18n.getLang = () => 'en';
  assert.deepStrictEqual(WM.utils.getNumberSeparators(), { group: ',', decimal: '.' });
  WM.utils.setFormatPrefs({ number: 'dot_comma' });
  assert.deepStrictEqual(WM.utils.getNumberSeparators(), { group: '.', decimal: ',' });
});

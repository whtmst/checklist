const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('ошибка квоты доходит до подписчика и запоминается', () => {
  const WM = bootWM();
  const calls = [];
  WM.storage.onPersistError((info) => calls.push(info));

  const original = global.localStorage.setItem;
  global.localStorage.setItem = () => {
    const e = new Error('quota');
    e.name = 'QuotaExceededError';
    throw e;
  };
  try {
    WM.storage.addTab('Temp');
  } finally {
    global.localStorage.setItem = original;
  }

  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0].key, 'wm_checklist_state_v1');
  assert.match(calls[0].error, /quota/i);
  assert.ok(WM.storage.getLastPersistError());
});

test('успешное сохранение не поднимает ошибку', () => {
  const WM = bootWM();
  WM.storage.addTab('Ok');
  assert.strictEqual(WM.storage.getLastPersistError(), null);
});

test('storagePressure: пороги 70 и 90 процентов', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.storagePressure(10, 100), 'ok');
  assert.strictEqual(WM.utils.storagePressure(69, 100), 'ok');
  assert.strictEqual(WM.utils.storagePressure(70, 100), 'warn');
  assert.strictEqual(WM.utils.storagePressure(90, 100), 'danger');
  assert.strictEqual(WM.utils.storagePressure(0, 0), 'ok');
});

test('повторная ошибка не дёргает подписчика снова, успех сбрасывает серию', () => {
  const WM = bootWM();
  const calls = [];
  WM.storage.onPersistError((info) => calls.push(info));
  const original = global.localStorage.setItem;
  const fail = () => {
    const e = new Error('quota');
    e.name = 'QuotaExceededError';
    throw e;
  };

  try {
    global.localStorage.setItem = fail;
    WM.storage.addTab('Fail 1');
    WM.storage.addTab('Fail 2');
  } finally {
    global.localStorage.setItem = original;
  }
  assert.strictEqual(calls.length, 1);

  WM.storage.addTab('Ok');
  assert.strictEqual(WM.storage.getLastPersistError(), null);

  try {
    global.localStorage.setItem = fail;
    WM.storage.addTab('Fail 3');
  } finally {
    global.localStorage.setItem = original;
  }
  assert.strictEqual(calls.length, 2);
});

test('storageBytes считает ключи и значения в UTF-16', () => {
  const WM = bootWM();
  const fake = {
    length: 2,
    key: (i) => ['a', 'bb'][i] || null,
    getItem: (k) => ({ a: '1234', bb: '5' }[k])
  };
  // (1 + 4) * 2 + (2 + 1) * 2 = 16
  assert.strictEqual(WM.utils.storageBytes(fake), 16);
  assert.strictEqual(WM.utils.storageBytes(null), 0);
  assert.strictEqual(WM.utils.storageBytes({}), 0);
});

test('storageQuotaBytes не превышает лимит localStorage', () => {
  const WM = bootWM();
  const cap = WM.CONFIG.LOCAL_STORAGE_QUOTA_BYTES;
  assert.strictEqual(WM.utils.storageQuotaBytes(0), cap);
  assert.strictEqual(WM.utils.storageQuotaBytes(2 * WM.CONFIG.MB_BYTES), 2 * WM.CONFIG.MB_BYTES);
  assert.strictEqual(WM.utils.storageQuotaBytes(500 * WM.CONFIG.MB_BYTES), cap);
});

test('megabytes округляет байты до целых МБ', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.megabytes(0), '0');
  assert.strictEqual(WM.utils.megabytes(WM.CONFIG.MB_BYTES), '1');
  assert.strictEqual(WM.utils.megabytes(1.6 * WM.CONFIG.MB_BYTES), '2');
  assert.strictEqual(WM.utils.megabytes(-5), '0');
});

test('shouldWarnStorage: ok молчит, тот же уровень только по force', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.shouldWarnStorage('ok', '', false), false);
  assert.strictEqual(WM.utils.shouldWarnStorage('warn', '', false), true);
  assert.strictEqual(WM.utils.shouldWarnStorage('warn', 'warn', false), false);
  assert.strictEqual(WM.utils.shouldWarnStorage('warn', 'warn', true), true);
  assert.strictEqual(WM.utils.shouldWarnStorage('danger', 'warn', false), true);
});

test('уровень предупреждения переживает перезагрузку', () => {
  const first = bootWM();
  assert.strictEqual(first.storage.getStorageWarnLevel(), '');
  first.storage.setStorageWarnLevel('danger');
  // Вторая загрузка модулей с тем же localStorage - как перезапуск приложения
  const saved = global.localStorage;
  const second = bootWM(saved);
  assert.strictEqual(second.storage.getStorageWarnLevel(), 'danger');
  second.storage.setStorageWarnLevel('ok');
  assert.strictEqual(second.storage.getStorageWarnLevel(), '');
});

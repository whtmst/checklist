# Защита от переполнения хранилища и `persist()` - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Обязательный навык исполнения: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Ошибка квоты `localStorage` больше не теряется молча, приложение просит у браузера постоянное хранилище и предупреждает пользователя заранее, когда место кончается.

**Architecture:** `WM.storage.persist` возвращает результат и сообщает об ошибке подписчикам; `WM.storage.onPersistError` регистрирует обработчик, `getLastPersistError` отдаёт последнюю ошибку. Чистый расчёт уровня заполнения - `WM.utils.storagePressure(used, quota)`. `js/app.js` при старте вызывает `navigator.storage.persist()`, проверяет `estimate()` и показывает тост через существующую систему уведомлений.

**Tech Stack:** vanilla JS, `localStorage`, `navigator.storage`, `node:test`.

**Spec:** обсуждение 2026-12-20: квота ~5 МБ, нужна страховка и предупреждения через тосты; `persist()` вызывать на старте.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все новые строки - в ru/en/az.
- Схема данных `wm_checklist_state_v1` не меняется.
- Без новых зависимостей.
- Ошибка сохранения не должна ломать текущее действие пользователя: данные остаются в памяти, интерфейс не падает.
- `CACHE_NAME` поднять, если меняется app shell (`index.html`, локали).

## Review Focus

- **Приватный режим.** `navigator.storage.persist()` может бросить или вернуть `false`; приложение не должно падать и не должно назойливо повторять это.
- **Нет `estimate()`.** В старом браузере API может отсутствовать - проверка тихо пропускается.
- **Ошибка квоты.** После `QuotaExceededError` пользователь видит предупреждение один раз, а не на каждый чих.
- **Ложный успех.** Если сохранение не удалось, нельзя показывать обычный тост «сохранено».
- **Дублирование напоминаний.** Уже есть баннер о бэкапе; новый тост не должен с ним спорить или появляться одновременно каждый раз.

---

### Task 1: `persist` сообщает об ошибке

**Files:**
- Modify: `js/storage.js` (`persist`, экспорт `WM.storage`)
- Test: `tests/storage-quota.test.js`

**Interfaces:**
- Produces:
  - `WM.storage.onPersistError(fn) -> void`
  - `WM.storage.getLastPersistError() -> { at: string, key: string, error: string } | null`
  - `persist` внутренне возвращает `boolean`.

- [ ] **Step 1: Падающий тест**

```js
// tests/storage-quota.test.js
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
  WM.storage.addTab('Temp');
  global.localStorage.setItem = original;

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
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-quota.test.js`
Expected: FAIL, `WM.storage.onPersistError is not a function`.

- [ ] **Step 3: Реализовать**

В `storage.js` рядом с `persist`:
```js
var persistErrorListeners = [];
var lastPersistError = null;

function persist(skipNotify, keepUpdatedAt) {
  if (!keepUpdatedAt) {
    state.updatedAt = nowIso();
  }
  var saved = true;
  try {
    localStorage.setItem(WM.CONFIG.STORAGE_KEY, JSON.stringify(state));
    lastPersistError = null;
  } catch (e) {
    saved = false;
    lastPersistError = { at: nowIso(), key: WM.CONFIG.STORAGE_KEY, error: String(e && e.name || e) };
    persistErrorListeners.forEach(function (fn) { fn(lastPersistError); });
  }
  if (!skipNotify) {
    onChangeListeners.forEach(function (fn) { fn(state); });
  }
  return saved;
}
```
Экспорт:
```js
onPersistError: function (fn) { if (typeof fn === 'function') persistErrorListeners.push(fn); },
getLastPersistError: function () { return lastPersistError; },
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-quota.test.js`
Expected: PASS.

### Task 2: Уровень заполнения и предупреждения

**Files:**
- Modify: `js/config.js` (`WM.utils`)
- Modify: `js/app.js` (init и обработчик ошибки)
- Modify: `locales/ru.json`, `locales/en.json`, `locales/az.json`
- Modify: `sw.js` (`CACHE_NAME`)
- Test: `tests/storage-quota.test.js` (дописать)

**Interfaces:**
- Produces: `WM.utils.storagePressure(used, quota) -> 'ok' | 'warn' | 'danger'`.

- [ ] **Step 1: Падающий тест**

```js
test('storagePressure: пороги 70 и 90 процентов', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.storagePressure(10, 100), 'ok');
  assert.strictEqual(WM.utils.storagePressure(69, 100), 'ok');
  assert.strictEqual(WM.utils.storagePressure(70, 100), 'warn');
  assert.strictEqual(WM.utils.storagePressure(90, 100), 'danger');
  assert.strictEqual(WM.utils.storagePressure(0, 0), 'ok');
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-quota.test.js`

- [ ] **Step 3: Реализовать**

```js
/* Уровень заполнения хранилища для предупреждений */
storagePressure: function (used, quota) {
  var u = Number(used) || 0;
  var q = Number(quota) || 0;
  if (q <= 0) return 'ok';
  var ratio = u / q;
  if (ratio >= 0.9) return 'danger';
  if (ratio >= 0.7) return 'warn';
  return 'ok';
},
```

В `app.js`:
```js
var lastStorageLevel = '';

function checkStoragePressure(force) {
  if (!navigator.storage || typeof navigator.storage.estimate !== 'function') return;
  navigator.storage.estimate().then(function (est) {
    var level = WM.utils.storagePressure(est.usage, est.quota);
    if (level === 'ok' || (level === lastStorageLevel && !force)) return;
    lastStorageLevel = level;
    showToast(WM.i18n.t(level === 'danger' ? 'toast_storage_danger' : 'toast_storage_warn', {
      used: (Math.round(est.usage / 1048576)).toString(),
      quota: (Math.round(est.quota / 1048576)).toString()
    }));
  }).catch(function () {});
}
```
В `init()` после загрузки:
```js
if (navigator.storage && typeof navigator.storage.persist === 'function') {
  navigator.storage.persist().catch(function () {});
}
WM.storage.onPersistError(function () {
  showToast(WM.i18n.t('toast_storage_save_failed'));
  checkStoragePressure(true);
});
checkStoragePressure(false);
```

Локали:
- `toast_storage_warn`: «Данные занимают {used} из {quota} МБ - сделайте бэкап.»
- `toast_storage_danger`: «Почти нет места: {used} из {quota} МБ. Срочно сделайте бэкап.»
- `toast_storage_save_failed`: «Не удалось сохранить данные. Сделайте бэкап и освободите место.»

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-quota.test.js; node scripts/verify.mjs`
Expected: PASS, локали совпадают.

- [ ] **Step 5: Проверить в браузере**

1. Открыть приложение.
2. В консоли временно заменить `localStorage.setItem` на выбрасывающую `QuotaExceededError`, добавить позицию.
3. Expected: тост о неудачном сохранении, приложение не падает, данные видны до перезагрузки.
4. Вернуть `setItem`, заполнить `localStorage` большим ключом, перезагрузить.
5. Expected: предупреждение о заполнении один раз.

- [ ] **Step 6: Commit (только с разрешения владельца)**

## Self-Review

- Покрытие: сохранение ошибки - Task 1; пороги и UI - Task 2.
- Приватный режим, отсутствие `estimate()` и повтор тостов - в Review Focus.
- Логика порогов покрыта юнит-тестом, интеграция с браузером - ручным сценарием.

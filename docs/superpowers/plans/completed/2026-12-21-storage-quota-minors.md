# Закрытие 6 миноров по хранилищу и `persist()` - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Обязательный навык: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Закрыть все 6 миноров ревью плана `2026-12-20-storage-quota-persist`: считать пороги от реального localStorage, не повторять тосты, не терять ранние ошибки сохранения, убрать магические числа и хрупкость тестов.

**Architecture:** Чистые расчёты уходят в `WM.utils` (`storageBytes`, `storageQuotaBytes`, `megabytes`, `shouldWarnStorage`), лимиты - в `WM.CONFIG`. Уровень последнего предупреждения хранит `WM.storage`, `js/app.js` только связывает их с тостами и `navigator.storage`.

**Tech Stack:** vanilla JS, `localStorage`, `navigator.storage`, `node:test`.

**Spec:** 6 миноров из ревью плана `docs/superpowers/plans/2026-12-20-storage-quota-persist.md` и его раздел Review Focus.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Схема данных `wm_checklist_state_v1` не меняется.
- Без новых зависимостей.
- Ошибка сохранения не ломает текущее действие пользователя: данные остаются в памяти, интерфейс не падает.
- Все лимиты - константы в `WM.CONFIG`, магических чисел в `app.js` нет.
- `CACHE_NAME` поднимается: меняется app shell (`js/config.js`, `js/storage.js`, `js/app.js`).
- Commit и push - только с явного разрешения владельца.

## Что именно закрываем

1. `lastStorageLevel` не сбрасывается на `'ok'`.
2. Уровень живёт только в памяти: warn повторяется после каждой перезагрузки и может совпасть с баннером бэкапа.
3. Ошибки сохранения до регистрации обработчика не показываются.
4. `1048576` и ручное округление в `app.js` обходят утилиты.
5. Хрупкость теста: подмена `setItem` без try/finally; не покрыт `persist -> false`.
6. `estimate()` меряет квоту origin, а не лимит localStorage: пороги могут не сработать.

## Review Focus

- **Ошибка до обработчика.** Сбой сохранения произошёл раньше, чем зарегистрирован `onPersistError` - пользователь всё равно должен увидеть предупреждение после старта. Тест: юнита нет, `app.js` требует DOM; проверка в браузере.
- **Синхронный throw.** `persist()` или `estimate()` бросает синхронно - `init()` не должен обрываться. Юнита нет; защита через try/catch и браузерная проверка нормального пути.
- **Повтор после перезагрузки.** Тот же уровень не повторяется после reload, а после освобождения места и нового заполнения - показывается снова. Тест: `WM.storage` с `bootWM`.
- **Баннер бэкапа.** Предупреждение о заполнении не должно появляться при каждом reload рядом с баннером. Решается хранением уровня; одновременный показ один раз на уровень допустим.
- **Квота меньше реальной.** Браузер разрешает больше 5 МБ - предупреждение срабатывает раньше, данные не теряются. Браузерная проверка с заполнением localStorage.

---

### Task 1: Утилиты порогов и гигиена теста

**Files:**
- Modify: `js/config.js` (`WM.CONFIG`, `WM.utils`)
- Test: `tests/storage-quota.test.js`

**Interfaces:**
- Produces:
  - `WM.CONFIG.MB_BYTES = 1024 * 1024`
  - `WM.CONFIG.LOCAL_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024`
  - `WM.utils.storageBytes(storage) -> number`
  - `WM.utils.storageQuotaBytes(reported) -> number`
  - `WM.utils.megabytes(bytes) -> string`
  - `WM.utils.shouldWarnStorage(level, lastLevel, force) -> boolean`

- [ ] **Step 1: Падающие тесты**

Дописать в `tests/storage-quota.test.js`:

```js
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
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-quota.test.js`
Expected: FAIL, `WM.CONFIG.MB_BYTES` undefined / `WM.utils.storageBytes is not a function`.

- [ ] **Step 3: Реализовать в `js/config.js`**

В `WM.CONFIG` рядом с `STORAGE_KEY`:

```js
/* Хранилище: размер мегабайта и консервативный лимит localStorage */
MB_BYTES: 1024 * 1024,
LOCAL_STORAGE_QUOTA_BYTES: 5 * 1024 * 1024,
```

В `WM.utils` рядом с `storagePressure`:

```js
/* Реальный размер localStorage в байтах: ключи и значения считаем как UTF-16 */
storageBytes: function (storage) {
  if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') return 0;
  var total = 0;
  for (var i = 0; i < storage.length; i++) {
    var k = storage.key(i);
    if (k === null) continue;
    var v = storage.getItem(k) || '';
    total += (String(k).length + String(v).length) * 2;
  }
  return total;
},

/* Квота для порогов: estimate() отдаёт квоту всего origin, она намного больше localStorage */
storageQuotaBytes: function (reported) {
  var cap = WM.CONFIG.LOCAL_STORAGE_QUOTA_BYTES;
  var q = Number(reported) || 0;
  return q > 0 ? Math.min(q, cap) : cap;
},

/* Целые мегабайты для текста предупреждения */
megabytes: function (bytes) {
  var n = Number(bytes) || 0;
  return Math.max(0, Math.round(n / WM.CONFIG.MB_BYTES)).toString();
},

/* Показывать ли предупреждение: ok молчит, тот же уровень - только по force */
shouldWarnStorage: function (level, lastLevel, force) {
  if (level === 'ok') return false;
  return !!force || level !== lastLevel;
},
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-quota.test.js`
Expected: PASS.

- [ ] **Step 5: Гигиена старого теста**

В первом тесте обернуть подмену и восстановление `global.localStorage.setItem` в `try/finally`, как в тесте дедупликации.

Ruling по `persist -> false`: возвращаемое значение - внутреннее, публичного API для него нет. Наблюдаемое следствие покрыто тестами: после ошибки `getLastPersistError()` не null, после успеха - null. Новый метод ради теста не добавляем.

- [ ] **Step 6: Commit (только с разрешения владельца)**

### Task 2: Уровень предупреждения переживает перезагрузку

**Files:**
- Modify: `js/storage.js` (`WM.storage`)
- Test: `tests/storage-quota.test.js`

**Interfaces:**
- Produces:
  - `WM.storage.getStorageWarnLevel() -> 'warn' | 'danger' | ''`
  - `WM.storage.setStorageWarnLevel(level) -> void`

- [ ] **Step 1: Падающий тест**

```js
test('уровень предупреждения переживает перезагрузку', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.getStorageWarnLevel(), '');
  WM.storage.setStorageWarnLevel('danger');
  assert.strictEqual(WM.storage.getStorageWarnLevel(), 'danger');
  WM.storage.setStorageWarnLevel('ok');
  assert.strictEqual(WM.storage.getStorageWarnLevel(), '');
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-quota.test.js`
Expected: FAIL, `WM.storage.getStorageWarnLevel is not a function`.

- [ ] **Step 3: Реализовать в `js/storage.js`**

Ключ рядом с другими служебными ключами:

```js
var STORAGE_WARN_KEY = 'wm_checklist_storage_level_v1';
```

В `WM.storage` рядом с `onPersistError`:

```js
/* Последний показанный уровень заполнения: чтобы не повторять тост после перезагрузки */
getStorageWarnLevel: function () {
  try { return localStorage.getItem(STORAGE_WARN_KEY) || ''; } catch (e) { return ''; }
},

setStorageWarnLevel: function (level) {
  try {
    if (level && level !== 'ok') localStorage.setItem(STORAGE_WARN_KEY, level);
    else localStorage.removeItem(STORAGE_WARN_KEY);
  } catch (e) {}
},
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-quota.test.js`
Expected: PASS.

- [ ] **Step 5: Commit (только с разрешения владельца)**

### Task 3: Подключение в `app.js`

**Files:**
- Modify: `js/app.js` (`checkStoragePressure`, `init`, `lastStorageLevel`)
- Modify: `sw.js` (`CACHE_NAME`)

**Interfaces:**
- Consumes: `WM.utils.storageBytes`, `storageQuotaBytes`, `megabytes`, `shouldWarnStorage`; `WM.storage.getStorageWarnLevel`, `setStorageWarnLevel`.

- [ ] **Step 1: Переписать `checkStoragePressure`**

```js
/* Предупреждение о заполнении хранилища: пороги от реального localStorage */
function checkStoragePressure(force) {
  if (!navigator.storage || typeof navigator.storage.estimate !== 'function') return;
  try {
    navigator.storage.estimate().then(function (est) {
      var used = WM.utils.storageBytes(localStorage);
      var quota = WM.utils.storageQuotaBytes(est && est.quota);
      var level = WM.utils.storagePressure(used, quota);
      var show = WM.utils.shouldWarnStorage(level, lastStorageLevel, force);
      // Уровень обновляем всегда: после 'ok' следующий warn снова покажется
      lastStorageLevel = level;
      WM.storage.setStorageWarnLevel(level);
      if (!show) return;
      showToast(WM.i18n.t(level === 'danger' ? 'toast_storage_danger' : 'toast_storage_warn', {
        used: WM.utils.megabytes(used),
        quota: WM.utils.megabytes(quota)
      }));
    }).catch(function () {});
  } catch (e) {}
}
```

- [ ] **Step 2: Инициализация**

В `init()` перед регистрацией обработчика:

```js
// Последний показанный уровень с прошлой сессии; ошибки до подписки не теряем
lastStorageLevel = WM.storage.getStorageWarnLevel();
```

После `WM.storage.onPersistError(...)`:

```js
if (WM.storage.getLastPersistError()) {
  setTimeout(function () { showToast(WM.i18n.t('toast_storage_save_failed')); }, 0);
}
```

- [ ] **Step 3: Поднять кэш**

В `sw.js`: `CACHE_NAME = 'wm-checklist-v24-65'`.

- [ ] **Step 4: Прогнать всё доступное**

Run: `node --test; node scripts/verify.mjs; node --check js/app.js; node --check js/config.js; node --check js/storage.js; node --check sw.js`
Expected: `169` тестов (или больше) pass, `Locales OK`, проверки синтаксиса без ошибок.

- [ ] **Step 5: Проверить в браузере**

1. Открыть приложение.
2. Подменить `localStorage.setItem` на выбрасывающую `QuotaExceededError`, добавить позицию через форму.
   Expected: тост об ошибке сохранения, позиция видна, приложение не падает.
3. Восстановить `setItem`. Записать большой ключ (~3.7 МБ), перезагрузить.
   Expected: warn-тост с номерами МБ, один раз.
4. Перезагрузить ещё раз без изменений.
   Expected: тоста нет, уровень сохранён.
5. Увеличить ключ (~4.6 МБ), перезагрузить.
   Expected: danger-тост.
6. Удалить большой ключ, перезагрузить.
   Expected: тоста нет, сохранённый уровень очищен.
7. Если браузерных инструментов нет - отметить `BLOCKED browser check`.

- [ ] **Step 6: Commit (только с разрешения владельца)**

## Self-Review

- Покрытие: 1, 4, 6 - Task 1 и Task 3; 2 - Task 2 и Task 3; 3 - Task 3; 5 - Task 1.
- Пороги и размеры покрыты юнит-тестами; app.js - браузерным сценарием.
- `WM.utils.storagePressure` не меняется, старые тесты остаются.

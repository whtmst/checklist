# Шифрование облачной синхронизации - забраковано, отложено

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Статус:** забраковано, пока не делаем. Для личного приложения выгода (защита только облачной копии) меньше сложности и рисков: пароль, соль, атомарность включения/отключения, смешанные режимы на устройствах. Локальные данные остаются открытыми, фото и бэкапы не шифруются. Вернуться, когда появятся внешние пользователи или реальная необходимость. План не выполнять.

**Goal:** Необязательный пароль шифрует данные перед отправкой в любое облако (GitHub Gist, GitLab Snippets, Dropbox), локальная копия остаётся открытой и не теряется при забытом пароле.

**Architecture:** Новый модуль `js/crypto.js` на WebCrypto: PBKDF2-SHA256 -> AES-GCM-256, конверт `{v, alg, kdf, iter, salt, iv, data}`. Пароль нигде не хранится; производный ключ живёт только в памяти вкладки. `js/sync.js` перед push шифрует состояние, при pull распознаёт конверт и расшифровывает. Настройки - карточка во вкладке Sync.

**Tech Stack:** WebCrypto (`crypto.subtle`), vanilla JS, `node:test` (в Node 24 есть глобальный `crypto.subtle`).

**Spec:** обсуждение 2026-12-09 (шифровать только облачную копию, локальные данные не трогать).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Пароль никогда не пишется в `localStorage`, `sessionStorage` или состояние приложения.
- Локальное состояние `wm_checklist_state_v1` остаётся открытым JSON.
- Старые незашифрованные облачные копии продолжают читаться.
- При ошибке расшифровки нельзя перезаписывать облако и нельзя очищать локальные данные.
- Все новые строки - в ru/en/az.
- Без зависимостей.

## Review Focus

- **Неверный пароль.** AES-GCM должен бросить ошибку, интерфейс - показать понятное сообщение, облако и локальные данные остаются нетронутыми.
- **Соль должна быть стабильной.** Соль хранится в конверте; если генерировать новую на каждый push, старый ключ перестанет подходить. Ключ кэшируется вместе с солью.
- **Первый push без облачной копии.** Проверить пароль не на чем: нужен двойной ввод при включении, иначе опечатка создаст нерасшифровываемую копию.
- **Новый девайс.** После подключения провайдера pull обязан спросить пароль и расшифровать, а не молча заменить локальные данные пустым состоянием.
- **Автосинхронизация без ключа.** Она не должна бесконечно спрашивать пароль в фоне: статус `LOCKED`, запрос только по действию пользователя.
- **Смена и отключение пароля.** Нельзя оставить в облаке смесь зашифрованных и открытых данных; операция либо завершилась, либо откатилась.

---

### Task 1: Модуль `js/crypto.js`

**Files:**
- Create: `js/crypto.js`
- Modify: `index.html` (подключить до `sync.js`)
- Modify: `sw.js` (`APP_SHELL` + `CACHE_NAME`)
- Test: `tests/crypto.test.js`

**Interfaces:**
- Produces:
  - `WM.crypto.isEnvelope(value) -> boolean`
  - `WM.crypto.encryptJson(obj, key, salt, iterations) -> Promise<envelope>`
  - `WM.crypto.decryptJson(envelope, key) -> Promise<object>`
  - `WM.crypto.deriveKey(password, salt, iterations) -> Promise<CryptoKey>`
  - `WM.crypto.setSessionKey(key, salt)`, `getSessionKey()`, `clearSessionKey()`, `hasSessionKey()`
  - `WM.crypto.randomSalt() -> base64`

- [ ] **Step 1: Написать падающие тесты**

```js
// tests/crypto.test.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

function bootCrypto() {
  global.window = {};
  delete require.cache[require.resolve('../js/crypto.js')];
  require('../js/crypto.js');
  return global.window.WMChecklist.crypto;
}

test('объект переживает шифрование и расшифровку', async () => {
  const C = bootCrypto();
  const salt = C.randomSalt();
  const key = await C.deriveKey('пароль', salt, 10000);
  const env = await C.encryptJson({ hello: 'мир', n: 42 }, key, salt, 10000);
  assert.ok(C.isEnvelope(env));
  assert.deepStrictEqual(await C.decryptJson(env, key), { hello: 'мир', n: 42 });
});

test('конверт не содержит открытых данных', async () => {
  const C = bootCrypto();
  const salt = C.randomSalt();
  const key = await C.deriveKey('p', salt, 10000);
  const env = await C.encryptJson({ secret: 'SUPER_SECRET' }, key, salt, 10000);
  assert.strictEqual(JSON.stringify(env).includes('SUPER_SECRET'), false);
});

test('неверный пароль даёт ошибку, а не мусор', async () => {
  const C = bootCrypto();
  const salt = C.randomSalt();
  const key = await C.deriveKey('правильный', salt, 10000);
  const env = await C.encryptJson({ a: 1 }, key, salt, 10000);
  const wrong = await C.deriveKey('неправильный', salt, 10000);
  await assert.rejects(() => C.decryptJson(env, wrong));
});

test('обычное состояние не считается конвертом', () => {
  const C = bootCrypto();
  assert.strictEqual(C.isEnvelope({ version: 4, tabs: [] }), false);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/crypto.test.js`
Expected: FAIL, модуль не найден.

- [ ] **Step 3: Реализовать**

Ключевые правила:
- `crypto.subtle.importKey('raw', TextEncoder.encode(password), 'PBKDF2', false, ['deriveKey'])`;
- `deriveKey` -> PBKDF2-SHA256, `iterations` по умолчанию `310000`, соль - `Uint8Array` из base64;
- AES-GCM с 12-байтовым случайным IV, 256-битный ключ;
- base64 для `salt`, `iv`, `data`;
- `isEnvelope`: объект с `v === 1`, `alg === 'AES-GCM'`, строковыми `salt`, `iv`, `data`;
- ключ кэшируется в переменной модуля: `{ key, salt }`;
- никакого вывода пароля в лог.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/crypto.test.js`
Expected: PASS.

### Task 2: Настройки шифрования в интерфейсе

**Files:**
- Modify: `index.html` (вкладка Sync, карточка после блока провайдеров)
- Modify: `js/render.js` (`renderGeneralSettings` или отдельный рендер карточки)
- Modify: `js/app.js` (обработчики)
- Modify: `locales/*.json`

**Interfaces:**
- Consumes: `WM.crypto.hasSessionKey`, `setSessionKey`, `clearSessionKey`.
- Produces: `WM.sync.saveSettings({ encryptionEnabled: true })` и `WM.sync.getSettings().encryptionEnabled`.

- [ ] **Step 1: Разметка карточки**

```html
<div class="sync-panel">
  <div class="section-kicker" data-i18n="enc_kicker">DATA ENCRYPTION</div>
  <p class="form-hint" data-i18n="enc_hint">Your local data stays unencrypted. Only the cloud copy is protected by a password.</p>
  <div class="form-check-row">
    <label class="checkbox-label">
      <input type="checkbox" id="encryptionEnabledCheck">
      <span data-i18n="enc_enable">Encrypt cloud data</span>
    </label>
  </div>
  <div class="form-row-2 hidden" id="encryptionPasswordRow">
    <div class="form-group">
      <label class="form-label" for="encryptionPasswordInput" data-i18n="enc_password">Password</label>
      <input type="password" class="input" id="encryptionPasswordInput" autocomplete="new-password">
    </div>
    <div class="form-group">
      <label class="form-label" for="encryptionPasswordConfirm" data-i18n="enc_password_confirm">Repeat password</label>
      <input type="password" class="input" id="encryptionPasswordConfirm" autocomplete="new-password">
    </div>
  </div>
  <p class="form-hint" id="encryptionStatus"></p>
  <p class="form-hint" data-i18n="enc_warning">The password is not stored and cannot be recovered. If you forget it, the cloud copy is lost, but local data stays.</p>
  <div class="sync-buttons-row">
    <button type="button" class="btn btn-accent" id="saveEncryptionBtn" data-i18n="enc_save">Save password</button>
    <button type="button" class="btn btn-ghost hidden" id="disableEncryptionBtn" data-i18n="enc_disable">Disable encryption</button>
  </div>
</div>
```

- [ ] **Step 2: Поведение**

- Включение: два поля совпадают и длина 8+ -> `encryptionEnabled = true`, ключ в память, немедленный push зашифрованной копии (с разрешением пользователя).
- Отключение: если ключа нет - спросить пароль, расшифровать последнюю облачную копию, затем push открытой копии.
- Смена пароля: расшифровать старой, зашифровать новой, один push.
- Статус: `Включено · ключ в памяти до закрытия страницы` или `Включено · ключ не введён`.
- Чекбокс без пароля ничего не сохраняет.

- [ ] **Step 3: Локали**

Ключи `enc_*` во все три языка.

### Task 3: Интеграция в push/pull/auto-sync

**Files:**
- Modify: `js/sync.js`

**Interfaces:**
- Consumes: `WM.crypto.*` из Task 1.
- Produces: `ensureRemoteUnlocked(remoteState) -> Promise<state>` и `buildPayloadToPush() -> Promise<string>` (внутренние функции модуля).

- [ ] **Step 1: Push**

```js
async function buildCloudPayload() {
  var state = WM.storage.getState();
  if (!settings.encryptionEnabled) return JSON.stringify(state, null, 2);
  var key = WM.crypto.getSessionKey();
  if (!key) throw new Error(WM.i18n.t('err_enc_locked'));
  return JSON.stringify(await WM.crypto.encryptJson(state, key.key, key.salt, 310000));
}
```

Заменить `JSON.stringify(WM.storage.getState(), null, 2)` во всех трёх push-функциях на `await buildCloudPayload()`.

- [ ] **Step 2: Pull**

```js
async function normalizeRemoteState(raw) {
  if (raw && WM.crypto.isEnvelope(raw)) {
    var cached = WM.crypto.getSessionKey();
    if (!cached) return { locked: true, envelope: raw };
    return { locked: false, state: await WM.crypto.decryptJson(raw, cached.key) };
  }
  return { locked: false, state: raw };
}
```

Если `locked` - `pullFromCloud` и `checkForRemoteUpdates` не меняют состояние, статус `LOCKED // ENTER PASSWORD`, запрос пароля открывается только по кнопке или явному действию.

- [ ] **Step 3: Разблокировка**

`unlockWithPassword(password)` берёт соль и итерации из конверта, выводит ключ, пробует расшифровать, при успехе кэширует. При ошибке - `err_enc_wrong_password`, без перезаписи.

- [ ] **Step 4: Несовпадение режимов**

- Облако зашифровано, у нас шифрование выключено: предложить ввести пароль и включить.
- Облако открыто, у нас включено: предупредить и предложить перезаписать зашифрованной копией после pull.

- [ ] **Step 5: Проверить сценарии**

Вручную в двух профилях браузера с одним и тем же GitHub-токеном: включить шифрование, изменить данные, синхронизировать, открыть второй профиль, ввести пароль, увидеть данные; неверный пароль - ошибка без потерь; отключить шифрование - облако снова открыто.

### Task 4: Финальная проверка

- [ ] **Step 1:** `node --test` зелёный.
- [ ] **Step 2:** `node --check js/crypto.js; node --check js/sync.js; node --check js/app.js`.
- [ ] **Step 3:** Проверить, что пароль не появился в `localStorage`: DevTools -> Application -> Local Storage.
- [ ] **Step 4:** `CACHE_NAME` поднят, `js/crypto.js` добавлен в `APP_SHELL`.
- [ ] **Step 5:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: крипто-модуль - Task 1; настройки - Task 2; синхронизация - Task 3; проверка - Task 4.
- Потеря пароля, неверный пароль, новый девайс и фоновая автосинхронизация - в Review Focus.
- Фото в Dropbox в v1 не шифруются: это отдельные бинарные файлы, отметить в README как известное ограничение или сделать второй фазой.

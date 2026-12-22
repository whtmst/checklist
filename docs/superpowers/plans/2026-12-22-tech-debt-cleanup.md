# Закрытие техдолга после шести ревью - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Обязательный навык исполнения: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Закрыть 4 Important и осмысленные Minor из ревью шести планов: многот вкладочная согласованность хранилища, жизненный цикл `CLEAR_PENDING`, ложный тост «сохранено», вложенная ссылка в строке позиции и клавиатурные хвосты.

**Architecture:** Чистые правила выносятся в `WM.storage` и `WM.utils` и тестируются на `node:test`. UI-часть проверяется в браузере. Работа идёт задачами: после каждой `node --test` и `node --check`, в конце независимое ревью.

**Tech Stack:** vanilla JS, `localStorage`, `node:test`, headless Chrome для ручной части.

**Spec:** сводка шести ревью 2026-12-22 (`.superpowers/sdd/*/`), владелец поручил закрыть Important и миноры.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Существующие тесты не ослаблять и не переписывать под результат.
- Без новых зависимостей.
- Схема `wm_checklist_state_v1` не меняется без обратной совместимости.
- После каждой задачи: `node --test`, `node --check` изменённых JS, `node scripts/verify.mjs` при правке локалей.
- `CACHE_NAME` поднять один раз на весь батч.
- Commit и push - только с разрешения владельца.

## Review Focus

- **Две вкладки одного браузера.** Правка в одной не должна исчезать из-за сброса или импорта в другой.
- **Намеренная очистка.** После «Очистить всё» старое не возвращается, но новые правки, сделанные после, выживают.
- **Маркер очистки.** Не зависает в local-режиме и не пропускает слияние при первом облачном push.
- **Ложный успех.** Если запись не удалась, тост «сохранено» не показывается.
- **Вложенные интерактивные.** Внутри `role="button"` не должно быть ссылок и других кнопок.
- **Клавиатура.** Enter, пробел, Escape и возврат фокуса работают в модалках и drawer.
- **Длинные имена.** Категории, вкладки и магазины не выдавливают правую часть заголовка.

---

### Task 1: Сброс и свежие правки в двух вкладках

**Files:**
- Modify: `js/storage.js` (`mergeDiskBeforePersist`, `WM.storage`)
- Test: `tests/storage-two-tabs.test.js`

**Interfaces:**
- Produces:
  - `WM.storage.reapplyNewerThanReset(resetState, memoryState) -> state`
  - `WM.storage.mergeDiskState() -> void`

- [ ] **Step 1: Падающий тест**

```js
test('сброс в одной вкладке не стирает более новую правку другой', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const reset = WM.storage.resetAll();
  // Другая вкладка успела сохранить позицию позже сброса
  const disk = JSON.parse(JSON.stringify(reset));
  disk.tabs[0].items.push({ id: 'late', title: 'Late', price: 5, updatedAt: new Date(Date.parse(reset.updatedAt) + 1000).toISOString() });
  disk.updatedAt = new Date(Date.parse(reset.updatedAt) + 1000).toISOString();
  global.localStorage.setItem('wm_checklist_state_v1', JSON.stringify(disk));

  const merged = WM.storage.reapplyNewerThanReset(reset, disk);
  assert.strictEqual(merged.tabs[0].items.some((i) => i.id === 'late'), true);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-two-tabs.test.js`

- [ ] **Step 3: Реализовать**

Правило: если диск - сброс, берём его за базу, но возвращаем сущности из памяти, у которых `updatedAt` строго новее `updatedAt` сброса. Старые не возвращаем. Для вкладок, позиций, кредитов и подписок - одинаково.

В `mergeDiskBeforePersist` ветку сброса заменить на:
```js
if (isResetState(disk)) {
  if (parseTs(disk.updatedAt) >= parseTs(state.updatedAt)) {
    state = WM.storage.reapplyNewerThanReset(sanitizeState(disk), state);
  }
  return;
}
```
`reapplyNewerThanReset` реализуется через `mergeStates(memoryState, resetState)` с последующим удалением сущностей, чей `updatedAt` не новее сброса (tombstone сброса - время сброса).

`mergeDiskState` - публичная обёртка `mergeDiskBeforePersist` без записи на диск.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-two-tabs.test.js`
Expected: PASS.

### Task 2: `CLEAR_PENDING` не зависает в local-режиме

**Files:**
- Modify: `js/storage.js` (`resetAll`), `js/sync.js` (инициализация)
- Test: `tests/storage-two-tabs.test.js`

- [ ] **Step 1: Падающий тест**

```js
test('в local-режиме сброс не оставляет CLEAR_PENDING', () => {
  const WM = bootWM();
  WM.sync = { getProvider: () => 'local' };
  WM.storage.resetAll();
  assert.strictEqual(WM.storage.hasClearPending(), false);
});

test('с подключённым облаком сброс ставит CLEAR_PENDING', () => {
  const WM = bootWM();
  WM.sync = { getProvider: () => 'github' };
  WM.storage.resetAll();
  assert.strictEqual(WM.storage.hasClearPending(), true);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-two-tabs.test.js`

- [ ] **Step 3: Реализовать**

В `resetAll`:
```js
var provider = (WM.sync && WM.sync.getProvider) ? WM.sync.getProvider() : 'local';
if (provider !== 'local') {
  try { localStorage.setItem(CLEAR_PENDING_KEY, '1'); } catch (e) {}
}
```
В `sync.js` при загрузке настроек: если провайдер `local`, вызвать `WM.storage.clearClearPending()`.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-two-tabs.test.js`
Expected: PASS.

### Task 3: Ложный тост «сохранено»

**Files:**
- Modify: `js/storage.js` (`persist` - уведомлять о каждой ошибке серии)
- Modify: `js/app.js` (единый хелпер тоста, дедупликация)
- Modify: `README.md`
- Test: `tests/storage-quota.test.js`

- [ ] **Step 1: Падающий тест**

```js
test('каждая неудачная запись доходит до подписчика', () => {
  const WM = bootWM();
  const calls = [];
  WM.storage.onPersistError((info) => calls.push(info));
  const original = global.localStorage.setItem;
  global.localStorage.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
  WM.storage.addTab('A');
  WM.storage.addTab('B');
  global.localStorage.setItem = original;
  assert.strictEqual(calls.length, 2);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/storage-quota.test.js`
Expected: FAIL, `1 !== 2`.

- [ ] **Step 3: Реализовать**

- В `persist` убрать подавление повторных вызовов: подписчиков дёргать на каждую ошибку. Спам гасит UI.
- В `app.js`:
```js
var lastStorageToastAt = 0;
function showSavedToast(key) {
  if (WM.storage.getLastPersistError()) {
    showToast(WM.i18n.t('toast_storage_save_failed'));
    return;
  }
  if (key) showToast(WM.i18n.t(key));
}
```
Заменить тосты «сохранено» после операций записи: сохранение позиции, кредита, категории, вкладки, подписки (`js/app.js` рядом с `closeModal(...)` + `showToast`).
- Обработчик ошибки сохранения дедуплицировать:
```js
WM.storage.onPersistError(function () {
  var now = Date.now();
  if (now - lastStorageToastAt < 30000) return;
  lastStorageToastAt = now;
  showToast(WM.i18n.t('toast_storage_save_failed'));
});
```
- В README добавить строку о предупреждениях при заполнении хранилища и `persist()`.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage-quota.test.js`
Expected: PASS.

### Task 4: Вложенная ссылка в строке позиции

**Files:**
- Modify: `js/render.js` (`renderItemRow`, `createStoreBadge`)
- Modify: `css/styles.css` (`.category-name`, `.category-toggle`)
- Test: `tests/utils.test.js` (только если появляется чистый хелпер)

- [ ] **Step 1: Решение**

`.item-content` остаётся `role="button"`, но внутри больше нет ссылки: в строке магазин показывается обычным бейджем (`span.badge-store`, без `<a>`), а ссылка на магазин остаётся в карточке позиции, где уже есть отдельная кнопка «Открыть в ...». Тогда nested interactive исчезает без перестройки строки.

- [ ] **Step 2: Реализовать**

В `renderItemRow` вызвать `createStoreBadge(item.store, '')` - без ссылки. В drawer (`renderItemDrawer`) оставить `createStoreBadge(item.store, item.link)` как есть.

- [ ] **Step 3: CSS длинного имени**

```css
.category-toggle {
  flex: 1 1 auto;
}
.category-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
```

- [ ] **Step 4: Проверить в браузере**

- В строке позиции Tab проходит: чекбокс -> строка позиции -> карандаш, без ссылки.
- В карточке позиции ссылка магазина работает.
- Длинное имя категории обрезается многоточием и не наезжает на сумму/бюджет на 390px.
- Пробел на строке позиции открывает карточку и не прокручивает страницу; после открытия `keyup` не активирует другой элемент.

- [ ] **Step 5: Ручной чеклист в план или ledger**

В `docs/superpowers/plans/completed/2026-12-20-keyboard-accessibility.md` дописать в конце: «Браузерные проверки выполнены вручную: Tab, Enter, пробел, Escape, возврат фокуса». Если не выполнялись - написать `BLOCKED browser check`.

### Task 5: Равенство отметок и офлайн-тест авто-пула

**Files:**
- Modify: `js/sync.js` (`decidePullAction` - комментарий), `tests/sync-decision.test.js`
- Test: `tests/sync-decision.test.js`

- [ ] **Step 1: Падающий тест**

```js
test('равные updatedAt пропускают пул: локальное считается актуальным', () => {
  const WM = bootSync();
  assert.strictEqual(WM.sync.decidePullAction({ hasRemote: true, sameUpdatedAt: true, remoteLooksReset: false }), 'skip');
});

test('офлайн: пул не запускается', async () => {
  const WM = bootSync();
  const original = global.navigator;
  global.navigator = { onLine: false };
  const result = await WM.sync.checkForRemoteUpdates(true);
  global.navigator = original;
  assert.strictEqual(result, false);
});
```

- [ ] **Step 2: Убедиться, что первый тест фиксирует текущее правило, а второй проходит только с офлайн-защитой**

Run: `node --test tests/sync-decision.test.js`

- [ ] **Step 3: Реализовать**

В `decidePullAction` добавить комментарий: при равных отметках побеждает локальное, это осознанное решение против сдвига часов. Если второй тест требует настройки `navigator` в `bootSync` - добавить её в тестовый хелпер.

- [ ] **Step 4: Прогнать**

Run: `node --test`
Expected: все pass.

### Task 6: Финальная проверка

- [ ] **Step 1:** `node --test`, `node scripts/verify.mjs`, `node --check` всех изменённых JS и `sw.js`.
- [ ] **Step 2:** `CACHE_NAME` поднят один раз.
- [ ] **Step 3:** README дополнен.
- [ ] **Step 4:** Независимое ревью диффа субагентом до коммита.
- [ ] **Step 5:** Commit и push только с разрешения владельца.

## Self-Review

- Покрытие Important: Task 1 (сброс и свежие правки), Task 2 (`CLEAR_PENDING`), Task 3 (ложный успех), Task 4 (nested interactive).
- Миноры: Task 4 (длинное имя, keyup), Task 5 (равные отметки, офлайн), Task 3 (тосты), README - Task 3, чекбоксы планов - Task 4.
- Не входит: визуальная проверка реальным скринридером и полная гонка двух вкладок - только ручной чеклист.

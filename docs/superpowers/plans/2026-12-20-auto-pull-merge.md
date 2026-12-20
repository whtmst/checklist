# Безопасный авто-пул: слияние вместо слепой замены - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Обязательный навык исполнения: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Фоновая проверка облака больше не заменяет локальные данные удалёнными молча: обычные изменения сливаются, а замена остаётся только для явной удалённой очистки.

**Architecture:** Решение выносится в чистую функцию `WM.sync.decidePullAction(info)`. `WM.storage.isResetState(raw)` распознаёт намеренно очищенное состояние. `checkForRemoteUpdates` по решению либо сливает и отправляет результат обратно, либо заменяет (только очистка), либо пропускает.

**Tech Stack:** vanilla JS, `node:test`, ручная проверка в двух браузерах.

**Spec:** обсуждение 2026-12-20: «если локальных несохранённых изменений нет - замена удалённым корректна, включая очистку; если изменения есть - слияние; флаг должен ставиться при каждом persist».

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Без новых зависимостей.
- Схема данных не меняется.
- Ручной Pull и кнопка «Объединить» сохраняют текущую семантику: Pull - замена, Merge - слияние.
- Авто-пул никогда не удаляет локальные сущности без явной удалённой очистки.

## Review Focus

- **Очистка на другом устройстве.** Если удалённое состояние выглядит как намеренный сброс, а локальных изменений нет - локальное должно очиститься, иначе «Очистить всё» не работает между устройствами.
- **Одновременные правки.** Обе правки выживают, ничего не дублируется.
- **Tombstones.** Удаление старше правки проигрывает, новее - побеждает.
- **Цикл синхронизации.** Слияние не должно запускать авто-пул заново бесконечно: после слияния один push и выход.
- **Офлайн.** Пока сети нет, ничего не трогается.
- **Две вкладки браузера.** Одна вкладка не должна перетирать правки другой.

---

### Task 1: Распознавание намеренного сброса

**Files:**
- Modify: `js/storage.js` (`WM.storage`)
- Test: `tests/sync-decision.test.js`

**Interfaces:**
- Produces: `WM.storage.isResetState(raw) -> boolean`.

- [ ] **Step 1: Падающий тест**

```js
// tests/sync-decision.test.js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('isResetState: пустое состояние - сброс, с данными - нет', () => {
  const WM = bootWM();
  assert.strictEqual(WM.storage.isResetState(WM.storage.getState()), true);
  assert.strictEqual(WM.storage.isResetState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [{ id: 'i1', title: 'X' }] }] }), false);
  assert.strictEqual(WM.storage.isResetState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }], creditBundles: [{ id: 'b1', itemIds: ['x'] }] }), false);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/sync-decision.test.js`

- [ ] **Step 3: Реализовать**

```js
/* Намеренно очищенное состояние: одна пустая вкладка и никаких данных */
isResetState: function (raw) {
  var s = sanitizeState(raw);
  if (s.creditBundles.length > 0 || s.subscriptions.length > 0 || (s.trash && s.trash.length > 0)) return false;
  if (s.tabs.length !== 1) return false;
  return s.tabs[0].items.length === 0 && s.tabs[0].categories.length === 0;
},
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/sync-decision.test.js`
Expected: PASS.

### Task 2: Чистое решение о пуле

**Files:**
- Modify: `js/sync.js` (`WM.sync`)
- Test: `tests/sync-decision.test.js` (дописать)

**Interfaces:**
- Produces: `WM.sync.decidePullAction(info) -> 'skip' | 'merge' | 'replace'`, где `info = { hasRemote, sameUpdatedAt, remoteLooksReset }`.

- [ ] **Step 1: Падающий тест**

```js
function bootSync() {
  const WM = bootWM();
  delete require.cache[require.resolve('../js/sync.js')];
  require('../js/sync.js');
  return WM;
}

test('decidePullAction: правила', () => {
  const WM = bootSync();
  const decide = WM.sync.decidePullAction;
  assert.strictEqual(decide({ hasRemote: false }), 'skip');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: true }), 'skip');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: false, remoteLooksReset: false }), 'merge');
  assert.strictEqual(decide({ hasRemote: true, sameUpdatedAt: false, remoteLooksReset: true }), 'replace');
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/sync-decision.test.js`

- [ ] **Step 3: Реализовать**

```js
/* Авто-пул: обычные изменения сливаем, явную очистку применяем, без изменений пропускаем */
function decidePullAction(info) {
  if (!info || !info.hasRemote) return 'skip';
  if (info.sameUpdatedAt) return 'skip';
  if (info.remoteLooksReset) return 'replace';
  return 'merge';
}
```
Экспортировать в `WM.sync`.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/sync-decision.test.js`
Expected: PASS.

### Task 3: Встроить в `checkForRemoteUpdates`

**Files:**
- Modify: `js/sync.js` (`checkForRemoteUpdates`, строки ~815-823)

- [ ] **Step 1: Заменить замену на решение**

```js
var localUpdatedAt = WM.storage.getState().updatedAt || '';
var remoteUpdatedAt = res.state.updatedAt || '';
var action = decidePullAction({
  hasRemote: true,
  sameUpdatedAt: !!(remoteUpdatedAt && remoteUpdatedAt === localUpdatedAt),
  remoteLooksReset: WM.storage.isResetState(res.state)
});
if (action === 'skip') return false;
if (action === 'merge') {
  WM.storage.mergeRemoteState(res.state);
  await pushToCloud(false);
} else {
  WM.storage.replaceState(res.state, true);
}
saveSettings({ lastSyncAt: new Date().toISOString() });
return true;
```

Важно: `pushToCloud` после слияния - один раз, без повторного вызова авто-пула.

- [ ] **Step 2: Синтаксис**

Run: `node --check js/sync.js`
Expected: код 0.

- [ ] **Step 3: Ручная матрица в двух профилях браузера**

Синхронизация через один и тот же Gist/Snippet, два профиля A и B:

| # | Действие | Ожидание |
| --- | --- | --- |
| 1 | A офлайн правит позицию, B правит другую, A выходит в сеть | обе правки живы |
| 2 | A удаляет, B держит старую правку | остаётся удаление |
| 3 | A удаляет, B делает более новую правку | побеждает правка |
| 4 | оба правят один товар | побеждает более новый `updatedAt` |
| 5 | A переносит товар в другую вкладку | позиция не дублируется |
| 6 | B делает «Очистить всё», A без изменений | A очищается на следующем пуле |
| 7 | B делает «Очистить всё», A с правками | A сохраняет свои данные и отправляет их обратно |
| 8 | A восстанавливает из корзины, B окончательно удаляет | побеждает более новая операция |
| 9 | две вкладки одного браузера правят одновременно | без потери правок |

Сценарий 7 - осознанный компромисс: слияние защищает данные ценой того, что очистка не всегда распространяется. Для принудительного применения пользователь нажимает Pull.

- [ ] **Step 4: Commit (только с разрешения владельца)**

## Self-Review

- Покрытие: сброс - Task 1; решение - Task 2; интеграция и матрица - Task 3.
- Бесконечный цикл, офлайн и две вкладки - в Review Focus.
- Матрица сценариев перенесена из обсуждения целиком.

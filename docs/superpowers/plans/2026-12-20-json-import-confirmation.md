# Подтверждение импорта JSON - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Обязательный навык исполнения: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Импорт `.json` больше не затирает данные молча: пользователь видит сводку файла и выбирает «Заменить», «Слить» или «Отмена».

**Architecture:** `WM.sync.importJsonText(text, mode)` получает режим. Для слияния вызывается новый `WM.storage.mergeImportedState(raw)`: он сливает данные, но сохраняет локальные настройки и активную вкладку. `js/app.js` после выбора файла парсит его, показывает модалку подтверждения и только по выбору применяет импорт.

**Tech Stack:** vanilla JS, HTML, локали, `node:test`.

**Spec:** обсуждение 2026-12-20: импорт затирает всё без подтверждения - это самый опасный из найденных пунктов.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все новые строки - в ru/en/az.
- Без новых зависимостей.
- Отмена импорта не меняет ни одного байта состояния.
- `CACHE_NAME` поднять (меняются `index.html` и локали).

## Review Focus

- **Слияние не тянет настройки из файла.** Валюта, тема, магазины, доход и лимит карты остаются локальными; импортируются списки, кредиты и подписки.
- **Tombstones файла не удаляют более новое локальное.** Слияние сравнивает время удаления с `updatedAt` сущности.
- **Огромный файл.** Импорт 1000 позиций не должен вешать интерфейс: сводка показывает числа, само слияние уже лимитируется санитизацией.
- **Битый JSON.** Ошибка показывается тостом, модалка не открывается.
- **Двойной клик по «Импортировать».** Второй клик не применяет файл дважды - модалка закрывается сразу.
- **Валидный JSON без `tabs`.** Отклоняется как раньше.

---

### Task 1: Слияние импортированного состояния

**Files:**
- Modify: `js/storage.js` (`WM.storage`)
- Test: `tests/import-json.test.js`

**Interfaces:**
- Produces: `WM.storage.mergeImportedState(raw) -> state`.

- [ ] **Step 1: Падающий тест**

```js
// tests/import-json.test.js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('слияние сохраняет локальное и добавляет файл, настройки остаются локальными', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    prefs: { currency: '$' },
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item', updatedAt: '2026-12-01T00:00:00.000Z' }] }]
  });
  WM.storage.mergeImportedState({
    prefs: { currency: '€' },
    tabs: [{ id: 't1', name: 'File', categories: [], items: [{ id: 'i1', title: 'From file', updatedAt: '2026-12-02T00:00:00.000Z' }] }]
  });
  const titles = WM.storage.getState().tabs.flatMap((t) => t.items.map((i) => i.title)).sort();
  assert.deepStrictEqual(titles, ['From file', 'Old item']);
  assert.strictEqual(WM.storage.getCurrency(), '$');
});

test('старый tombstone файла не удаляет более новую локальную позицию', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Newer local', updatedAt: '2026-12-10T00:00:00.000Z' }] }]
  });
  WM.storage.mergeImportedState({
    deleted: { x: '2026-12-01T00:00:00.000Z' },
    tabs: [{ id: 't0', name: 'Old', categories: [], items: [] }]
  });
  assert.strictEqual(WM.storage.getState().tabs[0].items.length, 1);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/import-json.test.js`
Expected: FAIL, `mergeImportedState is not a function`.

- [ ] **Step 3: Реализовать**

```js
/* Слияние файла с сохранением локальных настроек и активной вкладки */
mergeImportedState: function (raw) {
  var prefs = state.prefs;
  var activeTabId = state.activeTabId;
  state = mergeStates(state, raw);
  state.prefs = prefs;
  state.activeTabId = state.tabs.some(function (t) { return t.id === activeTabId; })
    ? activeTabId
    : state.tabs[0].id;
  persist(true, true);
  return state;
},
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/import-json.test.js`
Expected: PASS.

### Task 2: Режим импорта в `sync.js`

**Files:**
- Modify: `js/sync.js` (`importJsonText`)
- Test: `tests/import-json.test.js` (дописать)

**Interfaces:**
- Changes: `WM.sync.importJsonText(text, mode)` где `mode = 'replace' | 'merge'`, по умолчанию `replace`.

- [ ] **Step 1: Падающий тест**

```js
function bootSync() {
  const WM = bootWM();
  delete require.cache[require.resolve('../js/sync.js')];
  require('../js/sync.js');
  return WM;
}

const FILE = JSON.stringify({ tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'From file', price: 10 }] }] });

test('replace заменяет состояние', () => {
  const WM = bootSync();
  WM.storage.replaceState({ tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item' }] }] });
  WM.sync.importJsonText(FILE, 'replace');
  assert.strictEqual(WM.storage.getState().tabs[0].items[0].title, 'From file');
});

test('merge сохраняет оба набора', () => {
  const WM = bootSync();
  WM.storage.replaceState({ tabs: [{ id: 't0', name: 'Old', categories: [], items: [{ id: 'x', title: 'Old item', updatedAt: '2026-12-01T00:00:00.000Z' }] }] });
  WM.sync.importJsonText(FILE, 'merge');
  const titles = WM.storage.getState().tabs.flatMap((t) => t.items.map((i) => i.title)).sort();
  assert.deepStrictEqual(titles, ['From file', 'Old item']);
});

test('битый JSON и JSON без tabs отклоняются', () => {
  const WM = bootSync();
  assert.throws(() => WM.sync.importJsonText('{'), /./);
  assert.throws(() => WM.sync.importJsonText('{"hello":1}'), /./);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/import-json.test.js`

- [ ] **Step 3: Реализовать**

```js
function importJsonText(text, mode) {
  var parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tabs)) {
    throw new Error(WM.i18n.t('err_bad_json'));
  }
  if (mode === 'merge') WM.storage.mergeImportedState(parsed);
  else WM.storage.replaceState(parsed, false);
  return parsed;
}
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/import-json.test.js`
Expected: PASS.

### Task 3: Модалка подтверждения

**Files:**
- Modify: `index.html` (новая `importConfirmModal`)
- Modify: `js/app.js` (обработчик `importFileInput`)
- Modify: `locales/ru.json`, `locales/en.json`, `locales/az.json`
- Modify: `sw.js` (`CACHE_NAME`)

- [ ] **Step 1: Разметка**

```html
<div class="modal-backdrop" id="importConfirmModal" aria-hidden="true">
  <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="importConfirmTitle">
    <div class="modal-header">
      <h3 id="importConfirmTitle" data-i18n="import_confirm_title">Import .json</h3>
      <button type="button" class="modal-close" data-close-modal="importConfirmModal" data-i18n-aria-label="common_close">✕</button>
    </div>
    <div class="modal-form">
      <p class="form-hint" id="importConfirmSummary"></p>
      <div class="modal-actions modal-actions--split">
        <button type="button" class="btn btn-ghost" id="importCancelBtn" data-i18n="btn_cancel">Cancel</button>
        <div class="modal-actions-right">
          <button type="button" class="btn btn-secondary" id="importMergeBtn" data-i18n="import_confirm_merge">Merge</button>
          <button type="button" class="btn btn-accent" id="importReplaceBtn" data-i18n="import_confirm_replace">Replace</button>
        </div>
      </div>
    </div>
  </div>
</div>
```

- [ ] **Step 2: Логика**

В обработчике файла:
```js
reader.onload = function () {
  var text = String(reader.result || '');
  try {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.tabs)) throw new Error(WM.i18n.t('err_bad_json'));
    pendingImportText = text;
    var itemCount = parsed.tabs.reduce(function (s, t) { return s + (Array.isArray(t.items) ? t.items.length : 0); }, 0);
    document.getElementById('importConfirmSummary').textContent = WM.i18n.t('import_confirm_summary', { tabs: String(parsed.tabs.length), items: String(itemCount) });
    openModal('importConfirmModal');
  } catch (err) {
    showToast(WM.i18n.t('toast_error_prefix', { msg: err.message }));
  }
};
```
Кнопки:
```js
function applyPendingImport(mode) {
  if (!pendingImportText) return;
  var text = pendingImportText;
  pendingImportText = '';
  closeModal('importConfirmModal');
  try {
    WM.sync.importJsonText(text, mode);
    refreshUI();
    showToast(WM.i18n.t(mode === 'merge' ? 'toast_import_merged' : 'toast_json_imported'));
  } catch (err) {
    showToast(WM.i18n.t('toast_error_prefix', { msg: err.message }));
  }
}
```
Cancel очищает `pendingImportText` и закрывает модалку.

- [ ] **Step 3: Локали**

`import_confirm_title`, `import_confirm_summary` = «В файле: {tabs} вкладок, {items} позиций. Что сделать с текущими данными?», `import_confirm_merge` = «Слить», `import_confirm_replace` = «Заменить», `toast_import_merged` = «Файл объединён с текущими данными». Все три языка.

- [ ] **Step 4: Проверить**

- Выбрать файл -> модалка со сводкой.
- «Отмена» -> состояние не изменилось.
- «Слить» -> обе позиции на месте, валюта локальная.
- «Заменить» -> состояние из файла.
- Битый файл -> тост, модалки нет.
- 390px: модалка не переполняется.

- [ ] **Step 5: Commit (только с разрешения владельца)**

## Self-Review

- Покрытие: слияние - Task 1; режим - Task 2; интерфейс - Task 3.
- Настройки, tombstones, битый файл и двойной клик - в Review Focus.

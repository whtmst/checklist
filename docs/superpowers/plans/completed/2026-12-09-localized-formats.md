# Локализованные форматы денег, дат и времени - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Суммы, даты и время отображаются по правилам выбранного языка, а в настройках формат можно переопределить независимо от языка.

**Architecture:** Три независимых пресета (числа, дата, время) плюс положение символа валюты. Значения по умолчанию выводятся из `WM.i18n.getLang()`, переопределения хранятся на устройстве в `localStorage` ключ `wm_checklist_formats_v1` (как язык и тема, не синхронизируются). Форматирование - чистые функции в `js/config.js` без `Intl`, чтобы результат был детерминированным и тестируемым.

**Tech Stack:** vanilla JS, `localStorage`, `node:test` и `node:assert`.

**Spec:** обсуждение 2026-12-09 (формат денег, дат и времени должен следовать языку, но с возможностью переопределения в настройках).

## Global Constraints

- Без новых зависимостей. Только встроенный `node:test`.
- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все новые строки интерфейса - через `WM.i18n.t('key')` и существуют в ru/en/az.
- Схема данных приложения (`wm_checklist_state_v1`) не меняется: формат - это настройка устройства.
- Старое имя `formatDateRu` остаётся алиасом `formatDate` до конца миграции вызовов.

## Review Focus

- **Дата-only строка и часовой пояс.** `'2026-12-09'` нельзя гонять через `new Date()` в UTC: в западных зонах дата уедет на день назад. Разбирать `YYYY-MM-DD` вручную.
- **Полночь в 12-часовом формате.** `00:10` должно стать `12:10 AM`, а `12:10` - `12:10 PM`.
- **Отрицательные суммы и округление.** `-1234.5` -> `-1 234,50 ₼`, а не `-1 234,50 ₼-` и не потерянный минус.
- **Кастомный символ длиннее 5 знаков.** `setCurrency` обрезает до 5, форматтер не должен падать на пустом символе.
- **Смена языка на лету.** После `setLang` все открытые окна и подписи перерисовываются, а формат меняется без перезагрузки.

---

### Task 1: Пресеты форматов и хранение настроек

**Files:**
- Modify: `js/config.js` (начало `WM.utils`)
- Test: `tests/formats.test.js`

**Interfaces:**
- Produces:
  - `WM.utils.FORMAT_KEY` - строка `'wm_checklist_formats_v1'`.
  - `WM.utils.getFormatPrefs() -> { number, date, time, currencyPosition }`, где каждое поле `'auto' | presetId`.
  - `WM.utils.setFormatPrefs(partial) -> object`.
  - `WM.utils.getActiveLocale() -> 'ru' | 'en' | 'az'`.

- [ ] **Step 1: Написать падающий тест**

```js
// tests/formats.test.js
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
```

- [ ] **Step 2: Запустить и убедиться, что падает**

Run: `node --test tests/formats.test.js`
Expected: FAIL, `WM.utils.getFormatPrefs is not a function`.

- [ ] **Step 3: Реализовать в `js/config.js`**

```js
/* Пресеты отображения чисел, дат и времени. auto - следовать языку интерфейса */
var FORMAT_KEY = 'wm_checklist_formats_v1';
var FORMAT_DEFAULTS = { number: 'auto', date: 'auto', time: 'auto', currencyPosition: 'auto' };
var LOCALE_FORMAT_DEFAULTS = {
  ru: { number: 'space_comma', date: 'dmy_dot', time: '24h', currencyPosition: 'after' },
  en: { number: 'comma_dot', date: 'mdy_slash', time: '12h', currencyPosition: 'before' },
  az: { number: 'dot_comma', date: 'dmy_dot', time: '24h', currencyPosition: 'after' }
};

function readFormatPrefs() {
  var out = { number: FORMAT_DEFAULTS.number, date: FORMAT_DEFAULTS.date, time: FORMAT_DEFAULTS.time, currencyPosition: FORMAT_DEFAULTS.currencyPosition };
  try {
    var raw = JSON.parse(localStorage.getItem(FORMAT_KEY) || '{}');
    Object.keys(out).forEach(function (k) { if (typeof raw[k] === 'string') out[k] = raw[k]; });
  } catch (e) {}
  return out;
}

function resolveFormat(kind) {
  var prefs = readFormatPrefs();
  var lang = (WM.i18n && WM.i18n.getLang) ? WM.i18n.getLang() : 'en';
  var base = LOCALE_FORMAT_DEFAULTS[lang] || LOCALE_FORMAT_DEFAULTS.en;
  return prefs[kind] === 'auto' ? base[kind] : prefs[kind];
}
```

`getActiveLocale` возвращает язык, а `setFormatPrefs` записывает только известные ключи и возвращает новое состояние.

- [ ] **Step 4: Запустить тесты**

Run: `node --test tests/formats.test.js`
Expected: PASS оба теста.

- [ ] **Step 5: Commit (только с разрешения владельца)**

```bash
git add js/config.js tests/formats.test.js
git commit -m "Add per-device format preferences"
```

### Task 2: Форматтеры денег, даты и времени

**Files:**
- Modify: `js/config.js` (`formatMoney`, `formatDateRu`, `formatTime`)
- Test: `tests/formats.test.js`

**Interfaces:**
- Consumes: `resolveFormat` из Task 1.
- Produces:
  - `WM.utils.formatMoney(amount) -> string`
  - `WM.utils.formatDate('YYYY-MM-DD') -> string` (алиас `formatDateRu`)
  - `WM.utils.formatTime(iso) -> string`

- [ ] **Step 1: Дописать падающие тесты**

```js
test('деньги: русский формат по умолчанию', () => {
  const WM = boot('ru');
  assert.strictEqual(WM.utils.formatMoney(1234.5), '1 234,50 ₼');
  assert.strictEqual(WM.utils.formatMoney(0), '0,00 ₼');
  assert.strictEqual(WM.utils.formatMoney(-1234.5), '-1 234,50 ₼');
});

test('деньги: английский формат ставит символ вперёд', () => {
  const WM = boot('en');
  WM.storage = { getCurrency: () => '$' };
  assert.strictEqual(WM.utils.formatMoney(1234.5), '$1,234.50');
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
  assert.strictEqual(WM.utils.formatMoney(1234.5), '₼1,234.50');
  assert.strictEqual(WM.utils.formatDate('2026-12-09'), '12/09/2026');
});
```

- [ ] **Step 2: Запустить и убедиться, что падает**

Run: `node --test tests/formats.test.js`
Expected: FAIL на первом же формате (сейчас всегда `1 234,50 ₼`).

- [ ] **Step 3: Переписать форматтеры**

Правила:
- Числа: `space_comma` = тысячи `' '`, дробь `','`; `comma_dot` = `','` и `'.'`; `dot_comma` = `'.'` и `','`. Всегда 2 знака после запятой, минус перед числом.
- Деньги: число + (`' '` + символ) если позиция `after`, иначе (символ + число). Символ берётся из `WM.utils.getCurrency()`.
- Дата: разобрать строку `YYYY-MM-DD` по частям без `new Date()`; шаблоны `dmy_dot`, `mdy_slash`, `ymd_dash`.
- Время: разобрать ISO, взять локальные часы и минуты; `24h` - `HH:MM`, `12h` - `h:MM AM/PM`, где `0` часов = `12 AM`.
- Невалидные входы возвращают `''` (дата и время) или `0,00` (деньги), как сейчас.

- [ ] **Step 4: Запустить тесты**

Run: `node --test tests/formats.test.js`
Expected: PASS все тесты.

- [ ] **Step 5: Commit (только с разрешения владельца)**

```bash
git add js/config.js tests/formats.test.js
git commit -m "Format money, dates and time by language"
```

### Task 3: Заменить старые вызовы и сортировку

**Files:**
- Modify: `js/render.js`, `js/app.js`, `js/config.js`

- [ ] **Step 1: Найти все вызовы**

Run: `Select-String -Path js/*.js -Pattern 'formatDateRu|localeCompare'`
Expected: список вызовов в `render.js`, `app.js`, `config.js`.

- [ ] **Step 2: Заменить**

- Все `WM.utils.formatDateRu(...)` -> `WM.utils.formatDate(...)`.
- В `render.js` заменить `localeCompare(b.title, 'ru')` на `localeCompare(b.title, WM.utils.getActiveLocale())` во всех местах.
- Оставить `formatDateRu: formatDate` в экспорте `WM.utils` как алиас.

- [ ] **Step 3: Проверить синтаксис**

Run: `node --check js/config.js; node --check js/render.js; node --check js/app.js`
Expected: без вывода, код 0.

### Task 4: Настройки формата в интерфейсе

**Files:**
- Modify: `index.html` (вкладка General, рядом с языком)
- Modify: `js/render.js` (`renderGeneralSettings`)
- Modify: `js/app.js` (обработчики)
- Modify: `locales/ru.json`, `locales/en.json`, `locales/az.json`

**Interfaces:**
- Consumes: `getFormatPrefs` / `setFormatPrefs` из Task 1.

- [ ] **Step 1: Добавить разметку**

Под строкой языка:

```html
<div class="form-row-2">
  <div class="form-group">
    <label class="form-label" for="formatPresetSelect" data-i18n="gen_format_label">Format</label>
    <select class="select" id="formatPresetSelect"></select>
  </div>
</div>
<div class="form-row-2 hidden" id="formatCustomRow">
  <div class="form-group">
    <label class="form-label" for="numberFormatSelect" data-i18n="gen_format_numbers">Numbers</label>
    <select class="select" id="numberFormatSelect"></select>
  </div>
  <div class="form-group">
    <label class="form-label" for="dateFormatSelect" data-i18n="gen_format_date">Date</label>
    <select class="select" id="dateFormatSelect"></select>
  </div>
  <div class="form-group">
    <label class="form-label" for="timeFormatSelect" data-i18n="gen_format_time">Time</label>
    <select class="select" id="timeFormatSelect"></select>
  </div>
  <div class="form-group">
    <label class="form-label" for="currencyPositionSelect" data-i18n="gen_format_currency">Currency symbol</label>
    <select class="select" id="currencyPositionSelect"></select>
  </div>
</div>
```

- [ ] **Step 2: Заполнять селекты в `renderGeneralSettings`**

Главный селект: `Auto`, `Русский`, `English (US)`, `Azərbaycanca`, `Custom`. Если все четыре пресета совпадают с языком - `Auto`; если совпадают с одним из языков - соответствующий пункт; иначе `Custom` и показать `formatCustomRow`.

- [ ] **Step 3: Обработчики**

`formatPresetSelect.change`: `Auto` -> все `'auto'`; язык -> соответствующие пресеты; `Custom` -> показать строку, не менять значения. Каждый вложенный селект -> `setFormatPrefs`, `refreshUI`, без тоста на каждый клик.

- [ ] **Step 4: Добавить ключи локалей**

Минимум: `gen_format_label`, `gen_format_numbers`, `gen_format_date`, `gen_format_time`, `gen_format_currency`, `gen_format_auto`, `gen_format_custom`, `fmt_number_space_comma`, `fmt_number_comma_dot`, `fmt_number_dot_comma`, `fmt_date_dmy`, `fmt_date_mdy`, `fmt_date_ymd`, `fmt_time_24h`, `fmt_time_12h`, `fmt_currency_before`, `fmt_currency_after`. Все три файла.

- [ ] **Step 5: Проверить**

Run: `node --check js/render.js; node --check js/app.js` и браузер: сменить язык -> формат меняется; выбрать Custom -> поменять только дату -> остальное не меняется; перезагрузить -> настройки сохранились.

### Task 5: Финальная проверка

- [ ] **Step 1:** `node --test` - все тесты зелёные.
- [ ] **Step 2:** Браузер: добавить позицию с ценой, открыть кредит, посмотреть дату графика, подписку с датой, переключить все три языка.
- [ ] **Step 3:** `CACHE_NAME` в `sw.js` поднят, если менялся app shell (`index.html`, локали).
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: привязка к языку - Task 2; переопределение - Task 1 и 4; все форматы (деньги, дата, время) - Task 2; сортировка - Task 3; проверки - Task 5.
- Часовой пояс и полночь вынесены в Review Focus и покрыты тестами.
- Имена функций согласованы между задачами: `getFormatPrefs`, `setFormatPrefs`, `getActiveLocale`, `formatDate` с алиасом `formatDateRu`.

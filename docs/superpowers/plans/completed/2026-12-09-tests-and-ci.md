# Тесты и CI - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Любая правка проверяется автоматически: синтаксис, JSON, локали и юнит-тесты в GitHub Actions, бесплатно и без зависимостей.

**Architecture:** `tests/` на встроенном `node:test` с моками `window` и `localStorage`; `scripts/verify.mjs` проверяет JSON и локали; `.github/workflows/ci.yml` гоняет всё на push и pull request. Правило `rules/testing-and-ci.md` уже добавлено, ссылка в `AGENTS.md` уже стоит.

**Tech Stack:** Node.js 24, `node:test`, `node:assert`, GitHub Actions.

**Spec:** обсуждение 2026-12-09 (внедрить тесты и CI, если это бесплатно на GitHub, добавить правило для агентов).

## Global Constraints

- Ноль npm-зависимостей: никакого `package.json` с зависимостями и никакого `npm install`.
- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- CI не обращается к реальным GitHub/GitLab/Dropbox: только моки.
- Бесплатный тариф GitHub Actions: для публичного репозитория минуты не ограничены.

## Review Focus

- **Модули IIFE и отсутствие `module.exports`.** Тесты должны грузить `js/config.js` через `require` при фейковом `global.window`, иначе `WM` не найдётся.
- **`localStorage` в `storage.js` при загрузке.** Мок обязан быть готов до `require`, иначе модуль упадёт на инициализации.
- **Тест, который всегда зелёный.** Каждый тест должен падать, если сломать проверяемое поведение: после написания хотя бы раз прогнать с заведомо сломанным кодом.
- **Время в тестах.** `calcCreditSchedule` и подписки зависят от `new Date()`. Либо даты подобраны относительно сегодня, либо время замокано; тест не должен ломаться завтра.
- **Локали в CI.** Проверка должна ловить не только разные ключи, но и разные плейсхолдеры и пустые строки.

---

### Task 1: Тестовое окружение

**Files:**
- Create: `tests/helpers/wm-env.js`

**Interfaces:**
- Produces: `bootWM()` -> объект `WM` с фейковым `localStorage`; `resetWM()` очищает кэш модулей и глобальные моки.

- [ ] **Step 1: Написать хелпер**

```js
// tests/helpers/wm-env.js
const path = require('node:path');

function makeLocalStorage() {
  const mem = {};
  return {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
    clear: () => { Object.keys(mem).forEach((k) => delete mem[k]); }
  };
}

function resetWM() {
  delete global.window;
  delete global.localStorage;
  ['js/i18n.js', 'js/config.js', 'js/storage.js'].forEach((rel) => {
    try { delete require.cache[require.resolve(path.join(__dirname, '../../', rel))]; } catch (e) {}
  });
}

function bootWM() {
  resetWM();
  global.window = {};
  global.localStorage = makeLocalStorage();
  require('../../js/i18n.js');
  require('../../js/config.js');
  require('../../js/storage.js');
  const WM = global.window.WMChecklist;
  WM.i18n._injectCacheForTest('en', {});
  return WM;
}

module.exports = { bootWM, resetWM };
```

- [ ] **Step 2: Проверить, что модули грузятся**

```js
// tests/helpers/smoke.test.js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./wm-env');

test('все модули загружаются и WM собран', () => {
  const WM = bootWM();
  assert.ok(WM.storage);
  assert.ok(WM.utils);
  assert.ok(WM.i18n);
});
```

Run: `node --test tests/helpers/smoke.test.js`
Expected: PASS.

### Task 2: Юнит-тесты чистой логики

**Files:**
- Create: `tests/utils.test.js`
- Create: `tests/schedule.test.js`
- Create: `tests/storage.test.js`
- Create: `tests/merge.test.js`

**Interfaces:**
- Consumes: `bootWM()` из Task 1.

- [ ] **Step 1: `tests/utils.test.js`**

```js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('sanitizeUrl пропускает только http и https', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.sanitizeUrl('https://example.com/x'), 'https://example.com/x');
  assert.strictEqual(WM.utils.sanitizeUrl('javascript:alert(1)'), '');
  assert.strictEqual(WM.utils.sanitizeUrl('data:text/html,x'), '');
});

test('sanitizeImageUrl пропускает dbx-путь и отбрасывает обход каталога', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.sanitizeImageUrl('dbx://photos/itm_1/a.webp'), 'dbx://photos/itm_1/a.webp');
  assert.strictEqual(WM.utils.sanitizeImageUrl('dbx://photos/../secret'), '');
});

test('toNumber округляет и не пускает отрицательные', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.toNumber('12.345'), 12.35);
  assert.strictEqual(WM.utils.toNumber(-5), 0);
  assert.strictEqual(WM.utils.toNumber('abc'), 0);
});
```

- [ ] **Step 2: `tests/schedule.test.js`**

```js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('график на 10 месяцев считает процент и конец', () => {
  const WM = bootWM();
  const s = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000);
  assert.strictEqual(s.totalMonths, 10);
  assert.strictEqual(s.endFormatted, '15.11.2026');
  assert.ok(s.paidPct >= 0 && s.paidPct <= 100);
});

test('без даты старта график не строится', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.calcCreditSchedule('', 10, 100, 1000), null);
});
```

- [ ] **Step 3: `tests/storage.test.js`**

```js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('дефолтное состояние валидно и содержит Main', () => {
  const WM = bootWM();
  const st = WM.storage.load();
  assert.strictEqual(st.version, 4);
  assert.strictEqual(st.tabs.length, 1);
  assert.ok(Array.isArray(st.subscriptions));
});

test('sanitizeState чинит битые поля и не пускает опасные ссылки', () => {
  const WM = bootWM();
  const clean = WM.storage.replaceState({
    version: 4,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', link: 'javascript:alert(1)', images: ['javascript:1'] }] }]
  });
  assert.strictEqual(clean.tabs[0].items[0].link, '');
  assert.deepStrictEqual(clean.tabs[0].items[0].images, []);
});

test('tabTotals не считает позицию в кредите дважды', () => {
  const WM = bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C' }], items: [{ id: 'i1', categoryId: 'c1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', name: 'B', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 12, totalAmount: 120 }]
  });
  const totals = WM.storage.calculateTabTotals(st.tabs[0]);
  assert.strictEqual(totals.plannedTotal, 120);
  assert.strictEqual(totals.plannedCredit, 120);
});
```

- [ ] **Step 4: `tests/merge.test.js`**

```js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('слияние не воскрешает удалённую позицию', () => {
  const WM = bootWM();
  const local = { tabs: [{ id: 't1', name: 'T', categories: [], items: [] }], deleted: { i1: new Date().toISOString() } };
  const remote = { tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'Old', updatedAt: '2026-01-01T00:00:00.000Z' }] }] };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs[0].items.length, 0);
});

test('слияние склеивает одноимённые вкладки', () => {
  const WM = bootWM();
  const local = { tabs: [{ id: 't1', name: 'Home', categories: [], items: [] }] };
  const remote = { tabs: [{ id: 't2', name: 'Home', categories: [], items: [] }] };
  const merged = WM.storage.mergeStates(local, remote);
  assert.strictEqual(merged.tabs.length, 1);
});
```

- [ ] **Step 5: Запустить**

Run: `node --test`
Expected: PASS все. Если тест падает из-за «сегодняшней» даты, переписать его на относительные даты, а не отключать.

### Task 3: Скрипт проверки JSON и локалей

**Files:**
- Create: `scripts/verify.mjs`

- [ ] **Step 1: Написать скрипт**

```js
// scripts/verify.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const jsonFiles = ['manifest.json', ...readdirSync(join(root, 'locales')).filter((f) => f.endsWith('.json')).map((f) => join('locales', f))];

for (const rel of jsonFiles) {
  JSON.parse(readFileSync(join(root, rel), 'utf8'));
  console.log('JSON OK', rel);
}

const load = (lang) => JSON.parse(readFileSync(join(root, 'locales', `${lang}.json`), 'utf8'));
const [ru, en, az] = ['ru', 'en', 'az'].map(load);
const keys = Object.keys(ru);
let failed = false;

for (const [name, dict] of [['en', en], ['az', az]]) {
  const missing = keys.filter((k) => !(k in dict));
  const extra = Object.keys(dict).filter((k) => !(k in ru));
  if (missing.length || extra.length) {
    failed = true;
    console.error(`${name}: missing ${missing.length}, extra ${extra.length}`);
  }
}

for (const k of keys) {
  const values = [ru[k], en[k], az[k]];
  if (values.some((v) => !String(v || '').trim())) {
    failed = true;
    console.error('empty value', k);
  }
  const ph = (s) => (String(s).match(/\{[a-z]+\}/g) || []).sort().join(',');
  if (ph(values[0]) !== ph(values[1]) || ph(values[0]) !== ph(values[2])) {
    failed = true;
    console.error('placeholder mismatch', k);
  }
}

if (failed) process.exit(1);
console.log('Locales OK, keys:', keys.length);
```

- [ ] **Step 2: Проверить**

Run: `node scripts/verify.mjs`
Expected: `JSON OK manifest.json`, три `JSON OK locales/*.json`, `Locales OK, keys: 637`.

### Task 4: GitHub Actions

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Написать workflow**

```yaml
name: CI

on:
  push:
  pull_request:

jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - name: Syntax check
        run: |
          for f in js/*.js sw.js scripts/*.mjs; do node --check "$f"; done
      - name: JSON and locales
        run: node scripts/verify.mjs
      - name: Unit tests
        run: node --test
```

- [ ] **Step 2: Локально прогнать все шаги**

```powershell
Get-ChildItem js\*.js, sw.js, scripts\*.mjs | ForEach-Object { node --check $_.FullName }
node scripts/verify.mjs
node --test
```

Expected: всё зелёное.

- [ ] **Step 3: Проверить YAML**

Run: `node -e "const fs=require('fs');const s=fs.readFileSync('.github/workflows/ci.yml','utf8');if(!/runs-on/.test(s))process.exit(1);console.log('YAML basic OK')"`
Expected: `YAML basic OK`. Полная проверка - только на GitHub.

- [ ] **Step 4: Пуш и проверка Actions (с разрешения владельца)**

После пуша открыть вкладку Actions в репозитории. Expected: зелёный прогон `CI`. Если красный - смотреть лог шага и чинить.

### Task 5: Финал

- [ ] **Step 1:** `node --test` и `node scripts/verify.mjs` зелёные.
- [ ] **Step 2:** Правило `rules/testing-and-ci.md` существует, ссылка в `AGENTS.md` есть (уже сделано).
- [ ] **Step 3:** Опционально добавить бейдж CI в README после первого зелёного прогона.
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: окружение - Task 1; юнит-тесты логики - Task 2; локали и JSON - Task 3; CI - Task 4; правило и AGENTS уже добавлены, проверка - Task 5.
- Тесты не зависят от сети и реальных аккаунтов.
- «Завтрашняя» поломка дат вынесена в Review Focus и в шаг проверки Task 2.

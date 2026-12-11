# Доход и нагрузка в «Финансах» - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ежемесячный доход редактируется из поповера «Финансы», а нагрузка считается от всех обязательств: кредитов и подписок.

**Architecture:** `state.monthlyIncome` остаётся в состоянии и синхронизируется как раньше. Новая чистая функция `WM.storage.calculateIncomeLoad()` возвращает доход, обязательства, процент и остаток. Редактирование - маленькая модалка `incomeModal` с одним числом. Из окна кредитов поле дохода убирается, лимит карты остаётся.

**Tech Stack:** vanilla JS, HTML, локали.

**Spec:** обсуждение 2026-12-09 (вынести доход из кредитов в «Финансы», считать нагрузку от кредитов и подписок).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Схема данных не меняется: `monthlyIncome` уже есть.
- Все строки - в ru/en/az.
- Mobile-first: поповер не должен вырастать выше, чем на одну дополнительную строку с подписью.

## Review Focus

- **Ноль дохода.** Нагрузку не делить на ноль: показывать «Укажите доход», а не `Infinity%`.
- **Доход меньше обязательств.** Остаток отрицательный: красный цвет и минус, без `NaN`.
- **Смешение источников.** Нагрузка = кредиты в месяц + подписки в месяц, ровно как «Всего в месяц» в поповере. Не второй расчёт.
- **Пустая подписка.** Неактивная подписка в обязательства не входит.
- **Удаление поля из кредитов.** Обработчики `monthlyIncomeInput` не должны остаться в `app.js`, иначе будет ошибка на `null`.
- **Печать и экспорт.** Новый доход не должен ломать JSON-экспорт: поле уже часть состояния.

---

### Task 1: Расчёт нагрузки

**Files:**
- Modify: `js/storage.js` (рядом с `calculateSubscriptionTotals`)
- Test: `tests/income.test.js`

**Interfaces:**
- Produces: `WM.storage.calculateIncomeLoad() -> { income, obligations, loadPct, left, hasIncome }`.

- [ ] **Step 1: Тест**

```js
// tests/income.test.js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('нагрузка считает кредиты и подписки вместе', () => {
  const WM = bootWM();
  WM.storage.replaceState({
    monthlyIncome: 1000,
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 100 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 100, totalAmount: 120, checked: true }],
    subscriptions: [{ id: 's1', name: 'Music', amount: 120, period: 'year', active: true }]
  });
  const r = WM.storage.calculateIncomeLoad();
  assert.strictEqual(r.income, 1000);
  assert.strictEqual(r.obligations, 110);
  assert.strictEqual(r.loadPct, 11);
  assert.strictEqual(r.left, 890);
});

test('без дохода нагрузка не считается', () => {
  const WM = bootWM();
  WM.storage.replaceState({ monthlyIncome: 0, tabs: [{ id: 't1', name: 'T', categories: [], items: [] }] });
  const r = WM.storage.calculateIncomeLoad();
  assert.strictEqual(r.hasIncome, false);
  assert.strictEqual(r.loadPct, 0);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/income.test.js`

- [ ] **Step 3: Реализовать**

```js
/* Общая нагрузка на доход: кредиты плюс подписки, без двойного счёта */
function calculateIncomeLoad() {
  var credits = calculateGlobalCredits();
  var subs = calculateSubscriptionTotals();
  var income = WM.utils.toNumber(state.monthlyIncome);
  var obligations = WM.utils.toNumber(credits.monthlyTotal + subs.monthly);
  var left = WM.utils.toNumber(income - obligations);
  return {
    income: income,
    obligations: obligations,
    loadPct: income > 0 ? Math.round((obligations / income) * 1000) / 10 : 0,
    left: left,
    hasIncome: income > 0
  };
}
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/income.test.js`
Expected: PASS.

### Task 2: Строка дохода и модалка в «Финансах»

**Files:**
- Modify: `index.html` (поповер `financePopover`, новая модалка `incomeModal`)
- Modify: `js/render.js` (`renderFinancePopover`)
- Modify: `js/app.js` (обработчики)
- Modify: `css/styles.css` (строка и карандаш)
- Modify: `locales/*.json`

**Interfaces:**
- Consumes: `calculateIncomeLoad` из Task 1.

- [ ] **Step 1: Разметка в поповере**

После строки «Всего в месяц»:

```html
<div class="finance-income-row">
  <span class="finance-row-label" data-i18n="finance_income">Income / mo</span>
  <span class="finance-row-value" id="financeIncomeValue">0 ₼</span>
  <button type="button" class="icon-action" id="editIncomeBtn" data-i18n-title="finance_edit_income" title="Edit income" aria-label="Edit income">✎</button>
</div>
<div class="finance-income-load" id="financeIncomeLoad"></div>
```

- [ ] **Step 2: Рендер**

```js
var load = WM.storage.calculateIncomeLoad();
document.getElementById('financeIncomeValue').textContent = fmt(load.income);
var loadEl = document.getElementById('financeIncomeLoad');
loadEl.textContent = load.hasIncome
  ? WM.i18n.t('finance_load_line', { p: String(load.loadPct).replace('.', ','), left: fmt(load.left) })
  : WM.i18n.t('finance_load_empty');
loadEl.classList.toggle('is-negative', load.hasIncome && load.left < 0);
```

- [ ] **Step 3: Модалка**

```html
<div class="modal-backdrop" id="incomeModal" aria-hidden="true">
  <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="incomeModalTitle">
    <div class="modal-header">
      <h3 id="incomeModalTitle" data-i18n="finance_income">Income / mo</h3>
      <button type="button" class="modal-close" data-close-modal="incomeModal" aria-label="Close">✕</button>
    </div>
    <form id="incomeForm" class="modal-form">
      <div class="form-group">
        <label class="form-label" for="incomeInput" data-i18n="finance_income">Income / mo</label>
        <input type="number" class="input input-mono" id="incomeInput" min="0" step="0.01" placeholder="0">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-close-modal="incomeModal" data-i18n="btn_cancel">Cancel</button>
        <button type="submit" class="btn btn-accent" data-i18n="btn_save">Save</button>
      </div>
    </form>
  </div>
</div>
```

Сохранение: `WM.storage.setMonthlyIncome(value)`, закрыть, обновить поповер.

- [ ] **Step 4: Локали**

`finance_income`, `finance_edit_income`, `finance_load_line` = `Нагрузка {p}% · Остаток {left}`, `finance_load_empty` = `Укажите доход, чтобы видеть нагрузку`.

### Task 3: Убрать доход из окна кредитов

**Files:**
- Modify: `index.html` (блок `monthlyIncomeInput` и `monthlyIncomeStats`, строки ~305-317)
- Modify: `js/render.js` (`renderGlobalCreditsModal`, секция дохода)
- Modify: `js/app.js` (обработчик `monthlyIncomeInput`)

- [ ] **Step 1:** Удалить HTML-блок поля «Доход / мес» и прогресс-бар, оставить «Лимит карты».
- [ ] **Step 2:** Удалить из `renderGlobalCreditsModal` код `incomeInput`, `incomeStats`, `incomeTrack`, `incomeFill`.
- [ ] **Step 3:** Удалить обработчик `monthlyIncomeInput.addEventListener`.
- [ ] **Step 4:** Проверить, что `calculateGlobalCredits` больше не используется только ради дохода: поля `monthlyIncome`, `incomeAfterCredits`, `incomeLoadPct` можно оставить для совместимости или удалить, если ссылок нет.

Run: `Select-String -Path js/*.js -Pattern 'monthlyIncomeInput|incomeStats|incomeAfterCredits|incomeLoadPct'`

- [ ] **Step 5:** `node --check` для изменённых файлов, браузер: кредиты открываются, доход редактируется только в «Финансах».

### Task 4: Финальная проверка

- [ ] **Step 1:** `node --test` - зелёный.
- [ ] **Step 2:** Все три языка: строка дохода и подпись нагрузки переведены.
- [ ] **Step 3:** 390px: поповер не переполняется по ширине; длинная сумма с валютой не ломает строку.
- [ ] **Step 4:** `CACHE_NAME` поднят.
- [ ] **Step 5:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: расчёт - Task 1; интерфейс - Task 2; удаление старого поля - Task 3; проверка - Task 4.
- Ноль, отрицательный остаток и двойной счёт - в Review Focus и тестах.
- Новых экранов нет: одна строка в поповере и одна маленькая модалка.

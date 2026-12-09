# Бюджет по категориям - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** У категории можно задать необязательный лимит, и в её шапке видно `потрачено / лимит` с полосой и красной подсветкой при перерасходе.

**Architecture:** Новое необязательное число `budget` в объекте категории. Пустое или 0 - лимита нет, интерфейс не меняется. Ввод - в существующей модалке категории. Отображение - в шапке категории рядом с суммой. Сравнение в v1 идёт с той же суммой активных позиций, которая уже показывается в шапке; месячный вариант - после аналитики с `checkedAt`.

**Tech Stack:** vanilla JS, HTML, CSS, `node:test`.

**Spec:** обсуждение 2026-12-09 (бюджет по категориям, лимит в модалке категории, без лимита на вкладку в v1).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Схема версии не меняется: поле необязательное, старые данные читаются как `budget: 0`.
- Все строки - в ru/en/az.
- Никаких новых экранов: поле в существующей модалке, полоса в существующей шапке.
- Mobile-first: на 390px шапка категории не должна разъезжаться.

## Review Focus

- **Пустой лимит.** `''`, `0`, `null` и мусор - это «лимита нет», без полосы и без деления на ноль.
- **Категория без позиций.** Показывать `0 / 500 ₼` и пустую полосу, а не скрывать бюджет.
- **Архивные позиции.** Не учитываются - так же, как в счётчике `0/5` в шапке.
- **Позиция в кредите.** Шапка категории уже суммирует базовую цену позиции, а не полную сумму кредита. Бюджет в v1 следует этой же цифре; ограничение записать в README или в подсказку.
- **Смена валюты.** Числа не конвертируются, как и все цены приложения. Это ожидаемое поведение, но пользователь должен понимать, что лимит задан в текущей валюте.
- **Слияние устройств.** При слиянии категорий побеждает более новая запись; бюджет может потеряться, если на другом устройстве меняли имя позже. В v1 принять как ограничение, не усложнять.

---

### Task 1: Поле в данных и санитизация

**Files:**
- Modify: `js/storage.js` (`sanitizeState`, `addCategory`, новый `setCategoryBudget`)
- Test: `tests/storage.test.js`

**Interfaces:**
- Produces: `category.budget: number` (0 = нет лимита) и `WM.storage.setCategoryBudget(catId, amount) -> boolean`.

- [ ] **Step 1: Тест**

```js
test('бюджет категории сохраняется и чистится', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: '500' }], items: [] }]
  });
  assert.strictEqual(st.tabs[0].categories[0].budget, 500);

  const bad = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [{ id: 'c1', name: 'C', budget: 'javascript' }], items: [] }]
  });
  assert.strictEqual(bad.tabs[0].categories[0].budget, 0);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/storage.test.js`

- [ ] **Step 3: Реализовать**

- В санитизации категории: `budget: WM.utils.toNumber(c.budget)`.
- `addCategory`: `budget: 0`.
- Новый метод:

```js
setCategoryBudget: function (catId, amount) {
  var tab = getActiveTab();
  var cat = tab.categories.find(function (c) { return c.id === catId; });
  if (!cat) return false;
  cat.budget = WM.utils.toNumber(amount);
  cat.updatedAt = nowIso();
  persist(false, false);
  return true;
}
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage.test.js`
Expected: PASS.

### Task 2: Поле в модалке категории

**Files:**
- Modify: `index.html` (`categoryModal`, после поля имени)
- Modify: `js/app.js` (`openCategoryModal`, submit `categoryForm`)
- Modify: `locales/*.json`

- [ ] **Step 1: Разметка**

```html
<div class="form-group">
  <label class="form-label" for="categoryBudgetInput" data-i18n="cat_label_budget">Budget (optional)</label>
  <input type="number" class="input input-mono" id="categoryBudgetInput" min="0" step="0.01" placeholder="0">
  <span class="form-hint" data-i18n="cat_budget_hint">Empty or 0 means no limit. Compared with the planned sum of this category.</span>
</div>
```

- [ ] **Step 2: Заполнение и сохранение**

- `openCategoryModal`: `categoryBudgetInput.value = cat && cat.budget > 0 ? cat.budget : ''`.
- Submit: после `renameCategory` / `addCategory` вызвать `setCategoryBudget(id, value)`, если значение изменилось.
- Для новой категории: создать, затем задать бюджет.

- [ ] **Step 3: Локали**

`cat_label_budget`, `cat_budget_hint`, `cat_budget_over` = `Превышен на {v}`.

### Task 3: Полоса в шапке категории

**Files:**
- Modify: `js/render.js` (`renderChecklist`, блок `category-header-right`)
- Modify: `css/styles.css`
- Modify: `locales/*.json`

**Interfaces:**
- Consumes: `cat.budget` из Task 1.

- [ ] **Step 1: Расчёт**

```js
var catSum = 0;
catItemsAll.forEach(function (it) { catSum += it.price; });
var budget = WM.utils.toNumber(cat.budget);
var over = budget > 0 && catSum > budget;
var pct = budget > 0 ? Math.min(100, Math.round((catSum / budget) * 100)) : 0;
```

- [ ] **Step 2: Разметка**

Если `budget > 0`, в `category-header-right` после суммы:

```js
var budgetWrap = el('div', 'cat-budget' + (over ? ' is-over' : ''));
budgetWrap.appendChild(el('span', 'cat-budget-text',
  fmt(catSum) + ' / ' + fmt(budget)));
var track = el('div', 'cat-budget-track');
var fill = el('div', 'cat-budget-fill');
fill.style.width = pct + '%';
track.appendChild(fill);
budgetWrap.appendChild(track);
if (over) budgetWrap.appendChild(el('span', 'cat-budget-over', WM.i18n.t('cat_budget_over', { v: fmt(catSum - budget) })));
right.appendChild(budgetWrap);
```

- [ ] **Step 3: CSS**

```css
.cat-budget { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; min-width: 90px; }
.cat-budget-text { font-size: 12px; color: var(--text-secondary); }
.cat-budget-track { width: 100%; height: 4px; border-radius: 2px; background: var(--bg-elevated); overflow: hidden; }
.cat-budget-fill { height: 100%; background: var(--ok); border-radius: 2px; }
.cat-budget.is-over .cat-budget-fill { background: var(--danger); }
.cat-budget.is-over .cat-budget-text,
.cat-budget-over { color: var(--danger); }
.cat-budget-over { font-size: 11px; }
@media (max-width: 600px) {
  .cat-budget { min-width: 70px; }
  .cat-budget-text { font-size: 11px; }
}
```

- [ ] **Step 4: Проверить**

Браузер 390px и 1440px: категория без лимита - как раньше; с лимитом 500 при сумме 120 - зелёная полоса 24%; при сумме 600 - красная и «Превышен на 100 ₼»; пустая категория - `0 / 500 ₼`.

- [ ] **Step 5: Commit только с разрешения владельца**

## Self-Review

- Покрытие: данные - Task 1; ввод - Task 2; отображение - Task 3.
- Ноль, архив, кредит, валюта и слияние - в Review Focus.
- Месячный бюджет сознательно не входит: это следующий шаг после аналитики.

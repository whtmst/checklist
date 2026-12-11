# Полоса сводки из двух карточек - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Статус:** изменённый план. Заменяет `2026-12-09-summary-cards-refactor.md`. Выполнять ПОСЛЕ `2026-12-09-income-in-finance.md`: карточка «На месяц» открывает поповер «Финансы», в котором уже есть редактирование дохода.

**Goal:** Вместо трёх сводных карточек - две компактные: «На месяц» (адаптивная: свободно при заданном доходе, иначе обязательства) и «Прогресс» (отмечено из всех, полоса, оплачено из плана, подпись области).

**Architecture:** Меняются `index.html` (`.summary-grid`), `renderSummary` в `js/render.js`, компактные стили в `css/styles.css` и локали. Числа берутся из существующих расчётов `storage.js`: `monthlyFinanceTotal`, `checkedItemsCount`, `totalItemsCount`, `spentTotal`, `plannedTotal`. Новый чистый хелпер `WM.utils.monthlyFree(income, obligations)` покрывается тестом. Доход редактируется в поповере, который уже умеет это после плана `income-in-finance`.

**Tech Stack:** HTML, CSS, vanilla JS, `node:test`.

**Spec:** обсуждение 2026-12-09 и 2026-12-11: две карточки, адаптивная денежная, прогресс с подписью области, высота меньше примерно вдвое.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все новые строки - в ru/en/az.
- Схема данных не меняется.
- Никаких новых контролов: две карточки и существующий поповер.
- Mobile-first: на 390px карточки друг под другом, на десктопе рядом.
- Без новых зависимостей.

## Review Focus

- **Две области на двух карточках.** «На месяц» - глобальная, «Прогресс» - по текущей вкладке или по всем. Подпись области у прогресса обязательна: `все вкладки` или имя вкладки.
- **Нет дохода.** Карточка не пустая: крупно обязательства, мелко «доход не указан, нажми, чтобы добавить», клик открывает поповер.
- **Отрицательный остаток.** Обязательства больше дохода: минус виден, красный, не превращается в 0 из-за `toNumber`.
- **Пустой список.** `0 из 0`, полоса 0%, без деления на ноль.
- **Двойной клик.** Клик по карточке открывает поповер один раз; вложенных кнопок нет.
- **Высота.** На 390px две компактные карточки вместе ниже, чем текущая полоса из трёх, а не выше.

---

### Task 1: Хелпер «свободно из дохода»

**Files:**
- Modify: `js/config.js` (`WM.utils`)
- Test: `tests/utils.test.js`

**Interfaces:**
- Produces: `WM.utils.monthlyFree(income, obligations) -> { hasIncome: boolean, left: number, obligations: number }`.

- [ ] **Step 1: Падающий тест**

```js
test('monthlyFree: остаток из дохода и случай без дохода', () => {
  const WM = bootWM();
  assert.deepStrictEqual(WM.utils.monthlyFree(2000, 640), { hasIncome: true, left: 1360, obligations: 640 });
  assert.deepStrictEqual(WM.utils.monthlyFree(500, 640), { hasIncome: true, left: -140, obligations: 640 });
  assert.deepStrictEqual(WM.utils.monthlyFree(0, 640), { hasIncome: false, left: 0, obligations: 640 });
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/utils.test.js`
Expected: FAIL, `monthlyFree is not a function`.

- [ ] **Step 3: Реализовать**

```js
/* Остаток после обязательных платежей. Отрицательный остаток сохраняем */
monthlyFree: function (income, obligations) {
  var inc = WM.utils.toNumber(income);
  var obl = WM.utils.toNumber(obligations);
  return {
    hasIncome: inc > 0,
    left: inc > 0 ? Math.round((inc - obl) * 100) / 100 : 0,
    obligations: obl
  };
}
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/utils.test.js`
Expected: PASS.

- [ ] **Step 5: Commit только с разрешения владельца**

### Task 2: Разметка двух карточек

**Files:**
- Modify: `index.html` (блок `.summary-grid`, строки ~112-128)

- [ ] **Step 1: Оставить две карточки**

```html
<section class="summary-grid" aria-label="Tab summary">
  <div class="summary-card summary-card--primary" id="summaryMonthlyCard" role="button" tabindex="0">
    <div class="summary-label" id="statMonthlyTitle"></div>
    <div class="summary-value" id="statMonthly"></div>
    <div class="summary-meta" id="statMonthlyMeta"></div>
  </div>
  <div class="summary-card">
    <div class="summary-label" id="statProgressTitle"></div>
    <div class="summary-value" id="statProgress"></div>
    <div class="summary-progress-track" aria-hidden="true"><div class="summary-progress-fill" id="statProgressFill"></div></div>
    <div class="summary-meta" id="statProgressMeta"></div>
  </div>
</section>
```

Старые `statSpent` / `statSpentMeta` / `statPlanned` / `statPlannedMeta` удалить, все обращения в JS заменить.

- [ ] **Step 2: Проверить, что нет мёртвых id**

Run: `Select-String -Path js/*.js -Pattern 'statSpent|statPlanned|statMonthlyMeta|statProgress'`
Expected: только новые id.

### Task 3: Рендер двух карточек

**Files:**
- Modify: `js/render.js` (`renderSummary`)
- Modify: `js/app.js` (клик по денежной карточке, `bindEvents`)

**Interfaces:**
- Consumes: `WM.utils.monthlyFree` из Task 1, `monthlyFinanceTotal`, `calculateTabTotals` / `calculateAllTabsTotals`.

- [ ] **Step 1: Денежная карточка**

```js
/* Карточка «На месяц»: глобальные обязательства и остаток дохода */
var credits = WM.storage.calculateGlobalCredits();
var subs = WM.storage.calculateSubscriptionTotals();
var obligations = WM.utils.toNumber(credits.monthlyTotal + subs.monthly);
var money = WM.utils.monthlyFree(WM.storage.getState().monthlyIncome, obligations);

document.getElementById('statMonthlyTitle').textContent = WM.i18n.t(money.hasIncome ? 'sum_free_title' : 'sum_obligations_title');
document.getElementById('statMonthly').textContent = fmt(money.hasIncome ? money.left : obligations);
var moneyMeta = money.hasIncome
  ? WM.i18n.t('sum_free_meta', { i: fmt(WM.storage.getState().monthlyIncome), c: fmt(credits.monthlyTotal), s: fmt(subs.monthly) })
  : WM.i18n.t('sum_income_missing');
document.getElementById('statMonthlyMeta').textContent = money.hasIncome
  ? moneyMeta
  : moneyMeta + ' · ' + WM.i18n.t('sum_income_add');
document.getElementById('statMonthly').classList.toggle('is-negative', money.hasIncome && money.left < 0);
```

- [ ] **Step 2: Карточка прогресса**

```js
/* Прогресс списка: отмечено из всех и оплачено из плана в текущей области */
var totals = isAllMode ? WM.storage.calculateAllTabsTotals() : WM.storage.calculateTabTotals(tab);
var totalCount = totals.totalItemsCount || 0;
var checkedCount = totals.checkedItemsCount || 0;
var pct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
var scopeLabel = isAllMode ? WM.i18n.t('sum_scope_all') : tab.name;

document.getElementById('statProgressTitle').textContent = WM.i18n.t('sum_progress_title', { scope: scopeLabel });
document.getElementById('statProgress').textContent = WM.i18n.t('sum_progress_count', { a: checkedCount, b: totalCount });
document.getElementById('statProgressFill').style.width = pct + '%';
document.getElementById('statProgressMeta').textContent =
  WM.i18n.t('sum_progress_meta', { spent: fmt(totals.spentTotal), planned: fmt(totals.plannedTotal) });
```

- [ ] **Step 3: Клик по денежной карточке**

```js
var monthlyCard = document.getElementById('summaryMonthlyCard');
if (monthlyCard) {
  monthlyCard.addEventListener('click', function () { toggleFinancePopover(); });
  monthlyCard.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleFinancePopover();
    }
  });
}
```

Навешивать один раз в `bindEvents`.

- [ ] **Step 4: Синтаксис**

Run: `node --check js/render.js; node --check js/app.js`
Expected: код 0.

### Task 4: Компактные стили

**Files:**
- Modify: `css/styles.css` (`.summary-grid`, `.summary-card`, мобильная секция)

- [ ] **Step 1: Сетка**

```css
.summary-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}
@media (min-width: 761px) {
  .summary-grid { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); }
}
```

- [ ] **Step 2: Компактная карточка**

```css
.summary-card {
  padding: 9px 12px;
}
.summary-value {
  font-size: clamp(20px, 2.6vw, 26px);
  line-height: 1.15;
}
.summary-value.is-negative {
  color: var(--danger);
}
.summary-meta {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.summary-progress-track {
  height: 4px;
  margin-top: 6px;
  border-radius: 2px;
  background: var(--bg-elevated);
  overflow: hidden;
}
.summary-progress-fill {
  height: 100%;
  background: var(--ok);
  border-radius: 2px;
}
```

- [ ] **Step 3: Замерить высоту**

В браузере на 390px сравнить высоту нового `.summary-grid` с прежней полосой из трёх карточек. Expected: меньше хотя бы на 35%.

### Task 5: Локали

**Files:**
- Modify: `locales/ru.json`, `locales/en.json`, `locales/az.json`

- [ ] **Step 1: Добавить ключи**

`sum_free_title` (Свободно в месяц), `sum_obligations_title` (Обязательства в месяц), `sum_free_meta` (доход {i} - кредиты {c} - подписки {s}), `sum_income_missing` (доход не указан), `sum_income_add` (нажми, чтобы добавить), `sum_progress_title` (Прогресс · {scope}), `sum_progress_count` ({a} из {b}), `sum_progress_meta` ({spent} из {planned} ₼). Все три языка.

- [ ] **Step 2: Проверить старые ключи**

Run: `Select-String -Path js/*.js -Pattern 'sum_spent|sum_planned|sum_monthly_title|sum_monthly_meta|sum_monthly'`
Expected: пусто. Если ключ больше не используется - удалить его из всех трёх локалей.

- [ ] **Step 3: Проверить JSON**

Run: `node scripts/verify.mjs`
Expected: локали совпадают по ключам и плейсхолдерам.

### Task 6: Проверка и кэш

- [ ] **Step 1:** 390px и 1440px, тёмная и светлая тема, RU/EN/AZ: две карточки, без переносов и переполнения, высота меньше прежней.
- [ ] **Step 2:** Сценарии: доход задан, доход 0, остаток отрицательный, пустой список, вкладка и «Все» - подпись области меняется.
- [ ] **Step 3:** Клик и Enter/Space по денежной карточке открывают поповер один раз.
- [ ] **Step 4:** `CACHE_NAME` в `sw.js` поднят.
- [ ] **Step 5:** `node --test`, `node scripts/verify.mjs`, `node --check` для изменённых JS.
- [ ] **Step 6:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: хелпер - Task 1; разметка - Task 2; рендер и клик - Task 3; стили и высота - Task 4; локали - Task 5; проверка - Task 6.
- Два Review Focus требуют новых решений: подпись области у прогресса и адаптивность денежной карточки без дохода.
- Зависимость от `income-in-finance` зафиксирована в статусе: до него кнопка «добавить доход» некуда ведёт.

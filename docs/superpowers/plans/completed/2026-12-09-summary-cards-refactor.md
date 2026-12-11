# Переработка трёх карточек сводки - рефакторинг

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Статус:** неактуален. Составлен новый план: [`../2026-12-11-summary-strip-two-cards.md`](../2026-12-11-summary-strip-two-cards.md). Этот файл оставлен как история первой версии и исходного рефакторинга.

**Goal:** Верхняя полоса сводки перестаёт дублировать поповер «Финансы»: одна главная цифра «В месяц» (кредиты + подписки), рядом «Отмечено» и «Запланировано».

**Architecture:** Меняется только `renderSummary` в `js/render.js` и порядок карточек в `index.html`. Все числа уже считаются в `storage.js`: `calculateGlobalCredits().monthlyTotal`, `calculateSubscriptionTotals().monthly`, `calculateTabTotals` / `calculateAllTabsTotals`. Карточка «В месяц» всегда глобальная и открывает поповер «Финансы»; две другие следуют текущему режиму (вкладка или «Все»).

**Tech Stack:** HTML, CSS, vanilla JS, локали.

**Spec:** обсуждение 2026-12-09 и рекомендация агента-исследователя: вариант 1 из пяти.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все строки - в ru/en/az.
- Схема данных не меняется.
- Никаких новых контролов: только три карточки и существующий поповер.
- Mobile-first: на 390px главная карточка на всю ширину, две другие в ряд.

## Review Focus

- **Смешение областей.** «В месяц» - глобальная цифра, «Отмечено» и «Запланировано» - по текущей вкладке. Подпись обязана это объяснять, иначе числа путают.
- **Расхождение с поповером.** Сумма на карточке и в поповере должна совпадать бит в бит: один и тот же источник, никакого второго расчёта.
- **Пустые данные.** Ноль кредитов, ноль подписок, пустая вкладка - карточка показывает `0,00` и не ломается.
- **Клик по карточке.** Карточка открывает поповер; клик по вложенной кнопке не должен открывать дважды.
- **Язык и валюта.** После смены языка или валюты все три карточки перерисовываются без перезагрузки.

---

### Task 1: Переставить карточки и сделать «В месяц» главной

**Files:**
- Modify: `index.html` (блок `.summary-grid`, строки ~112-128)
- Modify: `js/render.js` (`renderSummary`)
- Modify: `css/styles.css` (`.summary-grid` и мобильная секция)

**Interfaces:**
- Consumes: `WM.storage.calculateGlobalCredits()`, `WM.storage.calculateSubscriptionTotals()`.
- Produces: `renderSummary(tab, isAllMode, state)` с прежней сигнатурой.

- [ ] **Step 1: Разметка**

Поменять порядок: первая карточка - месячная, у неё `id="statMonthly"` и `id="statMonthlyMeta"`; вторая - потрачено; третья - запланировано. Добавить первой карточке `role="button"`, `tabindex="0"` и `id="summaryMonthlyCard"`.

- [ ] **Step 2: Рендер**

```js
/* Месячная карточка всегда глобальная: кредиты + подписки, как в поповере */
var credits = WM.storage.calculateGlobalCredits();
var subs = WM.storage.calculateSubscriptionTotals();
var monthlyAll = WM.utils.toNumber(credits.monthlyTotal + subs.monthly);

document.getElementById('statMonthly').textContent = fmt(monthlyAll);
document.getElementById('statMonthlyMeta').textContent = WM.i18n.t('sum_monthly_meta', {
  c: fmt(credits.monthlyTotal),
  s: fmt(subs.monthly)
});
```

Остальные две карточки - текущий код без изменений.

- [ ] **Step 3: Клик**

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

Обработчик навешивать один раз при `bindEvents`, не при каждом рендере.

- [ ] **Step 4: CSS**

```css
@media (min-width: 761px) {
  .summary-grid { grid-template-columns: 1.4fr 1fr 1fr; }
}
```

Мобильная раскладка уже делает первую карточку на всю ширину - проверить, что она осталась.

- [ ] **Step 5: Локали**

`sum_monthly_title` = «В месяц», `sum_monthly_meta` = «Кредиты {c} · Подписки {s}», `sum_scope_all` = «по всем вкладкам» - все три языка. Старый ключ `sum_monthly` оставить или заменить аккуратно, проверив, что он больше нигде не используется: `Select-String -Path js/*.js -Pattern 'sum_monthly'`.

- [ ] **Step 6: Проверить**

Run: `node --check js/render.js; node --check js/app.js`
Браузер: добавить кредит и подписку -> карточка равна сумме из поповера; переключить вкладку -> «В месяц» не меняется, две другие меняются; 390px -> раскладка не поехала; клик по карточке открывает поповер.

### Task 2: Финальная проверка и полировка

- [ ] **Step 1:** Светлая и тёмная темы, все три языка, все три карточки без переносов и переполнения.
- [ ] **Step 2:** Печать списка не сломана (карточка не попала в print-область лишний раз).
- [ ] **Step 3:** `CACHE_NAME` в `sw.js` поднят, если менялся `index.html`.
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: перестановка и рендер - Task 1; проверка - Task 2.
- Единый источник чисел с поповером вынесен в Review Focus.
- Новых экранов и контролов нет, схема не меняется.

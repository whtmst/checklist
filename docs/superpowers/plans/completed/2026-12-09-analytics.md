# Аналитика расходов - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** В «Финансах» появляется компактная аналитика: куда ушли деньги по категориям, вкладкам и подпискам, за месяц или за всё время.

**Architecture:** У отмеченных позиций появляется `checkedAt`. Агрегация - чистая функция в `js/storage.js`. Интерфейс - одна модалка, открывается третьей строкой поповера «Финансы», без нового пункта в шапке. Графики - CSS-полосы и один SVG-донат, без библиотек.

**Tech Stack:** vanilla JS, CSS, SVG, `node:test`.

**Spec:** обсуждение 2026-12-09 (аналитика по тратам интересна, но нельзя раздувать интерфейс; mobile-first).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Новые строки - через локали во всех трёх языках.
- Никаких библиотек графиков.
- Никакой аналитики по данным, которые пользователь не сохранял: только его локальные записи.
- Миграция `checkedAt` обратно совместима, версия схемы не меняется.

## Review Focus

- **Старые отмеченные позиции без `checkedAt`.** При миграции подставить `updatedAt`, иначе они исчезнут из месячной аналитики.
- **Позиция в кредите.** Нельзя считать её `item.price` и одновременно полную сумму кредита: будет двойной счёт.
- **Часовой пояс.** Месяц определяется по локальной дате, а не по UTC-строке.
- **Пустые месяцы.** Если за месяц ничего нет, показать пустое состояние, а не деление на ноль.
- **Архив.** Архивные купленные позиции должны участвовать в аналитике, иначе суммы занижены.
- **Отмена галочки.** Снял «куплено» - `checkedAt` очищается, позиция уходит из аналитики.

---

### Task 1: `checkedAt` в схеме

**Files:**
- Modify: `js/storage.js` (`sanitizeState`, `toggleItemChecked`, `toggleBundleChecked`, `toggleBundlePaidOff`)
- Test: `tests/storage.test.js`

**Interfaces:**
- Produces: `item.checkedAt: ISO string | ''`.

- [ ] **Step 1: Тест**

```js
test('checkedAt ставится при отметке и очищается при снятии', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }]
  });
  WM.storage.toggleItemChecked('i1', true);
  assert.ok(st.tabs[0].items[0].checkedAt);
  WM.storage.toggleItemChecked('i1', false);
  assert.strictEqual(st.tabs[0].items[0].checkedAt, '');
});

test('старая отмеченная позиция получает checkedAt из updatedAt', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', checked: true, updatedAt: '2026-11-01T10:00:00.000Z' }] }]
  });
  assert.strictEqual(st.tabs[0].items[0].checkedAt, '2026-11-01T10:00:00.000Z');
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/storage.test.js`

- [ ] **Step 3: Реализовать**

- В санитизации позиции: `checkedAt: it.checked ? String(it.checkedAt || it.updatedAt || it.createdAt || fallbackTs) : ''`.
- В `toggleItemChecked`: при `checked === true` и пустом `checkedAt` поставить `nowIso()`, при `false` очистить.
- В `toggleBundleChecked` и `toggleBundlePaidOff` обновлять `checkedAt` у связанных позиций.
- В `cloneItem`, `normalizeRestoredItem` и корзине сохранять поле.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/storage.test.js`
Expected: PASS.

### Task 2: Агрегация

**Files:**
- Modify: `js/storage.js`
- Test: `tests/analytics.test.js`

**Interfaces:**
- Produces: `WM.storage.calculateAnalytics(range)` где `range = { fromMs, toMs }` (границы включительно, `0` - без ограничения), возвращает:
  - `byCategory: [{ id, name, total, count }]`
  - `byTab: [{ id, name, total, count }]`
  - `subscriptions: [{ name, monthly }]`, `subsMonthly`
  - `cashTotal`, `creditTotal`, `grandTotal`, `itemsCount`

- [ ] **Step 1: Тест**

```js
test('аналитика разносит позиции по категориям и не дублирует кредит', () => {
  const WM = require('./helpers/wm-env').bootWM();
  WM.storage.replaceState({
    tabs: [{
      id: 't1', name: 'Home',
      categories: [{ id: 'c1', name: 'Gear' }, { id: 'c2', name: 'Food' }],
      items: [
        { id: 'i1', categoryId: 'c1', title: 'A', price: 100, checked: true, checkedAt: '2026-12-01T10:00:00.000Z' },
        { id: 'i2', categoryId: 'c2', title: 'B', price: 50, checked: true, checkedAt: '2026-12-02T10:00:00.000Z' },
        { id: 'i3', categoryId: 'c1', title: 'C', price: 30, checked: false }
      ]
    }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], months: 10, monthlyPayment: 12, totalAmount: 120 }]
  });
  const a = WM.storage.calculateAnalytics({ fromMs: Date.parse('2026-12-01'), toMs: Date.parse('2026-12-31T23:59:59') });
  assert.strictEqual(a.itemsCount, 2);
  assert.strictEqual(a.grandTotal, 170);
  const gear = a.byCategory.find((x) => x.name === 'Gear');
  assert.strictEqual(gear.total, 120);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/analytics.test.js`

- [ ] **Step 3: Реализовать**

- Перебрать все вкладки и все позиции с `checked && checkedAt` в диапазоне (включая архивные).
- Для позиции в кредите: распределить `bundle.totalAmount` между её позициями по доле `item.price / sum(itemIds.price)`, как уже делает `calculateTabTotals`; саму `item.price` не добавлять.
- Для остальных - `item.price`.
- Сумму отнести к категории (`categoryId`, если категории нет - `common_general`) и к вкладке.
- Наличные/кредит: `creditTotal` - доли кредитов, `cashTotal` - остальные.
- Подписки: активные, `calcSubscriptionMonthly`, сгруппировать по имени.
- Округлить до 2 знаков через `WM.utils.toNumber`.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/analytics.test.js`
Expected: PASS.

### Task 3: Модалка аналитики

**Files:**
- Modify: `index.html` (новый `analyticsModal` рядом с другими модалками)
- Modify: `js/render.js` (новая `renderAnalyticsModal`)
- Modify: `js/app.js` (открытие из поповера «Финансы», обработчик периода)
- Modify: `css/styles.css` (полосы и донат)
- Modify: `locales/*.json`

- [ ] **Step 1: Третья строка в поповере**

Под «Подписки» добавить строку `Аналитика` с кнопкой `Открыть`, как у кредитов и подписок. Обработчик закрывает поповер и открывает `analyticsModal`.

- [ ] **Step 2: Модалка**

Сверху селект периода: `Этот месяц` / `Прошлый месяц` / `Всё время`. Диапазон считается по локальному времени:
```js
var now = new Date();
var from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
var to = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
```
Три блока: «По категориям» (CSS-полосы, максимум 8 строк + «другое»), «По вкладкам» (полосы), «Подписки в месяц» (SVG-донат или список, если сегментов больше 6).

- [ ] **Step 3: Стили**

```css
.analytics-bar-row { display: grid; grid-template-columns: minmax(90px, 1fr) 3fr auto; gap: 8px; align-items: center; }
.analytics-bar-track { height: 10px; border-radius: 5px; background: var(--bg-elevated); overflow: hidden; }
.analytics-bar-fill { height: 100%; background: var(--accent); border-radius: 5px; }
@media (max-width: 600px) {
  .analytics-bar-row { grid-template-columns: minmax(70px, 1fr) 2fr auto; }
}
```

- [ ] **Step 4: Локали**

`analytics_title`, `analytics_period_month`, `analytics_period_prev`, `analytics_period_all`, `analytics_by_category`, `analytics_by_tab`, `analytics_subs`, `analytics_empty`, `analytics_total`, `analytics_cash`, `analytics_credit`, `analytics_other`.

- [ ] **Step 5: Проверить**

Браузер 390px и 1440px: пустая аналитика (пустое состояние), две позиции в разных категориях, кредит, подписка. Переключить периоды. Проверить, что цифры совпадают с ручным подсчётом.

- [ ] **Step 6: Commit только с разрешения владельца**

## Self-Review

- Покрытие: дата покупки - Task 1; расчёты - Task 2; интерфейс - Task 3.
- Двойной счёт кредита, архив, пустой месяц и часовой пояс - в Review Focus и тестах.
- Новый экран не появляется в шапке: вход только из поповера «Финансы».

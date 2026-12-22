# Доступность с клавиатуры: категории и позиции - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Обязательный навык исполнения: superpowers:test-driven-development - сначала падающий тест, потом код.

**Goal:** Заголовок категории и строка позиции доступны с клавиатуры: Tab доводит до них, Enter и пробел срабатывают так же, как клик мышью.

**Architecture:** В `js/render.js` интерактивные `div` получают `role="button"`, `tabindex="0"` и обработчик Enter/Space. Решение «это клавиша активации» выносится в `WM.utils.isActivationKey` и покрывается тестом. Для заголовка категории добавляются `aria-expanded` и `aria-controls`.

**Tech Stack:** HTML, CSS, vanilla JS, `node:test`, ручная проверка браузером.

**Spec:** обсуждение 2026-12-20: заголовок категории и строка позиции открываются только мышью; для показа людям это базовая доступность.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Мышиное поведение не меняется: клик работает как раньше.
- Никаких новых зависимостей.
- `CACHE_NAME` поднять (меняются `js/render.js` и `css/styles.css`).

## Review Focus

- **Двойная активация.** Enter на `div` не должен вызывать и `keydown`-обработчик, и синтетический `click`.
- **Пробел.** Страница не должна прокручиваться после нажатия.
- **Видимый фокус.** Глобальный `:focus-visible` уже есть; на всю ширину заголовка обводка должна смотреться аккуратно (внутренний offset).
- **`aria-expanded`.** Обновляется при каждом рендере, после сворачивания тоже.
- **Экранный диктор.** Заголовок категории с вложенным `h2` внутри `role="button"` - компромисс: имя кнопки собирается из текста, заголовок может перестать быть самостоятельным heading. Проверить голосом диктора хотя бы в браузере.
- **Порядок Tab.** Чекбокс позиции, строка позиции и кнопка карандаша - предсказуемая последовательность, без ловушек.

---

### Task 1: Хелпер клавиш активации

**Files:**
- Modify: `js/config.js` (`WM.utils`)
- Test: `tests/utils.test.js`

**Interfaces:**
- Produces: `WM.utils.isActivationKey(key) -> boolean`.

- [ ] **Step 1: Падающий тест**

```js
test('isActivationKey: Enter и пробел активируют, остальное нет', () => {
  const WM = bootWM();
  assert.strictEqual(WM.utils.isActivationKey('Enter'), true);
  assert.strictEqual(WM.utils.isActivationKey(' '), true);
  assert.strictEqual(WM.utils.isActivationKey('Spacebar'), true);
  assert.strictEqual(WM.utils.isActivationKey('Escape'), false);
  assert.strictEqual(WM.utils.isActivationKey('Tab'), false);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/utils.test.js`
Expected: FAIL, `isActivationKey is not a function`.

- [ ] **Step 3: Реализовать**

```js
/* Клавиши, которыми браузер активирует кнопку */
isActivationKey: function (key) {
  return key === 'Enter' || key === ' ' || key === 'Spacebar';
},
```

- [ ] **Step 4: Прогнать**

Run: `node --test tests/utils.test.js`
Expected: PASS.

### Task 2: Заголовок категории

**Files:**
- Modify: `js/render.js` (`renderChecklist`, блок `category-header`, строки ~578-583 и ~617)

- [ ] **Step 1: Разметка и обработчики**

```js
var itemsWrap = el('div', 'category-items');
itemsWrap.id = 'cat-items-' + cat.id;

var header = el('div', 'category-header');
header.setAttribute('role', 'button');
header.tabIndex = 0;
header.setAttribute('aria-expanded', cat.collapsed ? 'false' : 'true');
header.setAttribute('aria-controls', itemsWrap.id);
var toggleCategory = function () {
  handlers.onToggleCategoryCollapse(cat.id);
};
header.addEventListener('click', toggleCategory);
header.addEventListener('keydown', function (e) {
  if (!WM.utils.isActivationKey(e.key)) return;
  e.preventDefault();
  toggleCategory();
});
```
`cat-chevron` пометить `aria-hidden="true"`.

- [ ] **Step 2: CSS фокуса**

```css
.category-header:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
```

- [ ] **Step 3: Проверить в браузере**

Tab до заголовка категории -> Enter сворачивает, ещё Enter разворачивает; `aria-expanded` в DevTools меняется `true/false`; пробел тоже работает и страница не прокручивается.

### Task 3: Строка позиции

**Files:**
- Modify: `js/render.js` (`renderItemRow`, блок `item-content`, строки ~763-767)

- [ ] **Step 1: Разметка и обработчики**

```js
var content = el('div', 'item-content');
content.setAttribute('role', 'button');
content.tabIndex = 0;
content.title = WM.i18n.t('tip_open_card');
var openItem = function () {
  handlers.onViewItem(item.id);
};
content.addEventListener('click', openItem);
content.addEventListener('keydown', function (e) {
  if (!WM.utils.isActivationKey(e.key)) return;
  e.preventDefault();
  openItem();
});
```

- [ ] **Step 2: CSS фокуса**

```css
.item-content:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}
```

- [ ] **Step 3: Проверить в браузере**

Tab доводит до строки позиции, Enter и пробел открывают карточку; Escape закрывает и возвращает фокус на строку; клик мышью работает как раньше.

- [ ] **Step 4: Проверить порядок Tab**

От верха списка: заголовок категории -> чекбокс позиции -> строка позиции -> карандаш -> следующая позиция. Без зацикливаний и пропусков.

- [ ] **Step 5: Commit (только с разрешения владельца)**

## Self-Review

- Покрытие: хелпер - Task 1; категория - Task 2; позиция - Task 3.
- Двойная активация, пробел, фокус и диктор - в Review Focus.
- Мышиное поведение не меняется, потому что старые обработчики клика остаются.

Браузерные проверки: BLOCKED browser check (Tab, Enter, пробел, Escape, возврат фокуса не выполнялись).

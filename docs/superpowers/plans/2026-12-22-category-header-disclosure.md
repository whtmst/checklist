# Заголовок категории по паттерну disclosure - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Убрать технический долг из ревью: заголовок категории становится настоящим disclosure `h2 > button`, имя кнопки чистое, клавиатуру обрабатывает нативная кнопка.

**Architecture:** `div.category-header` остаётся кликабельной строкой, поэтому мышиное поведение не меняется. Внутри неё `h2.category-heading > button.category-toggle` с `aria-expanded` и `aria-controls`. Правая часть (сумма, бюджет, progressbar) остаётся вне кнопки и не теряет семантику. Самодельный keydown заголовка удаляется: Enter и пробел обрабатывает нативная кнопка.

**Tech Stack:** HTML, CSS, vanilla JS, `node:test`, ручная проверка браузером.

**Spec:** находка ревью по плану `docs/superpowers/plans/2026-12-20-keyboard-accessibility.md` (nested-interactive и шумное имя кнопки), ledger `.superpowers/sdd/2026-12-20-keyboard-accessibility/progress.md`, решение владельца от 2026-12-22 исправить шестой минор.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде только на русском.
- Мышиное поведение не меняется: клик в любом месте заголовка, включая сумму и бюджет, сворачивает и разворачивает категорию.
- Никаких новых зависимостей.
- `CACHE_NAME` уже поднят до `wm-checklist-v24-68` в этом наборе изменений; поднимать снова только если v24-68 уже была опубликована.
- Без commit и push без разрешения владельца.

## Review Focus

- Двойное переключение: клик по самой кнопке всплывает до обработчика заголовка.
- Пробел на кнопке: страница не прокручивается, удержание не даёт повторных переключений.
- Фокус: после перерисовки остаётся на кнопке той же категории, в том числе после клика мышью.
- Порядок Tab: кнопка заголовка -> чекбокс -> строка позиции -> ссылка магазина -> карандаш.
- Диктор: заголовок остаётся heading, имя кнопки без суммы, бюджета и дубля progressbar.
- «Свернуть все»: `aria-expanded` каждого заголовка обновляется.
- Широкая раскладка: кнопка не выдавливает правую часть на узких экранах.

---

### Task 1: Disclosure-разметка и стили заголовка

**Files:**
- Modify: `js/render.js` (`renderChecklist`, блок `category-header`)
- Modify: `css/styles.css` (правило `.category-header-left`, `.category-header:focus-visible`, новые правила кнопки)

**Interfaces:**
- Produces: DOM `div.category-header > h2.category-heading > button.category-toggle[aria-expanded][aria-controls] + div.category-header-right`. Кнопка доступна селектором `.category-toggle`, её `aria-controls` указывает на `#cat-items-<catId>`.

- [ ] **Step 1: RED - зафиксировать текущее состояние в браузере**

Поднять сервер: `python -m http.server 8767 --bind 127.0.0.1` из корня проекта. Открыть `http://127.0.0.1:8767/`, создать категорию и одну позицию через UI. Сделать snapshot заголовка.

Expected (проблема): заголовок выходит как `[button] "Покупки 0/1 ₼ 150.00"` с вложенным `[heading]`, то есть heading спрятан внутри кнопки, а имя кнопки содержит сумму.

- [ ] **Step 2: Переписать блок заголовка в `renderChecklist`**

Целевой код (стиль проекта: `var`, `function`, без стрелок):

```js
      var header = el('div', 'category-header');
      var toggleCategory = function () {
        handlers.onToggleCategoryCollapse(cat.id);
      };
      header.addEventListener('click', function () {
        toggleCategory();
        // После перерисовки возвращаем фокус на кнопку той же категории
        var fresh = document.querySelector('.category-toggle[aria-controls="cat-items-' + CSS.escape(cat.id) + '"]');
        if (fresh) fresh.focus({ preventScroll: true });
      });

      var heading = el('h2', 'category-heading');
      var toggle = el('button', 'category-toggle');
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', cat.collapsed ? 'false' : 'true');
      toggle.setAttribute('aria-controls', 'cat-items-' + cat.id);
      var chevron = el('span', 'cat-chevron', '▾');
      chevron.setAttribute('aria-hidden', 'true');
      toggle.appendChild(chevron);
      toggle.appendChild(el('span', 'category-name', cat.name));
      var checkedInCat = catItemsAll.filter(function (x) { return x.checked; }).length;
      toggle.appendChild(el('span', 'category-count', checkedInCat + '/' + catItemsAll.length));
      heading.appendChild(toggle);
```

Требования:
- `header` больше не получает `role`, `tabIndex`, `aria-expanded`, `aria-controls` и keydown-обработчик: всё это переходит на `toggle`.
- `header.appendChild(heading)` вместо старого `header.appendChild(left)`.
- Удали старый `left` и `cat-chevron` из него; `cat-chevron` теперь внутри кнопки.
- `itemsWrap.id = 'cat-items-' + cat.id` остаётся.

- [ ] **Step 3: CSS**

Добавить рядом с `.category-header`:

```css
.category-heading {
  display: flex;
  align-items: center;
  min-width: 0;
  margin: 0;
  font: inherit;
}

.category-toggle {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.category-toggle:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  border-radius: var(--radius-sm);
}
```

Удалить ставшее мёртвым правило `.category-header-left` и заменить `.category-header:focus-visible` на `.category-toggle:focus-visible` (старое правило удалить). Перед удалением проверить `grep -n "category-header-left"` по репозиторию: других использований быть не должно.

- [ ] **Step 4: GREEN - браузерный сценарий**

На том же сервере, после перезагрузки (при необходимости снять Service Worker и очистить caches):

1. Snapshot: `[heading]` содержит `[button] "Покупки 0/1"`, суммы и бюджета в имени кнопки нет; progressbar остался отдельным узлом справа.
2. Tab от элемента перед заголовком доводит до кнопки; порядок дальше: кнопка -> чекбокс -> строка позиции -> ссылка магазина -> карандаш.
3. Enter и пробел переключают категорию ровно один раз, `aria-expanded` меняется `true`/`false`, фокус остаётся на кнопке, `scrollY` не меняется после пробела.
4. Клик мышью по заголовку, по сумме и по блоку бюджета переключает категорию ровно один раз.
5. «Свернуть все»: у всех заголовков `aria-expanded="false"`, после «Развернуть все» - `"true"`.

- [ ] **Step 5: Проверки**

Run: `node --test`
Expected: 207 pass, 0 fail (новых тестов нет: в `tests/` нет DOM-окружения, проверка этого изменения браузерная).

Run: `node --check js/render.js`
Expected: без ошибок.

Run: `node scripts/verify.mjs`
Expected: `JSON OK` для manifest и трёх локалей, `Locales OK, keys: 767`.

- [ ] **Step 6: Commit**

Только с явного разрешения владельца. Без разрешения шаг пропускается, изменения остаются в рабочем дереве.

## Self-Review

- Покрытие: разметка и CSS - Task 1; проверка диктора, Tab и мыши - шаги 4.
- Типы: `.category-toggle` и `aria-controls` согласованы между JS, CSS и проверками.
- Review Focus: двойное переключение, пробел, фокус, Tab, диктор, «свернуть все» - каждый пункт имеет проверку в шаге 4.

# Доступность (a11y) - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Приложением можно пользоваться с клавиатуры, экранного диктора и при включённом «уменьшить движение», не ломая текущий вид.

**Architecture:** Три слоя: CSS (видимый фокус и reduced motion), общий JS-хелпер для фокуса в модалках и выдвижной панели, локализация оставшихся `aria-label`. Никаких ARIA-фреймворков и новых зависимостей.

**Tech Stack:** HTML, CSS, vanilla JS, Lighthouse для проверки.

**Spec:** обсуждение 2026-12-09 (что такое доступность и какие у нас косяки).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Внешний вид не должен заметно поменяться, кроме появления фокуса и отключения анимаций при reduced motion.
- Новые строки - через локали во всех трёх языках.
- Без зависимостей.

## Review Focus

- **Фокус уходит под модалку.** Tab должен ходить только внутри верхней открытой модалки, а после закрытия возвращаться на кнопку, которая её открыла.
- **Двойной фокус-обводка.** У инпутов уже есть свой border на focus; глобальный outline не должен выглядеть грязно.
- **`aria-hidden="true"` на открытой модалке.** Если скрываешь контейнер от диктора, внутри не должно оставаться фокусируемых элементов.
- **Прозрачность иконок-кнопок.** Кнопка с одной SVG без текста обязана иметь доступное имя.
- **Контраст.** `--text-muted` на `--bg-surface` в обеих темах должен проходить 4.5:1 для обычного текста.

---

### Task 1: Видимый фокус и reduced motion

**Files:**
- Modify: `css/styles.css` (начало файла, после reset)

- [ ] **Step 1: Добавить глобальные стили**

```css
/* Видимый фокус только для клавиатуры */
:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
:focus:not(:focus-visible) {
  outline: none;
}

/* Уважаем системную настройку «уменьшить движение» */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

- [ ] **Step 2: Проверить в браузере**

Открыть приложение, нажать Tab несколько раз. Expected: у каждой кнопки, ссылки и поля виден терракотовый контур. В DevTools -> Rendering -> Emulate `prefers-reduced-motion: reduce` переходы пропадают, контент остаётся.

### Task 2: Фокус в модалках и панели

**Files:**
- Modify: `js/app.js` (`openModal`, `closeModal`, `openItemDrawer`, `closeItemDrawer`, обработчик `keydown`)

**Interfaces:**
- Produces: `getFocusable(container) -> HTMLElement[]`, `lastFocusedElement` (переменная модуля).

- [ ] **Step 1: Написать хелперы**

```js
/* Элементы, на которые можно поставить фокус внутри контейнера */
function getFocusable(container) {
  if (!container) return [];
  var nodes = container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  return Array.prototype.filter.call(nodes, function (n) {
    return n.offsetParent !== null;
  });
}
```

- [ ] **Step 2: Сохранять и восстанавливать фокус**

В `openModal(id)`: если это первая открытая модалка, запомнить `document.activeElement`; после открытия поставить фокус на первый focusable элемент модалки (для форм - на первое поле, где уже есть `setTimeout`).
В `closeModal(id)`: если открытых модалок больше нет, вернуть фокус сохранённому элементу. То же для `openItemDrawer` / `closeItemDrawer`.

- [ ] **Step 3: Запереть Tab**

В существующем `keydown`-обработчике (там, где обрабатывается Escape) добавить:

```js
if (e.key === 'Tab') {
  var openModals = document.querySelectorAll('.modal-backdrop.open');
  var activeBox = openModals.length > 0
    ? openModals[openModals.length - 1]
    : (document.getElementById('itemDetailDrawer').classList.contains('open') ? document.getElementById('itemDetailDrawer') : null);
  if (activeBox) {
    var focusables = getFocusable(activeBox);
    if (focusables.length > 0) {
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
}
```

- [ ] **Step 4: Проверить**

Открыть позицию -> Tab 20 раз. Expected: фокус не выходит за модалку. Escape -> фокус вернулся на кнопку «+ Позиция». То же для настроек, корзины и архивной модалки.

### Task 3: Локализовать оставшиеся aria-label

**Files:**
- Modify: `js/i18n.js` (`applyStaticTranslations`)
- Modify: `index.html`
- Modify: `locales/ru.json`, `locales/en.json`, `locales/az.json`

- [ ] **Step 1: Поддержать новый атрибут в `applyStaticTranslations`**

```js
document.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
  var key = el.getAttribute('data-i18n-aria-label');
  if (key) el.setAttribute('aria-label', t(key));
});
```

- [ ] **Step 2: Найти все английские aria-label в разметке**

Run: `Select-String -Path index.html -Pattern 'aria-label="'`
Expected: список кнопок закрытия, стрелок галереи, лайтбокса, прокрутки вкладок и т. п.

- [ ] **Step 3: Заменить статические на ключи**

Пример: `<button ... aria-label="Close">` -> `<button ... data-i18n-aria-label="common_close">`. Для динамических (в `render.js`/`app.js`) оставить текущий `WM.i18n.t`.

- [ ] **Step 4: Добавить ключи**

`common_close`, `common_prev`, `common_next`, `common_scroll_left`, `common_scroll_right`, `common_previous_photo`, `common_next_photo` - во все три локали.

- [ ] **Step 5: Проверить**

Run: `node --check js/i18n.js` и браузер: переключить язык, навести на крестик. Expected: подпись на выбранном языке.

### Task 4: Контраст и финальная проверка Lighthouse

- [ ] **Step 1: Проверить контраст**

```powershell
node -e "const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4);return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]};const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return ((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2)};console.log('muted/surface dark',ratio('#7C7C7C','#202020'));console.log('muted/surface light',ratio('#787671','#FFFFFF'))"
```

Expected: оба значения не меньше 4.5. Если меньше - поднять `--text-muted` в `css/tokens.css` до ближайшего проходящего оттенка.

- [ ] **Step 2: Lighthouse**

DevTools -> Lighthouse -> Accessibility, только эта категория. Expected: 95+. Разобрать каждое замечание, не отключать правила.

- [ ] **Step 3: Клавиатурный сценарий**

Tab до «+ Позиция», Enter, заполнить поля, сохранить, открыть «Финансы», закрыть Escape, переключить тему, открыть корзину, закрыть. Expected: весь путь без мыши.

- [ ] **Step 4: Commit только с разрешения владельца**

```bash
git add css/styles.css js/app.js js/i18n.js index.html locales
git commit -m "Improve keyboard and screen reader accessibility"
```

## Self-Review

- Покрытие: фокус и движение - Task 1; фокус-ловушка - Task 2; подписи - Task 3; контраст и проверка - Task 4.
- Контраст, двойная обводка и `aria-hidden` вынесены в Review Focus.
- Все новые строки идут через локали, динамические подписи не дублируются хардкодом.

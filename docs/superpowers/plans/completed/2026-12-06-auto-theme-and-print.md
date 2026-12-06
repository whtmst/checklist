# План: авто-тема и печать

Дата: 2026-12-06
Статус: готов к выполнению
Приоритет: 1

## Цель

Добавить третий режим темы `auto` (по умолчанию) и печать текущего списка или карточки позиции.

## Контекст

- Тема хранится в `wm_checklist_theme_v1`; логика в `applyTheme` / `initTheme` в `js/app.js`.
- Переключатель: `#themeToggleBtn`, `#themeToggleIcon` в `index.html`.
- Мета-цвет: `meta[name="theme-color"]`.
- В шапке карточки `#drawerEditBtn` сейчас есть текст `btn_edit`.
- Тулбар списка: `.toolbar-primary-right` (`#toggleAllCategoriesBtn`, `#manageCategoriesBtn`).
- Отдельных print-стилей нет.

## Задача 1: три режима темы

1. Значения: `auto`, `light`, `dark`. По умолчанию `auto`.
2. `resolveTheme(mode)`: для `auto` вернуть `matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'`.
3. `applyTheme(mode)`: сохранить режим, выставить `data-theme` с resolved-значением, обновить `theme-color`, иконку и title кнопки.
4. Иконки: `auto` - маленький SVG-монитор, `light` - `☀`, `dark` - `☾`.
5. Клик циклически переключает: `auto` -> `light` -> `dark` -> `auto`.
6. В режиме `auto` подписаться на изменение `prefers-color-scheme` и перерисовывать тему.
7. Ключи локалей: `theme_mode_auto`, `theme_mode_light`, `theme_mode_dark`. Title кнопки показывает текущий режим.

Проверка: после reload режим сохраняется; в `auto` смена темы ОС меняет тему приложения.

## Задача 2: карандаш, принтер, архив в шапке карточки

1. В `#drawerEditBtn` убрать `<span data-i18n="btn_edit">`, оставить SVG-карандаш и aria-label/title.
2. Сразу после неё добавить `#drawerPrintBtn` с иконкой принтера и title `tip_print_card`.
3. Место для будущей кнопки архива - после принтера (реализуется в плане архива).
4. В `.toolbar-primary-right` добавить `#printListBtn` перед `#manageCategoriesBtn`.

Проверка: на 360px шапка карточки не переносится в две строки, длинная категория обрезается многоточием.

## Задача 3: print-стили

1. Добавить `@media print` в конец `css/styles.css`.
2. Скрыть `.topbar`, `.tabs-bar`, `.summary-grid`, `.toolbar`, `.app-footer`, `.modal-backdrop`, `.toast`, `.backup-banner`, `.drawer-backdrop`, `.lightbox-backdrop`.
3. Показать только `.checklist-main`.
4. Добавить перед `main` скрытый на экране `#printHeader`: имя вкладки или «Все позиции» плюс дата.
5. Для карточки: класс `body.printing-drawer` скрывает `.app-shell`, показывает `#itemDetailDrawer` статично, прячет `.drawer-header-actions`, `.drawer-link-wrap` и кнопки. Печатается содержимое карточки.
6. Кнопки вызывают `window.print()`. Для карточки класс ставится перед печатью и снимается в `afterprint`.
7. `@page { margin: 12mm; }`. В печати белый фон, чёрный текст, без теней.

Проверка: preview вкладки, «Все» и карточки - без кнопок и навигации; можно сохранить PDF.

## Проверка

- `node --check js/app.js`.
- JSON всех локалей, паритет ключей и плейсхолдеров.
- 0 запрещённых тире.
- Ручная проверка в браузере на 360px и на ПК.

## Критерии готовности

- Тема имеет 3 режима, по умолчанию `auto`, выбор сохраняется.
- Печать списка и карточки даёт чистый документ.
- Текст «Редактировать» убран из карточки на всех языках.
- Проверки пройдены, изменения не закоммичены.

## Вне рамок

- Печать отдельных фото.
- Настройка полей страницы пользователем.

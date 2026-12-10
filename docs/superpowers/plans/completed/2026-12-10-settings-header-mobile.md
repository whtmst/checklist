# Шапка настроек на мобилке - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** В окне настроек заголовок «Настройки» и крестик закрытия стоят в одной строке, а вкладки идут ниже на всю ширину и на узком экране раскладываются по три в ряд без переноса текста.

**Architecture:** Меняется только разметка шапки `syncModal` и CSS её классов. JS не трогаем: обработчики вкладок висят на `data-settings-tab`. На узком экране вкладки становятся CSS-grid из трёх колонок, поэтому будущие вкладки автоматически пойдут вторым рядом.

**Tech Stack:** HTML, CSS.

**Spec:** обсуждение 2026-12-10 (скриншот мобильных настроек 360px, «О проекте» переносится на две строки).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии - только на русском.
- Никаких изменений в JS-логике вкладок.
- Внешний вид на десктопе не должен ломаться: вкладки остаются слева под заголовком.
- При изменении app shell поднять `CACHE_NAME` в `sw.js`.

## Review Focus

- **Самая узкая ширина.** На 360px все три вкладки в одном ряду, ни одна не переносится на вторую строку.
- **Длинные подписи.** Проверить RU «Синхронизация», AZ «Sinxronizasiya», EN «Sync»: текст не обрезан и не выходит за кнопку.
- **Крестик.** Стоит справа на одной линии с заголовком, не сжимается и остаётся кликабельным.
- **Будущие вкладки.** При добавлении четвёртой она уходит во второй ряд, сетка не ломается.
- **Планшет и десктоп.** На 768px и 1440px шапка выглядит аккуратно, вкладки не растянуты на полстроки уродливо.

---

### Task 1: Разметка шапки

**Files:**
- Modify: `index.html` (блок `syncModal`, строки ~790-801)

- [ ] **Step 1: Заменить шапку**

```html
<div class="modal-header modal-header--tabs">
  <div class="settings-header-top">
    <h3 id="syncModalTitle" data-i18n="settings_title">Settings</h3>
    <button type="button" class="modal-close" data-close-modal="syncModal" aria-label="Close">✕</button>
  </div>
  <div class="settings-tabs" id="settingsModalTabs" role="tablist">
    <button type="button" class="settings-tab-btn active" data-settings-tab="general" role="tab" aria-selected="true" data-i18n="settings_tab_general">General</button>
    <button type="button" class="settings-tab-btn" data-settings-tab="sync" role="tab" aria-selected="false" data-i18n="settings_tab_sync">Sync</button>
    <button type="button" class="settings-tab-btn" data-settings-tab="about" role="tab" aria-selected="false" data-i18n="settings_tab_about">About</button>
  </div>
</div>
```

Класс `settings-header-left` удалить, он больше не используется.

### Task 2: CSS шапки

**Files:**
- Modify: `css/styles.css` (блок «Вкладки в шапке окна Настроек», строки ~2568-2614 и медиа ~2683-2695)

- [ ] **Step 1: Заменить базовые правила**

```css
/* Вкладки в шапке окна Настроек: заголовок и крестик сверху, вкладки ниже */
.modal-header--tabs {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.settings-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.settings-header-top h3 {
  margin: 0;
}

.settings-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  border: 1px solid var(--border-subtle);
  width: 100%;
}

.settings-tab-btn {
  appearance: none;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: calc(var(--radius-sm) - 2px);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  white-space: nowrap;
  text-align: center;
}
```

Правила `.settings-tab-btn:hover` и `.active` оставить как есть.

- [ ] **Step 2: Добавить мобильную раскладку в медиа 600px**

```css
  .settings-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .settings-tab-btn {
    padding: 6px 4px;
    font-size: 11.5px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
```

Старое правило `.settings-header-left { gap: 8px; }` удалить.

### Task 3: Проверка и кэш

- [ ] **Step 1:** Поднять `CACHE_NAME` в `sw.js` (например `wm-checklist-v24-39`), потому что изменились `index.html` и `css/styles.css`.
- [ ] **Step 2:** Открыть приложение на 360x800, 390x844, 768x900 и 1440x900. Проверить: заголовок и крестик в одной строке; три вкладки в одном ряду на 360; высота каждой кнопки не больше одной строки; текст не обрезан.
- [ ] **Step 3:** Переключить язык на RU, EN, AZ и повторить замер для каждой подписи.
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: разметка - Task 1, стили - Task 2, проверка и кэш - Task 3.
- Ширина 360, длинные подписи и будущие вкладки вынесены в Review Focus.
- JS не меняется, поэтому регресс в логике вкладок исключён.

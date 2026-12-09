# README на трёх языках и скриншоты - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Репозиторий встречает гостя английским README с переключателем на русский и азербайджанский, скриншотами интерфейса и понятной демо-ссылкой.

**Architecture:** `README.md` - английский (совпадает с фоллбэком приложения), `README.ru.md` и `README.az.md` - переводы с тем же порядком разделов и взаимными ссылками. Все изображения лежат в `assets/screenshots/`. Один скрипт-агент снимает скриншоты приложения с тестовыми данными, остальное - ручная сборка текста.

**Tech Stack:** Markdown, HTML-блоки GitHub, browser automation для скриншотов.

**Spec:** обсуждение 2026-12-09 (README EN основным, RU/AZ рядом, скриншоты и по возможности GIF).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Никаких реальных персональных данных на скриншотах: только вымышленные позиции, магазины и суммы.
- Один и тот же порядок разделов во всех трёх файлах.
- Демо-ссылка `https://whtmst.github.io/checklist/` есть в каждом README.
- Скриншоты - PNG, ширина не больше 1600, вес каждого до 500 КБ.
- Без коммитов и пушей без разрешения владельца.

## Review Focus

- **Битые относительные ссылки.** GitHub рендерит README из корня: `assets/screenshots/x.png` работает, `./screenshots/x.png` - нет.
- **Рассинхрон трёх языков.** После правки одного README нужно проверить, что те же разделы и ссылки есть в двух других.
- **Скриншоты с пустым состоянием.** Пустой чек-лист выглядит как недоделка: нужны 2-3 вкладки, категории, позиции, кредит и подписка.
- **Скриншот с реальными данными.** Только демо-данные, токены и личные магазины не должны попасть в кадр.
- **Тёмная тема по умолчанию.** Снимать в тёмной теме, светлую - один дополнительный кадр, если хватает места.

---

### Task 1: Разложить README на три файла

**Files:**
- Modify: `README.md` (станет английским)
- Create: `README.ru.md` (текущий русский текст переезжает сюда)
- Create: `README.az.md`

**Interfaces:**
- Produces: три файла с одинаковым набором якорей `#demo`, `#features`, `#screenshots`, `#sync`, `#structure`, `#license`.

- [ ] **Step 1: Переименовать текущий файл**

```bash
git mv README.md README.ru.md
```

- [ ] **Step 2: Создать `README.md` на английском**

Перевести текущий текст на английский, сохранив все факты: возможности, провайдеры синхронизации, лимиты, структуру, лицензию, обратную связь. Не добавлять обещаний, которых нет в коде.

- [ ] **Step 3: Создать `README.az.md`**

Перевести тот же текст на азербайджанский. Технические термины и бренды не переводить: `PWA`, `OAuth 2.0 PKCE`, `GitHub Gist`, `GitLab Snippets`, `Dropbox`, `WebP`.

- [ ] **Step 4: Проверить одинаковость разделов**

```powershell
foreach ($f in 'README.md','README.ru.md','README.az.md') {
  "--- $f"
  Select-String -Path $f -Pattern '^## ' | ForEach-Object { $_.Line }
}
```

Expected: три одинаковых набора из 6-8 заголовков второго уровня.

### Task 2: Шапка с логотипом и переключателем языков

**Files:**
- Modify: `README.md`, `README.ru.md`, `README.az.md`

- [ ] **Step 1: Вставить одинаковый блок в начало каждого файла**

```html
<p align="center">
  <img src="assets/icons/icon-192.png" width="76" alt="WM_CHECKLIST">
</p>
<h1 align="center">WM_CHECKLIST</h1>
<p align="center">Offline-first checklist, purchase tracker, credits and subscriptions</p>
<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.az.md">Azərbaycanca</a>
</p>
<p align="center">
  <a href="https://whtmst.github.io/checklist/"><strong>Live demo</strong></a> ·
  <a href="https://github.com/whtmst/checklist/issues">Report a bug</a> ·
  <a href="https://github.com/whtmst/checklist/discussions">Ideas</a>
</p>
```

Подпись под названием перевести в RU/AZ файлах.

- [ ] **Step 2: Проверить, что ссылки взаимные**

```powershell
Select-String -Path README*.md -Pattern 'README\.(md|ru\.md|az\.md)'
```

Expected: в каждом файле есть ссылки на два других.

### Task 3: Скриншоты приложения

**Files:**
- Create: `assets/screenshots/01-main-desktop.png` ... `06-settings-mobile.png`
- Modify: три README (секция `## Screenshots` / `## Скриншоты` / `## Ekran görüntüləri`)

**Interfaces:**
- Produces: имена файлов, которые использует и план OG/PWA (`manifest.json` screenshots).

- [ ] **Step 1: Подготовить демо-данные**

В браузере очистить данные приложения и создать:
- вкладку `Home` с категориями `Gear`, `Groceries`;
- вкладку `Work` с категорией `Office`;
- 6-8 позиций с ценами, заметками и магазинами;
- один кредит (`Installment`, 12 месяцев) на две позиции;
- одну подписку (`Spotify`, месяц);
- валюту `₼` оставить по умолчанию.

- [ ] **Step 2: Снять кадры**

Открыть `https://whtmst.github.io/checklist/` или локальную копию в тёмной теме:

1. Главный экран, десктоп 1440x900.
2. Главный экран, мобилка 390x844.
3. Поповер «Финансы» с кредитами и подписками.
4. Окно кредитов с карточкой кредита и прогрессом.
5. Окно подписок.
6. Настройки, вкладка Sync, мобилка.

Каждый кадр обрезать по контенту, сохранить PNG.

- [ ] **Step 3: Попробовать короткий GIF/WebM**

Если браузерный инструмент умеет запись - записать 6-8 секунд: добавление позиции -> сохранение -> открытие «Финансов». Если записи нет, пропустить без заглушек и отметить в отчёте.

- [ ] **Step 4: Вставить в README**

```html
<p align="center">
  <img src="assets/screenshots/02-main-mobile.png" width="300" alt="Mobile main screen">
  <img src="assets/screenshots/03-finance.png" width="420" alt="Finance popover">
</p>
```

Для секции с шестью кадрами - HTML-таблица 2 колонки или `<details>`.

- [ ] **Step 5: Проверить вес и ссылки**

```powershell
Get-ChildItem assets\screenshots | ForEach-Object { "{0}: {1:N0} KB" -f $_.Name, ($_.Length/1KB) }
```

Expected: каждый файл меньше 500 КБ. Все имена из README существуют на диске.

### Task 4: Добавить скриншоты в manifest

Связано с планом `2026-12-09-social-preview-og-icons.md`, Task 4. Здесь только сделать кадры в нужных размерах: `1080x1920` (narrow) и `1920x1080` (wide) или использовать готовые с полями.

### Task 5: Финальная проверка

- [ ] **Step 1:** Открыть репозиторий на GitHub (или локальный markdown-превью) и проверить все три README.
- [ ] **Step 2:** Пройти по каждой ссылке и картинке.
- [ ] **Step 3:** Убедиться, что на скриншотах нет личных данных.
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: три языка - Task 1; шапка и переключатель - Task 2; скриншоты и GIF - Task 3; manifest - Task 4; проверка - Task 5.
- Имена файлов согласованы с планом OG/PWA.
- GIF честно помечен как «если инструмент умеет», без обещания.

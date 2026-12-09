# Социальное превью, OG-мета и набор иконок - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ссылка на WM_CHECKLIST в Threads/X/GitHub показывает красивую карточку с картинкой, а PWA, Android и Apple-установки получают корректные иконки с правильным фоном и safe zone.

**Architecture:** Только статичные PNG/SVG в `assets/` и мета-теги в `<head>` файла `index.html`. Никакого JS и новых зависимостей. OG-изображение рисуется как локальная HTML-страница 1200x630 на токенах проекта и снимается в PNG браузером, чтобы шрифт и цвета точно совпадали с приложением.

**Tech Stack:** HTML, CSS, PWA `manifest.json`, PNG-ассеты, PowerShell для проверки размеров файлов.

**Spec:** Отдельной спеки нет. Требования - из обсуждения 2026-12-09 в чате (OG-превью, иконки для OG/PWA/Apple/README, фон иконки должен совпадать с фоном приложения).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Без новых зависимостей и без изменения CSP.
- Все URL в OG-тегах абсолютные, с базой `https://whtmst.github.io/checklist/`.
- Фон иконок - ровно `#141414` (значение токена `--bg-page` в тёмной теме).
- При изменении app shell поднять `CACHE_NAME` в `sw.js`.
- Без коммитов и пушей без явного разрешения владельца.

## Review Focus

- **Относительный URL в `og:image`.** Скраперы соцсетей его не разрешают: карточка останется пустой. Проверка: в тегах только `https://...`.
- **Неверный размер или вес OG-картинки.** Меньше 200x200 или больше ~5 МБ - X/Threads не покажут картинку. Проверка: ровно 1200x630, PNG, меньше 1 МБ.
- **Прозрачный apple-touch-icon.** iOS не поддерживает прозрачность и заливает её чёрным. Проверка: углы иконки непрозрачные, фон `#141414`.
- **Контент maskable-иконки вне safe zone.** Android обрезает иконку под круг/сквиркл, галочка может обрезаться. Проверка: весь значимый контент внутри центрального круга 80% диаметра.
- **Несовпадение фона иконки и приложения.** Сейчас на иконке фон отличается от `#141414`, на сплэше виден шов. Проверка: пипеткой по углам PNG - ровно `#141414`.

---

### Task 1: Иконки приложения (PWA, maskable, Apple)

**Files:**
- Create: `assets/icons/icon-192.png`, `assets/icons/icon-512.png`, `assets/icons/icon-maskable-512.png`, `assets/icons/apple-touch-icon-180.png`
- Modify: `index.html` (строка с `apple-touch-icon`)
- Modify: `manifest.json` (массив `icons`)
- Modify: `sw.js` (`CACHE_NAME` и список `APP_SHELL`, если меняется набор файлов)

**Interfaces:**
- Consumes: существующий бренд - терракотовый квадрат `#C84B31` с белой галочкой, а также уже сгенерированные кандидаты владельца: `1.webp` - прозрачный мастер 2048x2048, `2.webp` - непрозрачный фон `#141414` 2048x2048, `3.webp` - непрозрачный 2048x2048, `4.webp` - фон OG 2720x1530.
- Produces: имена файлов выше; дальше их использует README и OG-шаблон.

> Кандидаты уже есть. Повторно их не генерировать: скопировать в `assets/incoming/`, уменьшить и разложить по Step 4. `4.webp` обрезать по центру до соотношения 1200x630, а не растягивать.

- [ ] **Step 1: Сгенерировать мастер-иконку 1024x1024 (только если владелец просит новый вариант)**

Промпт для нейросети-генератора (текст даёт владелец, файл кладётся вручную):

```text
Flat vector app icon, 1024x1024. Solid terracotta rounded square (#C84B31), corner radius about 22% of the side. Bold white checkmark centered inside, thick rounded stroke, geometric and crisp. Background outside the square fully transparent. No gradients, no shadows, no glow, no text, no 3D, no texture. Generous padding: checkmark occupies about 45% of the square. Minimal, modern, high contrast.
```

- [ ] **Step 2: Сгенерировать maskable-вариант**

```text
Flat vector app icon, 1024x1024, full-bleed square background in near-black #141414, no transparency at the edges. Centered terracotta rounded square (#C84B31) occupying about 60% of the canvas, with a bold white checkmark inside. All essential shapes inside the central 80% safe circle. No gradients, no shadows, no text. Crisp geometric shapes.
```

- [ ] **Step 3: Сгенерировать Apple-вариант**

```text
Flat vector app icon, 1024x1024, fully opaque background in #141414 edge to edge, no transparency. Centered terracotta rounded square (#C84B31) with a bold white checkmark, about 12% margin around the square. No gradients, no shadows, no text, no rounded outer corners (iOS applies its own mask).
```

- [ ] **Step 4: Уменьшить и разложить файлы**

Из мастеров сделать: `icon-192.png` (192x192, прозрачный фон), `icon-512.png` (512x512, прозрачный фон), `icon-maskable-512.png` (512x512, непрозрачный `#141414`), `apple-touch-icon-180.png` (180x180, непрозрачный `#141414`).

- [ ] **Step 5: Проверить размеры и непрозрачность**

Run (PowerShell, только чтение):

```powershell
Add-Type -AssemblyName System.Drawing
Get-ChildItem assets\icons\*.png | ForEach-Object {
  $img = [System.Drawing.Image]::FromFile($_.FullName)
  $px = (New-Object System.Drawing.Bitmap $img).GetPixel(0,0)
  "{0}: {1}x{2} corner=({3},{4},{5},{6})" -f $_.Name, $img.Width, $img.Height, $px.R, $px.G, $px.B, $px.A
  $img.Dispose()
}
```

Expected: 192x192, 512x512, 512x512, 180x180; у maskable и Apple `corner=(20,20,20,255)` (это `#141414`, альфа 255); у обычных `A=0`.

- [ ] **Step 6: Подключить в `index.html` и `manifest.json`**

В `index.html` заменить `apple-touch-icon`:

```html
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon-180.png">
```

В `manifest.json` заменить массив `icons`:

```json
"icons": [
  { "src": "assets/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
  { "src": "assets/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
  { "src": "assets/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
]
```

- [ ] **Step 7: Поднять кэш Service Worker**

В `sw.js` изменить `CACHE_NAME` (например `wm-checklist-v24-37`). Если имена файлов иконок в `APP_SHELL` не входят - список не трогать.

- [ ] **Step 8: Проверить**

Run:

```powershell
node --check sw.js
Get-Content manifest.json -Raw | ConvertFrom-Json | Out-Null; "manifest OK"
Select-String -Path index.html -Pattern 'apple-touch-icon-180'
```

Expected: все команды без ошибок, строка найдена. В браузере: DevTools -> Application -> Manifest показывает 3 иконки, установка PWA предлагает новую иконку.

- [ ] **Step 9: Commit (только с разрешения владельца)**

```bash
git add assets/icons index.html manifest.json sw.js
git commit -m "Add proper PWA, maskable and Apple icons"
```

### Task 2: OG-изображение 1200x630

**Files:**
- Create: `assets/og/og-source.html`, `assets/og/og-image.png`

**Interfaces:**
- Consumes: палитру `css/tokens.css` и шрифт `assets/fonts/Finlandica-VariableFont_wght.ttf`.
- Produces: `assets/og/og-image.png` 1200x630, который используют мета-теги из Task 3.

- [ ] **Step 1: Сделать HTML-шаблон 1200x630**

Файл `assets/og/og-source.html`: `<body>` ровно 1200x630, фон `#141414`, слева терракотовая иконка-квадрат с галочкой (можно inline SVG), крупный `WM_CHECKLIST` белым Finlandica, ниже одна строка: `Offline checklist · credits · subscriptions`, ещё ниже мелким: `Free · Private · No server`. Справа - условный фрагмент интерфейса: тёмная карточка `#202020` с парой строк и терракотовым акцентом, без мелкого текста. Без градиентов и теней.

- [ ] **Step 2: Снять шаблон в PNG 1200x630**

Открыть `assets/og/og-source.html` в браузере, DevTools -> screenshot узла `<body>` (или Playwright, если он есть) и сохранить как `assets/og/og-image.png`. Не растягивать мелкую иконку 192px на весь холст.

- [ ] **Step 3: Проверить размер и вес**

```powershell
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile("$PWD\assets\og\og-image.png")
"{0}x{1}, {2:N0} KB" -f $img.Width, $img.Height, ((Get-Item assets\og\og-image.png).Length / 1KB)
$img.Dispose()
```

Expected: `1200x630`, меньше 1024 KB.

- [ ] **Step 4: Commit (только с разрешения владельца)**

```bash
git add assets/og
git commit -m "Add Open Graph preview image"
```

### Task 3: Мета-теги соцпревью в `index.html`

**Files:**
- Modify: `index.html` (`<head>`, после `<title>`)

**Interfaces:**
- Consumes: `assets/og/og-image.png` из Task 2.
- Produces: корректную карточку при шаринге `https://whtmst.github.io/checklist/`.

- [ ] **Step 1: Добавить мета-теги**

```html
<meta name="description" content="Offline-first checklist and purchase tracker with credits, installments and subscriptions. Free, private, no server.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="WM_CHECKLIST">
<meta property="og:title" content="WM_CHECKLIST - Personal Checklist & Purchase Tracker">
<meta property="og:description" content="Offline-first checklist and purchase tracker with credits, installments and subscriptions. Free, private, no server.">
<meta property="og:url" content="https://whtmst.github.io/checklist/">
<meta property="og:image" content="https://whtmst.github.io/checklist/assets/og/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="WM_CHECKLIST - offline checklist with credits and subscriptions">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="WM_CHECKLIST - Personal Checklist & Purchase Tracker">
<meta name="twitter:description" content="Offline-first checklist and purchase tracker with credits, installments and subscriptions. Free, private, no server.">
<meta name="twitter:image" content="https://whtmst.github.io/checklist/assets/og/og-image.png">
```

- [ ] **Step 2: Проверить, что все URL абсолютные**

```powershell
Select-String -Path index.html -Pattern 'og:image|twitter:image|og:url'
```

Expected: три строки, каждая начинается с `https://whtmst.github.io/checklist/`, ни одной относительной.

- [ ] **Step 3: Поднять `CACHE_NAME` в `sw.js`**

`index.html` входит в app shell, поэтому кэш поднять ещё раз (например `wm-checklist-v24-38`).

- [ ] **Step 4: Проверить после деплоя**

Открыть `https://whtmst.github.io/checklist/`, затем валидатор карточек X или opengraph.xyz и вставить ссылку. Expected: картинка 1200x630, заголовок и описание на месте. До деплоя проверка невозможна - отметить в отчёте.

- [ ] **Step 5: Commit (только с разрешения владельца)**

```bash
git add index.html sw.js
git commit -m "Add Open Graph and Twitter meta tags"
```

### Task 4: Скриншоты в manifest (после плана README)

**Files:**
- Modify: `manifest.json`
- Consumes: PNG из `assets/screenshots/`, которые делает план `2026-12-09-readme-localization-screenshots.md`.

- [ ] **Step 1: Подготовить кадры нужных пропорций**

Chrome ждёт широкий кадр `1920x1080` (`form_factor: wide`) и узкий `1080x1920` (`form_factor: narrow`). Если готовые скриншоты других размеров - обрезать по центру, не растягивать.

- [ ] **Step 2: Добавить массив**

```json
"screenshots": [
  { "src": "assets/screenshots/01-main-desktop.png", "sizes": "1920x1080", "type": "image/png", "form_factor": "wide", "label": "Desktop checklist with credits" },
  { "src": "assets/screenshots/02-main-mobile.png", "sizes": "1080x1920", "type": "image/png", "form_factor": "narrow", "label": "Mobile checklist" }
]
```

- [ ] **Step 3: Проверить**

```powershell
Get-Content manifest.json -Raw | ConvertFrom-Json | Out-Null; "manifest OK"
```

Браузер: DevTools -> Application -> Manifest. Expected: иконки и два скриншота без ошибок.

- [ ] **Step 4: Commit только с разрешения владельца**

## Self-Review

- Покрытие требований обсуждения: OG-мета - Task 3; картинка - Task 2; иконки PWA/Apple/README-мастер - Task 1; фон `#141414` - global constraints и проверка пикселя; промпты для нейросетей - Step 1-3 Task 1.
- Скриншоты и GIF для README - отдельный план (владелец просил разобраться с README отдельно).
- `manifest.json` screenshots - отдельный план вместе со скриншотами, здесь не добавляются, чтобы не класть фейковые изображения.
- Типы и имена файлов согласованы между задачами: `og-image.png` создаётся в Task 2 и используется в Task 3.

# Ссылка на список (read-only share) - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Из тулбара можно поделиться выбранными категориями и позициями ссылкой: данные сжаты в `#fragment`, сервер их не видит, получатель открывает предпросмотр и импортирует список к себе.

**Architecture:** Новый модуль `js/share.js` кодирует компактный снимок в JSON -> `deflate-raw` через `CompressionStream` -> base64url. При открытии ссылки приложение перехватывает `#share=` до онбординга и показывает read-only модалку. Опциональный пароль использует AES-GCM из `js/crypto.js` (план шифрования синхронизации). Импорт создаёт новые ID и проходит обычную санитизацию.

**Tech Stack:** vanilla JS, CompressionStream с фоллбэком, WebCrypto, `node:test`.

**Spec:** обсуждение 2026-12-09 (кнопка рядом с печатью, выбор категорий и позиций, предпросмотр, импорт, опциональный пароль).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- В ссылку не попадают: настройки, токены, кредиты, корзина, доход, лимит карты, история.
- Все импортируемые строки и URL проходят существующую санитизацию.
- `dbx://` фото не передаются: получатель не имеет доступа к Dropbox отправителя.
- Фрагмент после `#` не отправляется на сервер.
- Без зависимостей.
- Все строки - в ru/en/az.

## Review Focus

- **Битая или чужая ссылка.** Любой мусор в `#share=` не должен ронять приложение: разбор в `try/catch`, при ошибке тост и очистка фрагмента.
- **Огромный URL.** Длинный список превышает лимиты браузеров и мессенджеров: при длине больше 8000 символов предложить скачать `.json` вместо ссылки.
- **Опасные поля.** `javascript:` в ссылке, огромная заметка, 1000 позиций: жёсткие лимиты при разборе и санитизация.
- **Пароль.** Неверный пароль - сообщение, ссылка не импортируется, приложение не меняется.
- **Импорт дважды.** После импорта фрагмент очищается через `history.replaceState`, повторная загрузка не создаёт дубль.
- **Проверка «ничего не импортировать молча».** Открытие ссылки показывает предпросмотр, а не меняет вкладки автоматически.

---

### Task 1: Кодек `js/share.js`

**Files:**
- Create: `js/share.js`
- Modify: `index.html` (подключить после `crypto.js` и `storage.js`)
- Modify: `sw.js` (`APP_SHELL` + `CACHE_NAME`)
- Test: `tests/share.test.js`

**Interfaces:**
- Produces:
  - `WM.share.buildSnapshot(selection) -> object`
  - `WM.share.encode(snapshot, password) -> Promise<string>`
  - `WM.share.decode(token, password) -> Promise<object|null>`
  - `WM.share.parseHash(hash) -> { token, encrypted } | null`

- [ ] **Step 1: Тесты**

```js
// tests/share.test.js
const test = require('node:test');
const assert = require('node:assert');

function bootShare() {
  global.window = {};
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  ['js/crypto.js', 'js/share.js'].forEach((f) => { try { delete require.cache[require.resolve('../' + f)]; } catch (e) {} });
  require('../js/crypto.js');
  require('../js/share.js');
  return global.window.WMChecklist.share;
}

test('снимок переживает кодирование и декодирование', async () => {
  const S = bootShare();
  const snap = { v: 1, n: 'Дом', c: [{ n: 'Техника', i: [{ t: 'Чехол', p: 5, q: 'синий', l: '', s: 'Ozon', g: [], k: 0 }] }] };
  const token = await S.encode(snap, '');
  assert.deepStrictEqual(await S.decode(token, ''), snap);
});

test('мусор в токене возвращает null', async () => {
  const S = bootShare();
  assert.strictEqual(await S.decode('%%%not-base64%%%', ''), null);
});

test('пароль защищает снимок', async () => {
  const S = bootShare();
  const snap = { v: 1, n: 'T', c: [] };
  const token = await S.encode(snap, 'пароль');
  assert.strictEqual(await S.decode(token, 'неверный'), null);
  assert.deepStrictEqual(await S.decode(token, 'пароль'), snap);
});

test('parseHash понимает оба вида', () => {
  const S = bootShare();
  assert.deepStrictEqual(S.parseHash('#share=abc'), { token: 'abc', encrypted: false });
  assert.deepStrictEqual(S.parseHash('#share-enc=abc'), { token: 'abc', encrypted: true });
  assert.strictEqual(S.parseHash('#other'), null);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/share.test.js`
Expected: FAIL, модуль не найден.

- [ ] **Step 3: Реализовать**

- Компактный снимок: `{ v:1, n, c:[{ n, i:[{ t, p, q, l, s, g, k }] }] }`, где `p` - цена, `q` - заметка (обрезать до 500), `l` - ссылка, `s` - магазин, `g` - массив https-картинок (до 3), `k` - отмечено `0/1`.
- `TextEncoder` -> при наличии `CompressionStream('deflate-raw')` сжать, иначе оставить как есть; первый байт-маркер `1` = сжато, `0` = нет.
- base64url без `=`.
- Пароль: `WM.crypto.deriveKey` + AES-GCM, в токен кладётся конверт из `js/crypto.js`.
- `decode`: base64url -> маркер -> inflate через `DecompressionStream` -> JSON -> валидация схемы. Любая ошибка -> `null`, без throw.
- Лимиты: не больше 200 позиций, строки обрезаются, объект неизвестной версии отклоняется.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/share.test.js`
Expected: PASS.

### Task 2: Кнопка «Поделиться» и выбор позиций

**Files:**
- Modify: `index.html` (кнопка в тулбаре рядом с печатью, модалка `shareModal`)
- Modify: `js/app.js`
- Modify: `js/render.js`
- Modify: `locales/*.json`

**Interfaces:**
- Consumes: `WM.share.encode` из Task 1.

- [ ] **Step 1: Кнопка**

В `.toolbar-primary-right` рядом с `printListBtn`:

```html
<button type="button" class="btn btn-ghost btn-sm btn-icon" id="shareListBtn" data-i18n-title="tip_share_list" title="Share list" aria-label="Share list">
  <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.7" x2="15.4" y2="6.3"/><line x1="8.6" y1="13.3" x2="15.4" y2="17.7"/></svg>
</button>
```

В режиме «Все» вкладка одна не выбирается - кнопку скрыть или шарить весь список; в v1 скрыть.

- [ ] **Step 2: Модалка**

Дерево текущей вкладки: заголовок категории с чекбоксом «все», под ним позиции с чекбоксами. Внизу: «Выбрано N · сумма X», поле пароля (необязательно), кнопка «Создать ссылку», после генерации readonly input с URL и кнопкой «Копировать».

- [ ] **Step 3: Генерация**

```js
var url = location.origin + location.pathname + '#share=' + token;
```

Если с паролем - `#share-enc=`.
Если длина больше 8000 - предупреждение и кнопка «Скачать .json» вместо ссылки.

- [ ] **Step 4: Локали**

`tip_share_list`, `share_title`, `share_select_hint`, `share_selected`, `share_password`, `share_password_hint`, `share_generate`, `share_copy`, `share_copied`, `share_too_long`, `share_download`, `share_empty`.

### Task 3: Предпросмотр и импорт по ссылке

**Files:**
- Modify: `js/app.js` (перехват hash при init, обработчики)
- Modify: `js/render.js` (read-only список)
- Modify: `index.html` (модалка `sharePreviewModal`)
- Modify: `js/storage.js` (функция импорта снимка)

**Interfaces:**
- Consumes: `WM.share.parseHash`, `WM.share.decode`.
- Produces: `WM.storage.importSharedSnapshot(snapshot, target) -> { tabId, categoryIds }`, где `target` = `'new_tab' | 'current_tab'`.

- [ ] **Step 1: Перехват при старте**

В `init()` сразу после `storage.load()`: если `WM.share.parseHash(location.hash)` не null - не показывать онбординг, открыть предпросмотр. Если ссылка зашифрована, сначала спросить пароль.

- [ ] **Step 2: Модалка предпросмотра**

Список категорий и позиций только для чтения с суммами. Кнопки: «Импортировать в новую вкладку», «Импортировать в текущую», «Отмена». Никакой автоимпорт.

- [ ] **Step 3: Импорт**

```js
// storage.js
importSharedSnapshot(snapshot, target) {
  // создать вкладку или взять активную,
  // для каждой категории создать новую (имя + суффикс при дубле),
  // для каждой позиции новый id = WM.utils.uid('item'),
  // price = toNumber, link/images = санитайзеры, checkedAt при checked
}
```

Настройки, кредиты и доход не импортируются никогда.

- [ ] **Step 4: Очистка**

После импорта или отмены: `history.replaceState({}, document.title, location.pathname)`.

- [ ] **Step 5: Проверить**

- Открыть ссылку в приватном окне: список виден, импорт создаёт новую вкладку.
- Открыть ссылку с паролем: без пароля - запрос, неверный - ошибка, верный - список.
- Подсунуть `#share=%%%`: приложение открывается нормально.
- Проверить, что `dbx://` фото не попали, а обычные https - попали.
- 390px и 1440px.

- [ ] **Step 6: Commit только с разрешения владельца**

## Self-Review

- Покрытие: кодек - Task 1; создание ссылки - Task 2; приём и импорт - Task 3.
- Лимиты, мусор, пароль и повторный импорт - в Review Focus и шагах проверки.
- Зависимость от `js/crypto.js` явно указана: если план шифрования ещё не выполнен, первым шагом сделать модуль крипто из него.

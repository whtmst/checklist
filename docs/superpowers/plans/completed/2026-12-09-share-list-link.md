# Ссылка на список (read-only share) - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Статус:** переработан 2026-12-12 после брейншторма с владельцем. Заменяет первую версию. Пароль больше не зависит от плана шифрования синхронизации: мини-крипто живёт внутри `js/share.js`.

**Goal:** Из тулбара можно поделиться выбранными категориями и позициями одной вкладки: данные сжаты в `#fragment`, сервер их не видит, получатель открывает предпросмотр, выбирает вкладку и режим импорта. Опциональный пароль шифрует полезную нагрузку.

**Architecture:** `js/share.js` делает компактный снимок, сжимает его `deflate-raw` (с маркером), при пароле шифрует AES-GCM ключом из PBKDF2-SHA256 и кодирует base64url. `js/storage.js` добавляет `importSharedSnapshot`. `js/render.js` рисует предпросмотр, `js/app.js` перехватывает `#share=` при старте и связывает диалог.

**Tech Stack:** vanilla JS, `CompressionStream` с фоллбэком, WebCrypto, `node:test`.

**Spec:** обсуждение 2026-12-09 и 2026-12-11/12. Решения владельца: шарим текущую вкладку, включаем и купленные позиции, по умолчанию импорт в новую вкладку, пароль оставляем.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- В ссылку не попадают: настройки, токены, кредиты, корзина, доход, лимит карты, история.
- Все импортируемые строки и URL проходят существующую санитизацию.
- `dbx://` фото не передаются; в снимок идёт максимум одно https-фото.
- Фрагмент после `#` не отправляется на сервер.
- Без зависимостей.
- Все строки - в ru/en/az.
- Пароль не хранится ни в `localStorage`, ни в `sessionStorage`, ни в состоянии; ключ не кешируется между попытками.

## Review Focus

- **Битая или чужая ссылка.** Любой мусор в `#share=` не роняет приложение: разбор в `try/catch`, тост и очистка фрагмента.
- **Длина ссылки.** Практический порог 1900 символов (лимит сообщения Discord - 2000), жёсткий - 8000. Счётчик виден в модалке, длинная ссылка предлагает файл.
- **Опасные поля.** `javascript:` в ссылке, огромная заметка, 1000 позиций: жёсткие лимиты при разборе и санитизация.
- **Пароль.** Неверный пароль - общее сообщение, ссылка не импортируется, приложение не меняется. Ключ не остаётся в памяти после закрытия.
- **Импорт дважды.** После открытия предпросмотра фрагмент очищается через `history.replaceState`; повторная загрузка не создаёт дубль.
- **Ничего не импортировать молча.** Открытие ссылки показывает предпросмотр, а не меняет вкладки автоматически.
- **Валюта.** Если валюта отправителя не совпадает с валютой получателя, показать предупреждение. Курсов нет, суммы копируются как есть.
- **Распаковка.** Если браузер получателя не умеет `DecompressionStream`, показать понятную ошибку, а не молчать.

---

### Task 1: Кодек и мини-крипто `js/share.js`

**Files:**
- Create: `js/share.js`
- Modify: `index.html` (подключить после `storage.js`, до `render.js`)
- Modify: `sw.js` (`APP_SHELL` + `CACHE_NAME`)
- Test: `tests/share.test.js`

**Interfaces:**
- Produces:
  - `WM.share.buildSnapshot(selection) -> object`
  - `WM.share.encode(snapshot, password) -> Promise<string>`
  - `WM.share.decode(token, password) -> Promise<object|null>`
  - `WM.share.getLastError() -> '' | 'password' | 'format' | 'unsupported'`
  - `WM.share.parseHash(hash) -> { token, encrypted } | null`
  - `WM.share.wrapFile(token, name) -> string`, `WM.share.unwrapFile(text) -> { token, name } | null`

- [ ] **Step 1: Тесты**

```js
// tests/share.test.js
const test = require('node:test');
const assert = require('node:assert');

function bootShare() {
  global.window = {};
  global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  try { delete require.cache[require.resolve('../js/share.js')]; } catch (e) {}
  require('../js/share.js');
  return global.window.WMChecklist.share;
}

const SNAP = {
  v: 1, n: 'Дом', cur: '₼',
  c: [{ n: 'Техника', i: [{ t: 'Чехол', p: 5, q: 'синий', l: '', s: 'Ozon', g: [], k: 1, r: 'very_important' }] }]
};

test('снимок переживает кодирование и декодирование', async () => {
  const S = bootShare();
  assert.deepStrictEqual(await S.decode(await S.encode(SNAP, ''), ''), SNAP);
});

test('мусор в токене возвращает null', async () => {
  const S = bootShare();
  assert.strictEqual(await S.decode('%%%not-base64%%%', ''), null);
});

test('пароль защищает снимок', async () => {
  const S = bootShare();
  const token = await S.encode(SNAP, 'пароль');
  assert.strictEqual(await S.decode(token, 'неверный'), null);
  assert.strictEqual(S.getLastError(), 'password');
  assert.deepStrictEqual(await S.decode(token, 'пароль'), SNAP);
});

test('parseHash понимает оба вида', () => {
  const S = bootShare();
  assert.deepStrictEqual(S.parseHash('#share=abc'), { token: 'abc', encrypted: false });
  assert.deepStrictEqual(S.parseHash('#share-enc=abc'), { token: 'abc', encrypted: true });
  assert.strictEqual(S.parseHash('#other'), null);
});

test('файл-обёртка переживает запись и чтение', () => {
  const S = bootShare();
  const text = S.wrapFile('abc', 'Дом');
  assert.deepStrictEqual(S.unwrapFile(text), { token: 'abc', name: 'Дом' });
  assert.strictEqual(S.unwrapFile('{}'), null);
});

test('лишние фото и опасные ссылки отбрасываются', async () => {
  const S = bootShare();
  const snap = { v: 1, n: 'T', cur: '₼', c: [{ n: 'C', i: [
    { t: 'X', p: 1, q: '', l: 'javascript:alert(1)', s: '', g: ['dbx://photos/a.webp', 'https://a/1.png', 'https://a/2.png'], k: 0, r: 'medium' }
  ] }] };
  const out = await S.decode(await S.encode(snap, ''), '');
  assert.strictEqual(out.c[0].i[0].l, '');
  assert.deepStrictEqual(out.c[0].i[0].g, ['https://a/1.png']);
});

test('неизвестная версия отклоняется', async () => {
  const S = bootShare();
  const out = await S.decode(await S.encode({ v: 99, n: 'T', c: [] }, ''), '');
  assert.strictEqual(out, null);
});
```

- [ ] **Step 2: Убедиться, что падает**

Run: `node --test tests/share.test.js`
Expected: FAIL, модуль не найден.

- [ ] **Step 3: Реализовать**

Схема снимка:
```js
{ v: 1, n, cur, c: [{ n, i: [{ t, p, q, l, s, g, k, r }] }] }
```
- `n` - имя вкладки (до 100), `cur` - символ валюты (до 5).
- `t` - название (до 200), `p` - `toNumber`, `q` - заметка (до 500), `l` - `sanitizeUrl`, `s` - магазин (до 100).
- `g` - массив `sanitizeImageUrl`, максимум 1.
- `k` - `0/1`.
- `r` - приоритет из `critical, very_important, medium, desirable, optional`, иначе `medium`.

Пайплайн:
1. `TextEncoder` -> байты JSON.
2. Сжатие: если `CompressionStream` есть, первый байт `1` плюс `deflate-raw`, иначе первый байт `0` плюс исходные байты.
3. Если пароль: PBKDF2-SHA256 (310000 итераций, 16-байтовая соль) -> AES-GCM-256 (12-байтовый IV) -> конверт `{ v:1, alg:'AES-GCM', kdf:'PBKDF2-SHA256', iter, salt, iv, data }` -> JSON.
4. base64url без `=`.

`decode` обратный: base64url -> при `share-enc` разобрать конверт, вывести ключ из пароля, расшифровать -> маркер -> при `1` распаковать через `DecompressionStream` -> JSON -> валидация. Любая ошибка -> `null`, причина в `lastError` (`password`, `format`, `unsupported`). Лимит 200 позиций, строки обрезаются, неизвестная версия отклоняется.

Не кешировать ключ и пароль. base64url кодировать частями, не через `String.fromCharCode(...bytes)`.

- [ ] **Step 4: Прогнать**

Run: `node --test tests/share.test.js`
Expected: PASS.

### Task 2: Кнопка «Поделиться», выбор позиций и счётчик длины

**Files:**
- Modify: `index.html` (кнопка в тулбаре рядом с печатью, модалка `shareModal`)
- Modify: `js/app.js`
- Modify: `js/render.js`
- Modify: `locales/*.json`

**Interfaces:**
- Consumes: `WM.share.encode`, `WM.share.buildSnapshot`, `WM.share.wrapFile`.

- [ ] **Step 1: Кнопка**

В `.toolbar-primary-right` рядом с `printListBtn`:
```html
<button type="button" class="btn btn-ghost btn-sm btn-icon" id="shareListBtn" data-i18n-title="tip_share_list" title="Share list" aria-label="Share list">
  <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.7" x2="15.4" y2="6.3"/><line x1="8.6" y1="13.3" x2="15.4" y2="17.7"/></svg>
</button>
```
В режиме «Все» кнопку скрыть, как и остальные действия вкладки.

- [ ] **Step 2: Модалка выбора**

Дерево текущей вкладки: чекбокс категории (выбрать все её позиции), под ним чекбоксы позиций. Купленные показываются со статусом, но тоже выбираемы. Внизу:
- `Выбрано N · сумма X`;
- поле пароля (необязательно, минимум 8 символов);
- предупреждение: `Любой, у кого есть ссылка, увидит список. Пароль отправляйте отдельно.`;
- кнопка `Создать ссылку` (disabled при пустом выборе);
- после генерации: readonly input с URL, кнопка `Копировать`, счётчик `1234 / 1900`;
- если длина больше 1900: текст `Ссылка длинная, может не отправиться в мессенджере` и кнопка `Скачать .json`;
- если больше 8000: ссылку не показывать, только файл.

- [ ] **Step 3: Генерация и файл**

```js
var token = await WM.share.encode(snapshot, password);
var url = location.href.split('#')[0] + (password ? '#share-enc=' : '#share=') + token;
```
Файл: `WM.share.wrapFile(token, snapshot.n)` -> Blob `application/json` -> скачать как `wm-share-YYYY-MM-DD.json`.

- [ ] **Step 4: Локали**

`tip_share_list`, `share_title`, `share_select_hint`, `share_selected`, `share_password`, `share_password_hint`, `share_generate`, `share_copy`, `share_copied`, `share_too_long`, `share_download`, `share_empty`, `share_privacy_warning`.

### Task 3: Предпросмотр, пароль и импорт

**Files:**
- Modify: `js/app.js` (перехват hash при init, обработчики)
- Modify: `js/render.js` (read-only предпросмотр)
- Modify: `index.html` (модалка `sharePreviewModal`)
- Modify: `js/storage.js` (`importSharedSnapshot`)
- Test: `tests/share-import.test.js`

**Interfaces:**
- Consumes: `WM.share.parseHash`, `WM.share.decode`, `WM.share.unwrapFile`.
- Produces: `WM.storage.importSharedSnapshot(snapshot, opts) -> { tabId, categoryIds } | null`, где `opts = { targetTabId: 'new' | '<id>', mode: 'author' | 'merge', mergeCategoryId?: string }`.

- [ ] **Step 1: Перехват при старте**

В `init()` сразу после `storage.load()`: если `WM.share.parseHash(location.hash)` не null - не показывать онбординг, сохранить token в памяти и сразу `history.replaceState({}, document.title, location.pathname)`, затем открыть предпросмотр. Для файла - то же через поле выбора файла в модалке шаринга.

- [ ] **Step 2: Пароль**

Если ссылка зашифрована, в предпросмотре сначала поле пароля, кнопки `Открыть` / `Отмена`, общая ошибка `Неверный пароль или повреждённая ссылка`. После успешной попытки снимок живёт в памяти модалки; ключ и пароль не сохраняются.

- [ ] **Step 3: Предпросмотр и диалог импорта**

- Заголовок: имя вкладки автора.
- Валютный бейдж: символ валюты автора. Если он не равен текущей валюте получателя - предупреждение `Суммы указаны в {cur} и будут скопированы как есть`.
- Список категорий и позиций только для чтения: название, цена, приоритет, отметка, заметка кратко.
- Куда: селект `Новая вкладка` плюс все существующие вкладки, по умолчанию `Новая вкладка`.
- Режим: `Как у автора` или `В существующую категорию`; во втором случае селект категории выбранной целевой вкладки.
- Кнопки `Импортировать` и `Отмена`.

- [ ] **Step 4: `importSharedSnapshot`**

```js
// storage.js
importSharedSnapshot: function (snapshot, opts) {
  // 1. целевая вкладка: новая (имя автора + суффикс при дубле) или существующая
  // 2. mode author: каждая категория автора -> новая категория (суффикс "(импорт)", затем "(импорт 2)")
  // 3. mode merge: все позиции -> mergeCategoryId (если её нет - создать)
  // 4. каждая позиция: новый id, price toNumber, link sanitizeUrl, images sanitizeImages (max 1),
  //    priority из r или medium, checked k === 1, checkedAt = checked ? nowIso() : '',
  //    archived false, bundleId null, createdAt/updatedAt nowIso()
  // 5. state.activeTabId = targetTab.id; persist(false, false)
}
```
Настройки, кредиты, доход, корзина не импортируются никогда. `null`, если снимок невалиден или целевая вкладка не найдена.

- [ ] **Step 5: Тесты импорта**

```js
// tests/share-import.test.js
const test = require('node:test');
const assert = require('node:assert');
const { bootWM } = require('./helpers/wm-env');

test('импорт создаёт новую вкладку и санитизирует поля', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [], items: [] }] });
  const snap = { v: 1, n: 'Main', cur: '₼', c: [{ n: 'C', i: [
    { t: 'X', p: '5', q: 'n', l: 'javascript:alert(1)', s: '', g: ['https://a/1.png', 'dbx://photos/x'], k: 1, r: 'critical' }
  ] }] };
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 'new', mode: 'author' });
  const tab = WM.storage.getState().tabs.find((t) => t.id === res.tabId);
  assert.strictEqual(tab.name, 'Main (импорт)');
  assert.strictEqual(tab.categories[0].items[0].link, '');
  assert.deepStrictEqual(tab.categories[0].items[0].images, ['https://a/1.png']);
  assert.strictEqual(tab.categories[0].items[0].priority, 'critical');
  assert.ok(tab.categories[0].items[0].checkedAt);
});

test('импорт в существующую категорию не трогает кредиты и настройки', () => {
  const WM = bootWM();
  WM.storage.replaceState({ tabs: [{ id: 't1', name: 'Main', categories: [{ id: 'c1', name: 'Mine' }], items: [] }] });
  const snap = { v: 1, n: 'X', cur: '₼', c: [{ n: 'C', i: [{ t: 'X', p: 1, q: '', l: '', s: '', g: [], k: 0, r: 'medium' }] }] };
  const res = WM.storage.importSharedSnapshot(snap, { targetTabId: 't1', mode: 'merge', mergeCategoryId: 'c1' });
  assert.strictEqual(res.tabId, 't1');
  assert.strictEqual(WM.storage.getState().tabs[0].categories.length, 1);
  assert.strictEqual(WM.storage.getState().tabs[0].categories[0].items.length, 1);
});
```

- [ ] **Step 6: Проверить**

- Приватное окно: ссылка открывает предпросмотр, импорт создаёт вкладку.
- Ссылка с паролем: без пароля - окно ввода, неверный - ошибка, верный - список.
- Подсунуть `#share=%%%`: приложение открывается, тост, фрагмент очищен.
- `javascript:` ссылка и `dbx:` фото не импортировались.
- 390px и 1440px.

### Task 4: Финальная проверка и документация

- [ ] **Step 1:** `node --test`, `node scripts/verify.mjs`, `node --check` изменённых JS.
- [ ] **Step 2:** `js/share.js` добавлен в `APP_SHELL`, `CACHE_NAME` поднят.
- [ ] **Step 3:** В `README.md` коротко: что шарится и что теряется (кредит, архив, дата покупки, фото Dropbox), что ссылка читается любым, у кого она есть.
- [ ] **Step 4:** Commit только с разрешения владельца.

## Self-Review

- Покрытие: кодек, крипто и лимиты - Task 1; создание ссылки и файл - Task 2; приём, пароль и импорт - Task 3; проверка и README - Task 4.
- Валюта, приоритет, одно фото, длина ссылки и распаковка зафиксированы в Review Focus.
- Зависимости от отложенного плана шифрования больше нет.

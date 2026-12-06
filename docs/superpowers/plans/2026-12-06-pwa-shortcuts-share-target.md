# План: PWA shortcuts и share target

Дата: 2026-12-06
Статус: готов к выполнению
Приоритет: 5

## Цель

Быстрые действия по долгому тапу на иконку приложения и приём ссылок из системного меню «Поделиться».

## Manifest

Добавить в `manifest.json`:

```json
"shortcuts": [
  {
    "name": "New item",
    "short_name": "New",
    "url": "./?action=new-item",
    "icons": [{ "src": "assets/icons/icon-192.png", "sizes": "192x192" }]
  },
  {
    "name": "Search",
    "short_name": "Search",
    "url": "./?action=search",
    "icons": [{ "src": "assets/icons/icon-192.png", "sizes": "192x192" }]
  }
],
"share_target": {
  "action": "./",
  "method": "GET",
  "params": { "title": "title", "text": "text", "url": "url" }
}
```

- Названия шорткатов английские, потому что `lang` манифеста `en` и локализовать манифест нельзя без отдельных файлов.
- Иконки - существующие PWA-иконки.

## Обработка запуска

В `js/app.js` добавить `handleLaunchActions()`, вызвать после `refreshUI()` в `init()`:

1. Разобрать `new URLSearchParams(location.search)`.
2. `action=new-item`: если активен режим «Все», выбрать последнюю обычную вкладку или первую; открыть `openItemModal(null, null)`.
3. `action=search`: открыть `openGlobalSearch()`.
4. Есть `url` или `text`: вытащить первый `http(s)` URL, открыть новую позицию, вставить ссылку в `#itemLinkInput`, при наличии `title` заполнить название. Ссылку прогнать через `WM.utils.sanitizeUrl`.
5. После обработки очистить query через `history.replaceState`.

## Ограничения

- Shortcuts и share target поддерживаются в основном в Chromium (Android, Windows). iOS Safari их не показывает. Fallback не нужен.
- `POST` и обработчик Service Worker не используем: передача файлов и фото вне рамок. Для ссылок достаточно `GET`.

## Проверка

- `manifest.json` валиден, приложение устанавливается.
- Открыть `./?action=new-item`, `./?action=search`, `./?action=new-item&url=https%3A%2F%2Fozon.ru%2F...` - всё срабатывает, URL очищается.
- На Android проверить меню «Поделиться», если есть устройство; иначе эмулировать query.
- `CACHE_NAME` в `sw.js` поднят.
- `node --check`, локали, 0 запрещённых тире.

## Критерии готовности

- Долгий тап по иконке даёт «New item» и «Search» на поддерживаемой платформе.
- Ссылка из другого приложения открывает форму с заполненной ссылкой.
- Проверки пройдены, изменения не закоммичены.

## Вне рамок

- Приём изображений и файлов через share target.
- Отдельные локализованные манифесты.
- Поддержка iOS Safari.

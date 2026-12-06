# План: согласование лицензии, текстов и дат

Дата: 2026-12-06
Статус: готов к выполнению

## Цель

Привести тексты проекта в соответствие с лицензией source-available: разрешить личную некоммерческую доработку, запретить публикацию изменённых версий, убрать обещания открытых форков и обновить юридические даты.

## Решения владельца

- Лицензия остаётся source-available, не MIT.
- Менять код для себя можно. Публиковать изменённые версии нельзя.
- Вклад в проект идёт через идеи, баг-репорты и pull request в оригинальный репозиторий.
- В текстах говорим «к автору» или «к оригинальному автору», без имени.
- Юридические даты обновляются на декабрь 2026.

## Глобальные ограничения

- Только обычный дефис, без mdash и en-dash.
- Строки интерфейса меняются сначала в `locales/{ru,en,az}.json`, затем зеркалятся в `privacy.html` и `terms.html`.
- Все три локали должны остаться с одинаковым набором ключей и плейсхолдеров.
- Не выполнять коммиты и пуши без отдельного разрешения.
- Не менять смысл лицензии сверх согласованного: коммерческое использование, хостинг как сервис, конкурирующие продукты остаются запрещены.

## Задача 1: LICENSE

Добавить в обе языковые части право на личную доработку и уточнить запреты.

Английская часть, после абзаца о разрешении:

```text
You may modify the software solely for your own personal, non-commercial use.
Publishing, distributing, or sharing modified versions is prohibited, except for
contributions submitted to the original repository.
```

Русская часть, зеркально:

```text
Вы можете изменять ПО исключительно для личного некоммерческого использования.
Публиковать, распространять или передавать изменённые версии запрещено, кроме
вкладов (contributions), отправленных в оригинальный репозиторий.
```

Поправить список запретов:

- оставить запрет на распространение изменённых версий;
- пункт про производные работы переформулировать как запрет на их распространение, а не создание: `Distribute derivative works based on the unique logic, architecture, or code of this software.`;
- пункт про конкурирующий продукт оставить;
- абзац о вкладах оставить: они переходят к автору, без имени.

Проверка: в лицензии нет имени «Михаил»/«Mikhail» в пункте о вкладах; право на личную доработку и запрет публикации читаются однозначно.

## Задача 2: локали

Файлы: `locales/ru.json`, `locales/en.json`, `locales/az.json`.

### about_story_2

- RU: `Большинство готовых приложений либо просят подписку, либо перегружены рекламой. Поэтому я собрал этот трекер в первую очередь для себя - без серверов, трекеров и подписок - и выложил его бесплатно на GitHub. Код можно читать и менять для себя; публиковать изменённые версии нельзя. Идеи, баг-репорты и pull request'ы в оригинальный репозиторий всегда приветствуются.`
- EN: `Most existing apps either lock features behind subscriptions or clutter the screen with ads. So I built this tracker for myself first - zero servers, zero tracking, zero ads - and published it for free on GitHub. You can read the code and modify it for yourself; publishing modified versions is not allowed. Ideas, bug reports, and pull requests to the original repository are always welcome.`
- AZ: `Mövcud tətbiqlərin çoxu ya abunəlik istəyir, ya da reklamla doludur. Buna görə bu aləti əvvəlcə özüm üçün - serversiz, izləməsiz və reklamsız - hazırladım və GitHub-da pulsuz yayımladım. Kodu oxuya və özünüz üçün dəyişdirə bilərsiniz; dəyişdirilmiş versiyaları yayımlamaq qadağandır. İdeyalar, baq hesabatları və orijinal repozitoriyaya pull request-lər həmişə xoşdur.`

### privacy_intro

- RU: `WM_CHECKLIST - это статическое веб-приложение (PWA) с доступным исходным кодом (source-available) без собственного сервера. Автор приложения не собирает, не хранит и не имеет доступа к вашим личным данным.`
- EN: `WM_CHECKLIST is a source-available static web application (PWA) with no backend server. The author does not collect, store, or have access to any of your personal data.`
- AZ: `WM_CHECKLIST öz serveri olmayan, mənbə kodu açıq (source-available) statik veb-tətbiqdir (PWA). Müəllif sizin şəxsi məlumatlarınızı toplamır, saxlamır və onlara çıxışı yoxdur.`

### terms_p1

- RU: `Приложение распространяется бесплатно с доступным исходным кодом на условиях «как есть», без каких-либо явных или подразумеваемых гарантий.`
- EN: `This application is provided free of charge with source available on an "AS IS" basis, without warranties of any kind.`
- AZ: `Tətbiq pulsuz və mənbə kodu açıq (source-available) olaraq «olduğu kimi» təqdim olunur, heç bir zəmanət verilmir.`

### terms_h4

- RU: `4. Доступный исходный код и добровольная поддержка`
- EN: `4. Source-available code and voluntary donations`
- AZ: `4. Mənbə kodu açıq və könüllü dəstək`

### terms_p4_after

- RU: `. Вы можете свободно пользоваться приложением и присылать идеи, баг-репорты или pull request'ы в оригинальный репозиторий. Любые пожертвования автору являются строго добровольными и не открывают платных ограничений.`
- EN: `. You are free to use the application and to submit ideas, bug reports, or pull requests to the original repository. Any donations to the author are completely voluntary and do not unlock paid features.`
- AZ: ` ünvanında açıqdır. Tətbiqdən sərbəst istifadə edə, həmçinin orijinal repozitoriyaya ideya, baq hesabatı və ya pull request göndərə bilərsiniz. Müəllifə edilən bütün dəstək ödənişləri tamamilə könüllüdür və heç bir ödənişli imkan açmır.`

### guide_dbx_s2 и sync_dbx_advanced_toggle

Убрать слово «форк» там, где речь о собственной копии:

- `guide_dbx_s2`: «Если вы разворачиваете собственную копию или хотите использовать свой ключ...» / `If you run your own copy or prefer your own key...` / AZ-эквивалент.
- `sync_dbx_advanced_toggle`: `Свой App Key (для разработчиков и собственных копий)` / `Custom App Key (for developers & self-hosted copies)` / AZ-эквивалент.

### legal_updated

- RU: `Последнее обновление: декабрь 2026`
- EN: `Last updated: December 2026`
- AZ: `Son yenilənmə: Dekabr 2026`

## Задача 3: индекс и статические страницы

- `index.html`: обновить статичный fallback `about_story_2` (строка 879) на новый EN-текст.
- `privacy.html`: синхронизировать 3 языковых блока с новыми `privacy_*` из локалей и обновить дату в каждом блоке.
- `terms.html`: синхронизировать 3 языковых блока с новыми `terms_*` из локалей и обновить дату в каждом блоке.

Проверка: тексты страниц совпадают с модалками, даты - декабрь 2026.

## Задача 4: README

- В разделе про Dropbox заменить «для форков» / «собственный форк» на «для собственных копий» / «собственную копию».
- Добавить короткий раздел «Лицензия и вклад»:
  - проект распространяется по лицензии source-available;
  - менять код можно для личного некоммерческого использования;
  - публиковать изменённые версии нельзя;
  - идеи, баг-репорты и pull request'ы приветствуются в оригинальном репозитории;
  - ссылка на `LICENSE`.

## Задача 5: проверка

1. `JSON.parse` всех локалей и `manifest.json`.
2. Одинаковые ключи и плейсхолдеры во всех трёх локалях.
3. Тексты `privacy.html` и `terms.html` совпадают с соответствующими ключами локалей.
4. `node --check` всех JS и `sw.js`.
5. Поиск запрещённых тире: 0.
6. Поиск остатков обещаний: `open-source`, `open source`, `делать форки`, `Fork it`, `fork yarada` - 0 вне `LICENSE`.
7. Все даты юридических текстов: декабрь 2026.

## Критерии готовности

- Ни один текст не обещает открытые форки или свободную модификацию с публикацией.
- Лицензия разрешает личную доработку и запрещает распространение изменённых версий.
- Даты обновлены везде.
- Проверки из задачи 5 пройдены.
- Изменения не закоммичены.

## Вне рамок

- Смена модели лицензирования.
- Юридическая экспертиза текста.
- Удаление Discussions или Issues.

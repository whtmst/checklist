# Обновление онбординг-тура - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Третий шаг тура рассказывает не только о кредитах, но и о подписках, доходе с нагрузкой и аналитике; тур остаётся из четырёх шагов.

**Architecture:** Меняются только значения `tour_s3_title` и `tour_s3_text` в трёх локалях. Разметка, JS и число шагов не меняются. Кэш поднимается, потому что локали входят в app shell.

**Tech Stack:** JSON-локали, `sw.js`, браузерная проверка.

**Spec:** обсуждение 2026-12-12: тур из четырёх шагов достаточен; обновить текст третьего шага, новых шагов не добавлять.

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Все изменения - в ru/en/az одновременно.
- Тур остаётся ровно из четырёх шагов: `tour_s1` ... `tour_s4`.
- Не упоминать шифрование синхронизации: оно отложено.
- Не добавлять новых контролов и не менять `js/app.js` в части логики тура.

## Review Focus

- **Длина текста.** На 390px третий шаг не должен переполнять карточку или обрезать кнопки.
- **Смысл.** Кредиты остаются в тексте: нельзя заменить их разговором только о подписках.
- **Точность.** Подписки - регулярные списания, не долг; доход и нагрузка живут в поповере «Финансы»; аналитика - там же.
- **Три языка.** Одинаковый смысл, без пустых значений и плейсхолдеров.
- **Кэш.** `CACHE_NAME` поднят, иначе пользователь увидит старый текст.

---

### Task 1: Новый текст третьего шага

**Files:**
- Modify: `locales/ru.json` (`tour_s3_title`, `tour_s3_text`)
- Modify: `locales/en.json` (`tour_s3_title`, `tour_s3_text`)
- Modify: `locales/az.json` (`tour_s3_title`, `tour_s3_text`)
- Modify: `sw.js` (`CACHE_NAME`)

- [ ] **Step 1: Заменить текст**

RU:
```json
"tour_s3_title": "Кредиты, подписки и бюджет",
"tour_s3_text": "Объединяй товары из любых вкладок в общие кредиты и рассрочки, следи за ежемесячной нагрузкой, переплатой и лимитом карты в окне «Кредиты». Подписки, доход и нагрузка - в поповере «Финансы», там же аналитика трат по категориям и вкладкам."
```

EN:
```json
"tour_s3_title": "Credits, subscriptions and budget",
"tour_s3_text": "Group items across any tabs into shared credits or installments, and track monthly load, overpayment and the card limit in the Credits panel. Subscriptions, income and its load live in Finance, together with spending analytics by category and tab."
```

AZ:
```json
"tour_s3_title": "Kreditlər, abunələr və büdcə",
"tour_s3_text": "Müxtəlif vərəqlərdəki məhsulları ümumi kreditlərdə birləşdir, aylıq ödənişi, artıq ödənişi və kart limitini «Kreditlər» bölməsində izlə. Abunələr, gəlir və gəlir yükü «Maliyyə» popoverindədir, orada həm də kateqoriya və vərəqlər üzrə xərc analitikası var."
```

- [ ] **Step 2: Поднять кэш**

В `sw.js`: `CACHE_NAME` увеличить на единицу от текущего значения.

- [ ] **Step 3: Проверить JSON и локали**

Run: `node scripts/verify.mjs`
Expected: `Locales OK`, ключей столько же, сколько было (тексты заменены, не добавлены).

- [ ] **Step 4: Проверить в браузере**

Свежий профиль (пустой `localStorage`), 390px и 1440px, RU / EN / AZ:
- тур открывается на первом шаге и содержит 4 шага;
- на третьем шаге новый текст целиком помещается, кнопки «Назад» / «Далее» не обрезаны;
- «Далее» доводит до четвёртого шага, «Пропустить» закрывает тур.

- [ ] **Step 5: Commit**

```bash
git add locales/ru.json locales/en.json locales/az.json sw.js
git commit -m "Update the onboarding tour step about finance"
```

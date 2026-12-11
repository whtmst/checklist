# Необязательная дата первого платежа по кредиту - план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** При оформлении кредита можно необязательно указать дату первого платежа, и график, остаток и срок считаются от неё, а не только от даты оформления.

**Architecture:** Новое необязательное поле `firstPaymentDate` в сущности кредита (`creditBundles[]`). Если оно пустое - работает текущая формула от `startDate`. Если задано - даты платежей строятся как `firstPaymentDate + k месяцев`, конец графика - последний платёж, остаток - по числу прошедших платежей. Схема версии не меняется: поле необязательное, старые данные санитизируются в пустую строку.

**Tech Stack:** vanilla JS, `node:test`.

**Spec:** обсуждение 2026-12-09 (платёж формируется первого числа, платить до 10-го, новый кредит может попасть в следующий месяц; нужна необязательная дата платежа).

## Global Constraints

- Только обычный дефис, без mdash и en-dash.
- Комментарии в коде - только на русском.
- Все новые строки интерфейса - в ru/en/az.
- Старые данные и старые формулы остаются рабочими.
- Никаких новых экранов: поле живёт в существующей модалке кредита.

## Review Focus

- **Платёж сегодня.** Платёж с датой «сегодня» ещё не считается прошедшим: остаток и процент не должны прыгнуть вперёд до конца дня.
- **Конец месяца.** Первый платёж 31 января + 1 месяц = 28/29 февраля. Использовать последний день месяца, как в текущем `calcCreditSchedule`.
- **Дата в будущем.** Если первый платёж ещё не наступил, прошедших месяцев 0, процент 0, остаток полный.
- **Редактирование кредита.** Смена даты первого платежа пересчитывает график сразу после сохранения.
- **Старые кредиты.** Без поля всё считается ровно как раньше, без миграции и без скачка процента.

---

### Task 1: Поле в данных и санитизация

**Files:**
- Modify: `js/storage.js` (`sanitizeBundle`, `saveCreditBundle`, дефолт нового bundle)
- Test: `tests/schedule.test.js`

**Interfaces:**
- Produces: `bundle.firstPaymentDate: 'YYYY-MM-DD' | ''`.

- [ ] **Step 1: Тест**

```js
test('firstPaymentDate сохраняется как дата и чистится от мусора', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const st = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], firstPaymentDate: '2027-02-01' }]
  });
  assert.strictEqual(st.creditBundles[0].firstPaymentDate, '2027-02-01');

  const bad = WM.storage.replaceState({
    tabs: [{ id: 't1', name: 'T', categories: [], items: [{ id: 'i1', title: 'X', price: 10 }] }],
    creditBundles: [{ id: 'b1', type: 'installment', itemIds: ['i1'], firstPaymentDate: 'javascript:x' }]
  });
  assert.strictEqual(bad.creditBundles[0].firstPaymentDate, '');
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/schedule.test.js`
Expected: FAIL, `undefined !== '2027-02-01'`.

- [ ] **Step 3: Добавить поле**

В `sanitizeBundle`: `firstPaymentDate: sanitizeDate(b.firstPaymentDate)`.
В новом bundle и в `saveCreditBundle`: `bundle.firstPaymentDate = sanitizeDate(payload.firstPaymentDate);`.

- [ ] **Step 4: Прогнать тест**

Run: `node --test tests/schedule.test.js`
Expected: PASS.

### Task 2: Расчёт графика от даты первого платежа

**Files:**
- Modify: `js/config.js` (`calcCreditSchedule`)
- Modify: `js/storage.js` (`calculateGlobalCredits`, вызовы `calcCreditSchedule`)
- Modify: `js/render.js` (`appendScheduleOrGraceBlock`)
- Test: `tests/schedule.test.js`

**Interfaces:**
- Changes: `calcCreditSchedule(startDateStr, months, monthlyPayment, totalAmount, firstPaymentDateStr)`.
- Consumes: `bundle.firstPaymentDate` из Task 1.

- [ ] **Step 1: Тесты**

```js
test('будущий первый платёж: 0 прошедших месяцев и полный остаток', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const future = new Date(); future.setMonth(future.getMonth() + 2);
  const d = future.toISOString().slice(0, 10);
  const s = WM.utils.calcCreditSchedule('2026-01-01', 12, 100, 1200, d);
  assert.strictEqual(s.elapsedMonths, 0);
  assert.strictEqual(s.remainingMonths, 12);
  assert.strictEqual(s.remainingAmount, 1200);
});

test('дата первого платежа в прошлом: прошедшие месяцы считаются от неё', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const past = new Date(); past.setMonth(past.getMonth() - 3);
  const d = past.toISOString().slice(0, 10);
  const s = WM.utils.calcCreditSchedule('2025-01-01', 12, 100, 1200, d);
  assert.ok(s.elapsedMonths >= 2 && s.elapsedMonths <= 4);
});

test('без firstPaymentDate график прежний', () => {
  const WM = require('./helpers/wm-env').bootWM();
  const a = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000);
  const b = WM.utils.calcCreditSchedule('2026-01-15', 10, 100, 1000, '');
  assert.deepStrictEqual(a, b);
});
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `node --test tests/schedule.test.js`

- [ ] **Step 3: Реализовать**

Правило внутри `calcCreditSchedule`:
- если `firstPaymentDateStr` валидная дата: `paymentStart = new Date(y, mo, d)`; последний платёж `end = paymentStart + (m - 1) месяцев`, с поправкой на конец месяца; `elapsed` = число дат платежей строго меньше сегодняшней даты (дата сегодня не считается прошедшей); остальное (`remaining`, `paidPct`, `remainingAmount`) - по существующей формуле;
- иначе - текущая ветка от `startDate` без изменений.

- [ ] **Step 4: Передать поле во всех вызовах**

В `calculateGlobalCredits`, `appendScheduleOrGraceBlock` и в подсказке модалки: `calcCreditSchedule(b.startDate, b.months, b.monthlyPayment, b.totalAmount, b.firstPaymentDate)`.

- [ ] **Step 5: Запустить все тесты**

Run: `node --test`
Expected: PASS.

### Task 3: Поле в модалке кредита и карточке

**Files:**
- Modify: `index.html` (в `bundleInstallmentRows`)
- Modify: `js/app.js` (`openBundleModal`, submit, подсказки)
- Modify: `js/render.js` (карточка кредита)
- Modify: `locales/*.json`

- [ ] **Step 1: Разметка**

Под блоком «Начало / срок»:

```html
<div class="form-row-2">
  <div class="form-group">
    <label class="form-label" for="bundleFirstPaymentInput" data-i18n="bundle_label_first_payment">First payment date (optional)</label>
    <input type="date" class="input input-mono" id="bundleFirstPaymentInput">
  </div>
  <div class="form-group">
    <span class="form-hint" data-i18n="bundle_first_payment_hint">If empty, the schedule starts from the issue date.</span>
  </div>
</div>
```

- [ ] **Step 2: Заполнение и сохранение**

`openBundleModal`: `bundleFirstPaymentInput.value = bundle && bundle.firstPaymentDate ? bundle.firstPaymentDate : ''`.
Submit: передать `firstPaymentDate` в `saveCreditBundle`.
Подсказка `buildScheduleHint` получает пятый аргумент.

- [ ] **Step 3: Показать следующий платёж в карточке**

Если `firstPaymentDate` задана и кредит активен, рядом с терминами вывести строку `Следующий платёж: {дата}`. Дата вычисляется как ближайшая дата платежа не раньше сегодня.

- [ ] **Step 4: Локали**

Ключи `bundle_label_first_payment`, `bundle_first_payment_hint`, `credit_next_payment` - во все три языка.

- [ ] **Step 5: Проверить**

Run: `node --check js/app.js; node --check js/render.js; node --check js/storage.js; node --check js/config.js`
Браузер: создать кредит без даты -> график как раньше; с датой через 2 месяца -> остаток полный, процент 0; с датой в прошлом -> процент больше 0; сохранить, перезагрузить, проверить, что поле на месте.

- [ ] **Step 6: Commit только с разрешения владельца**

## Self-Review

- Покрытие: данные - Task 1; расчёт - Task 2; интерфейс - Task 3.
- Крайние случаи (сегодня, конец месяца, будущая дата, старые данные) в Review Focus и частично в тестах.
- Обратная совместимость проверяется тестом «без firstPaymentDate график прежний».

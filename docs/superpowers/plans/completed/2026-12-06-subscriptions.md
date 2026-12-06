# План: подписки и «Финансы»

Дата: 2026-12-06
Статус: готов к выполнению
Приоритет: 4

## Цель

Учёт регулярных подписок и объединённая навигация «Финансы» вместо «Кредиты»: поповер с двумя суммами и переходом в нужное окно.

## Данные

`state.subscriptions[]`:

```js
{
  id: 'sub_...',
  name: 'Yandex Music',
  amount: 199,
  period: 'month' | 'year' | 'week',
  nextDate: 'YYYY-MM-DD',
  active: true,
  note: '',
  updatedAt: 'ISO'
}
```

- Массив верхнего уровня, а не `prefs`, чтобы слияние шло по сущностям через `mergeEntityArrays`, как у `creditBundles`.
- `sanitizeSubscription` и добавление в `sanitizeState`.
- `mergeStates`: шаг слияния подписок рядом с кредитами.
- В `js/config.js`: `SUBSCRIPTION_PERIODS` и `SUBSCRIPTION_PRESETS` (только названия сервисов).

## Месячный эквивалент

- месяц: `amount`;
- год: `amount / 12`;
- неделя: `amount * 52 / 12`.

Считаются только активные. Итоги: сумма в месяц, сумма в год, количество, ближайшая дата.

## Методы storage

`getSubscriptions`, `addSubscription`, `updateSubscription`, `deleteSubscription` (после плана корзины - в корзину), `toggleSubscriptionActive`, `calculateSubscriptionTotals`.

## UI

1. Верхняя кнопка «Кредиты» становится «Финансы» (`nav_finance`). Пилюля `#topbarCreditsPill` убирается из шапки, суммы показываются в поповере.
2. Поповер `#financePopover` под кнопкой:
   - Кредиты: X ₼/мес, кнопка «Открыть».
   - Подписки: Y ₼/мес, кнопка «Открыть».
   - Всего: Z ₼/мес.
   - Закрытие по клику вне и Escape.
3. Окно подписок `#subscriptionsModal`:
   - KPI: в месяц, в год, активных.
   - Фильтр: активные / все.
   - Карточки: название, сумма за период, эквивалент в месяц, следующая дата, бейдж «просрочено», кнопки редактировать и удалить.
   - Кнопка добавить.
4. Форма `#subscriptionModal`: название (select пресета + «Своё»), сумма, период, следующая дата, активна, заметка.
5. Настройки -> Общие: блок «Подписки» перед корзиной. Список с edit / hide / delete и добавлением, в стиле магазинов.
6. Никаких банковских интеграций и пушей.

## Локали

`nav_finance`, `finance_title`, `finance_credits`, `finance_subscriptions`, `finance_total`, `finance_open`, `subs_title`, `subs_monthly`, `subs_yearly`, `subs_active_count`, `subs_filter_active`, `subs_filter_all`, `subs_empty`, `subs_period_month`, `subs_period_year`, `subs_period_week`, `subs_per_month`, `subs_next_date`, `subs_overdue`, `subs_preset_label`, `subs_custom_name`, `subs_add`, `subs_edit`, `subs_delete`, `confirm_delete_sub`, `toast_sub_saved`, `toast_sub_deleted`.

## Проверка

- Переключение между поповером и обоими окнами.
- Создание, правка, скрытие, удаление подписки; суммы в месяц и год пересчитываются.
- Неактивная подписка не входит в итог.
- Дата в прошлом показывает «просрочено».
- Синхронизация между устройствами: подписка не теряется.
- На 360px кнопка «Финансы» и поповер не ломают шапку.
- Локали: паритет ключей, `node --check`, 0 запрещённых тире.

## Критерии готовности

- Одна кнопка «Финансы» ведёт к кредитам и подпискам.
- Подписки учитываются отдельно от кредитов.
- Проверки пройдены, изменения не закоммичены.

## Вне рамок

- Автоматическое списание с банком.
- Уведомления и пуши.
- Курсы валют.

/* ==========================================================================
   WM_CHECKLIST - КОНФИГУРАЦИЯ, СПРАВОЧНИКИ И УТИЛИТЫ РАСЧЁТА
   ========================================================================== */
(function (global) {
  'use strict';

  var WM = (global.WMChecklist = global.WMChecklist || {});

  WM.CONFIG = {
    STORAGE_KEY: 'wm_checklist_state_v1',
    SETTINGS_KEY: 'wm_checklist_settings_v1',
    THEME_KEY: 'wm_checklist_theme_v1',
    /* Хранилище: размер мегабайта и консервативный лимит localStorage */
    MB_BYTES: 1024 * 1024,
    LOCAL_STORAGE_QUOTA_BYTES: 5 * 1024 * 1024,
    GIST_FILENAME: 'wm-checklist-data.json',
    GIST_DESCRIPTION: 'WM_CHECKLIST - personal checklist (auto-sync)',
    GITLAB_SNIPPET_TITLE: 'WM_CHECKLIST Data',
    DROPBOX_APP_KEY: '5vk7g16mrabeyu7',
    DROPBOX_DATA_PATH: '/wm-checklist-data.json',
    DROPBOX_PHOTOS_DIR: '/photos',
    PHOTO_MAX_SIDE: 1280,
    PHOTO_MAX_INPUT_BYTES: 20 * 1024 * 1024,
    PHOTO_WEBP_QUALITY: 0.82,
    MAX_PHOTOS: 3,
    CURRENCY: '₼',
    ALL_TAB_ID: '__all__',
    CURRENCY_PRESETS: [
      { symbol: '₼', labelKey: 'cur_AZN' },
      { symbol: '$', labelKey: 'cur_USD' },
      { symbol: '€', labelKey: 'cur_EUR' },
      { symbol: '₽', labelKey: 'cur_RUB' },
      { symbol: '₺', labelKey: 'cur_TRY' },
      { symbol: '₸', labelKey: 'cur_KZT' },
      { symbol: '₴', labelKey: 'cur_UAH' },
      { symbol: '₾', labelKey: 'cur_GEL' }
    ],
    AUTO_SYNC_DELAY_MS: 1500,
    AUTO_PULL_INTERVAL_MS: 60000,
    AUTO_PULL_MIN_GAP_MS: 10000,

    /* Лимиты share-ссылки: заметка, комфортная длина и жёсткий предел */
    SHARE_NOTE_LIMIT: 500,
    SHARE_SOFT_LIMIT: 1900,
    SHARE_HARD_LIMIT: 8000,

    PRIORITIES: [
      { id: 'critical', label: 'Critical', rank: 1 },
      { id: 'very_important', label: 'Very important', rank: 2 },
      { id: 'medium', label: 'Medium', rank: 3 },
      { id: 'desirable', label: 'Desirable', rank: 4 },
      { id: 'optional', label: 'Optional', rank: 5 }
    ],

    STORES: [
      'Local market',
      'Birmarket',
      'Temu',
      'Ozon'
    ],

    CUSTOM_STORE_VALUE: '__custom__',

    CREDIT_TYPES: [
      { id: 'installment', label: 'Installment', badge: 'Installment' },
      { id: 'ninja', label: 'Ninja', badge: 'Ninja' },
      { id: 'grace', label: 'Grace period', badge: 'Grace' },
      { id: 'custom', label: 'Custom', badge: 'Credit' }
    ],

    NINJA_TERMS: [3, 6, 12, 18, 22],
    DEFAULT_NINJA_RATES: { 3: 6, 6: 10, 12: 17, 18: 24, 22: 28 },

    /* Периоды списания подписок: месяц и год */
    SUBSCRIPTION_PERIODS: [
      { id: 'month', labelKey: 'subs_period_month' },
      { id: 'year', labelKey: 'subs_period_year' }
    ],

    /* Пресеты названий сервисов для формы подписки (только названия, без цен) */
    SUBSCRIPTION_PRESETS: [
      'Яндекс Музыка',
      'Яндекс Плюс',
      'Spotify',
      'Netflix',
      'YouTube Premium',
      'Telegram Premium',
      'ChatGPT Plus',
      'Claude Pro',
      'Google AI Pro',
      'SuperGrok',
      'OpenCode Go',
      'Dropbox',
      'iCloud+',
      'Notion'
    ],

    REPO_URL: 'https://github.com/whtmst/checklist',
    DISCUSSIONS_URL: 'https://github.com/whtmst/checklist/discussions',
    ISSUES_URL: 'https://github.com/whtmst/checklist/issues',

    /* Реальные ссылки поддержки из .github/FUNDING.yml и DONATE.md */
    DONATE_LINKS: [
      // { id: 'patreon', label: 'Patreon', url: 'https://patreon.com/whtmst' },
      { id: 'dalink', label: 'DaLink', url: 'https://dalink.to/whtmst' },
      { id: 'donationalerts', label: 'DonationAlerts', url: 'https://www.donationalerts.com/r/whtmst' },
      { id: 'card', labelKey: 'donate_card_label', label: 'Direct card transfer (Leobank AZN)', url: 'https://github.com/whtmst/checklist/blob/main/DONATE.md' }
    ]
  };

  /* Пресеты отображения чисел, дат и времени. auto - следовать языку интерфейса */
  var FORMAT_KEY = 'wm_checklist_formats_v1';
  var FORMAT_DEFAULTS = { number: 'auto', date: 'auto', time: 'auto', currencyPosition: 'auto' };
  var LOCALE_FORMAT_DEFAULTS = {
    ru: { number: 'space_comma', date: 'dmy_dot', time: '24h', currencyPosition: 'after' },
    en: { number: 'comma_dot', date: 'mdy_slash', time: '12h', currencyPosition: 'before' },
    az: { number: 'dot_comma', date: 'dmy_dot', time: '24h', currencyPosition: 'after' }
  };

  /* Язык интерфейса, ограниченный поддерживаемыми локалями */
  function getActiveLocale() {
    var lang = (WM.i18n && WM.i18n.getLang) ? WM.i18n.getLang() : 'en';
    return LOCALE_FORMAT_DEFAULTS[lang] ? lang : 'en';
  }

  /* Пресеты языка по умолчанию - для сравнения в настройках формата */
  function getLocaleFormatDefaults(lang) {
    var base = LOCALE_FORMAT_DEFAULTS[lang] || LOCALE_FORMAT_DEFAULTS.en;
    return { number: base.number, date: base.date, time: base.time, currencyPosition: base.currencyPosition };
  }

  /* Допустимые значения каждого пресета: всё остальное игнорируется */
  var FORMAT_VALUES = {
    number: ['auto', 'space_comma', 'comma_dot', 'dot_comma'],
    date: ['auto', 'dmy_dot', 'mdy_slash', 'ymd_dash'],
    time: ['auto', '24h', '12h'],
    currencyPosition: ['auto', 'before', 'after']
  };
  var formatPrefsCache = null;

  /* Настройки формата с устройства: недостающие поля берутся из auto */
  function readFormatPrefs() {
    if (formatPrefsCache) {
      return {
        number: formatPrefsCache.number,
        date: formatPrefsCache.date,
        time: formatPrefsCache.time,
        currencyPosition: formatPrefsCache.currencyPosition
      };
    }
    var out = { number: FORMAT_DEFAULTS.number, date: FORMAT_DEFAULTS.date, time: FORMAT_DEFAULTS.time, currencyPosition: FORMAT_DEFAULTS.currencyPosition };
    try {
      var raw = JSON.parse(localStorage.getItem(FORMAT_KEY) || '{}');
      Object.keys(out).forEach(function (k) {
        if (FORMAT_VALUES[k].indexOf(raw[k]) !== -1) out[k] = raw[k];
      });
    } catch (e) {}
    formatPrefsCache = out;
    return {
      number: out.number,
      date: out.date,
      time: out.time,
      currencyPosition: out.currencyPosition
    };
  }

  /* Сохраняет только известные ключи с допустимыми значениями и возвращает новое состояние */
  function setFormatPrefs(partial) {
    var prefs = readFormatPrefs();
    if (partial && typeof partial === 'object') {
      Object.keys(FORMAT_DEFAULTS).forEach(function (k) {
        if (typeof partial[k] === 'string' && FORMAT_VALUES[k].indexOf(partial[k]) !== -1) {
          prefs[k] = partial[k];
        }
      });
    }
    formatPrefsCache = prefs;
    try { localStorage.setItem(FORMAT_KEY, JSON.stringify(prefs)); } catch (e) {}
    return {
      number: prefs.number,
      date: prefs.date,
      time: prefs.time,
      currencyPosition: prefs.currencyPosition
    };
  }

  /* Итоговый пресет: переопределение с устройства важнее языка */
  function resolveFormat(kind) {
    var prefs = readFormatPrefs();
    var base = LOCALE_FORMAT_DEFAULTS[getActiveLocale()];
    return prefs[kind] === 'auto' ? base[kind] : prefs[kind];
  }

  /* Разделители чисел по активному пресету: одни для денег и для процентов */
  function getNumberSeparators() {
    var preset = resolveFormat('number');
    if (preset === 'comma_dot') return { group: ',', decimal: '.' };
    if (preset === 'dot_comma') return { group: '.', decimal: ',' };
    return { group: ' ', decimal: ',' };
  }

  /* Дата через k месяцев от base: день подрезается по последнему дню месяца */
  function addMonthsClamped(base, k) {
    var target = new Date(base.getFullYear(), base.getMonth() + k, 1);
    var lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return new Date(target.getFullYear(), target.getMonth(), Math.min(base.getDate(), lastDay));
  }

  /* Разбор YYYY-MM-DD на части: null для невалидной строки */
  function parseIsoDateParts(dateStr) {
    var parts = String(dateStr || '').split('-');
    if (parts.length !== 3) return null;
    var y = parseInt(parts[0], 10);
    var mo = parseInt(parts[1], 10) - 1;
    var d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(mo) || isNaN(d)) return null;
    return { y: y, mo: mo, d: d };
  }

  WM.utils = {
    FORMAT_KEY: FORMAT_KEY,
    getFormatPrefs: readFormatPrefs,
    setFormatPrefs: setFormatPrefs,
    getActiveLocale: getActiveLocale,
    getLocaleFormatDefaults: getLocaleFormatDefaults,
    getNumberSeparators: getNumberSeparators,

    /* Диапазон периода аналитики по локальному времени; all - без границ */
    analyticsRange: function (period, nowDate) {
      if (period === 'all') return { fromMs: 0, toMs: 0 };
      var now = nowDate instanceof Date ? nowDate : new Date();
      var offset = period === 'prev' ? -1 : 0;
      return {
        fromMs: new Date(now.getFullYear(), now.getMonth() + offset, 1).getTime(),
        toMs: new Date(now.getFullYear(), now.getMonth() + offset + 1, 0, 23, 59, 59, 999).getTime()
      };
    },

    /* Длины сегментов доната: доли от суммы, сумма длин равна окружности */
    donutLengths: function (values, circumference) {
      var c = Number(circumference) || 0;
      var list = Array.isArray(values) ? values : [];
      var total = list.reduce(function (s, v) { return s + (Number(v) || 0); }, 0);
      var used = 0;
      return list.map(function (v) {
        var raw = total > 0 ? c * (Number(v) || 0) / total : 0;
        var len = Math.max(0, Math.min(raw, c - used));
        used += len;
        return len;
      });
    },

    /* Защита от XSS: разрешаем только безопасные http:// и https:// ссылки */
    sanitizeUrl: function (rawUrl) {
      var s = String(rawUrl || '').trim();
      if (!s) return '';
      if (/^https?:\/\//i.test(s)) return s;
      return '';
    },

    /* Разрешаем безопасные внешние URL и внутренние ссылки на фото в Dropbox (dbx://photos/...) */
    sanitizeImageUrl: function (rawUrl) {
      var s = String(rawUrl || '').trim();
      if (!s) return '';
      if (/^https?:\/\//i.test(s)) return s;
      if (s.indexOf('..') === -1 && /^dbx:\/\/photos\/[a-zA-Z0-9._\/-]+$/.test(s)) return s;
      return '';
    },

    uid: function (prefix) {
      return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
    },

    toNumber: function (val) {
      var n = parseFloat(val);
      return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
    },

    /* Месячный эквивалент подписки: месяц как есть, год / 12, неделя * 52 / 12 */
    calcSubscriptionMonthly: function (amount, period) {
      var n = Number(amount) || 0;
      if (period === 'year') return n / 12;
      if (period === 'week') return n * 52 / 12;
      return n;
    },

    /* Итог за месяц по финансам: кредиты плюс подписки, одна цифра для карточки и поповера */
    monthlyFinanceTotal: function (creditsMonthly, subsMonthly) {
      return Math.round((WM.utils.toNumber(creditsMonthly) + WM.utils.toNumber(subsMonthly)) * 100) / 100;
    },

    /* Уровень длины share-ссылки: до мягкого предела - ок, до жёсткого - предупреждение, дальше - блок */
    shareLengthLevel: function (length) {
      var n = Number(length) || 0;
      if (n > WM.CONFIG.SHARE_HARD_LIMIT) return 'blocked';
      if (n > WM.CONFIG.SHARE_SOFT_LIMIT) return 'over';
      return 'ok';
    },

    /* Уровень заполнения хранилища для предупреждений */
    storagePressure: function (used, quota) {
      var u = Number(used) || 0;
      var q = Number(quota) || 0;
      if (q <= 0) return 'ok';
      var ratio = u / q;
      if (ratio >= 0.9) return 'danger';
      if (ratio >= 0.7) return 'warn';
      return 'ok';
    },

    /* Реальный размер localStorage в байтах: ключи и значения считаем как UTF-16 */
    storageBytes: function (storage) {
      if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') return 0;
      var total = 0;
      for (var i = 0; i < storage.length; i++) {
        var k = storage.key(i);
        if (k === null) continue;
        var v = storage.getItem(k) || '';
        total += (String(k).length + String(v).length) * 2;
      }
      return total;
    },

    /* Квота для порогов: estimate() отдаёт квоту всего origin, она намного больше localStorage */
    storageQuotaBytes: function (reported) {
      var cap = WM.CONFIG.LOCAL_STORAGE_QUOTA_BYTES;
      var q = Number(reported) || 0;
      return q > 0 ? Math.min(q, cap) : cap;
    },

    /* Целые мегабайты для текста предупреждения */
    megabytes: function (bytes) {
      var n = Number(bytes) || 0;
      return Math.max(0, Math.round(n / WM.CONFIG.MB_BYTES)).toString();
    },

    /* Показывать ли предупреждение: ok молчит, тот же уровень - только по force */
    shouldWarnStorage: function (level, lastLevel, force) {
      if (level === 'ok') return false;
      return !!force || level !== lastLevel;
    },

    getCurrency: function () {
      if (WM.storage && typeof WM.storage.getCurrency === 'function') {
        return WM.storage.getCurrency() || WM.CONFIG.CURRENCY;
      }
      return WM.CONFIG.CURRENCY;
    },

    /* Сумма по пресету чисел выбранного языка, символ валюты до или после.
       currencyOverride - необязательный символ, например валюта автора общего списка */
    formatMoney: function (amount, currencyOverride) {
      var rounded = Math.round((Number(amount) || 0) * 100) / 100;
      var sign = rounded < 0 ? '-' : '';
      var parts = Math.abs(rounded).toFixed(2).split('.');
      var separators = getNumberSeparators();
      parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, separators.group);
      var body = parts[0] + separators.decimal + parts[1];
      var currency = (currencyOverride === undefined || currencyOverride === null)
        ? WM.utils.getCurrency()
        : String(currencyOverride).trim();
      if (!currency) return sign + body;
      if (resolveFormat('currencyPosition') === 'after') return sign + body + ' ' + currency;
      // Микроотступ (тонкий пробел), чтобы префиксный символ не прилипал к числу
      return sign + currency + '\u2009' + body;
    },

    getPriority: function (id) {
      var list = WM.CONFIG.PRIORITIES;
      var found = list[2];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { found = list[i]; break; }
      }
      var label = (WM.i18n && WM.i18n.t) ? WM.i18n.t('prio_' + found.id) : found.label;
      return { id: found.id, label: label, rank: found.rank };
    },

    getCreditTypeLabel: function (type, customType, shortBadge) {
      if (type === 'custom' && customType && String(customType).trim()) {
        return String(customType).trim();
      }
      var tr = (WM.i18n && WM.i18n.t) ? WM.i18n.t : null;
      if (tr) {
        if (type === 'installment') return tr('credit_type_installment');
        if (type === 'ninja') return tr('credit_type_ninja');
        if (type === 'grace') return tr(shortBadge ? 'credit_type_grace_short' : 'credit_type_grace');
        if (type === 'custom') return tr(shortBadge ? 'credit_type_custom_badge' : 'credit_type_custom');
        return tr('credit_type_installment');
      }
      var list = WM.CONFIG.CREDIT_TYPES;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === type) return shortBadge ? list[i].badge : list[i].label;
      }
      return 'Installment';
    },

    /* Время из ISO-строки: локальные часы и минуты, 24h или 12h с AM/PM */
    formatTime: function (isoString) {
      if (!isoString) return '';
      var d = new Date(isoString);
      if (isNaN(d.getTime())) return '';
      var hours = d.getHours();
      var minutes = d.getMinutes();
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      if (resolveFormat('time') === '12h') {
        var h12 = hours % 12;
        if (h12 === 0) h12 = 12;
        return h12 + ':' + pad(minutes) + ' ' + (hours >= 12 ? 'PM' : 'AM');
      }
      return pad(hours) + ':' + pad(minutes);
    },

    /* Дата YYYY-MM-DD разбирается по частям, без new Date() для вывода */
    formatDate: function (dateStr) {
      if (!dateStr) return '';
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr));
      if (!m) return '';
      var y = parseInt(m[1], 10);
      var mo = parseInt(m[2], 10);
      var d = parseInt(m[3], 10);
      // Проверяем существование даты (31.02 и т.п.), не меняя исходные части
      var probe = new Date(y, mo - 1, d);
      if (probe.getFullYear() !== y || probe.getMonth() !== mo - 1 || probe.getDate() !== d) return '';
      var preset = resolveFormat('date');
      if (preset === 'mdy_slash') return m[2] + '/' + m[3] + '/' + m[1];
      if (preset === 'ymd_dash') return m[1] + '-' + m[2] + '-' + m[3];
      return m[3] + '.' + m[2] + '.' + m[1];
    },

    /* Старое имя, остаётся алиасом до конца миграции вызовов */
    formatDateRu: function (dateStr) {
      return WM.utils.formatDate(dateStr);
    },

    /* График обычного кредита / рассрочки / Ninja */
    calcCreditSchedule: function (startDateStr, months, monthlyPayment, totalAmount, firstPaymentDateStr) {
      var m = parseInt(months, 10) || 0;
      if (m <= 0) return null;

      // Первый платёж задан: график и прошедшие месяцы считаются от него
      var fp = parseIsoDateParts(firstPaymentDateStr);
      var firstPayment = fp ? new Date(fp.y, fp.mo, fp.d) : null;

      // Дата оформления не обязательна, если известна дата первого платежа
      if (!startDateStr) {
        if (!firstPayment) return null;
        startDateStr = firstPaymentDateStr;
      }

      var sp = parseIsoDateParts(startDateStr);
      if (!sp) return null;

      var y = sp.y;
      var mo = sp.mo;
      var d = sp.d;

      var start = new Date(y, mo, d);

      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      var end;
      var elapsed;
      if (firstPayment) {
        end = addMonthsClamped(firstPayment, m - 1);
        // Платёж сегодня ещё не считается прошедшим
        elapsed = 0;
        for (var k = 0; k < m; k++) {
          if (addMonthsClamped(firstPayment, k) < today) elapsed++;
        }
      } else {
        end = new Date(y, mo + m, d);
        if (end.getDate() !== d) {
          end = new Date(y, mo + m + 1, 0);
        }

        elapsed = (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth());
        if (today.getDate() < start.getDate()) {
          elapsed -= 1;
        }
        if (elapsed < 0) elapsed = 0;
        if (elapsed > m) elapsed = m;
      }

      var remaining = m - elapsed;
      var paidPct = Math.round((elapsed / m) * 100);
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      var endStr = end.getFullYear() + '-' + pad(end.getMonth() + 1) + '-' + pad(end.getDate());
      var totNum = WM.utils.toNumber(totalAmount);
      var remainingAmount = remaining === 0
        ? 0
        : (totNum > 0
            ? WM.utils.toNumber(Math.max(0, totNum - elapsed * WM.utils.toNumber(monthlyPayment)))
            : WM.utils.toNumber(remaining * WM.utils.toNumber(monthlyPayment)));

      return {
        startDate: startDateStr,
        endDate: endStr,
        startFormatted: WM.utils.formatDate(startDateStr),
        endFormatted: WM.utils.formatDate(endStr),
        totalMonths: m,
        elapsedMonths: elapsed,
        remainingMonths: remaining,
        remainingAmount: remainingAmount,
        paidPct: paidPct,
        isFinished: remaining === 0
      };
    },

    /* Ближайшая дата платежа не раньше сегодня; '' если график закончился */
    nextCreditPaymentDate: function (firstPaymentDateStr, months) {
      var m = parseInt(months, 10) || 0;
      if (!firstPaymentDateStr || m <= 0) return '';
      var fp = parseIsoDateParts(firstPaymentDateStr);
      if (!fp) return '';
      var first = new Date(fp.y, fp.mo, fp.d);
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      for (var k = 0; k < m; k++) {
        var dt = addMonthsClamped(first, k);
        if (dt >= today) {
          return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
        }
      }
      return '';
    },

    /* Статус льготного периода (сколько дней до даты возврата) */
    calcGraceStatus: function (dueDateStr) {
      if (!dueDateStr) return null;
      var parts = String(dueDateStr).split('-');
      if (parts.length !== 3) return null;

      var y = parseInt(parts[0], 10);
      var mo = parseInt(parts[1], 10) - 1;
      var d = parseInt(parts[2], 10);
      if (isNaN(y) || isNaN(mo) || isNaN(d)) return null;

      var due = new Date(y, mo, d);
      var now = new Date();
      var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      var diffDays = Math.round((due.getTime() - today.getTime()) / 86400000);

      var statusText = '';
      var tr = (WM.i18n && WM.i18n.t) ? WM.i18n.t : null;
      if (diffDays > 0) statusText = tr ? tr('grace_days_left', { d: diffDays }) : (diffDays + ' d left');
      else if (diffDays === 0) statusText = tr ? tr('grace_today') : 'due today!';
      else statusText = tr ? tr('grace_overdue', { d: Math.abs(diffDays) }) : ('overdue by ' + Math.abs(diffDays) + ' d');

      return {
        dueDate: dueDateStr,
        dueFormatted: WM.utils.formatDate(dueDateStr),
        daysLeft: diffDays,
        isOverdue: diffDays < 0,
        isUrgent: diffDays >= 0 && diffDays <= 7,
        statusText: statusText
      };
    },

    /* Клавиши, которыми браузер активирует кнопку */
    isActivationKey: function (key) {
      return key === 'Enter' || key === ' ' || key === 'Spacebar';
    }
  };
})(window);

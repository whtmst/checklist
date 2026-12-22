/* ==========================================================================
   WM_CHECKLIST - ХРАНИЛИЩЕ, ЕДИНЫЙ РЕЕСТР КРЕДИТОВ И ОФЛАЙН-АВТОСЛИЯНИЕ (v4)
   ========================================================================== */
(function (global) {
  'use strict';

  var WM = (global.WMChecklist = global.WMChecklist || {});
  var TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 дней
  var TRASH_RETENTION_DAYS = [7, 14, 30, 90, 180, 365];
  var TRASH_RETENTION_DEFAULT = 30;
  var BACKUP_REMINDER_DAYS = [0, 7, 14, 30];
  var BACKUP_REMINDER_DEFAULT = 14;
  /* Ключи локалей для вариантов напоминания; неизвестное значение получает gen_backup_every */
  var BACKUP_REMINDER_LABEL_KEYS = { 0: 'gen_backup_off', 7: 'gen_backup_7', 14: 'gen_backup_14', 30: 'gen_backup_30' };
  var DAY_MS = 24 * 60 * 60 * 1000;
  var TRASH_PURGED_TTL_MS = Math.max.apply(null, TRASH_RETENTION_DAYS) * DAY_MS + TOMBSTONE_TTL_MS;
  /* Маркер: «Очистить всё» ещё не отправлено в облако, push не должен сливать удалённое обратно */
  var CLEAR_PENDING_KEY = 'wm_checklist_clear_pending_v1';

  function nowIso() {
    return new Date().toISOString();
  }

  function parseTs(iso) {
    var t = Date.parse(iso || '');
    return isFinite(t) ? t : 0;
  }

  function normalizeName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function createDefaultStores() {
    return WM.CONFIG.STORES.map(function (name) {
      return { id: WM.utils.uid('st'), name: name, hidden: false, builtin: true };
    });
  }

  function createDefaultNinjaRates() {
    var src = WM.CONFIG.DEFAULT_NINJA_RATES;
    var out = {};
    WM.CONFIG.NINJA_TERMS.forEach(function (m) {
      out[m] = src[m];
    });
    return out;
  }

  function sanitizeNinjaRates(raw) {
    var def = createDefaultNinjaRates();
    var r = (raw && typeof raw === 'object') ? raw : {};
    var out = {};
    WM.CONFIG.NINJA_TERMS.forEach(function (m) {
      var val = parseFloat(r[m]);
      out[m] = (isFinite(val) && val >= 0 && val <= 500) ? (Math.round(val * 100) / 100) : def[m];
    });
    return out;
  }

  function createDefaultPrefs() {
    return {
      currency: WM.CONFIG.CURRENCY || '₼',
      backupReminderDays: BACKUP_REMINDER_DEFAULT,
      stores: createDefaultStores(),
      hiddenCreditTypes: [],
      customCreditTypes: [],
      ninjaRates: createDefaultNinjaRates(),
      trashRetentionDays: TRASH_RETENTION_DEFAULT
    };
  }

  function sanitizePrefs(rawPrefs, tabs, bundles) {
    var def = createDefaultPrefs();
    var p = (rawPrefs && typeof rawPrefs === 'object') ? rawPrefs : {};
    var currency = String(p.currency || '').trim().slice(0, 5) || def.currency;

    var stores = [];
    var seenStoreIds = {};
    var seenStoreNames = {};

    if (Array.isArray(p.stores) && p.stores.length > 0) {
      p.stores.forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        var name = String(s.name || '').trim();
        var key = normalizeName(name);
        if (!name || !key || seenStoreNames[key]) return;
        var id = String(s.id || WM.utils.uid('st'));
        if (seenStoreIds[id]) id = WM.utils.uid('st');
        seenStoreIds[id] = true;
        seenStoreNames[key] = true;
        stores.push({
          id: id,
          name: name,
          hidden: !!s.hidden,
          builtin: !!s.builtin
        });
      });
    }

    // Если своих магазинов нет или все записи невалидны - берём встроенные
    if (stores.length === 0) {
      stores = createDefaultStores();
      stores.forEach(function (s) {
        seenStoreIds[s.id] = true;
        seenStoreNames[normalizeName(s.name)] = true;
      });
    }

    // Автоматически подхватываем пользовательские магазины из уже существующих карточек
    if (Array.isArray(tabs)) {
      tabs.forEach(function (t) {
        if (!Array.isArray(t.items)) return;
        t.items.forEach(function (it) {
          var sName = String(it.store || '').trim();
          var key = normalizeName(sName);
          if (sName && key && !seenStoreNames[key]) {
            seenStoreNames[key] = true;
            stores.push({
              id: WM.utils.uid('st'),
              name: sName,
              hidden: false,
              builtin: false
            });
          }
        });
      });
    }

    var allowedBuiltinCredit = ['installment', 'ninja', 'grace'];
    var hiddenCreditTypes = Array.isArray(p.hiddenCreditTypes)
      ? p.hiddenCreditTypes.filter(function (id, idx, arr) {
          return allowedBuiltinCredit.indexOf(id) !== -1 && arr.indexOf(id) === idx;
        })
      : [];

    var customCreditTypes = [];
    var seenCtNames = {};
    if (Array.isArray(p.customCreditTypes)) {
      p.customCreditTypes.forEach(function (ct) {
        if (!ct || typeof ct !== 'object') return;
        var name = String(ct.name || '').trim();
        var key = normalizeName(name);
        if (!name || !key || seenCtNames[key]) return;
        seenCtNames[key] = true;
        customCreditTypes.push({
          id: String(ct.id || WM.utils.uid('ct')),
          name: name,
          hidden: !!ct.hidden
        });
      });
    }

    // Автоматически подхватываем пользовательские названия из уже оформленных кредитов
    if (Array.isArray(bundles)) {
      bundles.forEach(function (b) {
        if (b && b.type === 'custom' && b.customType) {
          var name = String(b.customType).trim();
          var key = normalizeName(name);
          if (name && key && !seenCtNames[key]) {
            seenCtNames[key] = true;
            customCreditTypes.push({
              id: WM.utils.uid('ct'),
              name: name,
              hidden: false
            });
          }
        }
      });
    }

    var allowedDays = BACKUP_REMINDER_DAYS;
    var remDays = allowedDays.indexOf(Number(p.backupReminderDays)) !== -1 ? Number(p.backupReminderDays) : BACKUP_REMINDER_DEFAULT;
    var trashDays = TRASH_RETENTION_DAYS.indexOf(Number(p.trashRetentionDays)) !== -1
      ? Number(p.trashRetentionDays)
      : TRASH_RETENTION_DEFAULT;

    return {
      currency: currency,
      backupReminderDays: remDays,
      stores: stores,
      hiddenCreditTypes: hiddenCreditTypes,
      customCreditTypes: customCreditTypes,
      ninjaRates: sanitizeNinjaRates(p.ninjaRates),
      trashRetentionDays: trashDays
    };
  }

  function createEmptyTab(name) {
    var ts = nowIso();
    return {
      id: WM.utils.uid('tab'),
      name: name || 'Main',
      updatedAt: ts,
      categories: [],
      items: []
    };
  }

  function createDefaultState() {
    var ts = nowIso();
    var mainTab = createEmptyTab('Main');
    return {
      version: 4,
      updatedAt: ts,
      metaUpdatedAt: ts,
      activeTabId: mainTab.id,
      cardLimit: 0,
      monthlyIncome: 0,
      prefs: createDefaultPrefs(),
      deleted: {},
      trash: [],
      trashPurged: {},
      trashClearedAt: '',
      subscriptions: [],
      creditBundles: [],
      tabs: [mainTab]
    };
  }

  /* Дата YYYY-MM-DD, которая реально существует в календаре */
  function sanitizeDate(val) {
    var s = String(val || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    var y = parseInt(s.slice(0, 4), 10);
    var mo = parseInt(s.slice(5, 7), 10);
    var d = parseInt(s.slice(8, 10), 10);
    var probe = new Date(y, mo - 1, d);
    if (probe.getFullYear() !== y || probe.getMonth() !== mo - 1 || probe.getDate() !== d) return '';
    return s;
  }

  function sanitizeImages(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < WM.CONFIG.MAX_PHOTOS; i++) {
      var u = WM.utils.sanitizeImageUrl(arr[i]);
      if (u) out.push(u);
    }
    return out;
  }

  function sanitizeCreditType(val) {
    var allowed = ['installment', 'ninja', 'grace', 'custom'];
    return allowed.indexOf(val) !== -1 ? val : 'installment';
  }

  /* Tombstone живёт 90 дней, но пока сущность лежит в корзине (до 365 дней), его нельзя терять */
  function sanitizeDeleted(rawDel, protectedIds) {
    var res = {};
    if (!rawDel || typeof rawDel !== 'object') return res;
    var cutoff = Date.now() - TOMBSTONE_TTL_MS;
    Object.keys(rawDel).forEach(function (id) {
      var ts = parseTs(rawDel[id]);
      if (ts > cutoff || (protectedIds && protectedIds[id])) {
        res[String(id)] = String(rawDel[id]);
      }
    });
    return res;
  }

  /* Все ID, которые хранит корзина: в v2 каждая сущность - отдельная запись */
  function collectTrashIds(entries) {
    var ids = {};
    (entries || []).forEach(function (entry) {
      if (entry && entry.entityId) ids[entry.entityId] = true;
    });
    return ids;
  }

  /* Отметки очистки нужны не дольше максимального срока корзины плюс TTL tombstone */
  function sanitizeTrashPurged(raw) {
    var res = {};
    if (!raw || typeof raw !== 'object') return res;
    var cutoff = Date.now() - TRASH_PURGED_TTL_MS;
    Object.keys(raw).forEach(function (key) {
      var ts = String(raw[key] || '');
      if (parseTs(ts) > cutoff) res[String(key)] = ts;
    });
    return res;
  }

  function sanitizeTrashOrigin(origin) {
    var o = (origin && typeof origin === 'object') ? origin : {};
    return {
      tabId: String(o.tabId || ''),
      categoryId: String(o.categoryId || ''),
      tabName: String(o.tabName || ''),
      categoryName: String(o.categoryName || '')
    };
  }

  /* Нормализованная запись корзины v2: одна сущность на запись */
  function normalizeTrashEntry(entry) {
    return {
      id: String(entry.id || WM.utils.uid('trash')),
      kind: entry.kind,
      entityId: String(entry.entityId),
      groupId: String(entry.groupId || WM.utils.uid('trashgrp')),
      deletedAt: String(entry.deletedAt || nowIso()),
      origin: sanitizeTrashOrigin(entry.origin),
      payload: entry.payload,
      previousBundleId: String(entry.previousBundleId || '')
    };
  }

  /* Читает записи v2 и разворачивает старые составные записи v1 в отдельные сущности */
  function sanitizeTrash(rawTrash) {
    var map = {};
    if (!Array.isArray(rawTrash)) return [];

    function add(entry) {
      var key = entry.kind + ':' + entry.entityId;
      var current = map[key];
      if (!current) {
        map[key] = entry;
        return;
      }
      var newTs = parseTs(entry.deletedAt);
      var curTs = parseTs(current.deletedAt);
      if (newTs > curTs || (newTs === curTs && String(entry.id) > String(current.id))) {
        map[key] = entry;
      }
    }

    rawTrash.forEach(function (entry) {
      if (!entry || typeof entry !== 'object') return;
      var kind = ['item', 'category', 'tab', 'bundle', 'subscription'].indexOf(entry.kind) !== -1 ? entry.kind : '';
      var payload = entry.payload;
      if (!kind || !payload || typeof payload !== 'object') return;

      var origin = sanitizeTrashOrigin(entry.origin);
      var deletedAt = String(entry.deletedAt || nowIso());
      var groupId = String(entry.groupId || '');
      var entryId = String(entry.id || '');

      // Старая составная запись v1: категория со снимком вложенных позиций
      if (kind === 'category' && payload.category) {
        var catRaw = payload.category;
        var catId = String(entry.entityId || catRaw.id || '');
        if (!catId) return;
        var catGroup = groupId || (entryId ? 'trashgrp_' + entryId : WM.utils.uid('trashgrp'));
        var catOrigin = {
          tabId: origin.tabId,
          categoryId: catId,
          tabName: origin.tabName,
          categoryName: String(catRaw.name || origin.categoryName || '')
        };
        add(normalizeTrashEntry({
          id: entryId || WM.utils.uid('trash'),
          kind: 'category',
          entityId: catId,
          groupId: catGroup,
          deletedAt: deletedAt,
          origin: catOrigin,
          payload: {
            id: catId,
            name: String(catRaw.name || 'Category'),
            collapsed: !!catRaw.collapsed,
            budget: WM.utils.toNumber(catRaw.budget),
            updatedAt: catRaw.updatedAt || deletedAt
          }
        }));
        var catItems = Array.isArray(payload.items) ? payload.items : [];
        catItems.forEach(function (it) {
          if (!it || !it.id) return;
          add(normalizeTrashEntry({
            id: entryId ? entryId + '_item_' + it.id : WM.utils.uid('trash'),
            kind: 'item',
            entityId: String(it.id),
            groupId: catGroup,
            deletedAt: deletedAt,
            origin: catOrigin,
            payload: it,
            previousBundleId: String(it.bundleId || '')
          }));
        });
        return;
      }

      // Старая составная запись v1: вкладка со снимком категорий и позиций
      if (kind === 'tab' && payload.tab) {
        var tabRaw = payload.tab;
        var tabId = String(entry.entityId || tabRaw.id || '');
        if (!tabId) return;
        var tabGroup = groupId || (entryId ? 'trashgrp_' + entryId : WM.utils.uid('trashgrp'));
        var tabName = String(tabRaw.name || origin.tabName || '');
        add(normalizeTrashEntry({
          id: entryId || WM.utils.uid('trash'),
          kind: 'tab',
          entityId: tabId,
          groupId: tabGroup,
          deletedAt: deletedAt,
          origin: { tabId: tabId, categoryId: '', tabName: tabName, categoryName: '' },
          payload: { id: tabId, name: String(tabRaw.name || 'Tab'), updatedAt: tabRaw.updatedAt || deletedAt }
        }));
        var catById = {};
        var tabCats = Array.isArray(tabRaw.categories) ? tabRaw.categories : [];
        tabCats.forEach(function (c) {
          if (!c || !c.id) return;
          catById[c.id] = c;
          add(normalizeTrashEntry({
            id: entryId ? entryId + '_cat_' + c.id : WM.utils.uid('trash'),
            kind: 'category',
            entityId: String(c.id),
            groupId: tabGroup,
            deletedAt: deletedAt,
            origin: { tabId: tabId, categoryId: String(c.id), tabName: tabName, categoryName: String(c.name || '') },
            payload: {
              id: String(c.id),
              name: String(c.name || 'Category'),
              collapsed: !!c.collapsed,
              budget: WM.utils.toNumber(c.budget),
              updatedAt: c.updatedAt || deletedAt
            }
          }));
        });
        var tabItems = Array.isArray(tabRaw.items) ? tabRaw.items : [];
        tabItems.forEach(function (it) {
          if (!it || !it.id) return;
          var cat = catById[it.categoryId];
          add(normalizeTrashEntry({
            id: entryId ? entryId + '_item_' + it.id : WM.utils.uid('trash'),
            kind: 'item',
            entityId: String(it.id),
            groupId: tabGroup,
            deletedAt: deletedAt,
            origin: {
              tabId: tabId,
              categoryId: String(it.categoryId || ''),
              tabName: tabName,
              categoryName: cat ? String(cat.name || '') : ''
            },
            payload: it,
            previousBundleId: String(it.bundleId || '')
          }));
        });
        return;
      }

      // Обычная запись v2
      var entityId = String(entry.entityId || payload.id || '');
      if (!entityId) return;
      if (kind === 'item' && !payload.id) return;
      if (kind === 'category' && !payload.id && !payload.name) return;
      if (kind === 'tab' && !payload.id && !payload.name) return;
      if (kind === 'bundle' && !payload.id) return;
      if (kind === 'subscription' && !payload.id) return;
      add(normalizeTrashEntry({
        id: entryId,
        kind: kind,
        entityId: entityId,
        groupId: groupId,
        deletedAt: deletedAt,
        origin: origin,
        payload: payload,
        previousBundleId: entry.previousBundleId
      }));
    });

    return Object.keys(map).map(function (key) { return map[key]; }).sort(function (a, b) {
      var diff = parseTs(b.deletedAt) - parseTs(a.deletedAt);
      if (diff !== 0) return diff;
      return String(a.id) < String(b.id) ? -1 : (String(a.id) > String(b.id) ? 1 : 0);
    });
  }

  function sanitizeBundle(b, fallbackTs) {
    return {
      id: String(b.id || WM.utils.uid('bundle')),
      name: String(b.name || 'Credit').trim() || 'Credit',
      type: sanitizeCreditType(b.type),
      customType: String(b.customType || '').trim(),
      itemIds: Array.isArray(b.itemIds) ? b.itemIds.map(String) : [],
      months: Math.max(0, parseInt(b.months, 10) || 0),
      monthlyPayment: WM.utils.toNumber(b.monthlyPayment),
      totalAmount: WM.utils.toNumber(b.totalAmount),
      startDate: sanitizeDate(b.startDate),
      firstPaymentDate: sanitizeDate(b.firstPaymentDate),
      dueDate: sanitizeDate(b.dueDate),
      checked: !!b.checked,
      paidOff: !!b.paidOff,
      paidOffAt: String(b.paidOffAt || ''),
      updatedAt: b.updatedAt || fallbackTs || nowIso()
    };
  }

  /* Подписка - отдельная сущность, не долг: название, сумма за период и дата следующего платежа */
  function sanitizeSubscription(s, fallbackTs) {
    var raw = (s && typeof s === 'object') ? s : {};
    var allowedPeriods = (WM.CONFIG.SUBSCRIPTION_PERIODS || []).map(function (p) { return p.id; });
    var period = String(raw.period || '');
    if (allowedPeriods.indexOf(period) === -1) period = 'month';
    return {
      id: String(raw.id || WM.utils.uid('sub')),
      name: String(raw.name || '').trim().slice(0, 100) || 'Subscription',
      amount: WM.utils.toNumber(raw.amount),
      period: period,
      nextDate: sanitizeDate(raw.nextDate),
      active: raw.active === undefined ? true : !!raw.active,
      note: String(raw.note || '').trim().slice(0, 500),
      updatedAt: raw.updatedAt || fallbackTs || nowIso()
    };
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.tabs) || raw.tabs.length === 0) {
      return createDefaultState();
    }

    var fallbackTs = raw.updatedAt || nowIso();
    var globalBundles = Array.isArray(raw.creditBundles)
      ? raw.creditBundles.map(function (b) { return sanitizeBundle(b, fallbackTs); })
      : [];

    var subscriptions = Array.isArray(raw.subscriptions)
      ? raw.subscriptions
          .filter(function (s) { return s && typeof s === 'object'; })
          .map(function (s) { return sanitizeSubscription(s, fallbackTs); })
      : [];

    var seenBundleIds = {};
    globalBundles.forEach(function (b) { seenBundleIds[b.id] = true; });

    var tabs = raw.tabs.map(function (t) {
      if (Array.isArray(t.creditBundles)) {
        t.creditBundles.forEach(function (oldB) {
          var sb = sanitizeBundle(oldB, fallbackTs);
          if (!seenBundleIds[sb.id]) {
            seenBundleIds[sb.id] = true;
            globalBundles.push(sb);
          }
        });
      }

      return {
        id: String(t.id || WM.utils.uid('tab')),
        name: String(t.name || 'Untitled').trim() || 'Untitled',
        updatedAt: t.updatedAt || fallbackTs,
        categories: Array.isArray(t.categories)
          ? t.categories.map(function (c) {
              return {
                id: String(c.id || WM.utils.uid('cat')),
                name: String(c.name || 'Category').trim() || 'Category',
                collapsed: !!c.collapsed,
                budget: WM.utils.toNumber(c.budget),
                updatedAt: c.updatedAt || fallbackTs
              };
            })
          : [],
        items: Array.isArray(t.items)
          ? t.items.map(function (it) {
              var itemId = String(it.id || WM.utils.uid('item'));
              var title = String(it.title || 'Untitled').trim() || 'Untitled';
              var price = WM.utils.toNumber(it.price);

              var alreadyBundled = globalBundles.some(function (b) {
                return b.itemIds.indexOf(itemId) !== -1;
              });

              if (!alreadyBundled && it.credit && it.credit.enabled) {
                var migrated = sanitizeBundle({
                  id: WM.utils.uid('bundle'),
                  name: title,
                  type: it.credit.type || 'installment',
                  customType: it.credit.customType || '',
                  itemIds: [itemId],
                  months: it.credit.months || 0,
                  monthlyPayment: it.credit.monthlyPayment || 0,
                  totalAmount: WM.utils.toNumber(it.credit.totalAmount) || price,
                  startDate: it.credit.startDate || '',
                  dueDate: it.credit.dueDate || '',
                  checked: !!it.checked,
                  updatedAt: it.updatedAt || fallbackTs
                }, fallbackTs);
                globalBundles.push(migrated);
              }

              return {
                id: itemId,
                categoryId: String(it.categoryId || ''),
                title: title,
                price: price,
                checked: !!it.checked,
                checkedAt: it.checked ? String(it.checkedAt || it.updatedAt || it.createdAt || fallbackTs) : '',
                archived: !!it.archived,
                archivedAt: it.archived ? String(it.archivedAt || '') : '',
                archiveUpdatedAt: String(it.archiveUpdatedAt || ''),
                priority: String(it.priority || 'medium'),
                store: String(it.store || WM.CONFIG.STORES[0]),
                link: WM.utils.sanitizeUrl(it.link),
                note: String(it.note || '').trim(),
                images: sanitizeImages(it.images),
                bundleId: null,
                createdAt: it.createdAt || fallbackTs,
                updatedAt: it.updatedAt || it.createdAt || fallbackTs
              };
            })
          : []
      };
    });

    var existingItems = {};
    tabs.forEach(function (t) {
      t.items.forEach(function (it) { existingItems[it.id] = it; });
    });

    globalBundles = globalBundles.map(function (b) {
      b.itemIds = b.itemIds.filter(function (id) { return !!existingItems[id]; });
      return b;
    }).filter(function (b) { return b.itemIds.length > 0; });

    globalBundles.forEach(function (b) {
      b.itemIds.forEach(function (id) {
        if (existingItems[id]) existingItems[id].bundleId = b.id;
      });
    });

    var isAllTab = raw.activeTabId === WM.CONFIG.ALL_TAB_ID;
    var activeExists = isAllTab || tabs.some(function (t) { return t.id === raw.activeTabId; });
    var trash = sanitizeTrash(raw.trash);
    return {
      version: 4,
      updatedAt: fallbackTs,
      metaUpdatedAt: raw.metaUpdatedAt || fallbackTs,
      activeTabId: activeExists ? raw.activeTabId : tabs[0].id,
      cardLimit: WM.utils.toNumber(raw.cardLimit),
      monthlyIncome: WM.utils.toNumber(raw.monthlyIncome),
      prefs: sanitizePrefs(raw.prefs, tabs, globalBundles),
      deleted: sanitizeDeleted(raw.deleted, collectTrashIds(trash)),
      trash: trash,
      trashPurged: sanitizeTrashPurged(raw.trashPurged),
      trashClearedAt: String(raw.trashClearedAt || ''),
      subscriptions: subscriptions,
      creditBundles: globalBundles,
      tabs: tabs
    };
  }

  /* Автоматическое поэлементное слияние офлайн-правок (local) и данных с другого устройства (remote) */
  function mergeEntityArrays(localArr, remoteArr, mergedDeleted, primaryFirst) {
    var localMap = {};
    var remoteMap = {};
    localArr.forEach(function (x) { localMap[x.id] = x; });
    remoteArr.forEach(function (x) { remoteMap[x.id] = x; });

    var orderIds = [];
    var seen = {};
    var first = primaryFirst ? localArr : remoteArr;
    var second = primaryFirst ? remoteArr : localArr;
    first.forEach(function (x) { if (!seen[x.id]) { seen[x.id] = true; orderIds.push(x.id); } });
    second.forEach(function (x) { if (!seen[x.id]) { seen[x.id] = true; orderIds.push(x.id); } });

    var result = [];
    orderIds.forEach(function (id) {
      var loc = localMap[id];
      var rem = remoteMap[id];
      var delTs = parseTs(mergedDeleted[id]);
      var locTs = loc ? parseTs(loc.updatedAt) : 0;
      var remTs = rem ? parseTs(rem.updatedAt) : 0;
      var winner = null;
      var winTs = 0;

      if (loc && rem) {
        if (locTs >= remTs) { winner = loc; winTs = locTs; }
        else { winner = rem; winTs = remTs; }
      } else if (loc) {
        winner = loc; winTs = locTs;
      } else if (rem) {
        winner = rem; winTs = remTs;
      }

      if (winner && delTs > winTs) {
        return; // Удалено позже последнего редактирования
      }
      if (winner) result.push(winner);
    });

    return result;
  }

  /* Слияние корзины: одна запись на сущность, побеждает более новый deletedAt,
     при равном времени - лексикографически больший id записи, чтобы все устройства сошлись к одному снимку */
  function mergeTrashArrays(localTrash, remoteTrash) {
    var map = {};
    function add(entry) {
      var key = entry.kind + ':' + entry.entityId;
      var current = map[key];
      if (!current) {
        map[key] = entry;
        return;
      }
      var newTs = parseTs(entry.deletedAt);
      var curTs = parseTs(current.deletedAt);
      if (newTs > curTs || (newTs === curTs && String(entry.id) > String(current.id))) {
        map[key] = entry;
      }
    }
    (Array.isArray(localTrash) ? localTrash : []).forEach(add);
    (Array.isArray(remoteTrash) ? remoteTrash : []).forEach(add);
    return Object.keys(map).map(function (key) { return map[key]; }).sort(function (a, b) {
      var diff = parseTs(b.deletedAt) - parseTs(a.deletedAt);
      if (diff !== 0) return diff;
      return String(a.id) < String(b.id) ? -1 : (String(a.id) > String(b.id) ? 1 : 0);
    });
  }

  function mergeStates(localRaw, remoteRaw) {
    var loc = sanitizeState(localRaw);
    var rem = sanitizeState(remoteRaw);
    var localNewer = parseTs(loc.updatedAt) >= parseTs(rem.updatedAt);

    // 1. Объединяем tombstones (удалённые ID)
    var mergedDeleted = {};
    Object.keys(loc.deleted).forEach(function (id) { mergedDeleted[id] = loc.deleted[id]; });
    Object.keys(rem.deleted).forEach(function (id) {
      if (!mergedDeleted[id] || parseTs(rem.deleted[id]) > parseTs(mergedDeleted[id])) {
        mergedDeleted[id] = rem.deleted[id];
      }
    });

    // 2. Собираем глобальную карту позиций (если карточку перенесли в другую вкладку - побеждает самая свежая версия!)
    var locItemsById = {};
    var remItemsById = {};
    loc.tabs.forEach(function (t) {
      t.items.forEach(function (it) { locItemsById[it.id] = { tabId: t.id, item: it }; });
    });
    rem.tabs.forEach(function (t) {
      t.items.forEach(function (it) { remItemsById[it.id] = { tabId: t.id, item: it }; });
    });

    var winningItemPlacement = {};
    var allItemIds = {};
    Object.keys(locItemsById).forEach(function (id) { allItemIds[id] = true; });
    Object.keys(remItemsById).forEach(function (id) { allItemIds[id] = true; });

    Object.keys(allItemIds).forEach(function (id) {
      var l = locItemsById[id];
      var r = remItemsById[id];
      var delTs = parseTs(mergedDeleted[id]);
      var lTs = l ? parseTs(l.item.updatedAt) : 0;
      var rTs = r ? parseTs(r.item.updatedAt) : 0;
      var win = null;
      var wTs = 0;

      if (l && r) {
        if (lTs >= rTs) { win = l; wTs = lTs; }
        else { win = r; wTs = rTs; }
      } else if (l) {
        win = l; wTs = lTs;
      } else if (r) {
        win = r; wTs = rTs;
      }

      if (win && delTs <= wTs) {
        // Флаг архива сливаем отдельно: позднее переименование на другом устройстве не должно его стирать
        if (l && r && !!l.item.archived !== !!r.item.archived) {
          var lArchTs = parseTs(l.item.archiveUpdatedAt);
          var rArchTs = parseTs(r.item.archiveUpdatedAt);
          var archWinner = win;
          if (lArchTs !== rArchTs) {
            archWinner = lArchTs > rArchTs ? l : r;
          }
          win.item.archived = !!archWinner.item.archived;
          win.item.archivedAt = win.item.archived ? (archWinner.item.archivedAt || '') : '';
          win.item.archiveUpdatedAt = archWinner.item.archiveUpdatedAt || '';
        }
        winningItemPlacement[id] = win;
      }
    });

    // 3. Объединяем вкладки и категории внутри них
    var locTabMap = {};
    var remTabMap = {};
    loc.tabs.forEach(function (t) { locTabMap[t.id] = t; });
    rem.tabs.forEach(function (t) { remTabMap[t.id] = t; });

    // Откуда позиция и как называлась её категория - нужно для спасения сирот
    var locItemOrigin = {};
    loc.tabs.forEach(function (t) {
      t.items.forEach(function (it) {
        var cat = t.categories.find(function (c) { return c.id === it.categoryId; });
        locItemOrigin[it.id] = { tabName: t.name, categoryName: cat ? cat.name : '' };
      });
    });
    var remItemOrigin = {};
    rem.tabs.forEach(function (t) {
      t.items.forEach(function (it) {
        var cat = t.categories.find(function (c) { return c.id === it.categoryId; });
        remItemOrigin[it.id] = { tabName: t.name, categoryName: cat ? cat.name : '' };
      });
    });
    var catNameById = {};
    loc.tabs.concat(rem.tabs).forEach(function (t) {
      t.categories.forEach(function (c) {
        if (!catNameById[c.id]) catNameById[c.id] = c.name;
      });
    });

    var mergedTabShells = mergeEntityArrays(loc.tabs, rem.tabs, mergedDeleted, localNewer);
    var mergedTabs = mergedTabShells.map(function (shell) {
      var lt = locTabMap[shell.id];
      var rt = remTabMap[shell.id];
      var mergedCats = mergeEntityArrays(
        lt ? lt.categories : [],
        rt ? rt.categories : [],
        mergedDeleted,
        localNewer
      ).map(function (c) {
        // Локальное состояние свёрнутости сохраняем с текущего устройства
        var localCat = lt && lt.categories.find(function (x) { return x.id === c.id; });
        return {
          id: c.id,
          name: c.name,
          collapsed: localCat ? !!localCat.collapsed : !!c.collapsed,
          budget: c.budget,
          updatedAt: c.updatedAt
        };
      });

      var tabItems = [];
      Object.keys(winningItemPlacement).forEach(function (itemId) {
        var placed = winningItemPlacement[itemId];
        if (placed.tabId === shell.id) {
          tabItems.push(placed.item);
        }
      });

      return {
        id: shell.id,
        name: shell.name,
        updatedAt: shell.updatedAt,
        categories: mergedCats,
        items: tabItems
      };
    });

    // 3b. Склейка одноимённых вкладок (если параллельно создали вкладку с одинаковым именем)
    var mergeNow = nowIso();
    var resolvedActiveTabId = loc.activeTabId;
    var dedupedTabs = [];
    var tabByNormName = {};
    mergedTabs.forEach(function (tab) {
      var key = normalizeName(tab.name);
      if (key && tabByNormName[key]) {
        var targetTab = tabByNormName[key];
        if (parseTs(tab.updatedAt) > parseTs(targetTab.updatedAt)) {
          targetTab.updatedAt = tab.updatedAt;
        }
        tab.categories.forEach(function (c) { targetTab.categories.push(c); });
        tab.items.forEach(function (it) { targetTab.items.push(it); });
        if (resolvedActiveTabId === tab.id) {
          resolvedActiveTabId = targetTab.id;
        }
        mergedDeleted[tab.id] = mergeNow;
      } else {
        if (key) tabByNormName[key] = tab;
        dedupedTabs.push(tab);
      }
    });
    mergedTabs = dedupedTabs;

    // 3c. Склейка одноимённых категорий строго ВНУТРИ каждой вкладки
    mergedTabs.forEach(function (tab) {
      var uniqueCats = [];
      var catByNormName = {};
      var catIdRemap = {};

      tab.categories.forEach(function (cat) {
        var key = normalizeName(cat.name);
        if (key && catByNormName[key]) {
          var keepCat = catByNormName[key];
          if (parseTs(cat.updatedAt) > parseTs(keepCat.updatedAt)) {
            keepCat.updatedAt = cat.updatedAt;
          }
          catIdRemap[cat.id] = keepCat.id;
          mergedDeleted[cat.id] = mergeNow;
        } else {
          if (key) catByNormName[key] = cat;
          uniqueCats.push(cat);
        }
      });

      if (Object.keys(catIdRemap).length > 0) {
        tab.categories = uniqueCats;
        tab.items.forEach(function (it) {
          if (catIdRemap[it.categoryId]) {
            it.categoryId = catIdRemap[it.categoryId];
            it.updatedAt = mergeNow;
          }
        });
      }
    });

    if (mergedTabs.length === 0) {
      mergedTabs = [createEmptyTab('Main')];
    }

    // 3d. Вкладка удалена, но позиция отредактирована позже - возвращаем её в живую вкладку
    var placedItemIds = {};
    mergedTabs.forEach(function (t) {
      t.items.forEach(function (it) { placedItemIds[it.id] = true; });
    });
    var fallbackTab = mergedTabs.find(function (t) { return t.id === resolvedActiveTabId; }) || mergedTabs[0];

    Object.keys(winningItemPlacement).forEach(function (itemId) {
      if (placedItemIds[itemId] || !fallbackTab) return;
      var placed = winningItemPlacement[itemId];
      var locEntry = locItemsById[itemId];
      var remEntry = remItemsById[itemId];
      var origin = null;
      if (locEntry && locEntry.item === placed.item) origin = locItemOrigin[itemId];
      else if (remEntry && remEntry.item === placed.item) origin = remItemOrigin[itemId];
      origin = origin || locItemOrigin[itemId] || remItemOrigin[itemId] || { categoryName: '' };

      var targetCat = null;
      if (origin.categoryName) {
        targetCat = fallbackTab.categories.find(function (c) {
          return normalizeName(c.name) === normalizeName(origin.categoryName);
        });
      }
      if (!targetCat) targetCat = fallbackTab.categories[0];
      if (!targetCat) {
        targetCat = { id: WM.utils.uid('cat'), name: origin.categoryName || 'General', collapsed: false, updatedAt: mergeNow };
        fallbackTab.categories.push(targetCat);
      }
      placed.item.categoryId = targetCat.id;
      placed.item.updatedAt = mergeNow;
      fallbackTab.items.push(placed.item);
      fallbackTab.updatedAt = mergeNow;
      placedItemIds[itemId] = true;
    });

    // 3e. Категория удалена, а позиция жива - не оставляем её с мёртвым categoryId
    mergedTabs.forEach(function (tab) {
      tab.items.forEach(function (it) {
        if (tab.categories.some(function (c) { return c.id === it.categoryId; })) return;
        if (tab.categories.length === 0) {
          tab.categories.push({
            id: WM.utils.uid('cat'),
            name: catNameById[it.categoryId] || 'General',
            collapsed: false,
            updatedAt: mergeNow
          });
        }
        it.categoryId = tab.categories[0].id;
        it.updatedAt = mergeNow;
      });
    });

    // 4. Объединяем глобальные кредиты и подписки
    var mergedBundles = mergeEntityArrays(loc.creditBundles, rem.creditBundles, mergedDeleted, localNewer);
    var mergedSubscriptions = mergeEntityArrays(loc.subscriptions, rem.subscriptions, mergedDeleted, localNewer);

    // 5. Мета-поля (лимит карты, доход и общие настройки)
    var locMetaNewer = parseTs(loc.metaUpdatedAt) >= parseTs(rem.metaUpdatedAt);
    var cardLimit = locMetaNewer ? (loc.cardLimit || rem.cardLimit) : (rem.cardLimit || loc.cardLimit);
    var monthlyIncome = locMetaNewer ? (loc.monthlyIncome || rem.monthlyIncome) : (rem.monthlyIncome || loc.monthlyIncome);
    var winningPrefs = locMetaNewer ? loc.prefs : rem.prefs;

    // 6. Сливаем корзину и отметки окончательной очистки
    var mergedTrash = mergeTrashArrays(loc.trash, rem.trash);
    var mergedTrashPurged = {};
    Object.keys(loc.trashPurged).forEach(function (key) { mergedTrashPurged[key] = loc.trashPurged[key]; });
    Object.keys(rem.trashPurged).forEach(function (key) {
      if (!mergedTrashPurged[key] || parseTs(rem.trashPurged[key]) > parseTs(mergedTrashPurged[key])) {
        mergedTrashPurged[key] = rem.trashPurged[key];
      }
    });
    var mergedTrashClearedAt = parseTs(loc.trashClearedAt) >= parseTs(rem.trashClearedAt)
      ? loc.trashClearedAt
      : rem.trashClearedAt;

    // Очищенное на другом устройстве не должно воскресать: сравниваем deletedAt с отметкой очистки
    mergedTrash = mergedTrash.filter(function (entry) {
      var purgeTs = parseTs(mergedTrashPurged[entry.kind + ':' + entry.entityId]);
      if (parseTs(mergedTrashClearedAt) > purgeTs) purgeTs = parseTs(mergedTrashClearedAt);
      return parseTs(entry.deletedAt) > purgeTs;
    });

    var existingIds = {};
    mergedTabs.forEach(function (t) {
      existingIds[t.id] = true;
      t.categories.forEach(function (c) { existingIds[c.id] = true; });
      t.items.forEach(function (it) { existingIds[it.id] = true; });
    });
    mergedBundles.forEach(function (b) { existingIds[b.id] = true; });
    mergedSubscriptions.forEach(function (s) { existingIds[s.id] = true; });

    // В v2 каждая запись - отдельная сущность: отбрасываем запись только если жива она сама,
    // не по родителю. Восстановленная категория не утягивает из корзины свои позиции
    mergedTrash = mergedTrash.filter(function (entry) {
      return !existingIds[entry.entityId];
    });

    // Tombstone существующей сущности больше не нужен, иначе следующее слияние удалит её снова
    Object.keys(mergedDeleted).forEach(function (id) {
      if (existingIds[id]) delete mergedDeleted[id];
    });

    return sanitizeState({
      version: 4,
      updatedAt: nowIso(),
      metaUpdatedAt: locMetaNewer ? loc.metaUpdatedAt : rem.metaUpdatedAt,
      activeTabId: resolvedActiveTabId,
      cardLimit: cardLimit,
      monthlyIncome: monthlyIncome,
      prefs: winningPrefs,
      deleted: mergedDeleted,
      trash: mergedTrash,
      trashPurged: mergedTrashPurged,
      trashClearedAt: mergedTrashClearedAt,
      subscriptions: mergedSubscriptions,
      creditBundles: mergedBundles,
      tabs: mergedTabs
    });
  }

  /* Намеренно очищенное состояние: одна пустая вкладка и никаких данных.
     Сырые следы данных проверяем до санитизации: осиротевший кредит, tombstone
     или запись корзины не должны выглядеть как сброс. Мусор без вкладок тоже не сброс. */
  function isResetState(raw) {
    var src = (raw && typeof raw === 'object') ? raw : {};
    if (!Array.isArray(src.tabs) || src.tabs.length !== 1) return false;

    function hasRawEntries(val) {
      if (val === undefined || val === null) return false;
      if (!Array.isArray(val)) return true; // неизвестная форма - считаем данными
      return val.length > 0;
    }

    if (hasRawEntries(src.creditBundles) || hasRawEntries(src.subscriptions) || hasRawEntries(src.trash)) return false;
    if (src.deleted && Object.keys(src.deleted).length > 0) return false;
    if (src.trashPurged && Object.keys(src.trashPurged).length > 0) return false;
    if (String(src.trashClearedAt || '').trim()) return false;

    var s = sanitizeState(raw);
    if (s.creditBundles.length > 0 || s.subscriptions.length > 0 || s.trash.length > 0) return false;
    if (s.tabs.length !== 1) return false;
    return s.tabs[0].items.length === 0 && s.tabs[0].categories.length === 0;
  }

  var state = createDefaultState();
  var onChangeListeners = [];
  /* Сбой записи в localStorage: подписчики узнают о квоте и других ошибках */
  var persistErrorListeners = [];
  var lastPersistError = null;
  /* Последний показанный уровень заполнения хранилища */
  var STORAGE_WARN_KEY = 'wm_checklist_storage_level_v1';
  var lastNonAllTabId = '';
  var lastRestoreParents = { category: '', tab: '' };

  function markDeleted(id) {
    if (!id) return;
    if (!state.deleted || typeof state.deleted !== 'object') state.deleted = {};
    state.deleted[String(id)] = nowIso();
  }

  function removeTombstone(id) {
    if (state.deleted && id) delete state.deleted[String(id)];
  }

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getTrashRetentionDaysFromState() {
    var p = state.prefs || createDefaultPrefs();
    var n = Number(p.trashRetentionDays);
    return TRASH_RETENTION_DAYS.indexOf(n) !== -1 ? n : TRASH_RETENTION_DEFAULT;
  }

  /* Ссылки на фото Dropbox из снимка записи корзины: фото есть только у item-записей */
  function collectEntryPhotoRefs(entry) {
    var refs = [];
    if (!entry || entry.kind !== 'item' || !entry.payload) return refs;
    var images = Array.isArray(entry.payload.images) ? entry.payload.images : [];
    images.forEach(function (u) { if (u) refs.push(u); });
    return refs;
  }

  /* Отметка окончательной очистки: не даёт другому устройству вернуть запись при слиянии */
  function markTrashPurged(entry) {
    if (!entry) return;
    if (!state.trashPurged || typeof state.trashPurged !== 'object') state.trashPurged = {};
    var ts = nowIso();
    if (parseTs(entry.deletedAt) > parseTs(ts)) ts = String(entry.deletedAt);
    state.trashPurged[entry.kind + ':' + entry.entityId] = ts;
  }

  /* Пустая запись кредита в корзине не нужна, если его последняя позиция удалена окончательно */
  function purgeOrphanBundleEntry(bundleId) {
    if (!bundleId) return;
    var bundleEntry = (state.trash || []).find(function (t) {
      return t.kind === 'bundle' && t.entityId === bundleId;
    });
    if (!bundleEntry) return;

    var hasLiveItem = (bundleEntry.payload.itemIds || []).some(function (id) {
      return !!findItemAcrossTabs(id);
    });
    if (hasLiveItem) return;

    var hasRestorableItem = (state.trash || []).some(function (t) {
      return t.id !== bundleEntry.id && t.kind === 'item' && t.previousBundleId === bundleId;
    });
    if (hasRestorableItem) return;

    markTrashPurged(bundleEntry);
    state.trash = state.trash.filter(function (t) { return t.id !== bundleEntry.id; });
  }

  /* Одна запись на сущность: повторное удаление обновляет deletedAt и снимок */
  function upsertTrashEntry(entry) {
    if (!Array.isArray(state.trash)) state.trash = [];
    var idx = -1;
    for (var i = 0; i < state.trash.length; i++) {
      if (state.trash[i].kind === entry.kind && state.trash[i].entityId === entry.entityId) {
        idx = i;
        break;
      }
    }
    if (!entry.deletedAt) entry.deletedAt = nowIso();
    if (idx !== -1) {
      entry.id = state.trash[idx].id;
      state.trash[idx] = entry;
    } else {
      if (!entry.id) entry.id = WM.utils.uid('trash');
      state.trash.push(entry);
    }
  }

  /* Запись корзины v2 для одной сущности */
  function makeTrashEntry(kind, entityId, payload, origin, groupId, deletedAt, previousBundleId) {
    var o = origin || {};
    return {
      id: WM.utils.uid('trash'),
      kind: kind,
      entityId: String(entityId),
      groupId: String(groupId || WM.utils.uid('trashgrp')),
      deletedAt: deletedAt || nowIso(),
      origin: {
        tabId: String(o.tabId || ''),
        categoryId: String(o.categoryId || ''),
        tabName: String(o.tabName || ''),
        categoryName: String(o.categoryName || '')
      },
      payload: payload,
      previousBundleId: String(previousBundleId || '')
    };
  }

  function makeBundleTrashEntry(bundle, tabName) {
    return {
      id: WM.utils.uid('trash'),
      kind: 'bundle',
      entityId: bundle.id,
      groupId: WM.utils.uid('trashgrp'),
      deletedAt: nowIso(),
      origin: { tabId: '', categoryId: '', tabName: tabName || '', categoryName: '' },
      payload: cloneJson(bundle),
      previousBundleId: ''
    };
  }

  /* Отвязывает позиции от кредитов; опустевший кредит уходит в корзину со снимком до отвязки */
  function detachItemsFromBundles(items, tabName) {
    var snapshots = {};
    (items || []).forEach(function (it) {
      var bundle = getBundleForItem(it.id);
      if (bundle) {
        if (!snapshots[bundle.id]) snapshots[bundle.id] = cloneJson(bundle);
        bundle.itemIds = bundle.itemIds.filter(function (id) { return id !== it.id; });
        bundle.updatedAt = nowIso();
      }
      it.bundleId = null;
    });
    Object.keys(snapshots).forEach(function (bundleId) {
      var live = state.creditBundles.find(function (b) { return b.id === bundleId; });
      if (live && live.itemIds.length === 0) {
        state.creditBundles = state.creditBundles.filter(function (b) { return b.id !== bundleId; });
        markDeleted(bundleId);
        upsertTrashEntry(makeBundleTrashEntry(snapshots[bundleId], tabName));
      }
    });
  }

  /* Возвращает привязку восстановленной позиции к кредиту, при необходимости поднимая кредит из корзины */
  function rebindRestoredItem(item, bundleId) {
    if (!item || !bundleId) return;
    var bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
    if (!bundle) {
      var bundleEntry = (state.trash || []).find(function (t) {
        return t.kind === 'bundle' && t.entityId === bundleId;
      });
      if (bundleEntry && restoreBundleEntry(bundleEntry)) {
        state.trash = state.trash.filter(function (t) { return t.id !== bundleEntry.id; });
        bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
      }
    }
    if (bundle) {
      if (bundle.itemIds.indexOf(item.id) === -1) bundle.itemIds.push(item.id);
      bundle.updatedAt = nowIso();
      item.bundleId = bundle.id;
    }
  }

  /* Нормализация восстановленной позиции из снимка корзины */
  function normalizeRestoredItem(raw, categoryId) {
    var item = cloneJson(raw);
    item.categoryId = String(categoryId || '');
    item.bundleId = null;
    item.title = String(item.title || 'Untitled').trim() || 'Untitled';
    item.price = WM.utils.toNumber(item.price);
    item.checked = !!item.checked;
    // Дату покупки сохраняем из снимка, иначе восстановление сдвинуло бы её на «сейчас»
    item.checkedAt = item.checked ? String(item.checkedAt || item.updatedAt || '') : '';
    item.archived = !!item.archived;
    item.archivedAt = item.archived ? String(item.archivedAt || '') : '';
    item.archiveUpdatedAt = String(item.archiveUpdatedAt || '');
    item.priority = String(item.priority || 'medium');
    item.store = String(item.store || WM.CONFIG.STORES[0]);
    item.link = WM.utils.sanitizeUrl(item.link);
    item.note = String(item.note || '').trim();
    item.images = sanitizeImages(item.images);
    item.createdAt = item.createdAt || nowIso();
    item.updatedAt = nowIso();
    return item;
  }

  /* Живая вкладка для восстановления: по id, затем по имени, затем первая */
  function resolveTargetTab(origin) {
    var o = origin || {};
    var byId = state.tabs.find(function (t) { return t.id === o.tabId; });
    if (byId) return byId;
    var nameKey = normalizeName(o.tabName);
    if (nameKey) {
      var byName = state.tabs.find(function (t) { return normalizeName(t.name) === nameKey; });
      if (byName) return byName;
    }
    // Вкладка могла уже лежать в корзине: переиспользуем её id, а не создаём дубль
    var trashed = state.trash.filter(function (e) {
      if (e.kind !== 'tab') return false;
      if (o.tabId && e.entityId === o.tabId) return true;
      return !!(nameKey && e.payload && normalizeName(e.payload.name) === nameKey);
    });
    if (trashed.length > 0) {
      var chosen = trashed.sort(function (a, b) {
        return (Date.parse(b.deletedAt || '') || 0) - (Date.parse(a.deletedAt || '') || 0);
      })[0];
      var restored = {
        id: String((chosen.payload && chosen.payload.id) || chosen.entityId),
        name: String((chosen.payload && chosen.payload.name) || o.tabName || 'Restored').trim() || 'Restored',
        updatedAt: nowIso(),
        categories: [],
        items: []
      };
      state.tabs.push(restored);
      state.trash = state.trash.filter(function (e) { return trashed.indexOf(e) === -1; });
      removeTombstone(restored.id);
      lastRestoreParents.tab = restored.name;
      return restored;
    }
    return state.tabs[0] || null;
  }

  /* Живая категория: по id, затем по имени в этой вкладке, затем запись из корзины, иначе создать */
  function resolveTargetCategory(tab, origin) {
    var o = origin || {};
    var byId = tab.categories.find(function (c) { return c.id === o.categoryId; });
    if (byId) return byId;
    var nameKey = normalizeName(o.categoryName);
    if (nameKey) {
      var byName = tab.categories.find(function (c) { return normalizeName(c.name) === nameKey; });
      if (byName) return byName;
    }
    // Категория могла уже лежать в корзине: переиспользуем её id, а не создаём дубль
    var trashed = state.trash.filter(function (e) {
      if (e.kind !== 'category') return false;
      var sameTab = !e.origin || !e.origin.tabId || e.origin.tabId === tab.id ||
        (e.origin.tabName && normalizeName(e.origin.tabName) === normalizeName(tab.name));
      if (!sameTab) return false;
      if (o.categoryId && e.entityId === o.categoryId) return true;
      return !!(nameKey && e.payload && normalizeName(e.payload.name) === nameKey);
    });
    if (trashed.length > 0) {
      var chosen = trashed.sort(function (a, b) {
        return (Date.parse(b.deletedAt || '') || 0) - (Date.parse(a.deletedAt || '') || 0);
      })[0];
      var restoredCat = {
        id: String((chosen.payload && chosen.payload.id) || chosen.entityId),
        name: String((chosen.payload && chosen.payload.name) || o.categoryName || 'General').trim() || 'General',
        collapsed: false,
        budget: WM.utils.toNumber(chosen.payload && chosen.payload.budget),
        updatedAt: nowIso()
      };
      tab.categories.push(restoredCat);
      state.trash = state.trash.filter(function (e) { return trashed.indexOf(e) === -1; });
      removeTombstone(restoredCat.id);
      tab.updatedAt = nowIso();
      lastRestoreParents.category = restoredCat.name;
      return restoredCat;
    }
    var created = {
      id: WM.utils.uid('cat'),
      name: String(o.categoryName || 'General').trim() || 'General',
      collapsed: false,
      budget: 0,
      updatedAt: nowIso()
    };
    tab.categories.push(created);
    return created;
  }

  function restoreItemEntry(entry) {
    if (findItemAcrossTabs(entry.entityId)) return false;
    var payload = entry.payload;
    if (!payload || typeof payload !== 'object') return false;

    var targetTab = resolveTargetTab(entry.origin);
    if (!targetTab) return false;
    var cat = resolveTargetCategory(targetTab, entry.origin);

    var item = normalizeRestoredItem(payload, cat.id);
    item.id = entry.entityId;
    targetTab.items.push(item);
    targetTab.updatedAt = nowIso();
    removeTombstone(item.id);

    rebindRestoredItem(item, entry.previousBundleId);
    return true;
  }

  function restoreCategoryEntry(entry) {
    var payload = entry.payload;
    if (!payload || typeof payload !== 'object') return false;
    var targetTab = resolveTargetTab(entry.origin);
    if (!targetTab) return false;

    var catId = String(payload.id || entry.entityId);
    if (targetTab.categories.some(function (c) { return c.id === catId; })) {
      removeTombstone(catId);
      return true;
    }
    // Одноимённая категория уже есть: дубль не создаём, запись считаем восстановленной
    var nameKey = normalizeName(payload.name);
    if (nameKey && targetTab.categories.some(function (c) { return normalizeName(c.name) === nameKey; })) {
      removeTombstone(catId);
      targetTab.updatedAt = nowIso();
      return true;
    }

    targetTab.categories.push({
      id: catId,
      name: String(payload.name || 'Category').trim() || 'Category',
      collapsed: false,
      budget: WM.utils.toNumber(payload.budget),
      updatedAt: nowIso()
    });
    removeTombstone(catId);
    targetTab.updatedAt = nowIso();
    return true;
  }

  function restoreTabEntry(entry) {
    var payload = entry.payload;
    if (!payload || typeof payload !== 'object') return false;
    var tabId = String(payload.id || entry.entityId);

    if (state.tabs.some(function (t) { return t.id === tabId; })) {
      removeTombstone(tabId);
      return true;
    }
    // Вкладка с таким именем уже есть: дубль не создаём, запись считаем восстановленной
    var nameKey = normalizeName(payload.name);
    var sameNameTab = nameKey ? state.tabs.find(function (t) { return normalizeName(t.name) === nameKey; }) : null;
    if (sameNameTab) {
      removeTombstone(tabId);
      sameNameTab.updatedAt = nowIso();
      return true;
    }

    state.tabs.push({
      id: tabId,
      name: String(payload.name || 'Restored').trim() || 'Restored',
      updatedAt: nowIso(),
      categories: [],
      items: []
    });
    removeTombstone(tabId);
    return true;
  }

  function restoreBundleEntry(entry) {
    var payload = entry.payload;
    if (!payload || !payload.id) return false;
    if (state.creditBundles.some(function (b) { return b.id === entry.entityId; })) return false;

    var availableIds = (payload.itemIds || []).filter(function (id) {
      var found = findItemAcrossTabs(id);
      return !!(found && !found.item.bundleId);
    });
    if (availableIds.length === 0) return false;

    var restored = sanitizeBundle(payload, nowIso());
    restored.id = entry.entityId;
    restored.itemIds = availableIds;
    restored.updatedAt = nowIso();
    state.creditBundles.push(restored);
    availableIds.forEach(function (id) {
      var found = findItemAcrossTabs(id);
      if (found) found.item.bundleId = restored.id;
    });
    removeTombstone(restored.id);
    return true;
  }

  /* Восстановление подписки из снимка корзины */
  function restoreSubscriptionEntry(entry) {
    var payload = entry.payload;
    if (!payload || !payload.id) return false;
    if (state.subscriptions.some(function (s) { return s.id === entry.entityId; })) return false;

    var restored = sanitizeSubscription(payload, nowIso());
    restored.id = entry.entityId;
    restored.updatedAt = nowIso();
    state.subscriptions.push(restored);
    removeTombstone(restored.id);
    return true;
  }

  /* Восстановление одной записи без сохранения: успешная запись сразу убирается из корзины */
  function restoreEntryInternal(entry) {
    if (!entry) return false;
    lastRestoreParents = { category: '', tab: '' };
    var ok = false;
    if (entry.kind === 'item') ok = restoreItemEntry(entry);
    else if (entry.kind === 'category') ok = restoreCategoryEntry(entry);
    else if (entry.kind === 'tab') ok = restoreTabEntry(entry);
    else if (entry.kind === 'bundle') ok = restoreBundleEntry(entry);
    else if (entry.kind === 'subscription') ok = restoreSubscriptionEntry(entry);
    if (!ok) return false;
    state.trash = (state.trash || []).filter(function (t) { return t.id !== entry.id; });
    return true;
  }

  /* Возвращает позиции её кредит из корзины, если это возможно; false - кредит не восстановлен */
  function restoreItemBundle(itemEntry) {
    if (!itemEntry || itemEntry.kind !== 'item' || !itemEntry.previousBundleId) return true;
    var found = findItemAcrossTabs(itemEntry.entityId);
    if (!found) return true;
    var item = found.item;
    var bundleId = itemEntry.previousBundleId;
    var bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
    if (!bundle) {
      var bundleEntry = (state.trash || []).find(function (t) {
        return t.kind === 'bundle' && t.entityId === bundleId;
      });
      if (bundleEntry && restoreEntryInternal(bundleEntry)) {
        bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
      }
    }
    if (!bundle) return false;
    if (bundle.itemIds.indexOf(item.id) === -1) bundle.itemIds.push(item.id);
    bundle.updatedAt = nowIso();
    item.bundleId = bundle.id;
    return true;
  }

  var LAST_TAB_KEY = 'wm_checklist_last_tab_v1';

  function rememberLastTab(tabId) {
    lastNonAllTabId = tabId;
    try { localStorage.setItem(LAST_TAB_KEY, tabId); } catch (e) {}
  }

  function loadLastTab() {
    if (lastNonAllTabId) return lastNonAllTabId;
    try { lastNonAllTabId = localStorage.getItem(LAST_TAB_KEY) || ''; } catch (e) { lastNonAllTabId = ''; }
    return lastNonAllTabId;
  }

  /* Текст, который эта вкладка последней записала: расхождение с диском значит, что писала другая вкладка */
  var lastSavedText = null;

  function load() {
    try {
      var text = localStorage.getItem(WM.CONFIG.STORAGE_KEY);
      if (text) {
        state = sanitizeState(JSON.parse(text));
        lastSavedText = text;
        return state;
      }
    } catch (e) {}
    state = createDefaultState();
    return state;
  }

  /* После намеренного сброса в другой вкладке: база - сам сброс, а из памяти
     возвращаем только сущности, отредактированные строго позже сброса.
     Иначе старая вкладка воскресила бы всё удалённое одной поздней правкой. */
  function reapplyNewerThanReset(resetRaw, memoryRaw) {
    var base = sanitizeState(resetRaw);
    var memory = sanitizeState(memoryRaw);
    var resetTs = parseTs(base.updatedAt);
    var merged = mergeStates(memory, base);
    var baseTabIds = {};
    var baseCatIds = {};
    base.tabs.forEach(function (t) {
      baseTabIds[t.id] = true;
      t.categories.forEach(function (c) { baseCatIds[c.id] = true; });
    });

    // Оригинальные отметки: слияние поднимает updatedAt спасённых сущностей до «сейчас»,
    // и по ним нельзя отличить старую запись от правки, сделанной после сброса
    var memoryItemTs = {};
    var memoryCatTs = {};
    var memoryTabTs = {};
    memory.tabs.forEach(function (t) {
      memoryTabTs[t.id] = parseTs(t.updatedAt);
      t.categories.forEach(function (c) { memoryCatTs[c.id] = parseTs(c.updatedAt); });
      t.items.forEach(function (it) { memoryItemTs[it.id] = parseTs(it.updatedAt); });
    });

    var keptItemIds = {};
    merged.tabs.forEach(function (t) {
      t.items = t.items.filter(function (it) {
        var ts = memoryItemTs[it.id] !== undefined ? memoryItemTs[it.id] : parseTs(it.updatedAt);
        if (ts <= resetTs) return false;
        keptItemIds[it.id] = true;
        return true;
      });
      t.categories = t.categories.filter(function (c) {
        if (baseCatIds[c.id]) return true;
        var ts = memoryCatTs[c.id] !== undefined ? memoryCatTs[c.id] : 0;
        if (ts > resetTs) return true;
        // Категория нужна живой позиции, даже если сама старше сброса
        return t.items.some(function (it) { return it.categoryId === c.id; });
      });
    });

    merged.tabs = merged.tabs.filter(function (t) {
      if (baseTabIds[t.id]) return true;
      var ts = memoryTabTs[t.id] !== undefined ? memoryTabTs[t.id] : parseTs(t.updatedAt);
      if (ts > resetTs) return true;
      return t.items.length > 0 || t.categories.length > 0;
    });
    if (merged.tabs.length === 0) merged.tabs = base.tabs;
    if (!merged.tabs.some(function (t) { return t.id === merged.activeTabId; })) {
      merged.activeTabId = merged.tabs[0].id;
    }

    merged.creditBundles = merged.creditBundles.filter(function (b) {
      if (parseTs(b.updatedAt) <= resetTs) return false;
      b.itemIds = b.itemIds.filter(function (id) { return !!keptItemIds[id]; });
      return b.itemIds.length > 0;
    });

    merged.subscriptions = merged.subscriptions.filter(function (s) {
      return parseTs(s.updatedAt) > resetTs;
    });

    // Корзина, отметки очистки и tombstone до сброса не возвращаются
    merged.trash = merged.trash.filter(function (entry) { return parseTs(entry.deletedAt) > resetTs; });
    Object.keys(merged.trashPurged).forEach(function (key) {
      if (parseTs(merged.trashPurged[key]) <= resetTs) delete merged.trashPurged[key];
    });
    if (parseTs(merged.trashClearedAt) <= resetTs) merged.trashClearedAt = '';
    Object.keys(merged.deleted).forEach(function (id) {
      if (parseTs(merged.deleted[id]) <= resetTs) delete merged.deleted[id];
    });

    return sanitizeState(merged);
  }

  /* Перед записью забираем чужие правки из localStorage, иначе эта вкладка их перетрёт */
  function mergeDiskBeforePersist() {
    var text;
    try { text = localStorage.getItem(WM.CONFIG.STORAGE_KEY); } catch (e) { return; }
    if (!text || text === lastSavedText) return;
    var disk;
    try { disk = JSON.parse(text); } catch (e) { return; }
    if (!disk || typeof disk !== 'object') return;
    if (isResetState(disk)) {
      // Намеренный сброс применяем, если он не старше; при равенстве отметок побеждает
      // явная очистка, иначе старая вкладка воскресила бы удалённое в ту же миллисекунду
      if (parseTs(disk.updatedAt) >= parseTs(state.updatedAt)) {
        state = reapplyNewerThanReset(sanitizeState(disk), state);
      }
      return;
    }
    state = mergeStates(state, disk);
  }

  /* Публичная обёртка слияния с диском без записи: нужна тестам и проверкам */
  function mergeDiskState() {
    mergeDiskBeforePersist();
  }

  function hasClearPending() {
    try { return localStorage.getItem(CLEAR_PENDING_KEY) === '1'; } catch (e) { return false; }
  }

  function clearClearPending() {
    try { localStorage.removeItem(CLEAR_PENDING_KEY); } catch (e) {}
  }

  function persist(skipNotify, keepUpdatedAt, skipDiskMerge) {
    if (!skipDiskMerge) mergeDiskBeforePersist();
    if (!keepUpdatedAt) {
      state.updatedAt = nowIso();
    }
    var saved = true;
    try {
      var text = JSON.stringify(state);
      localStorage.setItem(WM.CONFIG.STORAGE_KEY, text);
      lastSavedText = text;
      lastPersistError = null;
    } catch (e) {
      // Данные остаются в памяти, интерфейс продолжает работать
      saved = false;
      var repeated = !!lastPersistError;
      lastPersistError = { at: nowIso(), key: WM.CONFIG.STORAGE_KEY, error: String(e && e.name || e) };
      // Подписчиков дёргаем только на первой ошибке серии, чтобы не спамить тостами
      if (!repeated) {
        persistErrorListeners.forEach(function (fn) { fn(lastPersistError); });
      }
    }
    if (!skipNotify) {
      onChangeListeners.forEach(function (fn) { fn(state); });
    }
    return saved;
  }

  function isAllTabActive() {
    return state.activeTabId === WM.CONFIG.ALL_TAB_ID;
  }

  function getActiveTab() {
    for (var i = 0; i < state.tabs.length; i++) {
      if (state.tabs[i].id === state.activeTabId) return state.tabs[i];
    }
    if (!isAllTabActive()) {
      state.activeTabId = state.tabs[0].id;
    }
    return state.tabs[0];
  }

  function getTotalItemsCount() {
    var total = 0;
    state.tabs.forEach(function (t) { total += t.items.length; });
    return total;
  }

  function calculateAllTabsTotals() {
    var spentTotal = 0;
    var spentCash = 0;
    var spentCredit = 0;
    var monthlyCreditTotal = 0;
    var activeCreditsCount = 0;
    var plannedTotal = 0;
    var plannedCash = 0;
    var plannedCredit = 0;
    var totalItemsCount = 0;
    var checkedItemsCount = 0;

    var allItemsById = {};
    var bundledItemSet = {};
    state.creditBundles.forEach(function (b) {
      b.itemIds.forEach(function (id) { bundledItemSet[id] = b.id; });
    });

    state.tabs.forEach(function (tab) {
      tab.items.forEach(function (it) {
        allItemsById[it.id] = it;
        if (it.archived) return;
        totalItemsCount++;
        if (it.checked) checkedItemsCount++;
        if (bundledItemSet[it.id]) return;
        plannedTotal += it.price;
        plannedCash += it.price;
        if (it.checked) {
          spentTotal += it.price;
          spentCash += it.price;
        }
      });
    });

    state.creditBundles.forEach(function (b) {
      // Доля кредита считается только по неархивным позициям
      var baseSum = 0;
      var liveSum = 0;
      var allCount = 0;
      var liveCount = 0;
      b.itemIds.forEach(function (id) {
        var it = allItemsById[id];
        if (!it) return;
        allCount++;
        baseSum += it.price;
        if (!it.archived) {
          liveCount++;
          liveSum += it.price;
        }
      });
      var share = baseSum > 0 ? (liveSum / baseSum) : (allCount > 0 ? (liveCount / allCount) : 0);
      if (share <= 0) return;

      var shareTotal = WM.utils.toNumber(b.totalAmount * share);
      var shareMonthly = WM.utils.toNumber(b.monthlyPayment * share);
      plannedTotal += shareTotal;
      plannedCredit += shareTotal;
      if (b.checked || b.paidOff) {
        spentTotal += shareTotal;
        spentCredit += shareTotal;
      }
      if (b.checked && !b.paidOff) {
        activeCreditsCount++;
        if (b.type !== 'grace') {
          monthlyCreditTotal += shareMonthly;
        }
      }
    });

    return {
      spentTotal: WM.utils.toNumber(spentTotal),
      spentCash: WM.utils.toNumber(spentCash),
      spentCredit: WM.utils.toNumber(spentCredit),
      monthlyCreditTotal: WM.utils.toNumber(monthlyCreditTotal),
      activeCreditsCount: activeCreditsCount,
      plannedTotal: WM.utils.toNumber(plannedTotal),
      plannedCash: WM.utils.toNumber(plannedCash),
      plannedCredit: WM.utils.toNumber(plannedCredit),
      checkedItemsCount: checkedItemsCount,
      totalItemsCount: totalItemsCount
    };
  }

  function findItemAcrossTabs(itemId) {
    for (var i = 0; i < state.tabs.length; i++) {
      var tab = state.tabs[i];
      for (var j = 0; j < tab.items.length; j++) {
        if (tab.items[j].id === itemId) {
          return { tab: tab, item: tab.items[j] };
        }
      }
    }
    return null;
  }

  function getBundleForItem(itemId) {
    for (var i = 0; i < state.creditBundles.length; i++) {
      if (state.creditBundles[i].itemIds.indexOf(itemId) !== -1) {
        return state.creditBundles[i];
      }
    }
    return null;
  }

  function getBundleDetails(bundle) {
    var items = [];
    var tabNames = [];
    var tabSeen = {};
    var baseSum = 0;

    bundle.itemIds.forEach(function (id) {
      var found = findItemAcrossTabs(id);
      if (found) {
        items.push(found);
        baseSum += found.item.price;
        if (!tabSeen[found.tab.id]) {
          tabSeen[found.tab.id] = true;
          tabNames.push(found.tab.name);
        }
      }
    });

    return {
      items: items,
      tabNames: tabNames,
      isCrossTab: tabNames.length > 1,
      isSingleItem: items.length === 1,
      baseSum: WM.utils.toNumber(baseSum)
    };
  }

  function cloneItem(it, newCategoryId, forceNewId) {
    var ts = nowIso();
    return {
      id: forceNewId ? WM.utils.uid('item') : it.id,
      categoryId: newCategoryId,
      title: it.title,
      price: it.price,
      checked: it.checked,
      checkedAt: it.checked ? String(it.checkedAt || it.updatedAt || '') : '',
      archived: forceNewId ? false : !!it.archived,
      archivedAt: forceNewId ? '' : String(it.archivedAt || ''),
      archiveUpdatedAt: forceNewId ? '' : String(it.archiveUpdatedAt || ''),
      priority: it.priority,
      store: it.store,
      link: it.link,
      note: it.note,
      images: sanitizeImages(it.images),
      bundleId: forceNewId ? null : it.bundleId,
      createdAt: forceNewId ? ts : it.createdAt,
      updatedAt: ts
    };
  }

  function calculateTabTotals(tab) {
    var spentTotal = 0;
    var spentCash = 0;
    var spentCredit = 0;
    var monthlyCreditTotal = 0;
    var activeCreditsCount = 0;
    var plannedTotal = 0;
    var plannedCash = 0;
    var plannedCredit = 0;
    var totalItemsCount = 0;
    var checkedItemsCount = 0;

    var tabItemSet = {};
    tab.items.forEach(function (it) {
      if (it.archived) return;
      tabItemSet[it.id] = it;
      totalItemsCount++;
      if (it.checked) checkedItemsCount++;
    });

    var bundledItemSet = {};
    state.creditBundles.forEach(function (b) {
      b.itemIds.forEach(function (id) { bundledItemSet[id] = b.id; });
    });

    tab.items.forEach(function (it) {
      if (it.archived) return;
      if (bundledItemSet[it.id]) return;
      plannedTotal += it.price;
      plannedCash += it.price;
      if (it.checked) {
        spentTotal += it.price;
        spentCash += it.price;
      }
    });

    state.creditBundles.forEach(function (b) {
      var tabIdsInBundle = b.itemIds.filter(function (id) { return !!tabItemSet[id]; });
      if (tabIdsInBundle.length === 0) return;

      var details = getBundleDetails(b);
      var tabBaseSum = 0;
      tabIdsInBundle.forEach(function (id) {
        tabBaseSum += tabItemSet[id].price;
      });

      var share = details.baseSum > 0
        ? (tabBaseSum / details.baseSum)
        : (tabIdsInBundle.length / b.itemIds.length);

      var shareTotal = WM.utils.toNumber(b.totalAmount * share);
      var shareMonthly = WM.utils.toNumber(b.monthlyPayment * share);

      plannedTotal += shareTotal;
      plannedCredit += shareTotal;

      if (b.checked || b.paidOff) {
        spentTotal += shareTotal;
        spentCredit += shareTotal;
      }
      if (b.checked && !b.paidOff) {
        activeCreditsCount++;
        if (b.type !== 'grace') {
          monthlyCreditTotal += shareMonthly;
        }
      }
    });

    return {
      spentTotal: WM.utils.toNumber(spentTotal),
      spentCash: WM.utils.toNumber(spentCash),
      spentCredit: WM.utils.toNumber(spentCredit),
      monthlyCreditTotal: WM.utils.toNumber(monthlyCreditTotal),
      activeCreditsCount: activeCreditsCount,
      plannedTotal: WM.utils.toNumber(plannedTotal),
      plannedCash: WM.utils.toNumber(plannedCash),
      plannedCredit: WM.utils.toNumber(plannedCredit),
      checkedItemsCount: checkedItemsCount,
      totalItemsCount: totalItemsCount
    };
  }

  function calculateGlobalCredits() {
    var records = [];
    var monthlyTotal = 0;
    var graceTotal = 0;
    var nearestGrace = null;
    var totalDebtRemaining = 0;
    var activeCount = 0;
    var paidOffCount = 0;

    state.creditBundles.forEach(function (b) {
      var details = getBundleDetails(b);
      var overpay = Math.round((b.totalAmount - details.baseSum) * 100) / 100;
      var sched = b.type !== 'grace' ? WM.utils.calcCreditSchedule(b.startDate, b.months, b.monthlyPayment, b.totalAmount, b.firstPaymentDate) : null;
      var grace = b.type === 'grace' ? WM.utils.calcGraceStatus(b.dueDate) : null;
      var isPaidOff = !!b.paidOff;
      var remaining = isPaidOff ? 0 : (sched ? sched.remainingAmount : b.totalAmount);

      if (isPaidOff) paidOffCount++;

      records.push({
        id: b.id,
        tabNames: details.tabNames,
        isSingleItem: details.isSingleItem,
        title: b.name,
        type: b.type,
        customType: b.customType,
        checked: !!b.checked,
        paidOff: isPaidOff,
        paidOffAt: b.paidOffAt || '',
        baseSum: details.baseSum,
        totalAmount: b.totalAmount,
        overpay: overpay,
        months: b.months,
        monthlyPayment: b.type === 'grace' ? 0 : b.monthlyPayment,
        startDate: b.startDate,
        firstPaymentDate: b.firstPaymentDate,
        dueDate: b.dueDate,
        schedule: sched,
        graceStatus: grace,
        remainingAmount: remaining,
        itemsList: details.items
      });

      if (b.checked && !isPaidOff) {
        activeCount++;
        totalDebtRemaining += remaining;
        if (b.type === 'grace') {
          graceTotal += b.totalAmount;
          if (grace && (!nearestGrace || grace.dueDate < nearestGrace.dueDate)) {
            nearestGrace = grace;
          }
        } else {
          monthlyTotal += b.monthlyPayment;
        }
      }
    });

    var limit = WM.utils.toNumber(state.cardLimit);
    var remainingDebt = WM.utils.toNumber(totalDebtRemaining);
    var cardAvailable = limit > 0 ? Math.round((limit - remainingDebt) * 100) / 100 : 0;
    var limitPct = limit > 0 ? Math.min(100, Math.max(0, Math.round((remainingDebt / limit) * 100))) : 0;

    var monthlySum = WM.utils.toNumber(monthlyTotal);

    return {
      records: records,
      activeCount: activeCount,
      paidOffCount: paidOffCount,
      monthlyTotal: monthlySum,
      graceTotal: WM.utils.toNumber(graceTotal),
      nearestGrace: nearestGrace,
      totalDebtRemaining: remainingDebt,
      cardLimit: limit,
      cardAvailable: cardAvailable,
      limitPct: limitPct
    };
  }

  /* Общая нагрузка на доход: кредиты плюс подписки, без двойного счёта */
  function calculateIncomeLoad() {
    var credits = calculateGlobalCredits();
    var subs = calculateSubscriptionTotals();
    var income = WM.utils.toNumber(state.monthlyIncome);
    var obligations = WM.utils.monthlyFinanceTotal(credits.monthlyTotal, subs.monthly);
    // toNumber обрезает минус, поэтому остаток округляем напрямую: он бывает отрицательным
    var left = Math.round((income - obligations) * 100) / 100;
    return {
      income: income,
      obligations: obligations,
      loadPct: income > 0 ? Math.round((obligations / income) * 1000) / 10 : 0,
      left: left,
      hasIncome: income > 0
    };
  }

  /* Итоги подписок: только активные, месячный и годовой эквивалент, ближайшая дата */
  function calculateSubscriptionTotals() {
    var monthlyRaw = 0;
    var activeCount = 0;
    var nearestDate = '';

    state.subscriptions.forEach(function (s) {
      if (!s.active) return;
      activeCount++;
      monthlyRaw += WM.utils.calcSubscriptionMonthly(s.amount, s.period);
      if (s.nextDate && (!nearestDate || s.nextDate < nearestDate)) nearestDate = s.nextDate;
    });

    var monthly = Math.round(monthlyRaw * 100) / 100;
    return {
      monthly: monthly,
      yearly: Math.round(monthly * 12 * 100) / 100,
      activeCount: activeCount,
      totalCount: state.subscriptions.length,
      nearestDate: nearestDate
    };
  }

  /* Аналитика трат за диапазон: купленные позиции, доли кредитов и подписки.
     Границы inclusive, 0 означает отсутствие ограничения. */
  function calculateAnalytics(range) {
    var fromMs = range && isFinite(Number(range.fromMs)) ? Number(range.fromMs) : 0;
    var toMs = range && isFinite(Number(range.toMs)) ? Number(range.toMs) : 0;

    var itemIndex = {};
    state.tabs.forEach(function (tab) {
      tab.items.forEach(function (it) { itemIndex[it.id] = { tab: tab, item: it }; });
    });

    // Доля суммы кредита на каждую его позицию: price / сумма цен позиций кредита
    var creditShareByItem = {};
    state.creditBundles.forEach(function (b) {
      var present = [];
      var baseSum = 0;
      b.itemIds.forEach(function (id) {
        var found = itemIndex[id];
        if (!found) return;
        present.push(found.item);
        baseSum += found.item.price;
      });
      if (present.length === 0) return;
      present.forEach(function (it) {
        var share = baseSum > 0 ? (it.price / baseSum) : (1 / present.length);
        creditShareByItem[it.id] = b.totalAmount * share;
      });
    });

    var catMap = {};
    var tabMap = {};
    var cashRaw = 0;
    var creditRaw = 0;
    var itemsCount = 0;
    var tr = (WM.i18n && WM.i18n.t) ? WM.i18n.t : null;

    state.tabs.forEach(function (tab) {
      tab.items.forEach(function (it) {
        if (!it.checked || !it.checkedAt) return;
        var ts = parseTs(it.checkedAt);
        if (!ts) return;
        if (fromMs && ts < fromMs) return;
        if (toMs && ts > toMs) return;

        var isCredit = Object.prototype.hasOwnProperty.call(creditShareByItem, it.id);
        var amount = isCredit ? creditShareByItem[it.id] : it.price;

        var catId = 'common_general';
        var catName = '';
        if (it.categoryId) {
          var cat = tab.categories.find(function (c) { return c.id === it.categoryId; });
          if (cat) {
            catId = cat.id;
            catName = cat.name;
          }
        }
        if (!catName) catName = tr ? tr('common_general') : 'General';

        if (!catMap[catId]) catMap[catId] = { id: catId, name: catName, total: 0, count: 0 };
        catMap[catId].total += amount;
        catMap[catId].count++;

        if (!tabMap[tab.id]) tabMap[tab.id] = { id: tab.id, name: tab.name, total: 0, count: 0 };
        tabMap[tab.id].total += amount;
        tabMap[tab.id].count++;

        if (isCredit) creditRaw += amount;
        else cashRaw += amount;
        itemsCount++;
      });
    });

    function toRows(map) {
      return Object.keys(map).map(function (key) {
        var row = map[key];
        return { id: row.id, name: row.name, total: WM.utils.toNumber(row.total), count: row.count };
      }).sort(function (a, b) {
        if (b.total !== a.total) return b.total - a.total;
        return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
      });
    }

    var subMap = {};
    var subsMonthlyRaw = 0;
    state.subscriptions.forEach(function (s) {
      if (!s.active) return;
      var monthly = WM.utils.calcSubscriptionMonthly(s.amount, s.period);
      subsMonthlyRaw += monthly;
      var key = normalizeName(s.name) || s.name;
      if (!subMap[key]) subMap[key] = { name: s.name, monthly: 0 };
      subMap[key].monthly += monthly;
    });
    var subscriptions = Object.keys(subMap).map(function (key) {
      return { name: subMap[key].name, monthly: WM.utils.toNumber(subMap[key].monthly) };
    }).sort(function (a, b) {
      if (b.monthly !== a.monthly) return b.monthly - a.monthly;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });

    var cashTotal = WM.utils.toNumber(cashRaw);
    var creditTotal = WM.utils.toNumber(creditRaw);
    return {
      byCategory: toRows(catMap),
      byTab: toRows(tabMap),
      subscriptions: subscriptions,
      subsMonthly: WM.utils.toNumber(subsMonthlyRaw),
      cashTotal: cashTotal,
      creditTotal: creditTotal,
      grandTotal: WM.utils.toNumber(cashTotal + creditTotal),
      itemsCount: itemsCount
    };
  }

  /* Уникальное имя при импорте: базовое, при совпадении - с суффиксом и номером */
  function uniqueImportedName(base, exists) {
    var name = String(base || '').trim().slice(0, 100) || 'Imported';
    if (!exists(name)) return name;
    var suffix = (WM.i18n && WM.i18n.t) ? WM.i18n.t('share_import_suffix') : '';
    if (!suffix || suffix === 'share_import_suffix') suffix = '(импорт)';
    function numbered(n) {
      // "(импорт)" -> "(импорт 2)", суффикс без скобок -> "суффикс 2"
      if (suffix.charAt(suffix.length - 1) === ')') {
        return suffix.slice(0, -1) + ' ' + n + ')';
      }
      return suffix + ' ' + n;
    }
    var candidate = name + ' ' + suffix;
    var n = 2;
    while (exists(candidate)) {
      candidate = name + ' ' + numbered(n);
      n++;
    }
    return candidate;
  }

  /* Из общего снимка берём максимум одно https-фото, dbx:// не переносим */
  function firstSharedImage(list) {
    if (!Array.isArray(list)) return [];
    for (var i = 0; i < list.length; i++) {
      var url = WM.utils.sanitizeImageUrl(list[i]);
      if (url && /^https?:\/\//i.test(url)) return [url];
    }
    return [];
  }

  WM.storage = {
    load: load,
    getState: function () { return state; },
    isAllTabActive: isAllTabActive,
    getActiveTab: getActiveTab,
    getTotalItemsCount: getTotalItemsCount,
    findItemAcrossTabs: findItemAcrossTabs,
    getBundleForItem: getBundleForItem,
    getBundleDetails: getBundleDetails,
    calculateTabTotals: calculateTabTotals,
    calculateAllTabsTotals: calculateAllTabsTotals,
    calculateGlobalCredits: calculateGlobalCredits,
    calculateSubscriptionTotals: calculateSubscriptionTotals,
    calculateIncomeLoad: calculateIncomeLoad,
    calculateAnalytics: calculateAnalytics,

    getPrefs: function () {
      if (!state.prefs) state.prefs = createDefaultPrefs();
      return state.prefs;
    },

    getCurrency: function () {
      var p = state.prefs || createDefaultPrefs();
      return p.currency || WM.CONFIG.CURRENCY || '₼';
    },

    setCurrency: function (symbol) {
      var clean = String(symbol || '').trim().slice(0, 5);
      if (!clean) return false;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      state.prefs.currency = clean;
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    getBackupReminderDays: function () {
      var p = state.prefs || createDefaultPrefs();
      return Number(p.backupReminderDays) || 0;
    },

    getBackupReminderOptions: function () {
      return BACKUP_REMINDER_DAYS.slice();
    },

    getBackupReminderLabelKey: function (days) {
      return BACKUP_REMINDER_LABEL_KEYS[Number(days)] || 'gen_backup_every';
    },

    setBackupReminderDays: function (days) {
      var n = Number(days);
      if (BACKUP_REMINDER_DAYS.indexOf(n) === -1) n = 0;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      state.prefs.backupReminderDays = n;
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    getStores: function (includeHidden) {
      var p = state.prefs || createDefaultPrefs();
      var list = Array.isArray(p.stores) ? p.stores : createDefaultStores();
      return includeHidden ? list.slice() : list.filter(function (s) { return !s.hidden; });
    },

    ensureStoreInPrefs: function (storeName) {
      var clean = String(storeName || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key) return null;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      var found = state.prefs.stores.find(function (s) { return normalizeName(s.name) === key; });
      if (found) {
        if (found.hidden) {
          found.hidden = false;
          state.metaUpdatedAt = nowIso();
        }
        return found;
      }
      var created = { id: WM.utils.uid('st'), name: clean, hidden: false, builtin: false };
      state.prefs.stores.push(created);
      state.metaUpdatedAt = nowIso();
      return created;
    },

    addCustomStore: function (name) {
      var clean = String(name || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key) return null;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      if (state.prefs.stores.some(function (s) { return normalizeName(s.name) === key; })) {
        return null;
      }
      var created = { id: WM.utils.uid('st'), name: clean, hidden: false, builtin: false };
      state.prefs.stores.push(created);
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return created;
    },

    renameStore: function (storeId, newName) {
      var clean = String(newName || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key || !state.prefs) return false;
      var target = state.prefs.stores.find(function (s) { return s.id === storeId; });
      if (!target) return false;
      var dup = state.prefs.stores.some(function (s) {
        return s.id !== storeId && normalizeName(s.name) === key;
      });
      if (dup) return false;
      var oldKey = normalizeName(target.name);
      target.name = clean;
      // Обновляем название магазина на всех существующих карточках
      var ts = nowIso();
      state.tabs.forEach(function (t) {
        t.items.forEach(function (it) {
          if (normalizeName(it.store) === oldKey) {
            it.store = clean;
            it.updatedAt = ts;
          }
        });
      });
      state.metaUpdatedAt = ts;
      persist(false, false);
      return true;
    },

    toggleStoreHidden: function (storeId) {
      if (!state.prefs) return false;
      var target = state.prefs.stores.find(function (s) { return s.id === storeId; });
      if (!target) return false;
      target.hidden = !target.hidden;
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    deleteStore: function (storeId) {
      if (!state.prefs) return false;
      var target = state.prefs.stores.find(function (s) { return s.id === storeId; });
      if (!target || target.builtin) return false;
      state.prefs.stores = state.prefs.stores.filter(function (s) { return s.id !== storeId; });
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    getCreditTypePrefs: function () {
      var p = state.prefs || createDefaultPrefs();
      var hiddenMap = {};
      (p.hiddenCreditTypes || []).forEach(function (id) { hiddenMap[id] = true; });
      var tr = (WM.i18n && WM.i18n.t) ? WM.i18n.t : function (k) { return k; };
      var builtins = [
        { id: 'installment', label: tr('credit_type_installment_full'), shortLabel: tr('credit_type_installment'), hidden: !!hiddenMap['installment'] },
        { id: 'ninja', label: tr('credit_type_ninja_full'), shortLabel: tr('credit_type_ninja'), hidden: !!hiddenMap['ninja'] },
        { id: 'grace', label: tr('credit_type_grace'), shortLabel: tr('credit_type_grace_short'), hidden: !!hiddenMap['grace'] }
      ];
      return {
        builtins: builtins,
        customs: Array.isArray(p.customCreditTypes) ? p.customCreditTypes.slice() : []
      };
    },

    getNinjaRates: function () {
      var p = state.prefs || createDefaultPrefs();
      return sanitizeNinjaRates(p.ninjaRates);
    },

    setNinjaRate: function (term, pct) {
      var m = parseInt(term, 10);
      if (WM.CONFIG.NINJA_TERMS.indexOf(m) === -1) return false;
      var val = parseFloat(pct);
      if (!isFinite(val) || val < 0 || val > 500) return false;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      state.prefs.ninjaRates = sanitizeNinjaRates(state.prefs.ninjaRates);
      state.prefs.ninjaRates[m] = Math.round(val * 100) / 100;
      persist(true, false);
      return true;
    },

    resetNinjaRates: function () {
      if (!state.prefs) state.prefs = createDefaultPrefs();
      state.prefs.ninjaRates = createDefaultNinjaRates();
      persist(true, false);
      return true;
    },

    toggleBuiltinCreditHidden: function (typeId) {
      var allowed = ['installment', 'ninja', 'grace'];
      if (allowed.indexOf(typeId) === -1) return false;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      var idx = state.prefs.hiddenCreditTypes.indexOf(typeId);
      if (idx === -1) state.prefs.hiddenCreditTypes.push(typeId);
      else state.prefs.hiddenCreditTypes.splice(idx, 1);
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    ensureCustomCreditType: function (name) {
      var clean = String(name || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key) return null;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      var found = state.prefs.customCreditTypes.find(function (c) { return normalizeName(c.name) === key; });
      if (found) return found;
      var created = { id: WM.utils.uid('ct'), name: clean, hidden: false };
      state.prefs.customCreditTypes.push(created);
      state.metaUpdatedAt = nowIso();
      return created;
    },

    addCustomCreditType: function (name) {
      var clean = String(name || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key) return null;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      if (state.prefs.customCreditTypes.some(function (c) { return normalizeName(c.name) === key; })) {
        return null;
      }
      var created = { id: WM.utils.uid('ct'), name: clean, hidden: false };
      state.prefs.customCreditTypes.push(created);
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return created;
    },

    renameCustomCreditType: function (ctId, newName) {
      var clean = String(newName || '').trim();
      var key = normalizeName(clean);
      if (!clean || !key || !state.prefs) return false;
      var target = state.prefs.customCreditTypes.find(function (c) { return c.id === ctId; });
      if (!target) return false;
      var dup = state.prefs.customCreditTypes.some(function (c) {
        return c.id !== ctId && normalizeName(c.name) === key;
      });
      if (dup) return false;
      var oldKey = normalizeName(target.name);
      target.name = clean;
      var ts = nowIso();
      state.creditBundles.forEach(function (b) {
        if (b.type === 'custom' && normalizeName(b.customType) === oldKey) {
          b.customType = clean;
          b.updatedAt = ts;
        }
      });
      state.metaUpdatedAt = ts;
      persist(false, false);
      return true;
    },

    toggleCustomCreditHidden: function (ctId) {
      if (!state.prefs) return false;
      var target = state.prefs.customCreditTypes.find(function (c) { return c.id === ctId; });
      if (!target) return false;
      target.hidden = !target.hidden;
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    deleteCustomCreditType: function (ctId) {
      if (!state.prefs) return false;
      state.prefs.customCreditTypes = state.prefs.customCreditTypes.filter(function (c) { return c.id !== ctId; });
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },
    mergeStates: mergeStates,

    /* Импорт read-only снимка: только вкладки, категории и позиции.
       Настройки, кредиты, доход, корзина и подписки не импортируются никогда. */
    importSharedSnapshot: function (snapshot, opts) {
      var snap = (snapshot && typeof snapshot === 'object') ? snapshot : null;
      if (!snap || snap.v !== 1 || !Array.isArray(snap.c)) return null;

      var rawCount = 0;
      snap.c.forEach(function (c) {
        if (c && Array.isArray(c.i)) rawCount += c.i.length;
      });
      if (rawCount === 0) return null;

      var options = opts || {};
      var mode = options.mode === 'merge' ? 'merge' : 'author';
      var targetId = String(options.targetTabId || 'new');
      var targetTab = null;

      if (targetId === 'new') {
        var tabName = uniqueImportedName(String(snap.n || '').trim() || WM.i18n.t('share_default_tab_name'), function (name) {
          return state.tabs.some(function (t) { return normalizeName(t.name) === normalizeName(name); });
        });
        targetTab = createEmptyTab(tabName);
        state.tabs.push(targetTab);
      } else {
        targetTab = state.tabs.find(function (t) { return t.id === targetId; });
        if (!targetTab) return null;
      }

      var ts = nowIso();
      var importedCount = 0;
      var categoryIds = [];
      var allowedPriorities = ['critical', 'very_important', 'medium', 'desirable', 'optional'];

      function addItem(raw, categoryId) {
        if (importedCount >= 200) return;
        var it = (raw && typeof raw === 'object') ? raw : {};
        var checked = it.k === 1 || it.k === true;
        var priority = String(it.r || '');
        targetTab.items.push({
          id: WM.utils.uid('item'),
          categoryId: categoryId,
          title: String(it.t || '').trim().slice(0, 200) || 'Untitled',
          price: WM.utils.toNumber(it.p),
          checked: checked,
          checkedAt: checked ? ts : '',
          archived: false,
          archivedAt: '',
          archiveUpdatedAt: '',
          priority: allowedPriorities.indexOf(priority) !== -1 ? priority : 'medium',
          store: String(it.s || '').trim().slice(0, 100) || WM.CONFIG.STORES[0],
          link: WM.utils.sanitizeUrl(it.l),
          note: String(it.q || '').trim().slice(0, 500),
          images: firstSharedImage(it.g),
          bundleId: null,
          createdAt: ts,
          updatedAt: ts
        });
        importedCount++;
      }

      if (mode === 'merge') {
        var mergeCat = options.mergeCategoryId
          ? targetTab.categories.find(function (c) { return c.id === options.mergeCategoryId; })
          : null;
        if (!mergeCat) {
          mergeCat = {
            id: WM.utils.uid('cat'),
            name: uniqueImportedName(String((snap.c[0] && snap.c[0].n) || 'Imported'), function (name) {
              return targetTab.categories.some(function (c) { return normalizeName(c.name) === normalizeName(name); });
            }),
            collapsed: false,
            budget: 0,
            updatedAt: ts
          };
          targetTab.categories.push(mergeCat);
        }
        categoryIds.push(mergeCat.id);
        snap.c.forEach(function (cat) {
          if (!cat || !Array.isArray(cat.i)) return;
          cat.i.forEach(function (raw) { addItem(raw, mergeCat.id); });
        });
      } else {
        snap.c.forEach(function (cat) {
          if (!cat || typeof cat !== 'object' || !Array.isArray(cat.i) || cat.i.length === 0) return;
          if (importedCount >= 200) return;
          var created = {
            id: WM.utils.uid('cat'),
            name: uniqueImportedName(String(cat.n || '').trim() || 'Imported', function (name) {
              return targetTab.categories.some(function (c) { return normalizeName(c.name) === normalizeName(name); });
            }),
            collapsed: false,
            budget: 0,
            updatedAt: ts
          };
          targetTab.categories.push(created);
          categoryIds.push(created.id);
          cat.i.forEach(function (raw) { addItem(raw, created.id); });
        });
      }

      if (importedCount === 0) {
        if (targetId === 'new') {
          state.tabs = state.tabs.filter(function (t) { return t.id !== targetTab.id; });
        }
        return null;
      }

      targetTab.updatedAt = ts;
      state.activeTabId = targetTab.id;
      persist(false, false);
      return { tabId: targetTab.id, categoryIds: categoryIds };
    },

    hasTabName: function (name, excludeTabId) {
      var key = normalizeName(name);
      if (!key) return false;
      return state.tabs.some(function (t) {
        return t.id !== excludeTabId && normalizeName(t.name) === key;
      });
    },

    hasCategoryName: function (name, excludeCatId, tabId) {
      var key = normalizeName(name);
      if (!key) return false;
      var tab = tabId
        ? state.tabs.find(function (t) { return t.id === tabId; })
        : getActiveTab();
      if (!tab) return false;
      return tab.categories.some(function (c) {
        return c.id !== excludeCatId && normalizeName(c.name) === key;
      });
    },

    onChange: function (fn) {
      onChangeListeners.push(fn);
    },

    /* Подписка на ошибки записи в localStorage (например, переполнение квоты) */
    onPersistError: function (fn) {
      if (typeof fn === 'function') persistErrorListeners.push(fn);
    },

    getLastPersistError: function () { return lastPersistError; },

    /* Последний показанный уровень заполнения: чтобы не повторять тост после перезагрузки */
    getStorageWarnLevel: function () {
      try { return localStorage.getItem(STORAGE_WARN_KEY) || ''; } catch (e) { return ''; }
    },

    setStorageWarnLevel: function (level) {
      try {
        if (level && level !== 'ok') localStorage.setItem(STORAGE_WARN_KEY, level);
        else localStorage.removeItem(STORAGE_WARN_KEY);
      } catch (e) {}
    },

    isResetState: isResetState,
    reapplyNewerThanReset: reapplyNewerThanReset,
    mergeDiskState: mergeDiskState,

    /* Маркер неотправленной очистки: storage владеет ключом, sync только спрашивает */
    hasClearPending: hasClearPending,
    clearClearPending: clearClearPending,

    replaceState: function (newRaw, skipSyncNotify) {
      state = sanitizeState(newRaw);
      persist(skipSyncNotify, true, true);
      return state;
    },

    mergeRemoteState: function (remoteRaw) {
      state = mergeStates(state, remoteRaw);
      persist(true, true, true);
      return state;
    },

    /* После слияния с более новым облаком: локальная отметка принимает удалённую,
       иначе следующая проверка снова сочтёт локальное новее и отправит push */
    adoptRemoteTimestamp: function (ts) {
      if (!ts) return;
      state.updatedAt = String(ts);
      persist(true, true);
    },

    /* Слияние файла с сохранением локальных настроек, мета-полей и активной вкладки */
    mergeImportedState: function (raw) {
      var prefs = state.prefs;
      var activeTabId = state.activeTabId;
      var cardLimit = state.cardLimit;
      var monthlyIncome = state.monthlyIncome;
      var metaUpdatedAt = state.metaUpdatedAt;
      state = mergeStates(state, raw);
      state.prefs = prefs;
      state.cardLimit = cardLimit;
      state.monthlyIncome = monthlyIncome;
      state.metaUpdatedAt = metaUpdatedAt;
      state.activeTabId = (activeTabId === WM.CONFIG.ALL_TAB_ID || state.tabs.some(function (t) { return t.id === activeTabId; }))
        ? activeTabId
        : state.tabs[0].id;
      // Уведомляем подписчиков: импорт должен попасть в авто-отправку, иначе облако затрёт его
      persist(false, true, true);
      return state;
    },

    resetAll: function () {
      // Пока очистка не ушла в облако, push не должен сливать удалённое обратно.
      // В local-режиме отправлять некуда: маркер только завис бы навсегда
      var provider = (WM.sync && WM.sync.getProvider) ? WM.sync.getProvider() : 'local';
      if (provider !== 'local') {
        try { localStorage.setItem(CLEAR_PENDING_KEY, '1'); } catch (e) {}
      }
      state = createDefaultState();
      persist(false, false, true);
      return state;
    },

    setCardLimit: function (amount) {
      state.cardLimit = WM.utils.toNumber(amount);
      state.metaUpdatedAt = nowIso();
      persist(false, false);
    },

    setMonthlyIncome: function (amount) {
      state.monthlyIncome = WM.utils.toNumber(amount);
      state.metaUpdatedAt = nowIso();
      persist(false, false);
    },

    setActiveTab: function (tabId) {
      if (tabId === WM.CONFIG.ALL_TAB_ID || state.tabs.some(function (t) { return t.id === tabId; })) {
        state.activeTabId = tabId;
        if (tabId !== WM.CONFIG.ALL_TAB_ID) rememberLastTab(tabId);
        persist(true, true);
      }
    },

    /* Последняя обычная вкладка: нужна для запуска из share, когда открыт режим «Все» */
    getLastNonAllTabId: function () {
      var saved = loadLastTab();
      if (saved && state.tabs.some(function (t) { return t.id === saved; })) {
        return saved;
      }
      if (state.activeTabId !== WM.CONFIG.ALL_TAB_ID && state.tabs.some(function (t) { return t.id === state.activeTabId; })) {
        return state.activeTabId;
      }
      return state.tabs[0] ? state.tabs[0].id : '';
    },

    addTab: function (name) {
      var tab = createEmptyTab(name);
      state.tabs.push(tab);
      state.activeTabId = tab.id;
      persist(false, false);
      return tab;
    },

    renameTab: function (tabId, name) {
      var tab = state.tabs.find(function (t) { return t.id === tabId; });
      if (!tab) return;
      tab.name = name.trim() || tab.name;
      tab.updatedAt = nowIso();
      persist(false, false);
    },

    moveTab: function (tabId, delta) {
      var idx = state.tabs.findIndex(function (t) { return t.id === tabId; });
      if (idx === -1) return false;
      var target = idx + delta;
      if (target < 0 || target >= state.tabs.length) return false;
      var item = state.tabs.splice(idx, 1)[0];
      state.tabs.splice(target, 0, item);
      persist(false, false);
      return true;
    },

    reorderTab: function (fromIdx, toIdx) {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= state.tabs.length || toIdx >= state.tabs.length) return false;
      var item = state.tabs.splice(fromIdx, 1)[0];
      state.tabs.splice(toIdx, 0, item);
      persist(false, false);
      return true;
    },

    moveTabToTrash: function (tabId) {
      if (state.tabs.length <= 1) return null;
      var tab = state.tabs.find(function (t) { return t.id === tabId; });
      if (!tab) return null;

      var deletedAt = nowIso();
      var groupId = WM.utils.uid('trashgrp');
      var tabEntry = makeTrashEntry('tab', tab.id,
        { id: tab.id, name: tab.name, updatedAt: tab.updatedAt },
        { tabId: tab.id, categoryId: '', tabName: tab.name, categoryName: '' },
        groupId, deletedAt);
      var entries = [tabEntry];

      tab.categories.forEach(function (c) {
        entries.push(makeTrashEntry('category', c.id,
          { id: c.id, name: c.name, collapsed: !!c.collapsed, budget: WM.utils.toNumber(c.budget), updatedAt: c.updatedAt },
          { tabId: tab.id, categoryId: c.id, tabName: tab.name, categoryName: c.name },
          groupId, deletedAt));
      });
      tab.items.forEach(function (it) {
        var cat = tab.categories.find(function (c) { return c.id === it.categoryId; });
        var bundle = getBundleForItem(it.id);
        entries.push(makeTrashEntry('item', it.id, cloneJson(it),
          { tabId: tab.id, categoryId: it.categoryId, tabName: tab.name, categoryName: cat ? cat.name : '' },
          groupId, deletedAt, bundle ? bundle.id : ''));
      });

      markDeleted(tab.id);
      tab.categories.forEach(function (c) { markDeleted(c.id); });
      detachItemsFromBundles(tab.items, tab.name);
      tab.items.forEach(function (it) { markDeleted(it.id); });

      state.tabs = state.tabs.filter(function (t) { return t.id !== tabId; });
      if (state.activeTabId === tabId) {
        state.activeTabId = state.tabs[0].id;
      }
      entries.forEach(upsertTrashEntry);
      persist(false, false);
      return tabEntry;
    },

    addCategory: function (name) {
      var tab = getActiveTab();
      var cat = { id: WM.utils.uid('cat'), name: name.trim() || 'New category', collapsed: false, budget: 0, updatedAt: nowIso() };
      tab.categories.push(cat);
      persist(false, false);
      return cat;
    },

    renameCategory: function (catId, name) {
      var tab = getActiveTab();
      var cat = tab.categories.find(function (c) { return c.id === catId; });
      if (!cat) return;
      cat.name = name.trim() || cat.name;
      cat.updatedAt = nowIso();
      persist(false, false);
    },

    /* Необязательный лимит категории: 0 означает «лимита нет» */
    setCategoryBudget: function (catId, amount) {
      var tab = getActiveTab();
      var cat = tab.categories.find(function (c) { return c.id === catId; });
      if (!cat) return false;
      cat.budget = WM.utils.toNumber(amount);
      cat.updatedAt = nowIso();
      persist(false, false);
      return true;
    },

    toggleCategoryCollapse: function (catId) {
      var tab = getActiveTab();
      var cat = tab.categories.find(function (c) { return c.id === catId; });
      if (!cat) return;
      cat.collapsed = !cat.collapsed;
      persist(true, true);
    },

    setAllCategoriesCollapsed: function (collapsed) {
      var tab = getActiveTab();
      if (!tab || tab.categories.length === 0) return;
      tab.categories.forEach(function (c) { c.collapsed = !!collapsed; });
      persist(true, true);
    },

    moveCategory: function (catId, delta) {
      var tab = getActiveTab();
      var idx = tab.categories.findIndex(function (c) { return c.id === catId; });
      if (idx === -1) return false;
      var target = idx + delta;
      if (target < 0 || target >= tab.categories.length) return false;
      var item = tab.categories.splice(idx, 1)[0];
      tab.categories.splice(target, 0, item);
      persist(false, false);
      return true;
    },

    reorderCategory: function (fromIdx, toIdx) {
      var tab = getActiveTab();
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= tab.categories.length || toIdx >= tab.categories.length) return false;
      var item = tab.categories.splice(fromIdx, 1)[0];
      tab.categories.splice(toIdx, 0, item);
      persist(false, false);
      return true;
    },

    moveCategoryToTrash: function (catId) {
      var tab = getActiveTab();
      var cat = tab.categories.find(function (c) { return c.id === catId; });
      if (!cat) return null;
      var items = tab.items.filter(function (it) { return it.categoryId === catId; });

      var deletedAt = nowIso();
      var groupId = WM.utils.uid('trashgrp');
      var catEntry = makeTrashEntry('category', cat.id,
        { id: cat.id, name: cat.name, collapsed: !!cat.collapsed, budget: WM.utils.toNumber(cat.budget), updatedAt: cat.updatedAt },
        { tabId: tab.id, categoryId: cat.id, tabName: tab.name, categoryName: cat.name },
        groupId, deletedAt);
      var itemEntries = items.map(function (it) {
        var bundle = getBundleForItem(it.id);
        return makeTrashEntry('item', it.id, cloneJson(it),
          { tabId: tab.id, categoryId: cat.id, tabName: tab.name, categoryName: cat.name },
          groupId, deletedAt, bundle ? bundle.id : '');
      });

      markDeleted(catId);
      items.forEach(function (it) { markDeleted(it.id); });
      detachItemsFromBundles(items, tab.name);
      tab.categories = tab.categories.filter(function (c) { return c.id !== catId; });
      tab.items = tab.items.filter(function (it) { return it.categoryId !== catId; });
      upsertTrashEntry(catEntry);
      itemEntries.forEach(upsertTrashEntry);
      persist(false, false);
      return catEntry;
    },

    transferCategory: function (catId, targetTabId, mode) {
      var srcTab = getActiveTab();
      var dstTab = state.tabs.find(function (t) { return t.id === targetTabId; });
      if (!dstTab || dstTab.id === srcTab.id) return false;

      var cat = srcTab.categories.find(function (c) { return c.id === catId; });
      if (!cat) return false;

      var isCopy = mode === 'copy';
      var existingDstCat = dstTab.categories.find(function (c) {
        return normalizeName(c.name) === normalizeName(cat.name);
      });
      var targetCat = existingDstCat;
      if (!targetCat) {
        targetCat = { id: WM.utils.uid('cat'), name: cat.name, collapsed: false, budget: cat.budget, updatedAt: nowIso() };
        dstTab.categories.push(targetCat);
      } else if (!isCopy) {
        // При переносе категория переезжает целиком, её лимит важнее старого
        targetCat.budget = WM.utils.toNumber(cat.budget);
        targetCat.updatedAt = nowIso();
      }

      var catItems = srcTab.items.filter(function (it) { return it.categoryId === catId; });
      catItems.forEach(function (it) {
        dstTab.items.push(cloneItem(it, targetCat.id, isCopy));
      });

      if (!isCopy) {
        markDeleted(catId);
        srcTab.categories = srcTab.categories.filter(function (c) { return c.id !== catId; });
        srcTab.items = srcTab.items.filter(function (it) { return it.categoryId !== catId; });
      }

      persist(false, false);
      return true;
    },

    transferItem: function (itemId, targetTabId, targetCatIdOrNew, mode) {
      var foundSrc = findItemAcrossTabs(itemId);
      var srcTab = foundSrc ? foundSrc.tab : getActiveTab();
      var dstTab = state.tabs.find(function (t) { return t.id === targetTabId; });
      if (!dstTab || !foundSrc || dstTab.id === srcTab.id) return false;

      var item = foundSrc.item;

      var dstCatId = targetCatIdOrNew;
      if (!dstCatId || dstCatId === '__create_same__') {
        var srcCat = srcTab.categories.find(function (c) { return c.id === item.categoryId; });
        var catName = srcCat ? srcCat.name : 'General';
        var existingDstCat = dstTab.categories.find(function (c) {
          return c.name.toLowerCase() === catName.toLowerCase();
        });
        if (existingDstCat) {
          dstCatId = existingDstCat.id;
        } else {
          var created = { id: WM.utils.uid('cat'), name: catName, collapsed: false, updatedAt: nowIso() };
          dstTab.categories.push(created);
          dstCatId = created.id;
        }
      }

      var isCopy = mode === 'copy';
      dstTab.items.push(cloneItem(item, dstCatId, isCopy));

      if (!isCopy) {
        srcTab.items = srcTab.items.filter(function (it) { return it.id !== itemId; });
      }

      persist(false, false);
      return true;
    },

    saveItem: function (payload) {
      var foundExisting = payload.id ? findItemAcrossTabs(payload.id) : null;
      var tab = foundExisting ? foundExisting.tab : getActiveTab();
      var existing = foundExisting ? foundExisting.item : null;
      var ts = nowIso();

      if (existing) {
        existing.title = payload.title.trim();
        existing.categoryId = payload.categoryId;
        existing.price = WM.utils.toNumber(payload.price);
        existing.checked = !!payload.checked;
        existing.checkedAt = existing.checked ? (existing.checkedAt || ts) : '';
        existing.priority = payload.priority || 'medium';
        existing.store = payload.store || WM.CONFIG.STORES[0];
        existing.link = WM.utils.sanitizeUrl(payload.link);
        existing.note = (payload.note || '').trim();
        existing.images = sanitizeImages(payload.images);
        existing.updatedAt = ts;
        persist(false, false);
        return existing;
      }

      var item = {
        id: WM.utils.uid('item'),
        categoryId: payload.categoryId,
        title: payload.title.trim(),
        price: WM.utils.toNumber(payload.price),
        checked: !!payload.checked,
        checkedAt: payload.checked ? ts : '',
        archived: false,
        archivedAt: '',
        archiveUpdatedAt: '',
        priority: payload.priority || 'medium',
        store: payload.store || WM.CONFIG.STORES[0],
        link: WM.utils.sanitizeUrl(payload.link),
        note: (payload.note || '').trim(),
        images: sanitizeImages(payload.images),
        bundleId: null,
        createdAt: ts,
        updatedAt: ts
      };
      tab.items.push(item);
      persist(false, false);
      return item;
    },

    toggleItemChecked: function (itemId, checked) {
      var found = findItemAcrossTabs(itemId);
      if (!found) return;
      var ts = nowIso();
      found.item.checked = !!checked;
      found.item.checkedAt = checked ? (found.item.checkedAt || ts) : '';
      found.item.updatedAt = ts;
      var b = getBundleForItem(itemId);
      if (b && b.itemIds.length === 1) {
        b.checked = !!checked;
        b.updatedAt = ts;
      }
      persist(false, false);
    },

    archiveItem: function (itemId) {
      var found = findItemAcrossTabs(itemId);
      if (!found || found.item.archived) return false;
      var ts = nowIso();
      found.item.archived = true;
      found.item.archivedAt = ts;
      found.item.archiveUpdatedAt = ts;
      found.item.updatedAt = ts;
      persist(false, false);
      return true;
    },

    unarchiveItem: function (itemId) {
      var found = findItemAcrossTabs(itemId);
      if (!found || !found.item.archived) return false;
      found.item.archived = false;
      found.item.archivedAt = '';
      found.item.archiveUpdatedAt = nowIso();
      found.item.updatedAt = found.item.archiveUpdatedAt;
      persist(false, false);
      return true;
    },

    archiveCheckedItems: function (filter) {
      var count = 0;
      var ts = nowIso();
      var tabId = filter && filter.tabId ? filter.tabId : '';
      var pay = filter && filter.pay ? filter.pay : '';
      state.tabs.forEach(function (tab) {
        if (tabId && tabId !== '__all__' && tab.id !== tabId) return;
        tab.items.forEach(function (it) {
          if (!it.checked || it.archived) return;
          var inCredit = !!getBundleForItem(it.id);
          if (pay === 'credit' && !inCredit) return;
          if (pay === 'cash' && inCredit) return;
          it.archived = true;
          it.archivedAt = ts;
          it.archiveUpdatedAt = ts;
          it.updatedAt = ts;
          count++;
        });
      });
      if (count > 0) persist(false, false);
      return count;
    },

    unarchiveAll: function (filter) {
      var count = 0;
      var ts = nowIso();
      var tabId = filter && filter.tabId ? filter.tabId : '';
      var status = filter && filter.status ? filter.status : '';
      var pay = filter && filter.pay ? filter.pay : '';
      state.tabs.forEach(function (tab) {
        if (tabId && tabId !== '__all__' && tab.id !== tabId) return;
        tab.items.forEach(function (it) {
          if (!it.archived) return;
          if (status === 'unchecked' && it.checked) return;
          if (status === 'checked' && !it.checked) return;
          var inCredit = !!getBundleForItem(it.id);
          if (pay === 'credit' && !inCredit) return;
          if (pay === 'cash' && inCredit) return;
          it.archived = false;
          it.archivedAt = '';
          it.archiveUpdatedAt = ts;
          it.updatedAt = ts;
          count++;
        });
      });
      if (count > 0) persist(false, false);
      return count;
    },

    moveItemToTrash: function (itemId) {
      var found = findItemAcrossTabs(itemId);
      if (!found) return null;
      var tab = found.tab;
      var item = found.item;
      var cat = tab.categories.find(function (c) { return c.id === item.categoryId; });
      var bundle = getBundleForItem(itemId);

      var entry = makeTrashEntry('item', item.id, cloneJson(item), {
        tabId: tab.id,
        categoryId: item.categoryId,
        tabName: tab.name,
        categoryName: cat ? cat.name : ''
      }, '', '', bundle ? bundle.id : '');

      if (bundle) {
        var snapshot = cloneJson(bundle);
        bundle.itemIds = bundle.itemIds.filter(function (id) { return id !== itemId; });
        bundle.updatedAt = nowIso();
        if (bundle.itemIds.length === 0) {
          state.creditBundles = state.creditBundles.filter(function (b) { return b.id !== bundle.id; });
          markDeleted(bundle.id);
          upsertTrashEntry(makeBundleTrashEntry(snapshot, tab.name));
        }
      }

      item.bundleId = null;
      markDeleted(itemId);
      tab.items = tab.items.filter(function (it) { return it.id !== itemId; });
      upsertTrashEntry(entry);
      persist(false, false);
      return entry;
    },

    saveCreditBundle: function (payload) {
      var selectedIds = Array.isArray(payload.itemIds) ? payload.itemIds.slice() : [];
      if (selectedIds.length === 0) return null;
      var ts = nowIso();

      var bundle = payload.id
        ? state.creditBundles.find(function (b) { return b.id === payload.id; })
        : null;

      if (bundle) {
        bundle.itemIds.forEach(function (oldId) {
          if (selectedIds.indexOf(oldId) === -1) {
            var foundOld = findItemAcrossTabs(oldId);
            if (foundOld && foundOld.item.bundleId === bundle.id) {
              foundOld.item.bundleId = null;
            }
          }
        });
      }

      if (!bundle) {
        bundle = {
          id: WM.utils.uid('bundle'),
          name: '',
          type: 'installment',
          customType: '',
          itemIds: [],
          months: 0,
          monthlyPayment: 0,
          totalAmount: 0,
          startDate: '',
          firstPaymentDate: '',
          dueDate: '',
          checked: true,
          paidOff: false,
          paidOffAt: '',
          updatedAt: ts
        };
        state.creditBundles.push(bundle);
      }

      var fallbackName = 'Credit';
      if (selectedIds.length === 1) {
        var singleFound = findItemAcrossTabs(selectedIds[0]);
        if (singleFound) fallbackName = singleFound.item.title;
      }

      bundle.name = (payload.name || '').trim() || fallbackName;
      bundle.type = sanitizeCreditType(payload.type);
      bundle.customType = String(payload.customType || '').trim();
      bundle.itemIds = selectedIds;
      bundle.months = bundle.type === 'grace' ? 0 : Math.max(0, parseInt(payload.months, 10) || 0);
      bundle.monthlyPayment = bundle.type === 'grace' ? 0 : WM.utils.toNumber(payload.monthlyPayment);
      bundle.totalAmount = WM.utils.toNumber(payload.totalAmount);
      bundle.startDate = sanitizeDate(payload.startDate);
      bundle.firstPaymentDate = sanitizeDate(payload.firstPaymentDate);
      bundle.dueDate = sanitizeDate(payload.dueDate);
      bundle.checked = !!payload.checked;
      bundle.updatedAt = ts;

      selectedIds.forEach(function (id) {
        var found = findItemAcrossTabs(id);
        if (found) {
          var it = found.item;
          if (it.bundleId && it.bundleId !== bundle.id) {
            var other = state.creditBundles.find(function (b) { return b.id === it.bundleId; });
            if (other) {
              other.itemIds = other.itemIds.filter(function (x) { return x !== id; });
              other.updatedAt = ts;
              if (other.itemIds.length === 0) markDeleted(other.id);
            }
          }
          it.bundleId = bundle.id;
          if (bundle.checked) {
            it.checked = true;
            it.checkedAt = it.checkedAt || ts;
            it.updatedAt = ts;
          }
        }
      });

      state.creditBundles = state.creditBundles.filter(function (b) { return b.itemIds.length > 0; });
      persist(false, false);
      return bundle;
    },

    toggleBundleChecked: function (bundleId, checked) {
      var bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
      if (!bundle) return;
      var ts = nowIso();
      bundle.checked = !!checked;
      bundle.updatedAt = ts;
      bundle.itemIds.forEach(function (id) {
        var found = findItemAcrossTabs(id);
        if (found) {
          found.item.checked = !!checked;
          found.item.checkedAt = checked ? (found.item.checkedAt || ts) : '';
          found.item.updatedAt = ts;
        }
      });
      persist(false, false);
    },

    toggleBundlePaidOff: function (bundleId, paidOff) {
      var bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
      if (!bundle) return false;
      var ts = nowIso();
      bundle.paidOff = !!paidOff;
      bundle.paidOffAt = paidOff ? ts : '';
      if (bundle.paidOff) {
        bundle.checked = true;
        bundle.itemIds.forEach(function (id) {
          var found = findItemAcrossTabs(id);
          if (found) {
            found.item.checked = true;
            found.item.checkedAt = found.item.checkedAt || ts;
            found.item.updatedAt = ts;
          }
        });
      }
      bundle.updatedAt = ts;
      persist(false, false);
      return true;
    },

    moveBundleToTrash: function (bundleId) {
      var bundle = state.creditBundles.find(function (b) { return b.id === bundleId; });
      if (!bundle) return null;
      var entry = makeBundleTrashEntry(bundle, '');
      markDeleted(bundleId);
      bundle.itemIds.forEach(function (id) {
        var found = findItemAcrossTabs(id);
        if (found && found.item.bundleId === bundleId) {
          found.item.bundleId = null;
        }
      });
      state.creditBundles = state.creditBundles.filter(function (b) { return b.id !== bundleId; });
      upsertTrashEntry(entry);
      persist(false, false);
      return entry;
    },

    /* Подписки: отдельные сущности верхнего уровня, не связаны с кредитами */
    getSubscriptions: function () {
      return state.subscriptions.slice();
    },

    addSubscription: function (payload) {
      var p = payload || {};
      var sub = sanitizeSubscription({
        id: WM.utils.uid('sub'),
        name: p.name,
        amount: p.amount,
        period: p.period,
        nextDate: p.nextDate,
        active: p.active,
        note: p.note,
        updatedAt: nowIso()
      }, nowIso());
      state.subscriptions.push(sub);
      persist(false, false);
      return sub;
    },

    updateSubscription: function (id, payload) {
      var sub = state.subscriptions.find(function (s) { return s.id === id; });
      if (!sub) return null;
      var p = payload || {};
      var clean = sanitizeSubscription({
        id: sub.id,
        name: p.name !== undefined ? p.name : sub.name,
        amount: p.amount !== undefined ? p.amount : sub.amount,
        period: p.period !== undefined ? p.period : sub.period,
        nextDate: p.nextDate !== undefined ? p.nextDate : sub.nextDate,
        active: p.active !== undefined ? p.active : sub.active,
        note: p.note !== undefined ? p.note : sub.note,
        updatedAt: nowIso()
      }, nowIso());
      sub.name = clean.name;
      sub.amount = clean.amount;
      sub.period = clean.period;
      sub.nextDate = clean.nextDate;
      sub.active = clean.active;
      sub.note = clean.note;
      sub.updatedAt = clean.updatedAt;
      persist(false, false);
      return sub;
    },

    /* Удаление подписки сразу в корзину, как у остальных сущностей */
    deleteSubscription: function (id) {
      var sub = state.subscriptions.find(function (s) { return s.id === id; });
      if (!sub) return null;
      var entry = makeTrashEntry('subscription', sub.id, cloneJson(sub), null, '', '', '');
      markDeleted(sub.id);
      state.subscriptions = state.subscriptions.filter(function (s) { return s.id !== id; });
      upsertTrashEntry(entry);
      persist(false, false);
      return entry;
    },

    toggleSubscriptionActive: function (id) {
      var sub = state.subscriptions.find(function (s) { return s.id === id; });
      if (!sub) return false;
      sub.active = !sub.active;
      sub.updatedAt = nowIso();
      persist(false, false);
      return true;
    },

    getTrash: function () {
      return (state.trash || []).slice();
    },

    getTrashCount: function () {
      return (state.trash || []).length;
    },

    getTrashRetentionDays: function () {
      return getTrashRetentionDaysFromState();
    },

    getTrashRetentionOptions: function () {
      return TRASH_RETENTION_DAYS.slice();
    },

    setTrashRetentionDays: function (days) {
      var n = Number(days);
      if (TRASH_RETENTION_DAYS.indexOf(n) === -1) return false;
      if (!state.prefs) state.prefs = createDefaultPrefs();
      state.prefs.trashRetentionDays = n;
      state.metaUpdatedAt = nowIso();
      persist(false, false);
      return true;
    },

    restoreTrashEntry: function (entryId) {
      var entry = (state.trash || []).find(function (t) { return t.id === entryId; });
      if (!entry) return false;
      if (!restoreEntryInternal(entry)) return false;
      persist(false, false);
      return true;
    },

    /* Какие родительские сущности восстановились заодно с последней записью */
    getLastRestoreInfo: function () {
      return { category: lastRestoreParents.category, tab: lastRestoreParents.tab };
    },

    /* Восстановление всей группы одной операции удаления: оболочки, затем позиции, затем кредиты */
    restoreTrashGroup: function (groupId) {
      var gid = String(groupId || '');
      if (!gid) return null;
      var order = { tab: 0, category: 1, item: 2, bundle: 3, subscription: 4 };
      var group = (state.trash || []).filter(function (t) { return t.groupId === gid; });
      if (group.length === 0) return null;
      var primary = group.find(function (t) { return t.kind === 'tab'; }) ||
        group.find(function (t) { return t.kind === 'category'; }) ||
        group[0];
      group.sort(function (a, b) {
        var oa = order[a.kind] === undefined ? 9 : order[a.kind];
        var ob = order[b.kind] === undefined ? 9 : order[b.kind];
        if (oa !== ob) return oa - ob;
        return parseTs(a.deletedAt) - parseTs(b.deletedAt);
      });

      var restoredAny = false;
      group.forEach(function (entry) {
        if (entry.kind === 'bundle') return;
        if (restoreEntryInternal(entry)) restoredAny = true;
      });

      // Кредиты отвязанных позиций лежат отдельной группой: подтягиваем их по previousBundleId
      var bundleFailed = false;
      group.forEach(function (entry) {
        if (entry.kind !== 'item') return;
        if (!restoreItemBundle(entry)) bundleFailed = true;
      });
      group.forEach(function (entry) {
        if (entry.kind !== 'bundle') return;
        if (!(state.trash || []).some(function (t) { return t.id === entry.id; })) return;
        if (restoreEntryInternal(entry)) restoredAny = true;
        else bundleFailed = true;
      });

      persist(false, false);
      return { restored: restoredAny, kind: primary.kind, bundleFailed: bundleFailed };
    },

    purgeTrashEntry: function (entryId) {
      var entry = (state.trash || []).find(function (t) { return t.id === entryId; });
      if (!entry) return [];
      var refs = collectEntryPhotoRefs(entry);
      markTrashPurged(entry);
      state.trash = state.trash.filter(function (t) { return t.id !== entryId; });
      if (entry.kind === 'item' && entry.previousBundleId) {
        purgeOrphanBundleEntry(entry.previousBundleId);
      }
      persist(false, false);
      return refs;
    },

    purgeExpiredTrash: function (now) {
      var cutoff = (now || Date.now()) - getTrashRetentionDaysFromState() * DAY_MS;
      var refs = [];
      var kept = [];
      var linkedBundleIds = {};
      (state.trash || []).forEach(function (entry) {
        if (parseTs(entry.deletedAt) < cutoff) {
          refs = refs.concat(collectEntryPhotoRefs(entry));
          markTrashPurged(entry);
          if (entry.kind === 'item' && entry.previousBundleId) linkedBundleIds[entry.previousBundleId] = true;
        } else {
          kept.push(entry);
        }
      });
      if (kept.length === (state.trash || []).length) return [];
      state.trash = kept;
      Object.keys(linkedBundleIds).forEach(purgeOrphanBundleEntry);
      persist(false, false);
      return refs;
    },

    /* kinds - список типов для очистки по фильтру; пусто или null - вся корзина */
    emptyTrash: function (kinds) {
      var only = Array.isArray(kinds) && kinds.length > 0 ? kinds : null;
      var refs = [];
      var removed = {};
      var linkedBundleIds = {};
      var clearedTs = nowIso();
      (state.trash || []).forEach(function (entry) {
        if (only && only.indexOf(entry.kind) === -1) return;
        refs = refs.concat(collectEntryPhotoRefs(entry));
        markTrashPurged(entry);
        removed[entry.id] = true;
        if (entry.kind === 'item' && entry.previousBundleId) linkedBundleIds[entry.previousBundleId] = true;
        if (parseTs(entry.deletedAt) > parseTs(clearedTs)) clearedTs = String(entry.deletedAt);
      });
      if (Object.keys(removed).length === 0) return [];
      state.trash = state.trash.filter(function (t) { return !removed[t.id]; });
      Object.keys(linkedBundleIds).forEach(purgeOrphanBundleEntry);
      // Общая отметка только для полной очистки: фильтр не должен блокировать другие типы
      if (!only) state.trashClearedAt = clearedTs;
      persist(false, false);
      return refs;
    }
  };
})(window);

/* ==========================================================================
   WM_CHECKLIST - ОТРИСОВКА ИНТЕРФЕЙСА, КАРТОЧЕК И ПАНЕЛИ «ВСЕ КРЕДИТЫ»
   ========================================================================== */
(function (global) {
  'use strict';

  var WM = (global.WMChecklist = global.WMChecklist || {});

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function createPencilIcon() {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');

    var p1 = document.createElementNS(svgNS, 'path');
    p1.setAttribute('d', 'M12 20h9');
    var p2 = document.createElementNS(svgNS, 'path');
    p2.setAttribute('d', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z');

    svg.appendChild(p1);
    svg.appendChild(p2);
    return svg;
  }

  function createEyeIcon(isHidden) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');

    if (isHidden) {
      var p1 = document.createElementNS(svgNS, 'path');
      p1.setAttribute('d', 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94');
      var p2 = document.createElementNS(svgNS, 'path');
      p2.setAttribute('d', 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19');
      var p3 = document.createElementNS(svgNS, 'line');
      p3.setAttribute('x1', '1'); p3.setAttribute('y1', '1'); p3.setAttribute('x2', '23'); p3.setAttribute('y2', '23');
      svg.appendChild(p1); svg.appendChild(p2); svg.appendChild(p3);
    } else {
      var p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z');
      var c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '3');
      svg.appendChild(p); svg.appendChild(c);
    }
    return svg;
  }

  function createTrashIcon() {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');
    var p1 = document.createElementNS(svgNS, 'polyline');
    p1.setAttribute('points', '3 6 5 6 21 6');
    var p2 = document.createElementNS(svgNS, 'path');
    p2.setAttribute('d', 'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6');
    var p3 = document.createElementNS(svgNS, 'path');
    p3.setAttribute('d', 'M10 11v6');
    var p4 = document.createElementNS(svgNS, 'path');
    p4.setAttribute('d', 'M14 11v6');
    svg.appendChild(p1); svg.appendChild(p2); svg.appendChild(p3); svg.appendChild(p4);
    return svg;
  }

  function createArchiveIcon(isRestore) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ico');
    svg.setAttribute('aria-hidden', 'true');

    var lid = document.createElementNS(svgNS, 'rect');
    lid.setAttribute('x', '2'); lid.setAttribute('y', '4');
    lid.setAttribute('width', '20'); lid.setAttribute('height', '5');
    lid.setAttribute('rx', '1');
    var box = document.createElementNS(svgNS, 'path');
    box.setAttribute('d', 'M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9');
    svg.appendChild(lid);
    svg.appendChild(box);

    if (isRestore) {
      var arrow = document.createElementNS(svgNS, 'path');
      arrow.setAttribute('d', 'M12 18v-5');
      var head = document.createElementNS(svgNS, 'path');
      head.setAttribute('d', 'm9 16 3-3 3 3');
      svg.appendChild(arrow);
      svg.appendChild(head);
    } else {
      var slot = document.createElementNS(svgNS, 'path');
      slot.setAttribute('d', 'M10 13h4');
      svg.appendChild(slot);
    }
    return svg;
  }

  function syncCurrencyLabels() {
    var cur = WM.utils.getCurrency();
    document.querySelectorAll('.js-currency-symbol').forEach(function (n) {
      n.textContent = cur;
    });
  }

  function createStoreBadge(storeName, link) {
    var safeLink = WM.utils.sanitizeUrl(link);
    if (safeLink) {
      var a = document.createElement('a');
      a.className = 'badge badge-store-link';
      a.href = safeLink;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = (storeName || WM.i18n.t('store_link_fallback')) + ' ↗';
      a.title = WM.i18n.t('tip_open_store');
      a.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      return a;
    }
    return el('span', 'badge badge-store', storeName);
  }

  function createCreditBadge(type, customType, prefixName) {
    var label = WM.utils.getCreditTypeLabel(type, customType, true);
    var fullText = prefixName ? (label + ': ' + prefixName) : label;
    var cls = 'badge ';
    if (type === 'grace') cls += 'badge-grace';
    else if (type === 'ninja') cls += 'badge-ninja';
    else if (prefixName) cls += 'badge-bundle';
    else cls += 'badge-credit';
    return el('span', cls, fullText);
  }

  function createMetricSpan(label, value) {
    var span = el('span');
    var text = String(label);
    if (!/[:：]\s*$/.test(text)) text += ': ';
    span.appendChild(document.createTextNode(text));
    span.appendChild(el('strong', '', value));
    return span;
  }

  function appendScheduleOrGraceBlock(container, opts) {
    if (opts.paidOff) {
      var pWrap = el('div', 'credit-progress-wrap');
      var paidDateStr = opts.paidOffAt ? WM.utils.formatDate(String(opts.paidOffAt).slice(0, 10)) : '';
      var paidLabel = paidDateStr
        ? WM.i18n.t('credits_status_paid_off_date', { date: paidDateStr })
        : WM.i18n.t('credits_status_paid_off');
      pWrap.appendChild(el('span', 'bundle-ok', paidLabel));
      container.appendChild(pWrap);
      return;
    }

    if (opts.type === 'grace') {
      var grace = WM.utils.calcGraceStatus(opts.dueDate);
      if (!grace) return;
      var gWrap = el('div', 'credit-progress-wrap');
      var cls = grace.isOverdue ? 'bundle-danger' : (grace.isUrgent ? 'bundle-overpay' : 'bundle-ok');
      gWrap.appendChild(el('span', cls, WM.i18n.t('drawer_due_until', { date: grace.dueFormatted, status: grace.statusText })));
      container.appendChild(gWrap);
      return;
    }

    var sched = WM.utils.calcCreditSchedule(opts.startDate, opts.months, opts.monthlyPayment, opts.totalAmount, opts.firstPaymentDate);
    if (!sched) return;

    var wrap = el('div', 'credit-progress-wrap');
    wrap.appendChild(createMetricSpan(WM.i18n.t('drawer_issued'), WM.i18n.t('drawer_issued_range', { start: sched.startFormatted, end: sched.endFormatted })));

    if (sched.isFinished) {
      wrap.appendChild(el('span', 'bundle-ok', WM.i18n.t('drawer_status_paid', { m: sched.totalMonths })));
    } else {
      var remText = WM.i18n.t('drawer_remaining_of', { rem: sched.remainingMonths, tot: sched.totalMonths });
      if (sched.remainingAmount > 0) {
        remText += ' (~' + WM.utils.formatMoney(sched.remainingAmount) + ')';
      }
      wrap.appendChild(createMetricSpan(WM.i18n.t('drawer_remaining_payments'), remText));
      // Следующий платёж показываем только по активному кредиту с заданной датой первого платежа
      if (opts.checked && opts.firstPaymentDate) {
        var nextPayment = WM.utils.nextCreditPaymentDate(opts.firstPaymentDate, opts.months);
        if (nextPayment) {
          wrap.appendChild(createMetricSpan(WM.i18n.t('credit_next_payment'), WM.utils.formatDate(nextPayment)));
        }
      }
    }

    var track = el('div', 'credit-progress-track');
    var fill = el('div', 'credit-progress-fill' + (sched.isFinished ? ' done' : ''));
    fill.style.width = sched.paidPct + '%';
    track.appendChild(fill);
    wrap.appendChild(track);

    container.appendChild(wrap);
  }

  // Количество позиций, не скрытых в архив
  function activeItemsCount(tab) {
    return (tab.items || []).filter(function (it) { return !it.archived; }).length;
  }

  function renderTabs(state, handlers) {
    var allBtn = document.getElementById('allTabBtn');
    var allCount = document.getElementById('allTabCount');
    var isAll = state.activeTabId === WM.CONFIG.ALL_TAB_ID;
    if (allBtn) allBtn.classList.toggle('active', isAll);
    var allItemsCount = 0;
    state.tabs.forEach(function (t) { allItemsCount += activeItemsCount(t); });
    if (allCount) allCount.textContent = String(allItemsCount);
    // Видимый счётчик входит в доступное имя и подсказку
    if (allBtn) {
      var allLabel = WM.i18n.t('nav_all_title') + ' (' + allItemsCount + ')';
      allBtn.setAttribute('aria-label', allLabel);
      allBtn.setAttribute('title', allLabel);
    }

    var container = document.getElementById('tabsList');
    container.innerHTML = '';

    state.tabs.forEach(function (tab) {
      var btn = el('button', 'tab-chip' + (!isAll && tab.id === state.activeTabId ? ' active' : ''));
      btn.type = 'button';
      btn.appendChild(el('span', '', tab.name));
      btn.appendChild(el('span', 'tab-chip-count', String(activeItemsCount(tab))));
      btn.addEventListener('click', function () {
        handlers.onSelectTab(tab.id);
      });
      container.appendChild(btn);
    });
  }

  function renderSummary(tab, isAllMode, state) {
    var totals = isAllMode ? WM.storage.calculateAllTabsTotals() : WM.storage.calculateTabTotals(tab);
    var fmt = WM.utils.formatMoney;

    /* Карточка «На месяц»: глобальные обязательства и остаток дохода */
    var income = WM.utils.toNumber(state.monthlyIncome);
    var money = WM.storage.calculateIncomeLoad();

    var monthlyValue = document.getElementById('statMonthly');
    document.getElementById('statMonthlyTitle').textContent =
      WM.i18n.t(money.hasIncome ? 'sum_free_title' : 'sum_obligations_title');
    monthlyValue.textContent = fmt(money.hasIncome ? money.left : money.obligations);
    monthlyValue.classList.toggle('is-negative', money.hasIncome && money.left < 0);
    document.getElementById('statMonthlyMeta').textContent = money.hasIncome
      ? WM.i18n.t('sum_free_meta', { i: fmt(income) })
      : WM.i18n.t('sum_income_hint');

    /* Прогресс списка: отмечено из всех и оплачено из плана в текущей области */
    var totalCount = totals.totalItemsCount || 0;
    var checkedCount = totals.checkedItemsCount || 0;
    var pct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;
    var scopeLabel = isAllMode ? WM.i18n.t('sum_scope_all') : tab.name;

    document.getElementById('statProgressTitle').textContent =
      WM.i18n.t('sum_progress_title', { scope: scopeLabel });
    document.getElementById('statProgress').textContent =
      WM.i18n.t('sum_progress_count', { a: checkedCount, b: totalCount });
    document.getElementById('statProgressFill').style.width = pct + '%';
    document.getElementById('statProgressMeta').textContent =
      WM.i18n.t('sum_progress_meta', { spent: fmt(totals.spentTotal), planned: fmt(totals.plannedTotal) });

    document.getElementById('footerStats').textContent = isAllMode
      ? WM.i18n.t('footer_all_tabs', { t: state.tabs.length, i: totals.totalItemsCount })
      : WM.i18n.t('footer_tab_stats', { name: tab.name.toUpperCase(), c: tab.categories.length, i: totals.totalItemsCount });

    var provEl = document.getElementById('footerProviderLabel');
    if (provEl && WM.sync && WM.sync.getProvider) {
      var prov = WM.sync.getProvider();
      var suffixKey = prov === 'github' ? 'footer_provider_github'
        : (prov === 'gitlab' ? 'footer_provider_gitlab'
        : (prov === 'dropbox' ? 'footer_provider_dropbox' : 'footer_provider_local'));
      provEl.textContent = WM.i18n.t('footer_brand_prefix') + ' ' + WM.i18n.t(suffixKey);
    }
  }

  /* Суммы поповера «Финансы» в шапке: кредиты, подписки, общий итог и нагрузка дохода */
  function renderFinancePopover() {
    var credits = WM.storage.calculateGlobalCredits();
    var subs = WM.storage.calculateSubscriptionTotals();
    var fmt = WM.utils.formatMoney;
    var perMonth = function (v) { return WM.i18n.t('subs_per_month', { v: fmt(v) }); };

    var creditsEl = document.getElementById('financeCreditsValue');
    if (creditsEl) creditsEl.textContent = perMonth(credits.monthlyTotal);
    var subsEl = document.getElementById('financeSubscriptionsValue');
    if (subsEl) subsEl.textContent = perMonth(subs.monthly);
    var totalEl = document.getElementById('financeTotalValue');
    if (totalEl) totalEl.textContent = perMonth(WM.utils.monthlyFinanceTotal(credits.monthlyTotal, subs.monthly));

    var load = WM.storage.calculateIncomeLoad();
    var incomeEl = document.getElementById('financeIncomeValue');
    if (incomeEl) incomeEl.textContent = fmt(load.income);
    var loadEl = document.getElementById('financeIncomeLoad');
    if (loadEl) {
      loadEl.textContent = load.hasIncome
        ? WM.i18n.t('finance_load_line', { p: String(load.loadPct).replace('.', WM.utils.getNumberSeparators().decimal), left: fmt(load.left) })
        : WM.i18n.t('finance_load_empty');
      loadEl.classList.toggle('bundle-danger', load.hasIncome && load.left < 0);
      loadEl.classList.toggle('bundle-ok', load.hasIncome && load.left >= 0);
    }
  }

  function analyticsBarRow(name, total, max) {
    var row = el('div', 'analytics-bar-row');
    row.appendChild(el('span', 'analytics-bar-label', name));
    var track = el('div', 'analytics-bar-track');
    var fill = el('div', 'analytics-bar-fill');
    var pct = max > 0 ? Math.round((total / max) * 100) : 0;
    fill.style.width = (total > 0 ? Math.max(2, pct) : 0) + '%';
    track.appendChild(fill);
    row.appendChild(track);
    row.appendChild(el('span', 'analytics-bar-value', WM.utils.formatMoney(total)));
    return row;
  }

  /* Полосы блока: максимум 8 строк, остальное сворачивается в «Другое» */
  function analyticsBarsBlock(titleKey, rows) {
    var tr = WM.i18n.t;
    var block = el('section', 'analytics-block');
    var head = el('div', 'analytics-block-head');
    head.appendChild(el('span', 'analytics-block-title', tr(titleKey)));
    block.appendChild(head);

    var shown = rows.slice();
    if (shown.length > 8) {
      var restTotal = 0;
      shown.slice(8).forEach(function (r) { restTotal += r.total; });
      shown = shown.slice(0, 8).concat([{ name: tr('analytics_other'), total: WM.utils.toNumber(restTotal) }]);
    }
    var max = shown.reduce(function (m, r) { return Math.max(m, r.total); }, 0);
    var list = el('div', 'analytics-bars');
    shown.forEach(function (r) { list.appendChild(analyticsBarRow(r.name, r.total, max)); });
    block.appendChild(list);
    return block;
  }

  /* Донат подписок: SVG без библиотек, длина сегмента - доля месячной суммы */
  function analyticsDonut(subs) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var size = 140;
    var r = 52;
    var stroke = 16;
    var c = 2 * Math.PI * r;
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('class', 'analytics-donut');
    svg.setAttribute('aria-hidden', 'true');

    var bg = document.createElementNS(svgNS, 'circle');
    bg.setAttribute('cx', size / 2);
    bg.setAttribute('cy', size / 2);
    bg.setAttribute('r', r);
    bg.setAttribute('fill', 'none');
    bg.style.stroke = 'var(--bg-elevated)';
    bg.setAttribute('stroke-width', stroke);
    svg.appendChild(bg);

    var lengths = WM.utils.donutLengths(subs.map(function (s) { return s.monthly; }), c);
    var offset = 0;
    subs.forEach(function (sub, idx) {
      var len = lengths[idx];
      if (len <= 0) return;
      var seg = document.createElementNS(svgNS, 'circle');
      seg.setAttribute('cx', size / 2);
      seg.setAttribute('cy', size / 2);
      seg.setAttribute('r', r);
      seg.setAttribute('fill', 'none');
      seg.style.stroke = 'var(--chart-' + ((idx % 6) + 1) + ')';
      seg.setAttribute('stroke-width', stroke);
      seg.setAttribute('stroke-dasharray', len + ' ' + (c - len));
      seg.setAttribute('stroke-dashoffset', String(-offset));
      seg.setAttribute('transform', 'rotate(-90 ' + (size / 2) + ' ' + (size / 2) + ')');
      svg.appendChild(seg);
      offset += len;
    });
    return svg;
  }

  function analyticsSubsBlock(data) {
    var tr = WM.i18n.t;
    var block = el('section', 'analytics-block');
    var head = el('div', 'analytics-block-head');
    head.appendChild(el('span', 'analytics-block-title', tr('analytics_subs')));
    head.appendChild(el('span', 'analytics-block-value', WM.utils.formatMoney(data.subsMonthly)));
    block.appendChild(head);

    var wrap = el('div', 'analytics-subs');
    if (data.subscriptions.length <= 6) wrap.appendChild(analyticsDonut(data.subscriptions));
    var legend = el('div', 'analytics-legend');
    data.subscriptions.forEach(function (sub, idx) {
      var row = el('div', 'analytics-legend-row');
      row.appendChild(el('span', 'analytics-dot analytics-dot--' + ((idx % 6) + 1)));
      row.appendChild(el('span', 'analytics-legend-name', sub.name));
      row.appendChild(el('span', 'analytics-legend-value', WM.utils.formatMoney(sub.monthly)));
      legend.appendChild(row);
    });
    wrap.appendChild(legend);
    block.appendChild(wrap);
    return block;
  }

  /* Модалка аналитики: KPI, категории, вкладки и подписки за выбранный период */
  function renderAnalyticsModal(period) {
    var tr = WM.i18n.t;
    var fmt = WM.utils.formatMoney;
    var data = WM.storage.calculateAnalytics(WM.utils.analyticsRange(period));

    var totalEl = document.getElementById('analyticsTotalKpi');
    if (totalEl) totalEl.textContent = fmt(data.grandTotal);
    var cashEl = document.getElementById('analyticsCashKpi');
    if (cashEl) cashEl.textContent = fmt(data.cashTotal);
    var creditEl = document.getElementById('analyticsCreditKpi');
    if (creditEl) creditEl.textContent = fmt(data.creditTotal);

    var body = document.getElementById('analyticsBody');
    if (!body) return;
    body.innerHTML = '';

    if (data.itemsCount === 0 && data.subsMonthly === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', tr('analytics_empty')));
      body.appendChild(empty);
      return;
    }

    if (data.itemsCount > 0) {
      body.appendChild(analyticsBarsBlock('analytics_by_category', data.byCategory));
      body.appendChild(analyticsBarsBlock('analytics_by_tab', data.byTab));
    }
    if (data.subsMonthly > 0) body.appendChild(analyticsSubsBlock(data));
  }

  function renderFilterOptions(tab, filters, isAllMode, state) {
    var prioSelect = document.getElementById('priorityFilter');
    prioSelect.innerHTML = '';
    var allPrioOpt = document.createElement('option');
    allPrioOpt.value = 'all';
    allPrioOpt.textContent = WM.i18n.t('filter_prio_all');
    prioSelect.appendChild(allPrioOpt);
    WM.CONFIG.PRIORITIES.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = WM.i18n.t('prio_' + p.id);
      prioSelect.appendChild(opt);
    });
    prioSelect.value = filters.priority;

    var storeSelect = document.getElementById('storeFilter');
    var seen = {};
    var stores = [];
    WM.storage.getStores(false).forEach(function (s) {
      seen[s.name] = true;
      stores.push(s.name);
    });
    var sourceTabs = isAllMode ? state.tabs : [tab];
    sourceTabs.forEach(function (t) {
      t.items.forEach(function (it) {
        if (it.store && !seen[it.store]) {
          seen[it.store] = true;
          stores.push(it.store);
        }
      });
    });

    storeSelect.innerHTML = '';
    var allStoreOpt = document.createElement('option');
    allStoreOpt.value = 'all';
    allStoreOpt.textContent = WM.i18n.t('filter_store_all');
    storeSelect.appendChild(allStoreOpt);
    stores.forEach(function (s) {
      var opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      storeSelect.appendChild(opt);
    });
    storeSelect.value = seen[filters.store] ? filters.store : 'all';
  }

  function itemMatchesFilters(item, filters) {
    if (filters.status === 'checked' && !item.checked) return false;
    if (filters.status === 'unchecked' && item.checked) return false;
    if (filters.status === 'credit' && !WM.storage.getBundleForItem(item.id)) return false;

    if (filters.priority !== 'all' && item.priority !== filters.priority) return false;
    if (filters.store !== 'all' && item.store !== filters.store) return false;

    return true;
  }

  function renderChecklist(tab, filters, handlers) {
    var root = document.getElementById('checklistRoot');
    root.innerHTML = '';

    if (tab.categories.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('h2', '', WM.i18n.t('tab_empty_title', { name: tab.name })));
      empty.appendChild(el('p', '', WM.i18n.t('tab_empty_desc')));
      var actions = el('div', 'empty-actions');
      var addCat = el('button', 'btn btn-accent', WM.i18n.t('tab_empty_btn'));
      addCat.type = 'button';
      addCat.addEventListener('click', handlers.onAddCategory);
      actions.appendChild(addCat);
      empty.appendChild(actions);
      root.appendChild(empty);
      return;
    }

    var fmt = WM.utils.formatMoney;
    var hasActiveFilter = !!(
      filters.status !== 'all' ||
      filters.priority !== 'all' ||
      filters.store !== 'all'
    );

    var renderedAnyCategory = false;

    tab.categories.forEach(function (cat) {
      var catItemsAll = tab.items.filter(function (it) { return it.categoryId === cat.id && !it.archived; });
      var catItems = catItemsAll.filter(function (it) { return itemMatchesFilters(it, filters); });

      if (hasActiveFilter && catItems.length === 0) return;
      renderedAnyCategory = true;

      var sortMode = filters.sort || 'priority';
      catItems.sort(function (a, b) {
        if (sortMode === 'price_desc') {
          if (b.price !== a.price) return b.price - a.price;
          return a.title.localeCompare(b.title, WM.utils.getActiveLocale());
        }
        if (sortMode === 'price_asc') {
          if (a.price !== b.price) return a.price - b.price;
          return a.title.localeCompare(b.title, WM.utils.getActiveLocale());
        }
        if (sortMode === 'newest') {
          var ta = Date.parse(a.createdAt || '') || 0;
          var tb = Date.parse(b.createdAt || '') || 0;
          if (tb !== ta) return tb - ta;
          return a.title.localeCompare(b.title, WM.utils.getActiveLocale());
        }
        if (sortMode === 'alpha') {
          return a.title.localeCompare(b.title, WM.utils.getActiveLocale());
        }
        // По умолчанию: по приоритету (некупленные сверху)
        if (a.checked !== b.checked) return a.checked ? 1 : -1;
        return WM.utils.getPriority(a.priority).rank - WM.utils.getPriority(b.priority).rank;
      });

      var block = el('section', 'category-block' + (cat.collapsed ? ' is-collapsed' : ''));

      var header = el('div', 'category-header');
      var toggleCategory = function () {
        handlers.onToggleCategoryCollapse(cat.id);
      };
      header.addEventListener('click', function () {
        toggleCategory();
        // После перерисовки возвращаем фокус на кнопку той же категории
        var fresh = document.querySelector('.category-toggle[aria-controls="cat-items-' + CSS.escape(cat.id) + '"]');
        if (fresh) fresh.focus({ preventScroll: true });
      });

      var heading = el('h2', 'category-heading');
      var toggle = el('button', 'category-toggle');
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', cat.collapsed ? 'false' : 'true');
      toggle.setAttribute('aria-controls', 'cat-items-' + cat.id);
      var chevron = el('span', 'cat-chevron', '▾');
      chevron.setAttribute('aria-hidden', 'true');
      toggle.appendChild(chevron);
      toggle.appendChild(el('span', 'category-name', cat.name));
      var checkedInCat = catItemsAll.filter(function (x) { return x.checked; }).length;
      toggle.appendChild(el('span', 'category-count', checkedInCat + '/' + catItemsAll.length));
      heading.appendChild(toggle);

      var catSum = 0;
      catItemsAll.forEach(function (it) { catSum += it.price; });

      var right = el('div', 'category-header-right');
      right.appendChild(el('span', 'category-sum', fmt(catSum)));

      // Необязательный лимит категории: 0 означает «лимита нет»
      var budget = WM.utils.toNumber(cat.budget);
      if (budget > 0) {
        var over = catSum > budget;
        var pct = Math.min(100, Math.round((catSum / budget) * 100));
        var budgetWrap = el('div', 'cat-budget' + (over ? ' is-over' : ''));
        budgetWrap.appendChild(el('span', 'cat-budget-text', fmt(catSum) + ' / ' + fmt(budget)));
        var track = el('div', 'cat-budget-track');
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-valuemin', '0');
        track.setAttribute('aria-valuemax', String(budget));
        track.setAttribute('aria-valuenow', String(Math.min(catSum, budget)));
        track.setAttribute('aria-valuetext', fmt(catSum) + ' / ' + fmt(budget));
        track.setAttribute('aria-label', WM.i18n.t('cat_budget_aria', { name: cat.name }));
        var fill = el('div', 'cat-budget-fill');
        fill.style.width = pct + '%';
        track.appendChild(fill);
        budgetWrap.appendChild(track);
        if (over) {
          budgetWrap.appendChild(el('span', 'cat-budget-over', WM.i18n.t('cat_budget_over', { v: fmt(catSum - budget) })));
        }
        right.appendChild(budgetWrap);
      }

      header.appendChild(heading);
      header.appendChild(right);
      block.appendChild(header);

      var itemsWrap = el('div', 'category-items');
      itemsWrap.id = 'cat-items-' + cat.id;
      if (catItems.length === 0) {
        var emptyRow = el('div', 'category-empty');
        emptyRow.appendChild(el('span', '', WM.i18n.t('cat_empty_text')));
        var addOne = el('button', 'btn btn-ghost btn-sm', WM.i18n.t('cat_empty_btn'));
        addOne.type = 'button';
        addOne.addEventListener('click', function () {
          handlers.onAddItemInCategory(cat.id);
        });
        emptyRow.appendChild(addOne);
        itemsWrap.appendChild(emptyRow);
      } else {
        catItems.forEach(function (item) {
          itemsWrap.appendChild(renderItemRow(item, handlers));
        });
      }

      block.appendChild(itemsWrap);
      root.appendChild(block);
    });

    if (!renderedAnyCategory) {
      var noMatch = el('div', 'empty-state');
      noMatch.appendChild(el('h2', '', WM.i18n.t('no_match_title')));
      noMatch.appendChild(el('p', '', WM.i18n.t('no_match_desc')));
      var resetBtn = el('button', 'btn btn-secondary', WM.i18n.t('btn_reset_filters'));
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', handlers.onResetFilters);
      noMatch.appendChild(resetBtn);
      root.appendChild(noMatch);
    }
  }

  function sortItemsList(items, sortMode) {
    var mode = sortMode || 'priority';
    return items.slice().sort(function (a, b) {
      var ia = a.item || a;
      var ib = b.item || b;
      if (mode === 'price_desc') {
        if (ib.price !== ia.price) return ib.price - ia.price;
        return ia.title.localeCompare(ib.title, WM.utils.getActiveLocale());
      }
      if (mode === 'price_asc') {
        if (ia.price !== ib.price) return ia.price - ib.price;
        return ia.title.localeCompare(ib.title, WM.utils.getActiveLocale());
      }
      if (mode === 'newest') {
        var ta = Date.parse(ia.createdAt || '') || 0;
        var tb = Date.parse(ib.createdAt || '') || 0;
        if (tb !== ta) return tb - ta;
        return ia.title.localeCompare(ib.title, WM.utils.getActiveLocale());
      }
      if (mode === 'alpha') {
        return ia.title.localeCompare(ib.title, WM.utils.getActiveLocale());
      }
      if (ia.checked !== ib.checked) return ia.checked ? 1 : -1;
      return WM.utils.getPriority(ia.priority).rank - WM.utils.getPriority(ib.priority).rank;
    });
  }

  function renderAllItemsFlat(state, filters, handlers) {
    var root = document.getElementById('checklistRoot');
    root.innerHTML = '';

    var entries = [];
    state.tabs.forEach(function (tab) {
      var catMap = {};
      tab.categories.forEach(function (c) { catMap[c.id] = c.name; });
      tab.items.forEach(function (it) {
        if (it.archived) return;
        if (itemMatchesFilters(it, filters)) {
          var catName = catMap[it.categoryId] || '';
          entries.push({
            tab: tab,
            item: it,
            originLabel: catName ? (tab.name + ' · ' + catName) : tab.name
          });
        }
      });
    });

    var totalAll = 0;
    state.tabs.forEach(function (tab) { totalAll += activeItemsCount(tab); });
    if (totalAll === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('h2', '', WM.i18n.t('all_items_empty_title')));
      empty.appendChild(el('p', '', WM.i18n.t('all_items_empty_desc')));
      root.appendChild(empty);
      return;
    }

    if (entries.length === 0) {
      var noMatch = el('div', 'empty-state');
      noMatch.appendChild(el('h2', '', WM.i18n.t('no_match_title')));
      noMatch.appendChild(el('p', '', WM.i18n.t('no_match_desc')));
      var resetBtn = el('button', 'btn btn-secondary', WM.i18n.t('btn_reset_filters'));
      resetBtn.type = 'button';
      resetBtn.addEventListener('click', handlers.onResetFilters);
      noMatch.appendChild(resetBtn);
      root.appendChild(noMatch);
      return;
    }

    var sorted = sortItemsList(entries, filters.sort);
    var sum = 0;
    sorted.forEach(function (e) { sum += e.item.price; });

    var block = el('section', 'all-items-flat-block');
    var head = el('div', 'all-items-flat-head');
    head.appendChild(el('span', '', WM.i18n.t('all_items_head', { a: sorted.length, b: totalAll })));
    head.appendChild(el('span', 'category-sum', WM.utils.formatMoney(sum)));
    block.appendChild(head);

    var wrap = el('div', 'category-items');
    sorted.forEach(function (entry) {
      wrap.appendChild(renderItemRow(entry.item, handlers, entry.originLabel));
    });
    block.appendChild(wrap);
    root.appendChild(block);
  }

  function renderItemRow(item, handlers, originLabel) {
    var fmt = WM.utils.formatMoney;
    var prio = WM.utils.getPriority(item.priority);
    var bundle = WM.storage.getBundleForItem(item.id);
    var isSingleCredit = bundle && bundle.itemIds.length === 1;

    var row = el('div', 'item-row' + (item.checked ? ' is-checked' : ''));

    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'check-input';
    cb.checked = !!item.checked;
    cb.setAttribute('aria-label', item.title);
    cb.addEventListener('change', function () {
      handlers.onToggleItem(item.id, cb.checked);
    });
    row.appendChild(cb);

    var content = el('div', 'item-content');
    content.setAttribute('role', 'button');
    content.tabIndex = 0;
    content.title = WM.i18n.t('tip_open_card');
    var openItem = function () {
      handlers.onViewItem(item.id);
    };
    content.addEventListener('click', openItem);
    content.addEventListener('keydown', function (e) {
      // Активируем только саму строку: внутри нет вложенных интерактивных элементов
      if (e.target !== e.currentTarget) return;
      if (!WM.utils.isActivationKey(e.key)) return;
      // Как у нативной кнопки: Enter активирует сразу, пробел - только на keyup, здесь гасим прокрутку
      e.preventDefault();
      if (e.key === 'Enter') openItem();
    });
    content.addEventListener('keyup', function (e) {
      if (e.target !== e.currentTarget) return;
      if (e.key !== ' ' && e.key !== 'Spacebar') return;
      openItem();
    });

    var badges = el('div', 'item-badges');
    if (originLabel) {
      badges.appendChild(el('span', 'badge badge-origin', originLabel));
    }
    badges.appendChild(el('span', 'badge badge-prio-' + prio.id, prio.label));
    if (bundle) {
      badges.appendChild(createCreditBadge(bundle.type, bundle.customType, isSingleCredit ? null : bundle.name));
    }
    if (item.store || item.link) {
      // В строке только бейдж: ссылка на магазин живёт в карточке позиции
      badges.appendChild(createStoreBadge(item.store, ''));
    }
    if (item.note) {
      badges.appendChild(el('span', 'badge badge-note-hint', WM.i18n.t('badge_note')));
    }
    content.appendChild(badges);

    content.appendChild(el('div', 'item-title', item.title));
    row.appendChild(content);

    var right = el('div', 'item-right');
    var priceWrap = el('div', 'item-price-block');
    if (isSingleCredit && bundle.totalAmount > 0 && bundle.totalAmount !== item.price) {
      priceWrap.appendChild(el('div', 'item-price', fmt(bundle.totalAmount)));
      priceWrap.appendChild(el('div', 'item-price-sub', WM.i18n.t('price_base', { v: fmt(item.price) })));
    } else if (bundle && !isSingleCredit) {
      priceWrap.appendChild(el('div', 'item-price', fmt(item.price)));
      priceWrap.appendChild(el('div', 'item-price-sub', WM.i18n.t('price_in_bundle')));
    } else {
      priceWrap.appendChild(el('div', 'item-price', fmt(item.price)));
    }
    right.appendChild(priceWrap);

    var editBtn = el('button', 'icon-action');
    editBtn.type = 'button';
    editBtn.title = WM.i18n.t('tip_edit_item');
    editBtn.setAttribute('aria-label', WM.i18n.t('tip_edit') + ' ' + item.title);
    editBtn.appendChild(createPencilIcon());
    editBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      handlers.onEditItem(item.id);
    });
    right.appendChild(editBtn);

    row.appendChild(right);
    return row;
  }

  function renderItemDrawer(item, tab, handlers) {
    var fmt = WM.utils.formatMoney;
    var cat = tab.categories.find(function (c) { return c.id === item.categoryId; });
    var prio = WM.utils.getPriority(item.priority);
    var bundle = WM.storage.getBundleForItem(item.id);
    var isSingleCredit = bundle && bundle.itemIds.length === 1;

    document.getElementById('drawerCategoryLabel').textContent = cat ? cat.name : WM.i18n.t('drawer_kicker');
    document.getElementById('drawerItemTitle').textContent = item.title;

    var badgesWrap = document.getElementById('drawerBadges');
    badgesWrap.innerHTML = '';
    badgesWrap.appendChild(el('span', 'badge badge-prio-' + prio.id, prio.label));
    if (item.archived) {
      badgesWrap.appendChild(el('span', 'badge badge-note-hint', WM.i18n.t('archive_badge')));
    }
    if (bundle) {
      badgesWrap.appendChild(createCreditBadge(bundle.type, bundle.customType, isSingleCredit ? null : bundle.name));
    }
    if (item.store || item.link) {
      badgesWrap.appendChild(createStoreBadge(item.store, item.link));
    }

    var priceMain = document.getElementById('drawerPriceMain');
    var priceSub = document.getElementById('drawerPriceSub');
    if (isSingleCredit && bundle.totalAmount > 0) {
      priceMain.textContent = fmt(bundle.totalAmount);
      var lbl = WM.utils.getCreditTypeLabel(bundle.type, bundle.customType, false);
      priceSub.textContent = bundle.totalAmount !== item.price ? WM.i18n.t('drawer_base_price', { v: fmt(item.price) }) : lbl;
    } else if (bundle && !isSingleCredit) {
      priceMain.textContent = fmt(item.price);
      priceSub.textContent = WM.i18n.t('drawer_in_shared', { name: bundle.name });
    } else {
      priceMain.textContent = fmt(item.price);
      priceSub.textContent = WM.i18n.t('drawer_cash_label');
    }

    var toggle = document.getElementById('drawerCheckedToggle');
    toggle.checked = !!item.checked;
    document.getElementById('drawerCheckedText').textContent = WM.i18n.t(item.checked ? 'drawer_checked' : 'drawer_unchecked');

    var creditBlock = document.getElementById('drawerCreditBlock');
    creditBlock.innerHTML = '';
    if (bundle) {
      creditBlock.classList.remove('hidden');
      var bDetails = WM.storage.getBundleDetails(bundle);
      var titleRow = el('div', 'bundle-card-top');
      var titleInfo = el('div');
      titleInfo.appendChild(createMetricSpan(
        WM.i18n.t(isSingleCredit ? 'drawer_type_label' : 'drawer_shared_label'),
        isSingleCredit
          ? WM.utils.getCreditTypeLabel(bundle.type, bundle.customType, false)
          : bundle.name + ' (' + WM.utils.getCreditTypeLabel(bundle.type, bundle.customType, false) + ')'
      ));
      titleRow.appendChild(titleInfo);

      if (handlers && handlers.onEditBundle) {
        var editCreditBtn = el('button', 'icon-action');
        editCreditBtn.type = 'button';
        editCreditBtn.title = WM.i18n.t('tip_edit_credit_terms');
        editCreditBtn.appendChild(createPencilIcon());
        editCreditBtn.addEventListener('click', function () {
          handlers.onEditBundle(bundle.id);
        });
        titleRow.appendChild(editCreditBtn);
      }
      creditBlock.appendChild(titleRow);

      if (bDetails.isCrossTab) {
        creditBlock.appendChild(createMetricSpan(WM.i18n.t('drawer_tabs_label'), bDetails.tabNames.join(' + ')));
      }
      if (bundle.type !== 'grace') {
        if (bundle.months > 0) creditBlock.appendChild(createMetricSpan(WM.i18n.t('drawer_term_label'), WM.i18n.t('drawer_term_months', { m: bundle.months })));
        creditBlock.appendChild(createMetricSpan(WM.i18n.t(isSingleCredit ? 'drawer_monthly_single' : 'drawer_monthly_shared'), WM.i18n.t('drawer_per_month', { v: fmt(bundle.monthlyPayment) })));
      }
      creditBlock.appendChild(createMetricSpan(WM.i18n.t(isSingleCredit ? 'drawer_total_single' : 'drawer_total_shared'), fmt(bundle.totalAmount)));
      var bOverpay = Math.round((bundle.totalAmount - bDetails.baseSum) * 100) / 100;
      if (bOverpay > 0) {
        creditBlock.appendChild(el('span', 'bundle-overpay', WM.i18n.t('drawer_overpay', { v: fmt(bOverpay) })));
      }
      appendScheduleOrGraceBlock(creditBlock, bundle);
    } else {
      creditBlock.classList.add('hidden');
    }

    var archiveBtn = document.getElementById('drawerArchiveBtn');
    if (archiveBtn) {
      archiveBtn.innerHTML = '';
      archiveBtn.appendChild(createArchiveIcon(!!item.archived));
      var archiveLabel = WM.i18n.t(item.archived ? 'tip_unarchive' : 'tip_archive');
      archiveBtn.title = archiveLabel;
      archiveBtn.setAttribute('aria-label', archiveLabel);
    }

    if (handlers && handlers.onRenderDrawerGallery) {
      handlers.onRenderDrawerGallery(Array.isArray(item.images) ? item.images : []);
    }

    var linkWrap = document.getElementById('drawerLinkWrap');
    var linkAnchor = document.getElementById('drawerLinkAnchor');
    var safeItemLink = WM.utils.sanitizeUrl(item.link);
    if (safeItemLink) {
      linkWrap.classList.remove('hidden');
      linkAnchor.href = safeItemLink;
      linkAnchor.textContent = WM.i18n.t('drawer_open_in', { store: item.store || 'Web' });
    } else {
      linkWrap.classList.add('hidden');
    }

    var noteSection = document.getElementById('drawerNoteSection');
    var noteContent = document.getElementById('drawerNoteContent');
    noteContent.innerHTML = '';

    if (!item.note) {
      noteSection.classList.add('hidden');
    } else {
      noteSection.classList.remove('hidden');
      var lines = item.note.split(/\r?\n/);
      lines.forEach(function (rawLine) {
        var line = rawLine.trim();
        if (!line) return;
        var colonIdx = line.indexOf(':');
        if (colonIdx > 0 && colonIdx <= 42 && line.indexOf('http://') === -1 && line.indexOf('https://') === -1) {
          var key = line.slice(0, colonIdx).trim();
          var val = line.slice(colonIdx + 1).trim();
          if (key && val) {
            var specRow = el('div', 'note-spec-row');
            specRow.appendChild(el('span', 'note-spec-key', key));
            specRow.appendChild(el('span', 'note-spec-val', val));
            noteContent.appendChild(specRow);
            return;
          }
        }
        noteContent.appendChild(el('div', 'note-plain-line', line));
      });
    }
  }

  function renderGlobalCreditsModal(typeFilter, handlers) {
    var data = WM.storage.calculateGlobalCredits();
    var fmt = WM.utils.formatMoney;

    var limitInput = document.getElementById('cardLimitInput');
    if (document.activeElement !== limitInput) {
      limitInput.value = data.cardLimit > 0 ? data.cardLimit : '';
    }

    var limitStats = document.getElementById('cardLimitStats');
    var limitTrack = document.getElementById('cardLimitTrack');
    var limitFill = document.getElementById('cardLimitFill');
    limitStats.innerHTML = '';

    if (data.cardLimit > 0) {
      limitStats.appendChild(createMetricSpan(WM.i18n.t('credits_used_debt'), fmt(data.totalDebtRemaining)));
      var availSpan = el('span', data.cardAvailable < 0 ? 'bundle-danger' : 'bundle-ok');
      availSpan.textContent = WM.i18n.t('credits_available', { v: fmt(data.cardAvailable) });
      limitStats.appendChild(availSpan);
      limitStats.appendChild(el('span', '', '(' + Math.round(data.limitPct) + '%)'));
      limitTrack.classList.remove('hidden');
      limitFill.style.width = data.limitPct + '%';
      limitFill.className = 'credit-progress-fill' + (data.cardAvailable < 0 ? ' over' : '');
    } else {
      limitStats.appendChild(el('span', 'form-hint', WM.i18n.t('credits_limit_hint')));
      limitTrack.classList.add('hidden');
    }

    document.getElementById('globalCreditMonthly').textContent = fmt(data.monthlyTotal);
    document.getElementById('globalCreditMonthlyMeta').textContent = WM.i18n.t('credits_kpi_active', { n: data.activeCount });

    document.getElementById('globalCreditGrace').textContent = fmt(data.graceTotal);
    document.getElementById('globalCreditGraceMeta').textContent = data.nearestGrace
      ? WM.i18n.t('credits_kpi_grace_near', { date: data.nearestGrace.dueFormatted, status: data.nearestGrace.statusText })
      : WM.i18n.t('credits_kpi_grace_none');

    document.getElementById('globalCreditRemaining').textContent = fmt(data.totalDebtRemaining);

    var paidOffChip = document.getElementById('creditsFilterPaidOff');
    if (paidOffChip) {
      var baseLabel = WM.i18n.t('credits_filter_paid_off');
      paidOffChip.textContent = data.paidOffCount > 0 ? (baseLabel + ' (' + data.paidOffCount + ')') : baseLabel;
    }

    var listEl = document.getElementById('globalCreditsList');
    listEl.innerHTML = '';

    var filtered = data.records.filter(function (rec) {
      if (typeFilter === 'paid_off') return !!rec.paidOff;
      if (rec.paidOff) return false;
      return typeFilter === 'all' || rec.type === typeFilter;
    });

    if (filtered.length === 0) {
      var empty = el('div', 'empty-state');
      empty.style.gridColumn = '1 / -1';
      empty.appendChild(el('p', '', WM.i18n.t(typeFilter === 'paid_off' ? 'credits_empty_paid_off' : 'credits_empty')));
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (rec) {
      var card = el('article', 'bundle-card' + (rec.paidOff ? ' is-paid-off' : (rec.checked ? ' is-active' : '')));

      var top = el('div', 'bundle-card-top');
      var left = el('div', 'bundle-check-title');

      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'check-input';
      cb.checked = !!rec.checked || !!rec.paidOff;
      if (rec.paidOff) {
        cb.disabled = true;
      } else {
        cb.addEventListener('change', function () {
          handlers.onToggleBundle(rec.id, cb.checked);
        });
      }

      var info = el('div');
      var badges = el('div', 'item-badges');
      badges.style.marginBottom = '4px';
      badges.appendChild(createCreditBadge(rec.type, rec.customType, null));
      badges.appendChild(el('span', 'badge badge-store', rec.tabNames.join(' + ')));
      if (!rec.isSingleItem) {
        badges.appendChild(el('span', 'badge badge-note-hint', WM.i18n.t('badge_bundle_pack')));
      }
      info.appendChild(badges);
      info.appendChild(el('div', 'bundle-name', rec.title));
      var statusText = rec.paidOff
        ? WM.i18n.t('credits_status_paid_off')
        : WM.i18n.t(rec.checked ? 'credits_status_active' : 'credits_status_planned');
      info.appendChild(el('div', 'item-price-sub', statusText));

      left.appendChild(cb);
      left.appendChild(info);

      var editBtn = el('button', 'icon-action');
      editBtn.type = 'button';
      editBtn.title = WM.i18n.t('tip_edit_credit');
      editBtn.appendChild(createPencilIcon());
      editBtn.addEventListener('click', function () {
        handlers.onEditBundle(rec.id);
      });

      top.appendChild(left);
      top.appendChild(editBtn);
      card.appendChild(top);

      var metrics = el('div', 'bundle-metrics');
      metrics.appendChild(createMetricSpan(WM.i18n.t('credits_metric_total'), fmt(rec.totalAmount)));
      if (rec.type !== 'grace') {
        metrics.appendChild(createMetricSpan(WM.i18n.t('credits_metric_pay'), WM.i18n.t('drawer_per_month', { v: fmt(rec.monthlyPayment) })));
        if (rec.months > 0) metrics.appendChild(createMetricSpan(WM.i18n.t('drawer_term_label'), WM.i18n.t('drawer_term_months', { m: rec.months })));
      }
      if (rec.overpay > 0) {
        metrics.appendChild(el('span', 'bundle-overpay', WM.i18n.t('credits_metric_overpay', { v: fmt(rec.overpay) })));
      }
      card.appendChild(metrics);

      appendScheduleOrGraceBlock(card, rec);

      if (!rec.isSingleItem && rec.itemsList.length > 0) {
        var tags = el('div', 'bundle-items-tags');
        rec.itemsList.forEach(function (entry) {
          tags.appendChild(el('span', 'mini-tag', '[' + entry.tab.name + '] ' + entry.item.title + ' (' + fmt(entry.item.price) + ')'));
        });
        card.appendChild(tags);
      }

      listEl.appendChild(card);
    });
  }

  /* Просрочка подписки: дата следующего платежа раньше сегодняшней */
  function isSubscriptionOverdue(sub) {
    if (!sub || !sub.nextDate) return false;
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    var today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    return sub.nextDate < today;
  }

  /* Модалка подписок: KPI, фильтр «активные / все» и карточки */
  function renderSubscriptionsModal(filter, handlers) {
    var tr = WM.i18n.t;
    var fmt = WM.utils.formatMoney;
    var totals = WM.storage.calculateSubscriptionTotals();

    var monthlyEl = document.getElementById('subsMonthlyKpi');
    if (monthlyEl) monthlyEl.textContent = fmt(totals.monthly);
    var yearlyEl = document.getElementById('subsYearlyKpi');
    if (yearlyEl) yearlyEl.textContent = fmt(totals.yearly);
    var activeEl = document.getElementById('subsActiveKpi');
    if (activeEl) activeEl.textContent = String(totals.activeCount);
    var totalEl = document.getElementById('subsTotalKpi');
    if (totalEl) totalEl.textContent = tr('subs_total_count', { n: totals.totalCount });
    var nearestEl = document.getElementById('subsNearestKpi');
    if (nearestEl) {
      nearestEl.textContent = totals.nearestDate
        ? tr('subs_nearest', { date: WM.utils.formatDate(totals.nearestDate) })
        : tr('subs_no_date');
    }

    document.querySelectorAll('#subscriptionsFilter [data-subs-filter]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-subs-filter') === filter);
    });

    var listEl = document.getElementById('subscriptionsList');
    if (!listEl) return;
    listEl.innerHTML = '';

    var list = WM.storage.getSubscriptions().filter(function (s) {
      return filter === 'all' || s.active;
    });

    if (list.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', tr('subs_empty')));
      listEl.appendChild(empty);
      return;
    }

    list.forEach(function (sub) {
      var card = el('article', 'bundle-card sub-card' + (sub.active ? ' is-active' : ' is-inactive'));

      var top = el('div', 'bundle-card-top');
      var info = el('div', 'sub-card-info');

      var badges = el('div', 'item-badges');
      badges.style.marginBottom = '4px';
      badges.appendChild(el('span', 'badge badge-store', tr('subs_period_' + sub.period)));
      if (!sub.active) badges.appendChild(el('span', 'badge badge-note-hint', tr('subs_status_paused')));
      if (isSubscriptionOverdue(sub)) badges.appendChild(el('span', 'badge sub-badge-overdue', tr('subs_overdue')));
      info.appendChild(badges);

      info.appendChild(el('div', 'bundle-name', sub.name));
      if (sub.note) info.appendChild(el('div', 'item-price-sub', sub.note));

      var actions = el('div', 'pref-row-actions');
      var editBtn = el('button', 'icon-action');
      editBtn.type = 'button';
      editBtn.title = tr('subs_edit');
      editBtn.appendChild(createPencilIcon());
      editBtn.addEventListener('click', function () { handlers.onEditSubscription(sub.id); });
      actions.appendChild(editBtn);

      var delBtn = el('button', 'icon-action icon-action--danger');
      delBtn.type = 'button';
      delBtn.title = tr('subs_delete');
      delBtn.appendChild(createTrashIcon());
      delBtn.addEventListener('click', function () { handlers.onDeleteSubscription(sub.id, sub.name); });
      actions.appendChild(delBtn);

      top.appendChild(info);
      top.appendChild(actions);
      card.appendChild(top);

      var metrics = el('div', 'bundle-metrics');
      metrics.appendChild(createMetricSpan(tr('subs_amount'), fmt(sub.amount) + ' / ' + tr('subs_period_' + sub.period)));
      metrics.appendChild(createMetricSpan(
        tr('subs_monthly'),
        tr('subs_per_month', { v: fmt(WM.utils.calcSubscriptionMonthly(sub.amount, sub.period)) })
      ));
      if (sub.nextDate) {
        metrics.appendChild(createMetricSpan(tr('subs_next_date'), WM.utils.formatDate(sub.nextDate)));
      }
      card.appendChild(metrics);

      listEl.appendChild(card);
    });
  }

  function renderSortableManagerList(container, entries, callbacks) {
    container.innerHTML = '';
    if (entries.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', callbacks.emptyText || WM.i18n.t('mgr_empty_default')));
      container.appendChild(empty);
      return;
    }

    var dragFromIdx = -1;

    entries.forEach(function (entry, idx) {
      var row = el('div', 'manager-row' + (entry.isActive ? ' is-active' : ''));
      row.draggable = true;
      row.dataset.index = String(idx);

      row.addEventListener('dragstart', function (e) {
        dragFromIdx = idx;
        row.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(idx));
        }
      });

      row.addEventListener('dragend', function () {
        row.classList.remove('dragging');
        container.querySelectorAll('.drag-over').forEach(function (n) { n.classList.remove('drag-over'); });
      });

      row.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (dragFromIdx !== -1 && dragFromIdx !== idx) {
          row.classList.add('drag-over');
        }
      });

      row.addEventListener('dragleave', function () {
        row.classList.remove('drag-over');
      });

      row.addEventListener('drop', function (e) {
        e.preventDefault();
        row.classList.remove('drag-over');
        if (dragFromIdx !== -1 && dragFromIdx !== idx) {
          callbacks.onReorder(dragFromIdx, idx);
        }
        dragFromIdx = -1;
      });

      var left = el('div', 'manager-row-left');
      left.appendChild(el('span', 'drag-handle', '⋮⋮'));
      left.appendChild(el('span', 'manager-row-name', entry.name));
      left.appendChild(el('span', 'manager-row-count', entry.countText));

      var actions = el('div', 'manager-row-actions');

      var upBtn = el('button', 'icon-action', '↑');
      upBtn.type = 'button';
      upBtn.title = WM.i18n.t('tip_move_up');
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', function () { callbacks.onMove(entry.id, -1); });

      var downBtn = el('button', 'icon-action', '↓');
      downBtn.type = 'button';
      downBtn.title = WM.i18n.t('tip_move_down');
      downBtn.disabled = idx === entries.length - 1;
      downBtn.addEventListener('click', function () { callbacks.onMove(entry.id, 1); });

      var editBtn = el('button', 'icon-action');
      editBtn.type = 'button';
      editBtn.title = WM.i18n.t('tip_edit');
      editBtn.appendChild(createPencilIcon());
      editBtn.addEventListener('click', function () { callbacks.onEdit(entry.id); });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(editBtn);

      row.appendChild(left);
      row.appendChild(actions);
      container.appendChild(row);
    });
  }

  function renderTabsManager(state, handlers) {
    var list = document.getElementById('tabsManagerList');
    var entries = state.tabs.map(function (t) {
      return {
        id: t.id,
        name: t.name,
        countText: WM.i18n.t('mgr_count_items', { n: activeItemsCount(t) }),
        isActive: t.id === state.activeTabId
      };
    });
    renderSortableManagerList(list, entries, {
      emptyText: WM.i18n.t('mgr_empty_tabs'),
      onMove: handlers.onMoveTab,
      onReorder: handlers.onReorderTab,
      onEdit: handlers.onEditTab
    });
  }

  function renderCategoriesManager(tab, handlers) {
    var kicker = document.getElementById('categoriesManagerKicker');
    if (kicker) kicker.textContent = WM.i18n.t('mgr_kicker_tab', { name: tab.name.toUpperCase() });
    var list = document.getElementById('categoriesManagerList');
    var entries = tab.categories.map(function (c) {
      var count = tab.items.filter(function (it) { return it.categoryId === c.id && !it.archived; }).length;
      return {
        id: c.id,
        name: c.name,
        countText: WM.i18n.t('mgr_count_items', { n: count }),
        isActive: false
      };
    });
    renderSortableManagerList(list, entries, {
      emptyText: WM.i18n.t('mgr_empty_cats'),
      onMove: handlers.onMoveCategory,
      onReorder: handlers.onReorderCategory,
      onEdit: handlers.onEditCategory
    });
  }

  function appendHighlightedText(container, text, tokens) {
    if (!tokens || tokens.length === 0) {
      container.appendChild(document.createTextNode(text));
      return;
    }
    var escaped = tokens.map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
    var re = new RegExp('(' + escaped.join('|') + ')', 'ig');
    var parts = String(text).split(re);
    parts.forEach(function (part) {
      if (!part) return;
      var isMatch = tokens.some(function (t) { return part.toLowerCase() === t; });
      if (isMatch) {
        container.appendChild(el('mark', 'spotlight-mark', part));
      } else {
        container.appendChild(document.createTextNode(part));
      }
    });
  }

  function findNoteMatchSnippet(note, tokens) {
    if (!note || !tokens || tokens.length === 0) return '';
    var lines = note.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var low = line.toLowerCase();
      for (var j = 0; j < tokens.length; j++) {
        if (low.indexOf(tokens[j]) !== -1) {
          return line;
        }
      }
    }
    return '';
  }

  function renderGlobalSearch(query, activeIdx, chipFilters, handlers) {
    var state = WM.storage.getState();
    var metaEl = document.getElementById('globalSearchMeta');
    var listEl = document.getElementById('globalSearchResults');
    listEl.innerHTML = '';

    var cf = chipFilters || {};
    var hasChip = !!(cf.status || cf.pay);
    var raw = String(query || '').trim().toLowerCase();
    var tokens = raw ? raw.split(/\s+/).filter(Boolean) : [];
    var allEntries = [];

    state.tabs.forEach(function (tab) {
      var catMap = {};
      tab.categories.forEach(function (c) { catMap[c.id] = c.name; });
      tab.items.forEach(function (it) {
        var catName = catMap[it.categoryId] || '';
        var bundle = WM.storage.getBundleForItem(it.id);
        var bundleLabel = bundle
          ? (WM.utils.getCreditTypeLabel(bundle.type, bundle.customType, false) + ' ' + bundle.name)
          : '';
        allEntries.push({
          tab: tab,
          catName: catName,
          item: it,
          bundle: bundle,
          haystack: (it.title + ' ' + it.note + ' ' + catName + ' ' + tab.name + ' ' + it.store + ' ' + bundleLabel).toLowerCase()
        });
      });
    });

    var matches;
    if (tokens.length === 0 && !hasChip) {
      matches = allEntries.slice().sort(function (a, b) {
        return (Date.parse(b.item.createdAt || '') || 0) - (Date.parse(a.item.createdAt || '') || 0);
      }).slice(0, 8);
      metaEl.textContent = WM.i18n.t('spotlight_total', { n: allEntries.length }) + (matches.length ? WM.i18n.t('spotlight_recent') : '');
    } else {
      matches = allEntries.filter(function (entry) {
        if (cf.status === 'unchecked' && entry.item.checked) return false;
        if (cf.status === 'checked' && !entry.item.checked) return false;
        if (cf.pay === 'credit' && !entry.bundle) return false;
        if (cf.pay === 'cash' && entry.bundle) return false;
        return tokens.every(function (tok) { return entry.haystack.indexOf(tok) !== -1; });
      });
      metaEl.textContent = WM.i18n.t('spotlight_found', { a: matches.length, b: allEntries.length });
    }

    if (matches.length === 0) {
      listEl.appendChild(el('div', 'spotlight-empty', WM.i18n.t((tokens.length || hasChip) ? 'spotlight_empty_query' : 'spotlight_empty_all')));
      return [];
    }

    var fmt = WM.utils.formatMoney;
    matches.forEach(function (entry, idx) {
      var btn = el('button', 'spotlight-item' + (entry.item.checked ? ' is-checked' : '') + (idx === activeIdx ? ' is-focused' : ''));
      btn.type = 'button';
      btn.dataset.idx = String(idx);

      var main = el('div', 'spotlight-item-main');
      var path = el('div', 'spotlight-item-path');
      path.appendChild(el('span', 'badge badge-store', entry.tab.name + (entry.catName ? ' → ' + entry.catName : '')));
      if (entry.item.store) {
        path.appendChild(el('span', 'badge badge-note-hint', entry.item.store));
      }
      if (entry.item.archived) {
        path.appendChild(el('span', 'badge badge-note-hint', WM.i18n.t('archive_badge')));
      }
      if (entry.bundle) {
        path.appendChild(createCreditBadge(entry.bundle.type, entry.bundle.customType, null));
      }
      main.appendChild(path);

      var titleEl = el('div', 'spotlight-item-title');
      appendHighlightedText(titleEl, entry.item.title, tokens);
      main.appendChild(titleEl);

      var snippet = findNoteMatchSnippet(entry.item.note, tokens);
      if (snippet) {
        var snipEl = el('div', 'spotlight-snippet');
        appendHighlightedText(snipEl, snippet, tokens);
        main.appendChild(snipEl);
      }

      btn.appendChild(main);
      btn.appendChild(el('span', 'spotlight-item-price', fmt(entry.item.price)));

      btn.addEventListener('click', function () {
        handlers.onSelectSearchResult(entry.tab.id, entry.item.id);
      });
      listEl.appendChild(btn);
    });

    return matches;
  }

  function renderDonateLinks(containerId) {
    var box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = '';
    var activeLinks = (WM.CONFIG.DONATE_LINKS || []).filter(function (d) {
      return !!WM.utils.sanitizeUrl(d.url);
    });
    if (activeLinks.length === 0) {
      var fallback = el('a', 'btn btn-accent btn-sm', WM.i18n.t('donate_coming_soon'));
      fallback.href = WM.CONFIG.REPO_URL;
      fallback.target = '_blank';
      fallback.rel = 'noopener noreferrer';
      box.appendChild(fallback);
      return;
    }
    activeLinks.forEach(function (d) {
      var lbl = d.labelKey ? WM.i18n.t(d.labelKey) : d.label;
      var a = el('a', 'btn btn-accent btn-sm', lbl + ' ↗');
      a.href = WM.utils.sanitizeUrl(d.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      box.appendChild(a);
    });
  }

  /* Заполняет select вариантами и выставляет текущее значение */
  function fillFormatSelect(id, options, value) {
    var sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = '';
    options.forEach(function (o) {
      var opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      sel.appendChild(opt);
    });
    sel.value = value;
  }

  function renderGeneralSettings(handlers) {
    var langSel = document.getElementById('langSelect');
    if (langSel) langSel.value = WM.i18n.getLang();

    // Форматы чисел, дат и времени: главный пресет и ручной набор
    var formatPrefs = WM.utils.getFormatPrefs();
    var activeFormats = WM.utils.getLocaleFormatDefaults(WM.utils.getActiveLocale());
    var effectiveFormat = function (kind) {
      return formatPrefs[kind] === 'auto' ? activeFormats[kind] : formatPrefs[kind];
    };
    var formatKeys = ['number', 'date', 'time', 'currencyPosition'];
    var formatPreset = 'custom';
    var formatLangs = ['ru', 'en', 'az'];
    for (var fi = 0; fi < formatLangs.length; fi++) {
      var langFormats = WM.utils.getLocaleFormatDefaults(formatLangs[fi]);
      var sameFormats = formatKeys.every(function (k) { return effectiveFormat(k) === langFormats[k]; });
      if (sameFormats) {
        formatPreset = formatLangs[fi] === WM.utils.getActiveLocale() ? 'auto' : formatLangs[fi];
        break;
      }
    }
    fillFormatSelect('formatPresetSelect', [
      { value: 'auto', label: WM.i18n.t('gen_format_auto') },
      { value: 'ru', label: WM.i18n.t('gen_format_preset_ru') },
      { value: 'en', label: WM.i18n.t('gen_format_preset_en') },
      { value: 'az', label: WM.i18n.t('gen_format_preset_az') },
      { value: 'custom', label: WM.i18n.t('gen_format_custom') }
    ], formatPreset);
    var formatCustomRow = document.getElementById('formatCustomRow');
    if (formatCustomRow) formatCustomRow.classList.toggle('hidden', formatPreset !== 'custom');
    fillFormatSelect('numberFormatSelect', [
      { value: 'space_comma', label: WM.i18n.t('fmt_number_space_comma') },
      { value: 'comma_dot', label: WM.i18n.t('fmt_number_comma_dot') },
      { value: 'dot_comma', label: WM.i18n.t('fmt_number_dot_comma') }
    ], effectiveFormat('number'));
    fillFormatSelect('dateFormatSelect', [
      { value: 'dmy_dot', label: WM.i18n.t('fmt_date_dmy') },
      { value: 'mdy_slash', label: WM.i18n.t('fmt_date_mdy') },
      { value: 'ymd_dash', label: WM.i18n.t('fmt_date_ymd') }
    ], effectiveFormat('date'));
    fillFormatSelect('timeFormatSelect', [
      { value: '24h', label: WM.i18n.t('fmt_time_24h') },
      { value: '12h', label: WM.i18n.t('fmt_time_12h') }
    ], effectiveFormat('time'));
    fillFormatSelect('currencyPositionSelect', [
      { value: 'after', label: WM.i18n.t('fmt_currency_after') },
      { value: 'before', label: WM.i18n.t('fmt_currency_before') }
    ], effectiveFormat('currencyPosition'));
    var remSel = document.getElementById('backupReminderSelect');
    if (remSel) {
      remSel.innerHTML = '';
      WM.storage.getBackupReminderOptions().forEach(function (n) {
        var opt = document.createElement('option');
        opt.value = String(n);
        opt.textContent = WM.i18n.t(WM.storage.getBackupReminderLabelKey(n), { n: n });
        remSel.appendChild(opt);
      });
      remSel.value = String(WM.storage.getBackupReminderDays());
    }
    renderDonateLinks('aboutDonateLinks');
    renderDonateLinks('modalDonateLinks');

    var cur = WM.storage.getCurrency();
    var curSel = document.getElementById('currencyPresetSelect');
    var curCustomGroup = document.getElementById('customCurrencyGroup');
    var curCustomInput = document.getElementById('customCurrencyInput');

    if (curSel) {
      curSel.innerHTML = '';
      var isPreset = false;
      WM.CONFIG.CURRENCY_PRESETS.forEach(function (p) {
        var opt = document.createElement('option');
        opt.value = p.symbol;
        opt.textContent = WM.i18n.t(p.labelKey);
        if (p.symbol === cur) isPreset = true;
        curSel.appendChild(opt);
      });
      var customOpt = document.createElement('option');
      customOpt.value = '__custom__';
      customOpt.textContent = WM.i18n.t('gen_currency_custom_opt');
      curSel.appendChild(customOpt);

      if (isPreset) {
        curSel.value = cur;
        if (curCustomGroup) curCustomGroup.classList.add('hidden');
      } else {
        curSel.value = '__custom__';
        if (curCustomGroup) curCustomGroup.classList.remove('hidden');
        if (curCustomInput && document.activeElement !== curCustomInput) {
          curCustomInput.value = cur;
        }
      }
    }

    // Магазины
    var storesList = document.getElementById('storesPrefsList');
    if (storesList) {
      storesList.innerHTML = '';
      WM.storage.getStores(true).forEach(function (st) {
        var row = el('div', 'pref-row' + (st.hidden ? ' is-hidden-pref' : ''));
        var left = el('div', 'pref-row-left');
        left.appendChild(el('span', 'pref-row-name', st.name));
        if (st.builtin) left.appendChild(el('span', 'pref-row-tag', WM.i18n.t('tag_builtin')));
        row.appendChild(left);

        var actions = el('div', 'pref-row-actions');
        var renameBtn = el('button', 'icon-action');
        renameBtn.type = 'button';
        renameBtn.title = WM.i18n.t('tip_rename');
        renameBtn.appendChild(createPencilIcon());
        renameBtn.addEventListener('click', function () { handlers.onRenameStorePref(st.id, st.name); });
        actions.appendChild(renameBtn);

        var eyeBtn = el('button', 'icon-action');
        eyeBtn.type = 'button';
        eyeBtn.title = WM.i18n.t(st.hidden ? 'tip_show' : 'tip_hide');
        eyeBtn.appendChild(createEyeIcon(st.hidden));
        eyeBtn.addEventListener('click', function () { handlers.onToggleStorePref(st.id); });
        actions.appendChild(eyeBtn);

        if (!st.builtin) {
          var delBtn = el('button', 'icon-action icon-action--danger');
          delBtn.type = 'button';
          delBtn.title = WM.i18n.t('tip_delete_from_list');
          delBtn.appendChild(createTrashIcon());
          delBtn.addEventListener('click', function () { handlers.onDeleteStorePref(st.id, st.name); });
          actions.appendChild(delBtn);
        }

        row.appendChild(actions);
        storesList.appendChild(row);
      });
    }

    // Типы кредитов
    var ctList = document.getElementById('creditTypesPrefsList');
    if (ctList) {
      ctList.innerHTML = '';
      var ctPrefs = WM.storage.getCreditTypePrefs();

      ctPrefs.builtins.forEach(function (bt) {
        var row = el('div', 'pref-row' + (bt.hidden ? ' is-hidden-pref' : ''));
        var left = el('div', 'pref-row-left');
        left.appendChild(el('span', 'pref-row-name', bt.label));
        left.appendChild(el('span', 'pref-row-tag', WM.i18n.t('tag_builtin')));
        row.appendChild(left);

        var actions = el('div', 'pref-row-actions');
        var isNinja = bt.id === 'ninja';
        var ninjaOpen = isNinja && handlers && handlers.isNinjaRatesOpen && handlers.isNinjaRatesOpen();

        if (isNinja) {
          var pctBtn = el('button', 'icon-action icon-action--pct' + (ninjaOpen ? ' is-active' : ''), '%');
          pctBtn.type = 'button';
          pctBtn.title = WM.i18n.t('tip_ninja_rates');
          pctBtn.addEventListener('click', function () {
            if (handlers && handlers.onToggleNinjaRatesPanel) handlers.onToggleNinjaRatesPanel();
          });
          actions.appendChild(pctBtn);
        }

        var eyeBtn = el('button', 'icon-action');
        eyeBtn.type = 'button';
        eyeBtn.title = WM.i18n.t(bt.hidden ? 'tip_show' : 'tip_hide');
        eyeBtn.appendChild(createEyeIcon(bt.hidden));
        eyeBtn.addEventListener('click', function () { handlers.onToggleBuiltinCreditPref(bt.id); });
        actions.appendChild(eyeBtn);

        row.appendChild(actions);
        ctList.appendChild(row);

        if (isNinja && ninjaOpen) {
          var panel = el('div', 'ninja-rates-panel');
          var head = el('div', 'ninja-rates-head');
          head.appendChild(el('span', 'ninja-rates-title', WM.i18n.t('ninja_rates_title')));
          var resetBtn = el('button', 'btn btn-ghost btn-sm', WM.i18n.t('ninja_rates_reset'));
          resetBtn.type = 'button';
          resetBtn.addEventListener('click', function () {
            if (handlers && handlers.onResetNinjaRates) handlers.onResetNinjaRates();
          });
          head.appendChild(resetBtn);
          panel.appendChild(head);

          var grid = el('div', 'ninja-rates-grid');
          var rates = WM.storage.getNinjaRates();
          WM.CONFIG.NINJA_TERMS.forEach(function (term) {
            var field = el('div', 'ninja-rate-field');
            var lbl = document.createElement('label');
            lbl.textContent = WM.i18n.t('ninja_rates_term', { m: term });
            var inp = document.createElement('input');
            inp.type = 'number';
            inp.className = 'input input-mono';
            inp.min = '0';
            inp.max = '500';
            inp.step = '0.1';
            inp.value = String(rates[term]);
            inp.addEventListener('change', function () {
              if (handlers && handlers.onUpdateNinjaRate) {
                handlers.onUpdateNinjaRate(term, inp.value);
              }
            });
            field.appendChild(lbl);
            field.appendChild(inp);
            grid.appendChild(field);
          });
          panel.appendChild(grid);
          ctList.appendChild(panel);
        }
      });

      ctPrefs.customs.forEach(function (ct) {
        var row = el('div', 'pref-row' + (ct.hidden ? ' is-hidden-pref' : ''));
        var left = el('div', 'pref-row-left');
        left.appendChild(el('span', 'pref-row-name', ct.name));
        left.appendChild(el('span', 'pref-row-tag', WM.i18n.t('tag_custom')));
        row.appendChild(left);

        var actions = el('div', 'pref-row-actions');
        var renameBtn = el('button', 'icon-action');
        renameBtn.type = 'button';
        renameBtn.title = WM.i18n.t('tip_rename');
        renameBtn.appendChild(createPencilIcon());
        renameBtn.addEventListener('click', function () { handlers.onRenameCustomCreditPref(ct.id, ct.name); });
        actions.appendChild(renameBtn);

        var eyeBtn = el('button', 'icon-action');
        eyeBtn.type = 'button';
        eyeBtn.title = WM.i18n.t(ct.hidden ? 'tip_show' : 'tip_hide');
        eyeBtn.appendChild(createEyeIcon(ct.hidden));
        eyeBtn.addEventListener('click', function () { handlers.onToggleCustomCreditPref(ct.id); });
        actions.appendChild(eyeBtn);

        var delBtn = el('button', 'icon-action icon-action--danger');
        delBtn.type = 'button';
        delBtn.title = WM.i18n.t('btn_delete');
        delBtn.appendChild(createTrashIcon());
        delBtn.addEventListener('click', function () { handlers.onDeleteCustomCreditPref(ct.id, ct.name); });
        actions.appendChild(delBtn);

        row.appendChild(actions);
        ctList.appendChild(row);
      });
    }

    // Подписки: список в стиле магазинов (правка, пауза, удаление в корзину)
    var subsList = document.getElementById('subscriptionsPrefsList');
    if (subsList) {
      subsList.innerHTML = '';
      var subs = WM.storage.getSubscriptions();
      if (subs.length === 0) {
        subsList.appendChild(el('span', 'form-hint', WM.i18n.t('subs_empty')));
      }
      subs.forEach(function (sub) {
        var row = el('div', 'pref-row' + (sub.active ? '' : ' is-hidden-pref'));
        var left = el('div', 'pref-row-left');
        left.appendChild(el('span', 'pref-row-name', sub.name));
        left.appendChild(el('span', 'pref-row-tag', WM.utils.formatMoney(sub.amount) + ' / ' + WM.i18n.t('subs_period_' + sub.period)));
        row.appendChild(left);

        var actions = el('div', 'pref-row-actions');
        var editBtn = el('button', 'icon-action');
        editBtn.type = 'button';
        editBtn.title = WM.i18n.t('subs_edit');
        editBtn.appendChild(createPencilIcon());
        editBtn.addEventListener('click', function () { handlers.onEditSubscriptionPref(sub.id); });
        actions.appendChild(editBtn);

        var eyeBtn = el('button', 'icon-action');
        eyeBtn.type = 'button';
        eyeBtn.title = WM.i18n.t(sub.active ? 'tip_hide' : 'tip_show');
        eyeBtn.appendChild(createEyeIcon(!sub.active));
        eyeBtn.addEventListener('click', function () { handlers.onToggleSubscriptionPref(sub.id); });
        actions.appendChild(eyeBtn);

        var delBtn = el('button', 'icon-action icon-action--danger');
        delBtn.type = 'button';
        delBtn.title = WM.i18n.t('subs_delete');
        delBtn.appendChild(createTrashIcon());
        delBtn.addEventListener('click', function () { handlers.onDeleteSubscriptionPref(sub.id, sub.name); });
        actions.appendChild(delBtn);

        row.appendChild(actions);
        subsList.appendChild(row);
      });
    }

    // Корзина: срок хранения и счётчик
    var trashSel = document.getElementById('trashRetentionSelect');
    if (trashSel) {
      trashSel.innerHTML = '';
      WM.storage.getTrashRetentionOptions().forEach(function (n) {
        var opt = document.createElement('option');
        opt.value = String(n);
        opt.textContent = WM.i18n.t('trash_retention_days', { n: n });
        trashSel.appendChild(opt);
      });
      trashSel.value = String(WM.storage.getTrashRetentionDays());
    }
    var trashHint = document.getElementById('trashRetentionHint');
    if (trashHint) trashHint.textContent = WM.i18n.t('trash_retention_hint', { n: WM.storage.getTrashRetentionDays() });
    var trashCount = document.getElementById('trashCountLabel');
    if (trashCount) trashCount.textContent = WM.i18n.t('trash_count', { n: WM.storage.getTrashCount() });
  }

  /* Модалка архива: сгруппированный список архивных позиций и действия над ними */
  function renderArchiveModal(state, view) {
    var tabId = (view && view.tabId) ? view.tabId : '__all__';
    var statusFilter = (view && view.status) || '';
    var payFilter = (view && view.pay) || '';
    var tr = WM.i18n.t;

    document.querySelectorAll('[data-archive-filter]').forEach(function (chip) {
      var group = chip.getAttribute('data-archive-filter');
      var val = chip.getAttribute('data-archive-val');
      var active = group === 'status' ? statusFilter === val : payFilter === val;
      chip.classList.toggle('active', active);
    });

    var checkedActive = 0;
    var entries = [];
    var archivedCount = 0;
    var archivedCash = 0;
    var archivedInCredit = 0;
    var archivedByTab = {};
    state.tabs.forEach(function (tab) {
      var inTab = tabId === '__all__' || tab.id === tabId;
      tab.items.forEach(function (it) {
        if (it.archived) {
          archivedCount++;
          archivedByTab[tab.id] = (archivedByTab[tab.id] || 0) + 1;
          var inCredit = !!WM.storage.getBundleForItem(it.id);
          if (inCredit) archivedInCredit++;
          else archivedCash += it.price;
          if (!inTab) return;
          if (statusFilter === 'unchecked' && it.checked) return;
          if (statusFilter === 'checked' && !it.checked) return;
          if (payFilter === 'credit' && !inCredit) return;
          if (payFilter === 'cash' && inCredit) return;
          entries.push({ tab: tab, item: it });
        } else if (it.checked && inTab) {
          var activeInCredit = !!WM.storage.getBundleForItem(it.id);
          if (payFilter === 'credit' && !activeInCredit) return;
          if (payFilter === 'cash' && activeInCredit) return;
          checkedActive++;
        }
      });
    });

    var tabsList = document.getElementById('archiveTabsList');
    if (tabsList) {
      tabsList.innerHTML = '';
      var appendChip = function (id, name, count) {
        var chip = el('button', 'tab-chip' + (tabId === id ? ' active' : ''));
        chip.type = 'button';
        chip.setAttribute('data-archive-tab', id);
        chip.appendChild(el('span', '', name));
        chip.appendChild(el('span', 'tab-chip-count', String(count)));
        tabsList.appendChild(chip);
      };
      state.tabs.forEach(function (t) {
        appendChip(t.id, t.name, archivedByTab[t.id] || 0);
      });
    }

    var allChip = document.getElementById('archiveAllChip');
    if (allChip) allChip.classList.toggle('active', tabId === '__all__');
    var allCount = document.getElementById('archiveAllCount');
    if (allCount) allCount.textContent = String(archivedCount);
    // Доступное имя должно содержать видимый счётчик
    if (allChip) allChip.setAttribute('aria-label', WM.i18n.t('aria_all_items') + ' (' + archivedCount + ')');

    var counter = document.getElementById('archiveCounter');
    if (counter) counter.textContent = tr('mgr_count_items', { n: entries.length });

    var totals = document.getElementById('archiveTotals');
    if (totals) {
      totals.textContent = tr('archive_totals', {
        n: archivedCount,
        cash: WM.utils.formatMoney(archivedCash),
        credit: archivedInCredit
      });
    }

    var archiveAllBtn = document.getElementById('archiveAllCheckedBtn');
    if (archiveAllBtn) {
      archiveAllBtn.textContent = tr('archive_btn_archive_all', { n: checkedActive });
      archiveAllBtn.disabled = checkedActive === 0;
    }

    var restoreAllBtn = document.getElementById('archiveRestoreAllBtn');
    if (restoreAllBtn) {
      restoreAllBtn.textContent = tr('archive_restore_all');
      restoreAllBtn.disabled = entries.length === 0;
    }

    var list = document.getElementById('archiveList');
    if (!list) return;
    list.innerHTML = '';

    if (entries.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', tr('archive_empty')));
      list.appendChild(empty);
      return;
    }

    // Группировка: вкладка -> категория -> позиции
    var groups = [];
    var groupByTab = {};
    entries.forEach(function (entry) {
      var g = groupByTab[entry.tab.id];
      if (!g) {
        g = { tab: entry.tab, items: [] };
        groupByTab[entry.tab.id] = g;
        groups.push(g);
      }
      g.items.push(entry.item);
    });

    groups.forEach(function (group) {
      var groupNode = el('section', 'archive-group');
      groupNode.appendChild(el('div', 'archive-group-head', group.tab.name));

      var catMap = {};
      var catOrder = [];
      group.items.forEach(function (it) {
        var cat = group.tab.categories.find(function (c) { return c.id === it.categoryId; });
        var key = cat ? cat.id : '__none__';
        if (!catMap[key]) {
          catMap[key] = { name: cat ? cat.name : tr('common_general'), items: [] };
          catOrder.push(key);
        }
        catMap[key].items.push(it);
      });

      catOrder.forEach(function (key) {
        var catGroup = catMap[key];
        var catNode = el('div', 'archive-cat');
        catNode.appendChild(el('div', 'archive-cat-head', catGroup.name));
        catGroup.items.forEach(function (it) {
          catNode.appendChild(renderArchiveRow(it));
        });
        groupNode.appendChild(catNode);
      });

      list.appendChild(groupNode);
    });
  }

  function renderArchiveRow(item) {
    var row = el('div', 'pref-row archive-row');

    var left = el('div', 'pref-row-left archive-row-main');
    left.appendChild(el('div', 'archive-row-title', item.title));

    var badges = el('div', 'item-badges');
    var prio = WM.utils.getPriority(item.priority);
    badges.appendChild(el('span', 'badge badge-prio-' + prio.id, prio.label));
    var bundle = WM.storage.getBundleForItem(item.id);
    if (bundle) {
      badges.appendChild(createCreditBadge(bundle.type, bundle.customType, bundle.itemIds.length === 1 ? null : bundle.name));
    }
    if (item.store) {
      badges.appendChild(el('span', 'badge badge-store', item.store));
    }
    var archivedDate = '';
    if (item.archivedAt) {
      var archivedDt = new Date(item.archivedAt);
      if (!isNaN(archivedDt.getTime())) {
        var pad2 = function (n) { return n < 10 ? '0' + n : String(n); };
        archivedDate = archivedDt.getFullYear() + '-' + pad2(archivedDt.getMonth() + 1) + '-' + pad2(archivedDt.getDate());
      }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(archivedDate)) {
      badges.appendChild(el('span', 'badge badge-note-hint', WM.utils.formatDate(archivedDate)));
    }
    left.appendChild(badges);

    var actions = el('div', 'pref-row-actions');
    var restoreBtn = el('button', 'btn btn-ghost btn-sm', WM.i18n.t('archive_restore'));
    restoreBtn.type = 'button';
    restoreBtn.setAttribute('data-archive-action', 'restore');
    restoreBtn.setAttribute('data-item-id', item.id);
    actions.appendChild(restoreBtn);

    var deleteBtn = el('button', 'btn btn-secondary btn-sm', WM.i18n.t('archive_to_trash'));
    deleteBtn.type = 'button';
    deleteBtn.setAttribute('data-archive-action', 'delete');
    deleteBtn.setAttribute('data-item-id', item.id);
    actions.appendChild(deleteBtn);

    row.appendChild(left);
    row.appendChild(actions);
    return row;
  }

  /* Форма слова по числу: формы из локали через "|". RU - 3 формы, EN - 2, AZ - всегда базовая */
  function pluralForm(forms, n) {
    var parts = String(forms || '').split('|');
    var lang = (WM.i18n && WM.i18n.getLang) ? WM.i18n.getLang() : 'en';
    if (lang === 'ru') {
      var mod10 = n % 10;
      var mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) return parts[0];
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return parts[1] || parts[0];
      return parts[2] || parts[1] || parts[0];
    }
    if (lang === 'en') {
      return n === 1 ? parts[0] : (parts[1] || parts[0]);
    }
    return parts[0];
  }

  /* Название записи корзины для строки списка */
  function trashEntryTitle(entry) {
    if (!entry || !entry.payload) return '';
    if (entry.kind === 'item') return String(entry.payload.title || '');
    if (entry.kind === 'category') return String(entry.payload.name || '');
    if (entry.kind === 'tab') return String(entry.payload.name || '');
    if (entry.kind === 'bundle') return String(entry.payload.name || '');
    if (entry.kind === 'subscription') return String(entry.payload.name || '');
    return '';
  }

  function trashEntryOrigin(entry) {
    if (!entry || !entry.origin) return '';
    var parts = [];
    if (entry.origin.tabName) parts.push(entry.origin.tabName);
    if (entry.origin.categoryName) parts.push(entry.origin.categoryName);
    return parts.join(' · ');
  }

  /* Модалка корзины: фильтр по типу, восстановление и окончательное удаление */
  function renderTrashModal(state, kindFilter) {
    var tr = WM.i18n.t;
    var filter = kindFilter || 'all';

    document.querySelectorAll('[data-trash-filter]').forEach(function (chip) {
      chip.classList.toggle('active', chip.getAttribute('data-trash-filter') === filter);
    });

    var entries = (state.trash || []).filter(function (entry) {
      return filter === 'all' || entry.kind === filter;
    }).sort(function (a, b) {
      return (Date.parse(b.deletedAt || '') || 0) - (Date.parse(a.deletedAt || '') || 0);
    });

    // Счётчик по типам, только ненулевые: "Корзина - 5 позиций · 2 категории"
    var counter = document.getElementById('trashCounter');
    if (counter) {
      var counts = { item: 0, category: 0, tab: 0, bundle: 0, subscription: 0 };
      (state.trash || []).forEach(function (entry) {
        if (counts[entry.kind] !== undefined) counts[entry.kind]++;
      });
      var countParts = [];
      ['item', 'category', 'tab', 'bundle', 'subscription'].forEach(function (kind) {
        if (!counts[kind]) return;
        countParts.push(counts[kind] + ' ' + pluralForm(tr('trash_counter_' + kind), counts[kind]));
      });
      counter.textContent = countParts.length ? countParts.join(' · ') : '0';
    }

    var retention = document.getElementById('trashRetentionNote');
    if (retention) retention.textContent = tr('trash_retention_hint', { n: WM.storage.getTrashRetentionDays() });

    var emptyBtn = document.getElementById('trashEmptyBtn');
    if (emptyBtn) {
      emptyBtn.textContent = filter === 'all' ? tr('trash_clear_all') : tr('trash_clear_selected');
      emptyBtn.disabled = entries.length === 0;
    }

    var list = document.getElementById('trashList');
    if (!list) return;
    list.innerHTML = '';

    if (entries.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', tr('trash_empty')));
      list.appendChild(empty);
      return;
    }

    entries.forEach(function (entry) {
      var row = el('div', 'pref-row archive-row');

      var left = el('div', 'pref-row-left archive-row-main');
      left.appendChild(el('div', 'archive-row-title', trashEntryTitle(entry)));

      var badges = el('div', 'item-badges');
      badges.appendChild(el('span', 'badge badge-note-hint', tr('trash_kind_' + entry.kind)));
      var originText = trashEntryOrigin(entry);
      if (originText) badges.appendChild(el('span', 'badge badge-store', tr('trash_from', { place: originText })));
      var dateStr = String(entry.deletedAt || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        badges.appendChild(el('span', 'badge badge-note-hint', WM.utils.formatDate(dateStr)));
      }
      left.appendChild(badges);

      var actions = el('div', 'pref-row-actions');
      var restoreBtn = el('button', 'btn btn-ghost btn-sm', tr('trash_restore'));
      restoreBtn.type = 'button';
      restoreBtn.setAttribute('data-trash-action', 'restore');
      restoreBtn.setAttribute('data-trash-id', entry.id);
      actions.appendChild(restoreBtn);

      var purgeBtn = el('button', 'btn btn-danger btn-sm', tr('trash_delete_forever'));
      purgeBtn.type = 'button';
      purgeBtn.setAttribute('data-trash-action', 'purge');
      purgeBtn.setAttribute('data-trash-id', entry.id);
      actions.appendChild(purgeBtn);

      row.appendChild(left);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }

  /* Дерево текущей вкладки: категория выбирает все свои позиции, купленные тоже можно выбрать */
  function renderShareModal(tab, selected) {
    var root = document.getElementById('shareTree');
    if (!root) return;
    root.innerHTML = '';
    var sel = selected || {};
    var activeItems = tab.items.filter(function (it) { return !it.archived; });

    if (activeItems.length === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('p', '', WM.i18n.t('share_empty')));
      root.appendChild(empty);
      return;
    }

    tab.categories.forEach(function (cat) {
      var catItems = activeItems.filter(function (it) { return it.categoryId === cat.id; });
      if (catItems.length === 0) return;

      var group = el('div', 'share-group');
      var head = el('label', 'share-row share-row--cat');
      var catBox = document.createElement('input');
      catBox.type = 'checkbox';
      catBox.setAttribute('data-share-cat', cat.id);
      var chosen = catItems.filter(function (it) { return !!sel[it.id]; }).length;
      catBox.checked = chosen === catItems.length;
      catBox.indeterminate = chosen > 0 && chosen < catItems.length;
      head.appendChild(catBox);
      head.appendChild(el('span', 'share-row-title', cat.name));
      head.appendChild(el('span', 'share-row-meta', String(catItems.length)));
      group.appendChild(head);

      catItems.forEach(function (it) {
        var row = el('label', 'share-row share-row--item');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.setAttribute('data-share-item', it.id);
        box.checked = !!sel[it.id];
        row.appendChild(box);
        row.appendChild(el('span', 'share-row-title', it.title));
        if (it.checked) row.appendChild(el('span', 'share-badge', WM.i18n.t('chip_checked')));
        row.appendChild(el('span', 'share-row-meta', WM.utils.formatMoney(it.price)));
        group.appendChild(row);
      });

      root.appendChild(group);
    });
  }

  /* Read-only предпросмотр общего снимка: сумма, приоритет, отметка, заметка кратко */
  function renderSharePreview(snapshot) {
    var nameEl = document.getElementById('sharePreviewName');
    var curEl = document.getElementById('sharePreviewCurrency');
    var warnEl = document.getElementById('shareCurrencyWarning');
    var list = document.getElementById('sharePreviewList');
    if (!nameEl || !curEl || !warnEl || !list) return;

    nameEl.textContent = snapshot.n || '';
    curEl.textContent = snapshot.cur || '';
    curEl.classList.toggle('hidden', !snapshot.cur);
    var current = WM.storage.getCurrency();
    if (snapshot.cur && current && snapshot.cur !== current) {
      warnEl.textContent = WM.i18n.t('share_currency_warning', { cur: snapshot.cur });
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }

    list.innerHTML = '';
    (snapshot.c || []).forEach(function (cat) {
      var block = el('div', 'share-preview-cat');
      block.appendChild(el('h5', 'share-preview-cat-name', cat.n));
      (cat.i || []).forEach(function (it) {
        var row = el('div', 'share-preview-item');
        row.appendChild(el('span', 'share-preview-title', it.t));
        if (it.k) row.appendChild(el('span', 'share-badge', WM.i18n.t('chip_checked')));
        row.appendChild(el('span', 'share-preview-prio', WM.utils.getPriority(it.r).label));
        row.appendChild(el('span', 'share-preview-price', WM.utils.formatMoney(it.p, snapshot.cur)));
        if (it.q) {
          row.appendChild(el('span', 'share-preview-note', it.q.length > 80 ? it.q.slice(0, 80) + '...' : it.q));
        }
        block.appendChild(row);
      });
      list.appendChild(block);
    });
  }

  WM.render = {
    renderAll: function (state, filters, handlers) {
      syncCurrencyLabels();
      var isAllMode = WM.storage.isAllTabActive();
      var tab = WM.storage.getActiveTab();
      renderTabs(state, handlers);
      renderSummary(tab, isAllMode, state);
      renderFinancePopover();
      renderFilterOptions(tab, filters, isAllMode, state);

      var addItemBtn = document.getElementById('addItemBtn');
      var addCatBtn = document.getElementById('addCategoryBtn');
      var manageCatsBtn = document.getElementById('manageCategoriesBtn');
      var toggleAllBtn = document.getElementById('toggleAllCategoriesBtn');
      var shareBtn = document.getElementById('shareListBtn');

      if (addItemBtn) addItemBtn.classList.toggle('hidden', isAllMode);
      if (addCatBtn) addCatBtn.classList.toggle('hidden', isAllMode);
      if (manageCatsBtn) manageCatsBtn.classList.toggle('hidden', isAllMode);
      if (shareBtn) shareBtn.classList.toggle('hidden', isAllMode);

      if (isAllMode) {
        if (toggleAllBtn) toggleAllBtn.classList.add('hidden');
        renderAllItemsFlat(state, filters, handlers);
      } else {
        renderChecklist(tab, filters, handlers);
        if (toggleAllBtn) {
          if (tab.categories.length === 0) {
            toggleAllBtn.classList.add('hidden');
          } else {
            toggleAllBtn.classList.remove('hidden');
            var allCollapsed = tab.categories.every(function (c) { return !!c.collapsed; });
            toggleAllBtn.dataset.allCollapsed = allCollapsed ? '1' : '0';
            toggleAllBtn.title = WM.i18n.t(allCollapsed ? 'expand_all' : 'collapse_all');
            toggleAllBtn.innerHTML = allCollapsed
              ? '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>'
              : '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/></svg>';
          }
        }
      }
    },
    renderItemDrawer: renderItemDrawer,
    renderFinancePopover: renderFinancePopover,
    renderAnalyticsModal: renderAnalyticsModal,
    renderSubscriptionsModal: renderSubscriptionsModal,
    renderGlobalCreditsModal: renderGlobalCreditsModal,
    renderTabsManager: renderTabsManager,
    renderCategoriesManager: renderCategoriesManager,
    renderGlobalSearch: renderGlobalSearch,
    renderArchiveModal: renderArchiveModal,
    renderTrashModal: renderTrashModal,
    renderShareModal: renderShareModal,
    renderSharePreview: renderSharePreview,
    renderGeneralSettings: renderGeneralSettings,
    renderDonateLinks: renderDonateLinks
  };
})(window);

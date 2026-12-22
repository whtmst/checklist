/* ==========================================================================
   WM_CHECKLIST - КОНТРОЛЛЕР ПРИЛОЖЕНИЯ, МОДАЛКИ, ПАНЕЛЬ КРЕДИТОВ И АВТО-ПУЛЛ
   ========================================================================== */
(function (global) {
  'use strict';

  var WM = (global.WMChecklist = global.WMChecklist || {});

  var filters = {
    sort: 'priority',
    status: 'all',
    priority: 'all',
    store: 'all'
  };
  var spotlightMatches = [];
  var spotlightIdx = 0;
  var spotlightChipFilters = { status: '', pay: '' };
  var settingsActiveTab = 'general';
  var tourStep = 0;
  var TOUR_DONE_KEY = 'wm_checklist_tour_done_v1';
  var LAST_BACKUP_KEY = 'wm_checklist_last_backup_v1';
  var BACKUP_SNOOZE_KEY = 'wm_checklist_backup_snooze_v1';

  var creditsTypeFilter = 'all';
  var trashKindFilter = 'all';
  var subscriptionsFilter = 'active';
  var archiveTabFilter = '__all__';
  var archiveStatusFilter = '';
  var archivePayFilter = '';
  var viewingItemId = null;
  var toastTimer = null;
  var lastStorageLevel = '';
  var lastStorageToastAt = 0;
  var newItemDraft = null;
  var pendingImportText = '';
  var formSnapshots = {};
  var drawerGalleryUrls = [];
  var drawerGalleryIdx = 0;
  var bundlePickerSelected = {};
  var bundlePickerCollapsed = {};
  var currentEditingBundleId = null;

  function getPhotoInputs() {
    return [
      document.getElementById('itemImageInput1'),
      document.getElementById('itemImageInput2'),
      document.getElementById('itemImageInput3')
    ];
  }

  function updatePhotoInputsVisibility() {
    var inputs = getPhotoInputs();
    if (!inputs[0]) return;
    var v1 = inputs[0].value.trim();
    var v2 = inputs[1].value.trim();
    var v3 = inputs[2].value.trim();
    inputs[1].classList.toggle('hidden', !v1 && !v2 && !v3);
    inputs[2].classList.toggle('hidden', !v2 && !v3);
  }

  var itemThumbsRenderSeq = 0;

  function renderItemPhotoThumbs() {
    var bar = document.getElementById('itemPhotoUploadBar');
    var notice = document.getElementById('itemPhotoUploadNotice');
    var thumbs = document.getElementById('itemPhotoThumbs');
    var canUpload = WM.sync && WM.sync.canUploadPhotos();
    if (bar) bar.classList.toggle('hidden', !canUpload);
    if (notice) notice.classList.toggle('hidden', canUpload);

    if (!thumbs) return;
    var vals = readPhotoInputValues();
    thumbs.innerHTML = '';
    thumbs.classList.toggle('hidden', vals.length === 0);
    if (vals.length === 0) return;

    var seq = ++itemThumbsRenderSeq;
    vals.forEach(function (ref, idx) {
      var box = document.createElement('div');
      box.className = 'photo-thumb-item';
      var img = document.createElement('img');
      img.alt = '';
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'photo-thumb-remove';
      rm.textContent = '×';
      rm.title = WM.i18n.t('photo_remove_tip');
      rm.addEventListener('click', function () {
        var nextVals = readPhotoInputValues();
        var removed = nextVals.splice(idx, 1)[0];
        setPhotoInputValues(nextVals);
        if (WM.photos && WM.photos.isDropboxPhoto(removed)) {
          WM.photos.untrackUnsavedPhotos([removed]);
          WM.photos.deletePhotosAndEmptyFolders([removed], nextVals);
        }
        saveNewItemDraft();
      });
      box.appendChild(img);
      box.appendChild(rm);
      thumbs.appendChild(box);

      if (WM.photos && typeof WM.photos.resolvePhotoUrl === 'function') {
        WM.photos.resolvePhotoUrl(ref).then(function (resolved) {
          if (seq !== itemThumbsRenderSeq) return;
          if (resolved) img.src = resolved;
        });
      } else {
        img.src = ref;
      }
    });
  }

  function setPhotoInputValues(urls) {
    var arr = Array.isArray(urls) ? urls : [];
    var inputs = getPhotoInputs();
    for (var i = 0; i < inputs.length; i++) {
      if (inputs[i]) inputs[i].value = arr[i] || '';
    }
    updatePhotoInputsVisibility();
    renderItemPhotoThumbs();
  }

  function readPhotoInputValues() {
    var res = [];
    getPhotoInputs().forEach(function (inp) {
      if (inp && inp.value.trim()) res.push(inp.value.trim());
    });
    return res;
  }

  function updateGalleryView() {
    var wrap = document.getElementById('drawerGallery');
    var img = document.getElementById('drawerGalleryImg');
    var prevBtn = document.getElementById('galleryPrevBtn');
    var nextBtn = document.getElementById('galleryNextBtn');
    var dotsWrap = document.getElementById('galleryDots');

    if (!wrap || drawerGalleryUrls.length === 0) {
      if (wrap) wrap.classList.add('hidden');
      return;
    }

    if (drawerGalleryIdx >= drawerGalleryUrls.length) drawerGalleryIdx = 0;
    if (drawerGalleryIdx < 0) drawerGalleryIdx = drawerGalleryUrls.length - 1;

    wrap.classList.remove('hidden');
    img.src = drawerGalleryUrls[drawerGalleryIdx];

    var multi = drawerGalleryUrls.length > 1;
    prevBtn.classList.toggle('hidden', !multi);
    nextBtn.classList.toggle('hidden', !multi);
    dotsWrap.classList.toggle('hidden', !multi);
    dotsWrap.innerHTML = '';

    if (multi) {
      drawerGalleryUrls.forEach(function (_, idx) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'gallery-dot' + (idx === drawerGalleryIdx ? ' active' : '');
        dot.setAttribute('aria-label', '#' + (idx + 1));
        dot.addEventListener('click', function () {
          drawerGalleryIdx = idx;
          updateGalleryView();
        });
        dotsWrap.appendChild(dot);
      });
    }
  }

  var drawerGallerySeq = 0;

  function setupDrawerGallery(urls) {
    var rawList = (urls || []).filter(function (u) { return !!String(u || '').trim(); });
    var seq = ++drawerGallerySeq;
    drawerGalleryUrls = [];
    drawerGalleryIdx = 0;
    if (rawList.length === 0) {
      updateGalleryView();
      return;
    }

    var resolver = (WM.photos && typeof WM.photos.resolvePhotoUrl === 'function')
      ? WM.photos.resolvePhotoUrl
      : function (u) { return Promise.resolve(u); };

    Promise.all(rawList.map(function (u) { return resolver(u); })).then(function (resolved) {
      if (seq !== drawerGallerySeq) return;
      drawerGalleryUrls = resolved.filter(function (u) { return !!u; });
      drawerGalleryIdx = 0;
      updateGalleryView();
    });
  }

  function openPhotoLightbox() {
    if (drawerGalleryUrls.length === 0) return;
    var lb = document.getElementById('photoLightbox');
    rememberOverlayFocus(lb);
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    updateLightboxView();
    focusFirstIn(lb);
  }

  function closePhotoLightbox() {
    var lb = document.getElementById('photoLightbox');
    if (!lb) return;
    lb.classList.remove('open');
    lb.setAttribute('aria-hidden', 'true');
    restoreOverlayFocus(lb);
  }

  function updateLightboxView() {
    if (drawerGalleryUrls.length === 0) {
      closePhotoLightbox();
      return;
    }
    if (drawerGalleryIdx >= drawerGalleryUrls.length) drawerGalleryIdx = 0;
    if (drawerGalleryIdx < 0) drawerGalleryIdx = drawerGalleryUrls.length - 1;

    document.getElementById('lightboxImg').src = drawerGalleryUrls[drawerGalleryIdx];
    var multi = drawerGalleryUrls.length > 1;
    document.getElementById('lightboxPrevBtn').classList.toggle('hidden', !multi);
    document.getElementById('lightboxNextBtn').classList.toggle('hidden', !multi);
    var counter = document.getElementById('lightboxCounter');
    counter.classList.toggle('hidden', !multi);
    if (multi) {
      counter.textContent = (drawerGalleryIdx + 1) + ' / ' + drawerGalleryUrls.length;
    }
  }

  function autoResizeTextarea(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    var maxH = Math.max(220, Math.round(window.innerHeight * 0.48));
    var next = Math.max(96, Math.min(ta.scrollHeight + 2, maxH));
    ta.style.height = next + 'px';
    ta.style.overflowY = ta.scrollHeight > maxH ? 'auto' : 'hidden';
  }

  function getFormSnapshot(modalId) {
    var m = document.getElementById(modalId);
    if (!m) return '';
    var form = m.querySelector('form');
    if (!form) return '';
    var parts = [];
    form.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.type === 'hidden') return;
      if (el.type === 'checkbox' || el.type === 'radio') {
        parts.push((el.id || el.value) + ':' + (el.checked ? '1' : '0'));
      } else {
        parts.push((el.id || '') + ':' + el.value);
      }
    });
    return parts.join('|');
  }

  function captureFormSnapshot(modalId) {
    formSnapshots[modalId] = getFormSnapshot(modalId);
  }

  function isFormDirty(modalId) {
    if (!formSnapshots.hasOwnProperty(modalId)) return false;
    return getFormSnapshot(modalId) !== formSnapshots[modalId];
  }

  function saveNewItemDraft() {
    // Сохраняем черновик только при создании НОВОЙ позиции
    if (document.getElementById('itemIdInput').value) return;
    var title = document.getElementById('itemTitleInput').value;
    var price = document.getElementById('itemPriceInput').value;
    var link = document.getElementById('itemLinkInput').value;
    var note = document.getElementById('itemNoteInput').value;
    var customStore = document.getElementById('itemCustomStoreInput').value;
    var images = readPhotoInputValues();
    if (!title && !price && !link && !note && !customStore && images.length === 0) {
      newItemDraft = null;
      return;
    }
    newItemDraft = {
      title: title,
      categoryId: document.getElementById('itemCategorySelect').value,
      price: price,
      priority: document.getElementById('itemPrioritySelect').value,
      store: document.getElementById('itemStoreSelect').value,
      customStore: customStore,
      link: link,
      note: note,
      images: images,
      checked: document.getElementById('itemCheckedInput').checked
    };
  }

  var pendingDraftPhotoFolderId = '';

  function clearNewItemDraft() {
    newItemDraft = null;
    pendingDraftPhotoFolderId = '';
  }

  function tryCloseModal(id, force) {
    var guarded = ['itemModal', 'bundleModal', 'categoryModal', 'tabModal', 'subscriptionModal'];
    if (!force && guarded.indexOf(id) !== -1 && isFormDirty(id)) {
      if (id === 'itemModal' && !document.getElementById('itemIdInput').value) {
        saveNewItemDraft();
      }
      if (!confirm(WM.i18n.t('confirm_unsaved'))) {
        return false;
      }
    }
    closeModal(id);
    return true;
  }

  function hideToast() {
    var node = document.getElementById('toast');
    if (node) node.classList.remove('show');
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  }

  /* Тост с необязательной кнопкой действия (отмена удаления) на 5 секунд */
  function showToast(message, actionLabel, actionFn) {
    var node = document.getElementById('toast');
    if (!node) return;
    node.innerHTML = '';
    var text = document.createElement('span');
    text.className = 'toast-message';
    text.textContent = message;
    node.appendChild(text);

    var hasAction = !!(actionLabel && typeof actionFn === 'function');
    if (hasAction) {
      var actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'toast-action';
      var undoIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      undoIcon.setAttribute('class', 'ico');
      undoIcon.setAttribute('viewBox', '0 0 24 24');
      undoIcon.setAttribute('fill', 'none');
      undoIcon.setAttribute('stroke', 'currentColor');
      undoIcon.setAttribute('stroke-width', '2');
      undoIcon.setAttribute('stroke-linecap', 'round');
      undoIcon.setAttribute('stroke-linejoin', 'round');
      undoIcon.setAttribute('aria-hidden', 'true');
      var path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path1.setAttribute('d', 'M9 14 4 9l5-5');
      var path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path2.setAttribute('d', 'M4 9h10a6 6 0 0 1 0 12h-1');
      undoIcon.appendChild(path1);
      undoIcon.appendChild(path2);
      actionBtn.appendChild(undoIcon);
      actionBtn.appendChild(document.createTextNode(actionLabel));
      actionBtn.addEventListener('click', function () {
        hideToast();
        actionFn();
      });
      node.appendChild(actionBtn);
    }

    node.classList.toggle('has-action', hasAction);
    node.classList.add('show');

    var startTimer = function (ms) {
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(hideToast, ms);
    };
    startTimer(hasAction ? 5000 : 2800);

    if (hasAction) {
      // Пока курсор на тосте с действием, он не исчезает
      node.onmouseenter = function () {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
      };
      node.onmouseleave = function () {
        startTimer(5000);
      };
    } else {
      node.onmouseenter = null;
      node.onmouseleave = null;
    }
  }

  /* Тост об успехе только после реальной записи: при сбое persist показываем ошибку */
  function showSavedToast(key) {
    if (WM.storage.getLastPersistError()) {
      showToast(WM.i18n.t('toast_storage_save_failed'));
      return;
    }
    if (key) showToast(WM.i18n.t(key));
  }

  function setSyncStatus(level, label) {
    var ind = document.getElementById('syncIndicator');
    var text = document.getElementById('syncStatusText');
    ind.className = 'sync-indicator' + (level ? ' ' + level : '');
    if (label) text.textContent = label;
  }

  /* Строка статуса "X // Y": переводим только слова, бренды провайдеров остаются */
  function syncStatusLine(left, right) {
    return WM.i18n.t('sync_status_line', { a: left, b: right });
  }

  function updateBodyScrollLock() {
    var anyOpen = document.querySelectorAll('.modal-backdrop.open').length > 0;
    var drawer = document.getElementById('itemDetailDrawer');
    if (drawer && drawer.classList.contains('open')) anyOpen = true;
    document.body.classList.toggle('modal-open', anyOpen);
  }

  /* Элементы, на которые можно поставить фокус внутри контейнера */
  function isVisibleNode(n) {
    return !!n && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
  }

  function getFocusable(container) {
    if (!container) return [];
    var nodes = container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    return Array.prototype.filter.call(nodes, function (n) {
      return !n.closest('[inert]') && isVisibleNode(n);
    });
  }

  /* Слои открываются друг над другом: храним их порядок и куда вернуть фокус */
  var overlayStack = [];
  var focusReturnStack = [];

  function rememberOverlayFocus(overlay) {
    if (!overlay || overlayStack.indexOf(overlay) !== -1) return;
    overlayStack.push(overlay);
    focusReturnStack.push(document.activeElement);
  }

  function restoreOverlayFocus(overlay) {
    var idx = overlayStack.indexOf(overlay);
    if (idx === -1) return;
    overlayStack.splice(idx, 1);
    var target = focusReturnStack.splice(idx, 1)[0];
    var top = overlayStack.length > 0 ? overlayStack[overlayStack.length - 1] : null;
    if (top) {
      // Пока открыт нижний слой, фокус не должен уходить из него
      var topFocusables = getFocusable(top);
      if (target && top.contains(target) && isVisibleNode(target)) target.focus();
      else if (topFocusables.length > 0) topFocusables[0].focus();
      return;
    }
    if (target && target !== document.body && document.contains(target) && isVisibleNode(target)) {
      target.focus();
    }
  }

  function focusFirstIn(container) {
    var focusables = getFocusable(container);
    if (focusables.length > 0) focusables[0].focus();
  }

  function openModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    rememberOverlayFocus(m);
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    updateBodyScrollLock();
    focusFirstIn(m);
  }

  function closeModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    // Пароль и снимок не переживают закрытие окна
    if (id === 'shareModal') {
      var sharePwd = document.getElementById('sharePasswordInput');
      if (sharePwd) sharePwd.value = '';
    }
    if (id === 'sharePreviewModal') {
      sharePending = null;
      var openPwd = document.getElementById('shareOpenPasswordInput');
      if (openPwd) openPwd.value = '';
    }
    // Отмена (крестик, Escape, фон) не должна оставлять файл к применению
    if (id === 'importConfirmModal') pendingImportText = '';
    m.classList.remove('open');
    m.setAttribute('aria-hidden', 'true');
    updateBodyScrollLock();
    restoreOverlayFocus(m);
  }

  function isModalOpen(id) {
    var m = document.getElementById(id);
    return !!(m && m.classList.contains('open'));
  }

  function openItemDrawer(itemId) {
    var found = WM.storage.findItemAcrossTabs(itemId);
    if (!found) return;
    viewingItemId = itemId;
    WM.render.renderItemDrawer(found.item, found.tab, getCommonHandlers());
    var drawer = document.getElementById('itemDetailDrawer');
    rememberOverlayFocus(drawer);
    drawer.removeAttribute('inert');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    updateBodyScrollLock();
    focusFirstIn(drawer);
  }

  function closeItemDrawer() {
    viewingItemId = null;
    var drawer = document.getElementById('itemDetailDrawer');
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.setAttribute('inert', '');
    updateBodyScrollLock();
    restoreOverlayFocus(drawer);
  }

  var THEME_MODES = ['auto', 'light', 'dark'];
  var currentThemeMode = 'auto';
  var themeMediaQuery = null;
  var THEME_AUTO_ICON = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';

  // Итоговая тема для режима: auto следует за системной настройкой
  function resolveTheme(mode) {
    if (mode === 'auto') {
      return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    return mode === 'light' ? 'light' : 'dark';
  }

  function applyTheme(mode) {
    var normalized = THEME_MODES.indexOf(mode) === -1 ? 'auto' : mode;
    currentThemeMode = normalized;
    var resolved = resolveTheme(normalized);
    document.documentElement.setAttribute('data-theme', resolved);

    var icon = document.getElementById('themeToggleIcon');
    if (icon) {
      if (normalized === 'auto') icon.innerHTML = THEME_AUTO_ICON;
      else icon.textContent = normalized === 'light' ? '☀' : '☾';
    }

    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', resolved === 'dark' ? '#141414' : '#EEEDEA');
    }

    updateThemeToggleLabel();

    try {
      localStorage.setItem(WM.CONFIG.THEME_KEY, normalized);
    } catch (e) {}
  }

  // Подпись кнопки темы зависит от режима и языка
  function updateThemeToggleLabel() {
    var btn = document.getElementById('themeToggleBtn');
    if (!btn) return;
    var titleKey = 'theme_mode_' + currentThemeMode;
    var label = (WM.i18n && WM.i18n.t) ? WM.i18n.t(titleKey) : titleKey;
    // data-i18n-title обновляем, чтобы смена языка перевела подпись заново
    btn.setAttribute('data-i18n-title', titleKey);
    btn.setAttribute('title', label);
    btn.setAttribute('aria-label', label);
  }

  function onSystemThemeChange() {
    if (currentThemeMode === 'auto') applyTheme('auto');
  }

  function bindSystemThemeListener() {
    if (!window.matchMedia) return;
    themeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    if (themeMediaQuery.addEventListener) {
      themeMediaQuery.addEventListener('change', onSystemThemeChange);
    } else if (themeMediaQuery.addListener) {
      themeMediaQuery.addListener(onSystemThemeChange);
    }
  }

  function initTheme() {
    var saved = 'auto';
    try {
      var raw = localStorage.getItem(WM.CONFIG.THEME_KEY);
      if (raw && THEME_MODES.indexOf(raw) !== -1) saved = raw;
    } catch (e) {}
    applyTheme(saved);
    bindSystemThemeListener();
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  // Заголовок печати: имя вкладки или «Все позиции» плюс дата
  function preparePrintHeader() {
    var titleEl = document.getElementById('printHeaderTitle');
    var dateEl = document.getElementById('printHeaderDate');
    if (!titleEl || !dateEl) return;
    titleEl.textContent = WM.storage.isAllTabActive()
      ? WM.i18n.t('print_all_items')
      : WM.storage.getActiveTab().name;
    var now = new Date();
    dateEl.textContent = WM.utils.formatDate(now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()));
  }

  function printCurrentList() {
    document.body.classList.remove('printing-drawer');
    preparePrintHeader();
    window.print();
  }

  function printItemCard() {
    if (!viewingItemId) return;
    document.body.classList.add('printing-drawer');
    window.print();
  }

  function getCommonHandlers() {
    return {
      onSelectTab: function (tabId) {
        closeItemDrawer();
        WM.storage.setActiveTab(tabId);
        resetFilters(false);
        refreshUI();
      },
      onAddCategory: function () { openCategoryModal(null); },
      onEditCategory: function (catId) { openCategoryModal(catId); },
      onMoveCategory: function (catId, delta) {
        if (WM.storage.moveCategory(catId, delta)) refreshUI();
      },
      onReorderCategory: function (fromIdx, toIdx) {
        if (WM.storage.reorderCategory(fromIdx, toIdx)) refreshUI();
      },
      onEditTab: function (tabId) { openTabModal(tabId); },
      onMoveTab: function (tabId, delta) {
        if (WM.storage.moveTab(tabId, delta)) refreshUI();
      },
      onReorderTab: function (fromIdx, toIdx) {
        if (WM.storage.reorderTab(fromIdx, toIdx)) refreshUI();
      },
      onToggleCategoryCollapse: function (catId) {
        WM.storage.toggleCategoryCollapse(catId);
        refreshUI();
      },
      onAddItemInCategory: function (catId) { openItemModal(null, catId); },
      onViewItem: function (itemId) { openItemDrawer(itemId); },
      onEditItem: function (itemId) { openItemModal(itemId, null); },
      onToggleItem: function (itemId, checked) {
        WM.storage.toggleItemChecked(itemId, checked);
        refreshUI();
      },
      onEditBundle: function (bundleId) { openBundleModal(bundleId); },
      onToggleBundle: function (bundleId, checked) {
        WM.storage.toggleBundleChecked(bundleId, checked);
        refreshUI();
      },
      onEditSubscription: function (subId) { openSubscriptionModal(subId); },
      onDeleteSubscription: function (subId, subName) { confirmDeleteSubscription(subId, subName, false); },
      onResetFilters: function () { resetFilters(true); },
      onRenderDrawerGallery: setupDrawerGallery
    };
  }

  var updateTabsScrollArrows = function () {};
  var updateArchiveTabsArrows = function () {};

  function createHorizontalScroller(listId, leftId, rightId) {
    var list = document.getElementById(listId);
    var leftBtn = document.getElementById(leftId);
    var rightBtn = document.getElementById(rightId);
    if (!list) return function () {};

    function update() {
      if (!leftBtn || !rightBtn) return;
      var maxScroll = list.scrollWidth - list.clientWidth;
      if (maxScroll <= 4) {
        leftBtn.classList.add('hidden');
        rightBtn.classList.add('hidden');
        return;
      }
      leftBtn.classList.toggle('hidden', list.scrollLeft <= 2);
      rightBtn.classList.toggle('hidden', list.scrollLeft >= maxScroll - 2);
    }

    if (leftBtn) {
      leftBtn.addEventListener('click', function () {
        list.scrollBy({ left: -200, behavior: 'smooth' });
      });
    }
    if (rightBtn) {
      rightBtn.addEventListener('click', function () {
        list.scrollBy({ left: 200, behavior: 'smooth' });
      });
    }

    list.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);

    // Прокрутка колёсиком мыши по горизонтали
    list.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && list.scrollWidth > list.clientWidth) {
        e.preventDefault();
        list.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // Перетаскивание мышкой влево-вправо (как тач на мобилке)
    var isDown = false;
    var startX = 0;
    var startScrollLeft = 0;
    var dragged = false;

    list.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || list.scrollWidth <= list.clientWidth) return;
      isDown = true;
      dragged = false;
      startX = e.pageX;
      startScrollLeft = list.scrollLeft;
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDown) return;
      var dx = e.pageX - startX;
      if (Math.abs(dx) > 5) {
        dragged = true;
        list.classList.add('is-dragging');
        list.scrollLeft = startScrollLeft - dx;
      }
    });

    window.addEventListener('mouseup', function () {
      if (!isDown) return;
      isDown = false;
      list.classList.remove('is-dragging');
      if (dragged) {
        setTimeout(function () { dragged = false; }, 0);
      }
    });

    list.addEventListener('click', function (e) {
      if (dragged) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    return update;
  }

  function initTabsHorizontalScroll() {
    updateTabsScrollArrows = createHorizontalScroller('tabsList', 'tabsScrollLeftBtn', 'tabsScrollRightBtn');
    updateArchiveTabsArrows = createHorizontalScroller('archiveTabsList', 'archiveTabsScrollLeftBtn', 'archiveTabsScrollRightBtn');
  }

  function refreshUI() {
    var handlers = getCommonHandlers();
    WM.render.renderAll(WM.storage.getState(), filters, handlers);
    setTimeout(updateTabsScrollArrows, 0);

    if (viewingItemId) {
      var foundView = WM.storage.findItemAcrossTabs(viewingItemId);
      if (foundView) WM.render.renderItemDrawer(foundView.item, foundView.tab, handlers);
      else closeItemDrawer();
    }
    if (isModalOpen('syncModal')) {
      WM.render.renderGeneralSettings(getGeneralSettingsHandlers());
    }

    if (isModalOpen('creditsModal')) {
      WM.render.renderGlobalCreditsModal(creditsTypeFilter, handlers);
    }
    if (isModalOpen('subscriptionsModal')) {
      WM.render.renderSubscriptionsModal(subscriptionsFilter, handlers);
    }
    if (isModalOpen('archiveModal')) {
      refreshArchiveModal();
    }
    if (isModalOpen('trashModal')) {
      refreshTrashModal();
    }
    if (isModalOpen('tabsManagerModal')) {
      WM.render.renderTabsManager(WM.storage.getState(), handlers);
    }
    if (isModalOpen('categoriesManagerModal')) {
      WM.render.renderCategoriesManager(WM.storage.getActiveTab(), handlers);
    }
  }

  function resetFilters(shouldRender) {
    filters.sort = 'priority';
    filters.status = 'all';
    filters.priority = 'all';
    filters.store = 'all';
    document.getElementById('sortFilter').value = 'priority';
    document.getElementById('statusFilter').value = 'all';
    document.getElementById('priorityFilter').value = 'all';
    document.getElementById('storeFilter').value = 'all';
    if (shouldRender) refreshUI();
  }

  function syncSpotlightChipButtons() {
    document.querySelectorAll('#spotlightChips .spotlight-chip').forEach(function (btn) {
      var grp = btn.getAttribute('data-chip-group');
      var val = btn.getAttribute('data-chip-val');
      btn.classList.toggle('active', spotlightChipFilters[grp] === val);
    });
  }

  function refreshSpotlight() {
    var q = document.getElementById('globalSearchInput').value;
    spotlightMatches = WM.render.renderGlobalSearch(q, spotlightIdx, spotlightChipFilters, {
      onSelectSearchResult: function (tabId, itemId) {
        closeModal('globalSearchModal');
        if (!WM.storage.isAllTabActive() && WM.storage.getActiveTab().id !== tabId) {
          WM.storage.setActiveTab(tabId);
          resetFilters(false);
        }
        refreshUI();
        openItemDrawer(itemId);
      }
    });
    if (spotlightIdx >= spotlightMatches.length) spotlightIdx = 0;
  }

  function openGlobalSearch() {
    var inp = document.getElementById('globalSearchInput');
    inp.value = '';
    spotlightIdx = 0;
    spotlightChipFilters = { status: '', pay: '' };
    syncSpotlightChipButtons();
    openModal('globalSearchModal');
    refreshSpotlight();
    setTimeout(function () { inp.focus(); }, 40);
  }

  var selectedNinjaTerm = null;
  var ninjaRatesPanelOpen = false;

  function getSelectedBundleBaseSum() {
    var baseSum = 0;
    Object.keys(bundlePickerSelected).forEach(function (id) {
      if (!bundlePickerSelected[id]) return;
      var found = WM.storage.findItemAcrossTabs(id);
      if (found) baseSum += found.item.price;
    });
    return WM.utils.toNumber(baseSum);
  }

  function applyNinjaPreset(term) {
    var m = parseInt(term, 10);
    var rates = WM.storage.getNinjaRates();
    if (rates[m] === undefined) return;
    selectedNinjaTerm = m;
    document.getElementById('bundleMonthsInput').value = m;

    var baseSum = getSelectedBundleBaseSum();
    if (baseSum > 0) {
      var total = WM.utils.toNumber(baseSum * (1 + rates[m] / 100));
      var monthly = WM.utils.toNumber(total / m);
      document.getElementById('bundleTotalInput').value = total;
      document.getElementById('bundleMonthlyInput').value = monthly;
    }
    renderNinjaPresetChips();
    updateBundleCalcHints();
  }

  function renderNinjaPresetChips() {
    var wrap = document.getElementById('bundleNinjaPresetsWrap');
    var row = document.getElementById('bundleNinjaPresetsRow');
    if (!wrap || !row) return;
    var isNinja = document.getElementById('bundleTypeSelect').value === 'ninja';
    wrap.classList.toggle('hidden', !isNinja);
    if (!isNinja) return;

    row.innerHTML = '';
    var rates = WM.storage.getNinjaRates();
    var currentMonths = parseInt(document.getElementById('bundleMonthsInput').value, 10) || 0;
    WM.CONFIG.NINJA_TERMS.forEach(function (term) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var isActive = selectedNinjaTerm === term || (selectedNinjaTerm === null && currentMonths === term);
      btn.className = 'ninja-chip' + (isActive ? ' active' : '');
      btn.textContent = WM.i18n.t('ninja_chip_label', { m: term, p: String(rates[term]).replace('.', WM.utils.getNumberSeparators().decimal) });
      btn.addEventListener('click', function () {
        applyNinjaPreset(term);
      });
      row.appendChild(btn);
    });
  }

  // --- Подсказки и переключение полей в окне «Оформить в кредит» ---
  function syncBundleCreditTypeUI() {
    var type = document.getElementById('bundleTypeSelect').value;
    var isGrace = type === 'grace';
    document.getElementById('bundleCustomTypeGroup').classList.toggle('hidden', type !== 'custom');
    document.getElementById('bundleInstallmentRows').classList.toggle('hidden', isGrace);
    document.getElementById('bundleGraceRows').classList.toggle('hidden', !isGrace);
    if (type !== 'ninja') selectedNinjaTerm = null;
    renderNinjaPresetChips();
    updateBundleCalcHints();
  }

  function buildScheduleHint(startDate, months, monthly, firstPaymentDate) {
    var sched = WM.utils.calcCreditSchedule(startDate, months, monthly, 0, firstPaymentDate);
    if (!sched) return '';
    if (sched.isFinished) return WM.i18n.t('bundle_hint_finished', { end: sched.endFormatted });
    return WM.i18n.t('bundle_hint_sched', { end: sched.endFormatted, rem: sched.remainingMonths, tot: sched.totalMonths });
  }

  function updateBundleCalcHints() {
    var baseSum = 0;
    Object.keys(bundlePickerSelected).forEach(function (id) {
      if (!bundlePickerSelected[id]) return;
      var found = WM.storage.findItemAcrossTabs(id);
      if (found) baseSum += found.item.price;
    });
    baseSum = WM.utils.toNumber(baseSum);
    document.getElementById('bundleBaseSumLabel').textContent = WM.i18n.t('bundle_base_label', { v: WM.utils.formatMoney(baseSum) });

    var type = document.getElementById('bundleTypeSelect').value;
    var note = document.getElementById('bundleOverpayNote');

    if (type === 'grace') {
      var due = document.getElementById('bundleDueDateInput').value;
      var grace = WM.utils.calcGraceStatus(due);
      note.textContent = grace
        ? WM.i18n.t('bundle_hint_grace', { date: grace.dueFormatted, status: grace.statusText })
        : WM.i18n.t('bundle_hint_grace_empty');
      return;
    }

    var total = WM.utils.toNumber(document.getElementById('bundleTotalInput').value);
    var startDate = document.getElementById('bundleStartDateInput').value;
    var firstPaymentDate = document.getElementById('bundleFirstPaymentInput').value;
    var months = document.getElementById('bundleMonthsInput').value;
    var monthly = document.getElementById('bundleMonthlyInput').value;

    var lines = [];
    if (total > 0) {
      var diff = Math.round((total - baseSum) * 100) / 100;
      if (diff > 0) lines.push(WM.i18n.t('bundle_hint_overpay', { diff: WM.utils.formatMoney(diff), base: WM.utils.formatMoney(baseSum) }));
      else if (diff === 0) lines.push(WM.i18n.t('bundle_hint_no_overpay'));
      else lines.push(WM.i18n.t('bundle_hint_below', { diff: WM.utils.formatMoney(Math.abs(diff)) }));
    }
    var schedLine = buildScheduleHint(startDate, months, monthly, firstPaymentDate);
    if (schedLine) lines.push(schedLine);

    note.textContent = lines.length > 0
      ? lines.join(' ')
      : WM.i18n.t('bundle_hint_default');
  }

  // --- Перенос между вкладками ---
  function populateItemTransferCats(targetTabId, currentCatName) {
    var state = WM.storage.getState();
    var dstTab = state.tabs.find(function (t) { return t.id === targetTabId; });
    var catSelect = document.getElementById('itemTransferCatSelect');
    catSelect.innerHTML = '';

    var autoOpt = document.createElement('option');
    autoOpt.value = '__create_same__';
    autoOpt.textContent = WM.i18n.t('transfer_same_cat', { name: currentCatName || WM.i18n.t('common_general') });
    catSelect.appendChild(autoOpt);

    if (dstTab && dstTab.categories.length > 0) {
      dstTab.categories.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        catSelect.appendChild(opt);
      });
    }
  }

  function setupItemTransferUI(item, ownerTab) {
    var box = document.getElementById('itemTransferBox');
    var state = WM.storage.getState();
    var activeTab = ownerTab || WM.storage.getActiveTab();
    var otherTabs = state.tabs.filter(function (t) { return t.id !== activeTab.id; });

    if (!item || otherTabs.length === 0) {
      box.classList.add('hidden');
      return;
    }

    var tabSelect = document.getElementById('itemTransferTabSelect');
    tabSelect.innerHTML = '';
    otherTabs.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      tabSelect.appendChild(opt);
    });

    var curCat = activeTab.categories.find(function (c) { return c.id === item.categoryId; });
    populateItemTransferCats(otherTabs[0].id, curCat ? curCat.name : '');
    box.classList.remove('hidden');
  }

  function setupCategoryTransferUI(cat) {
    var box = document.getElementById('categoryTransferBox');
    var state = WM.storage.getState();
    var activeTab = WM.storage.getActiveTab();
    var otherTabs = state.tabs.filter(function (t) { return t.id !== activeTab.id; });

    if (!cat || otherTabs.length === 0) {
      box.classList.add('hidden');
      return;
    }

    var tabSelect = document.getElementById('categoryTransferTabSelect');
    tabSelect.innerHTML = '';
    otherTabs.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      tabSelect.appendChild(opt);
    });

    box.classList.remove('hidden');
  }

  // --- Модалка: Позиция ---
  function populateItemModalSelects(selectedCatId, ownerTab, currentStoreName) {
    var tab = ownerTab || WM.storage.getActiveTab();
    var catSelect = document.getElementById('itemCategorySelect');
    catSelect.innerHTML = '';
    tab.categories.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      catSelect.appendChild(opt);
    });
    var newCatOpt = document.createElement('option');
    newCatOpt.value = '__new_category__';
    newCatOpt.textContent = WM.i18n.t('item_opt_new_cat');
    catSelect.appendChild(newCatOpt);
    if (selectedCatId) catSelect.value = selectedCatId;

    var prioSelect = document.getElementById('itemPrioritySelect');
    var prevPrio = prioSelect.value;
    prioSelect.innerHTML = '';
    WM.CONFIG.PRIORITIES.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = WM.i18n.t('prio_' + p.id);
      prioSelect.appendChild(opt);
    });
    if (prevPrio) prioSelect.value = prevPrio;

    var storeSelect = document.getElementById('itemStoreSelect');
    storeSelect.innerHTML = '';
    var visibleStores = WM.storage.getStores(false);
    var storeNames = visibleStores.map(function (s) { return s.name; });
    if (currentStoreName && storeNames.indexOf(currentStoreName) === -1) {
      storeNames.push(currentStoreName);
    }
    storeNames.forEach(function (s) {
      var opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s;
      storeSelect.appendChild(opt);
    });
    var customOpt = document.createElement('option');
    customOpt.value = WM.CONFIG.CUSTOM_STORE_VALUE;
    customOpt.textContent = WM.i18n.t('item_opt_custom_store');
    storeSelect.appendChild(customOpt);
  }

  function openItemModal(itemId, presetCategoryId, prefill) {
    var found = itemId ? WM.storage.findItemAcrossTabs(itemId) : null;
    var tab = found ? found.tab : WM.storage.getActiveTab();
    var item = found ? found.item : null;
    var defaultCatId = tab.categories.length > 0 ? tab.categories[0].id : '__new_category__';
    populateItemModalSelects(item ? item.categoryId : (presetCategoryId || defaultCatId), tab, item ? item.store : '');

    document.getElementById('itemModalTitle').textContent = WM.i18n.t(item ? 'item_modal_edit' : 'item_modal_new');
    document.getElementById('itemIdInput').value = item ? item.id : '';
    document.getElementById('itemTitleInput').value = item ? item.title : '';
    document.getElementById('itemPriceInput').value = item ? item.price : '';
    document.getElementById('itemPrioritySelect').value = item ? item.priority : 'medium';
    document.getElementById('itemLinkInput').value = item ? item.link : '';
    setPhotoInputValues(item ? item.images : []);
    document.getElementById('itemNoteInput').value = item ? item.note : '';
    document.getElementById('itemCheckedInput').checked = item ? !!item.checked : false;

    var storeSelect = document.getElementById('itemStoreSelect');
    var customGroup = document.getElementById('customStoreGroup');
    var customInput = document.getElementById('itemCustomStoreInput');
    var defaultStore = storeSelect.options.length > 1 ? storeSelect.options[0].value : WM.CONFIG.CUSTOM_STORE_VALUE;
    storeSelect.value = item ? (item.store || defaultStore) : defaultStore;
    customInput.value = '';
    customGroup.classList.toggle('hidden', storeSelect.value !== WM.CONFIG.CUSTOM_STORE_VALUE);

    // Если открываем «Новая позиция» и есть незавершённый черновик - восстанавливаем его!
    if (!item && newItemDraft) {
      document.getElementById('itemTitleInput').value = newItemDraft.title || '';
      if (newItemDraft.categoryId && tab.categories.some(function (c) { return c.id === newItemDraft.categoryId; })) {
        document.getElementById('itemCategorySelect').value = newItemDraft.categoryId;
      }
      document.getElementById('itemPriceInput').value = newItemDraft.price || '';
      document.getElementById('itemPrioritySelect').value = newItemDraft.priority || 'medium';
      document.getElementById('itemStoreSelect').value = newItemDraft.store || WM.CONFIG.STORES[0];
      var isCustomDraft = newItemDraft.store === WM.CONFIG.CUSTOM_STORE_VALUE;
      document.getElementById('itemCustomStoreInput').value = isCustomDraft ? (newItemDraft.customStore || '') : '';
      document.getElementById('customStoreGroup').classList.toggle('hidden', !isCustomDraft);
      document.getElementById('itemLinkInput').value = newItemDraft.link || '';
      setPhotoInputValues(newItemDraft.images || []);
      document.getElementById('itemNoteInput').value = newItemDraft.note || '';
      document.getElementById('itemCheckedInput').checked = !!newItemDraft.checked;
    }

    var isNewCatSelected = document.getElementById('itemCategorySelect').value === '__new_category__';
    document.getElementById('newCategoryGroup').classList.toggle('hidden', !isNewCatSelected);
    document.getElementById('itemNewCategoryInput').value = '';

    // Данные из share target заполняем до снимка формы, чтобы она не считалась «грязной»
    if (!item && prefill) {
      if (prefill.link) document.getElementById('itemLinkInput').value = prefill.link;
      if (prefill.title && !document.getElementById('itemTitleInput').value) {
        document.getElementById('itemTitleInput').value = prefill.title;
      }
    }

    setupItemTransferUI(item, tab);
    document.getElementById('deleteItemBtn').classList.toggle('hidden', !item);
    document.getElementById('clearItemFormBtn').classList.toggle('hidden', !!item);
    openModal('itemModal');
    captureFormSnapshot('itemModal');
    setTimeout(function () {
      autoResizeTextarea(document.getElementById('itemNoteInput'));
      document.getElementById('itemTitleInput').focus();
    }, 50);
  }

  function renderBundlePickerList() {
    var state = WM.storage.getState();
    var picker = document.getElementById('bundleItemsPicker');
    picker.innerHTML = '';

    var q = (document.getElementById('bundlePickerSearch').value || '').trim().toLowerCase();
    var showUsed = !!document.getElementById('bundleShowUsedCheck').checked;

    var activeTabId = state.activeTabId;
    var orderedTabs = state.tabs.slice().sort(function (a, b) {
      if (a.id === activeTabId) return -1;
      if (b.id === activeTabId) return 1;
      return 0;
    });

    var renderedAny = false;

    orderedTabs.forEach(function (tab) {
      var matchingItems = tab.items.filter(function (it) {
        if (it.archived && !bundlePickerSelected[it.id]) return false;
        var existingBundle = WM.storage.getBundleForItem(it.id);
        var inOtherBundle = existingBundle && existingBundle.id !== currentEditingBundleId;
        if (inOtherBundle && !showUsed && !bundlePickerSelected[it.id]) {
          return false;
        }
        if (q) {
          var cat = tab.categories.find(function (c) { return c.id === it.categoryId; });
          var hay = (it.title + ' ' + (cat ? cat.name : '') + ' ' + tab.name).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      if (matchingItems.length === 0) return;
      renderedAny = true;

      var group = document.createElement('div');
      var isCollapsed = !q && !!bundlePickerCollapsed[tab.id];
      group.className = 'bundle-picker-group' + (isCollapsed ? ' is-collapsed' : '');

      var groupHead = document.createElement('div');
      groupHead.className = 'bundle-picker-group-head';
      var headLeft = document.createElement('div');
      headLeft.className = 'bundle-picker-group-left';
      var chev = document.createElement('span');
      chev.className = 'picker-chevron';
      chev.textContent = '▾';
      var nameSpan = document.createElement('span');
      nameSpan.textContent = WM.i18n.t('bundle_picker_tab', { name: tab.name });
      headLeft.appendChild(chev);
      headLeft.appendChild(nameSpan);

      var countSpan = document.createElement('span');
      countSpan.textContent = String(matchingItems.length);
      groupHead.appendChild(headLeft);
      groupHead.appendChild(countSpan);

      groupHead.addEventListener('click', function () {
        bundlePickerCollapsed[tab.id] = !bundlePickerCollapsed[tab.id];
        group.classList.toggle('is-collapsed', !!bundlePickerCollapsed[tab.id]);
      });

      var groupBody = document.createElement('div');
      groupBody.className = 'bundle-picker-group-body';

      matchingItems.forEach(function (it) {
        var cat = tab.categories.find(function (c) { return c.id === it.categoryId; });
        var existingBundle = WM.storage.getBundleForItem(it.id);
        var inOtherBundle = existingBundle && existingBundle.id !== currentEditingBundleId;

        var row = document.createElement('label');
        row.className = 'bundle-picker-row';

        var left = document.createElement('div');
        left.className = 'bundle-picker-left';

        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = it.id;
        cb.checked = !!bundlePickerSelected[it.id];
        cb.addEventListener('change', function () {
          bundlePickerSelected[it.id] = cb.checked;
          if (document.getElementById('bundleTypeSelect').value === 'ninja' && selectedNinjaTerm) { applyNinjaPreset(selectedNinjaTerm); } else { updateBundleCalcHints(); }
        });

        var txt = document.createElement('div');
        var titleDiv = document.createElement('div');
        titleDiv.className = 'bundle-picker-title';
        titleDiv.textContent = it.title;
        if (inOtherBundle) {
          var usedTag = document.createElement('span');
          usedTag.className = 'bundle-picker-used-tag';
          usedTag.textContent = WM.i18n.t('bundle_picker_used', { name: existingBundle.name });
          titleDiv.appendChild(usedTag);
        }
        var catDiv = document.createElement('div');
        catDiv.className = 'bundle-picker-cat';
        catDiv.textContent = cat ? cat.name : '';
        txt.appendChild(titleDiv);
        txt.appendChild(catDiv);

        left.appendChild(cb);
        left.appendChild(txt);

        var priceSpan = document.createElement('span');
        priceSpan.className = 'bundle-picker-price';
        priceSpan.textContent = WM.utils.formatMoney(it.price);

        row.appendChild(left);
        row.appendChild(priceSpan);
        groupBody.appendChild(row);
      });

      group.appendChild(groupHead);
      group.appendChild(groupBody);
      picker.appendChild(group);
    });

    if (!renderedAny) {
      var emptyMsg = document.createElement('div');
      emptyMsg.style.padding = '14px';
      emptyMsg.style.fontSize = '13px';
      emptyMsg.style.color = 'var(--text-muted)';
      emptyMsg.textContent = q
        ? WM.i18n.t('bundle_picker_empty_q')
        : WM.i18n.t('bundle_picker_empty_all');
      picker.appendChild(emptyMsg);
    }
  }

  // --- Модалка: Оформить в кредит / рассрочку ---
  function openBundleModal(bundleId) {
    var state = WM.storage.getState();
    var totalItemsAllTabs = state.tabs.reduce(function (acc, t) { return acc + t.items.length; }, 0);
    if (totalItemsAllTabs === 0) {
      showToast(WM.i18n.t('toast_need_items_credit'));
      return;
    }

    var bundle = bundleId ? state.creditBundles.find(function (b) { return b.id === bundleId; }) : null;
    document.getElementById('bundleModalTitle').textContent = WM.i18n.t(bundle ? 'bundle_modal_edit' : 'bundle_modal_new');
    document.getElementById('bundleIdInput').value = bundle ? bundle.id : '';
    document.getElementById('bundleNameInput').value = bundle ? bundle.name : '';

    var typeSelect = document.getElementById('bundleTypeSelect');
    typeSelect.innerHTML = '';
    var ctPrefs = WM.storage.getCreditTypePrefs();
    ctPrefs.builtins.forEach(function (bt) {
      if (!bt.hidden || (bundle && bundle.type === bt.id)) {
        var opt = document.createElement('option');
        opt.value = bt.id;
        opt.textContent = bt.label;
        typeSelect.appendChild(opt);
      }
    });
    ctPrefs.customs.forEach(function (ct) {
      if (!ct.hidden || (bundle && bundle.type === 'custom' && bundle.customType === ct.name)) {
        var opt = document.createElement('option');
        opt.value = 'custom_preset:' + ct.name;
        opt.textContent = ct.name;
        typeSelect.appendChild(opt);
      }
    });
    var customTypeOpt = document.createElement('option');
    customTypeOpt.value = 'custom';
    customTypeOpt.textContent = WM.i18n.t('credit_type_custom_opt');
    typeSelect.appendChild(customTypeOpt);

    var initialTypeVal = typeSelect.options[0] ? typeSelect.options[0].value : 'custom';
    if (bundle) {
      if (bundle.type === 'custom' && bundle.customType) {
        var presetKey = 'custom_preset:' + bundle.customType;
        var hasPreset = Array.prototype.some.call(typeSelect.options, function (o) { return o.value === presetKey; });
        initialTypeVal = hasPreset ? presetKey : 'custom';
      } else {
        initialTypeVal = bundle.type || initialTypeVal;
      }
    }
    typeSelect.value = initialTypeVal;
    document.getElementById('bundleCustomTypeInput').value = (bundle && initialTypeVal === 'custom') ? (bundle.customType || '') : '';
    document.getElementById('bundleStartDateInput').value = bundle && bundle.startDate ? bundle.startDate : '';
    document.getElementById('bundleFirstPaymentInput').value = bundle && bundle.firstPaymentDate ? bundle.firstPaymentDate : '';
    document.getElementById('bundleMonthsInput').value = bundle && bundle.months ? bundle.months : '';
    document.getElementById('bundleMonthlyInput').value = bundle ? bundle.monthlyPayment : '';
    document.getElementById('bundleTotalInput').value = bundle ? bundle.totalAmount : '';
    document.getElementById('bundleDueDateInput').value = bundle && bundle.dueDate ? bundle.dueDate : '';
    document.getElementById('bundleGraceTotalInput').value = bundle ? bundle.totalAmount : '';
    document.getElementById('bundleCheckedInput').checked = bundle ? !!bundle.checked : true;
    document.getElementById('deleteBundleBtn').classList.toggle('hidden', !bundle);
    var paidOffBtn = document.getElementById('toggleBundlePaidOffBtn');
    if (paidOffBtn) {
      paidOffBtn.classList.toggle('hidden', !bundle);
      if (bundle) {
        var isPaid = !!bundle.paidOff;
        paidOffBtn.textContent = WM.i18n.t(isPaid ? 'btn_return_active_credit' : 'btn_mark_paid_off');
        paidOffBtn.classList.toggle('btn-warning', !isPaid);
        paidOffBtn.classList.toggle('btn-secondary', isPaid);
      }
    }

    currentEditingBundleId = bundle ? bundle.id : null;
    selectedNinjaTerm = null;
    bundlePickerSelected = {};
    bundlePickerCollapsed = {};
    if (bundle) {
      bundle.itemIds.forEach(function (id) { bundlePickerSelected[id] = true; });
    }
    var searchEl = document.getElementById('bundlePickerSearch');
    var showUsedEl = document.getElementById('bundleShowUsedCheck');
    if (searchEl) searchEl.value = '';
    if (showUsedEl) showUsedEl.checked = false;

    renderBundlePickerList();

    syncBundleCreditTypeUI();
    openModal('bundleModal');
    captureFormSnapshot('bundleModal');
  }

  function openCreditsModal() {
    WM.render.renderGlobalCreditsModal(creditsTypeFilter, getCommonHandlers());
    openModal('creditsModal');
  }

  /* Поповер «Финансы» в шапке: открытие, закрытие и суммы */
  function setFinancePopoverOpen(isOpen) {
    var pop = document.getElementById('financePopover');
    var btn = document.getElementById('financeMenuBtn');
    if (!pop || !btn) return;
    pop.classList.toggle('open', !!isOpen);
    pop.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  function toggleFinancePopover() {
    var pop = document.getElementById('financePopover');
    var willOpen = !(pop && pop.classList.contains('open'));
    if (willOpen && WM.render.renderFinancePopover) WM.render.renderFinancePopover();
    setFinancePopoverOpen(willOpen);
  }

  function openSubscriptionsModal() {
    WM.render.renderSubscriptionsModal(subscriptionsFilter, getCommonHandlers());
    openModal('subscriptionsModal');
  }

  function openSubscriptionModal(subId) {
    var sub = subId
      ? WM.storage.getSubscriptions().find(function (s) { return s.id === subId; })
      : null;

    document.getElementById('subscriptionModalTitle').textContent =
      WM.i18n.t(sub ? 'subs_modal_edit' : 'subs_modal_new');
    document.getElementById('subscriptionIdInput').value = sub ? sub.id : '';

    var presetSel = document.getElementById('subscriptionPresetSelect');
    presetSel.innerHTML = '';
    WM.CONFIG.SUBSCRIPTION_PRESETS.forEach(function (name) {
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      presetSel.appendChild(opt);
    });
    var customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = WM.i18n.t('subs_custom_name');
    presetSel.appendChild(customOpt);

    var subName = sub ? sub.name : '';
    var isPreset = WM.CONFIG.SUBSCRIPTION_PRESETS.indexOf(subName) !== -1;
    presetSel.value = isPreset ? subName : '__custom__';
    document.getElementById('subscriptionNameInput').value = isPreset ? '' : subName;
    document.getElementById('subscriptionCustomNameGroup').classList.toggle('hidden', isPreset);

    document.getElementById('subscriptionAmountInput').value = sub && sub.amount > 0 ? sub.amount : '';

    var periodSel = document.getElementById('subscriptionPeriodSelect');
    periodSel.innerHTML = '';
    WM.CONFIG.SUBSCRIPTION_PERIODS.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = WM.i18n.t(p.labelKey);
      periodSel.appendChild(opt);
    });
    periodSel.value = sub ? sub.period : 'month';

    document.getElementById('subscriptionNextDateInput').value = sub ? sub.nextDate : '';
    document.getElementById('subscriptionActiveInput').checked = sub ? !!sub.active : true;
    document.getElementById('subscriptionNoteInput').value = sub ? sub.note : '';
    document.getElementById('deleteSubscriptionBtn').classList.toggle('hidden', !sub);

    openModal('subscriptionModal');
    captureFormSnapshot('subscriptionModal');
  }

  /* Удаление подписки с подтверждением: уходит в корзину, форма закрывается при необходимости */
  function confirmDeleteSubscription(subId, subName, closeForm) {
    if (!subId) return false;
    if (!confirm(WM.i18n.t('confirm_delete_sub', { name: subName || '' }))) return false;
    var entry = WM.storage.deleteSubscription(subId);
    if (closeForm) closeModal('subscriptionModal');
    refreshUI();
    showTrashUndo(entry, WM.i18n.t('toast_sub_deleted'));
    return true;
  }

  function getArchiveView() {
    return { tabId: archiveTabFilter, status: archiveStatusFilter, pay: archivePayFilter };
  }

  function refreshArchiveModal() {
    WM.render.renderArchiveModal(WM.storage.getState(), getArchiveView());
    setTimeout(updateArchiveTabsArrows, 0);
  }

  function openArchiveModal() {
    archiveTabFilter = '__all__';
    archiveStatusFilter = '';
    archivePayFilter = '';
    refreshArchiveModal();
    openModal('archiveModal');
    setTimeout(updateArchiveTabsArrows, 0);
  }

  function restoreArchivedItem(itemId) {
    if (!WM.storage.unarchiveItem(itemId)) return;
    refreshUI();
    showToast(WM.i18n.t('toast_restored'));
  }

  function deleteArchivedItem(itemId) {
    var found = WM.storage.findItemAcrossTabs(itemId);
    if (!found) return;
    var bundle = WM.storage.getBundleForItem(itemId);
    var question = bundle
      ? WM.i18n.t('confirm_delete_archived_credit', { name: bundle.name })
      : WM.i18n.t('confirm_delete_archived');
    if (!confirm(question)) return;
    var entry = WM.storage.moveItemToTrash(itemId);
    if (viewingItemId === itemId) closeItemDrawer();
    refreshUI();
    showTrashUndo(entry);
  }

  /* ---------- Корзина ---------- */

  /* Фото есть только у item-записей корзины: категории и вкладки хранятся оболочками */
  function collectPhotoRefsFromTrashEntries(entries) {
    var refs = [];
    (entries || []).forEach(function (entry) {
      if (!entry || entry.kind !== 'item' || !entry.payload) return;
      (Array.isArray(entry.payload.images) ? entry.payload.images : []).forEach(function (u) {
        if (u) refs.push(u);
      });
    });
    return refs;
  }

  function collectRemainingPhotoRefs() {
    var refs = [];
    var st = WM.storage.getState();
    (st.tabs || []).forEach(function (t) {
      (t.items || []).forEach(function (it) {
        (it.images || []).forEach(function (u) { if (u) refs.push(u); });
      });
    });
    return refs.concat(collectPhotoRefsFromTrashEntries(st.trash || []));
  }

  /* Фото Dropbox удаляются только при окончательной очистке корзины.
     Если Dropbox отключён, ссылки уходят в очередь и удалятся после подключения */
  function deleteTrashPhotos(removedRefs) {
    if (!WM.photos || !removedRefs || removedRefs.length === 0) return;
    if (WM.sync && WM.sync.canUploadPhotos()) {
      WM.photos.deletePhotosAndEmptyFolders(removedRefs, collectRemainingPhotoRefs());
      WM.photos.processPendingPhotoDeletes(collectRemainingPhotoRefs());
    } else {
      WM.photos.queuePhotoDeletes(removedRefs);
    }
  }

  /* Тост восстановления по типу записи */
  function showRestoredToast(kind) {
    var key = 'toast_restored_' + kind;
    showToast(WM.i18n.t(key));
  }

  /* Восстановление с тостом по результату: кредит без живых позиций объясняем пользователю */
  function tryRestoreTrashEntry(entry) {
    if (!entry) return false;
    if (WM.storage.restoreTrashEntry(entry.id)) {
      refreshUI();
      if (entry.kind === 'item' && WM.storage.getLastRestoreInfo) {
        var info = WM.storage.getLastRestoreInfo();
        if (info.category) {
          showToast(WM.i18n.t('toast_restored_item_with_category', { name: info.category }));
          return true;
        }
        if (info.tab) {
          showToast(WM.i18n.t('toast_restored_item_with_tab', { name: info.tab }));
          return true;
        }
      }
      showRestoredToast(entry.kind);
      return true;
    }
    if (entry.kind === 'bundle') {
      refreshUI();
      showToast(WM.i18n.t('toast_bundle_restore_failed'));
    }
    return false;
  }

  function showTrashUndo(entry, message) {
    if (!entry) return;
    showToast(message || WM.i18n.t('toast_trashed'), WM.i18n.t('toast_undo'), function () {
      if (entry.groupId) {
        var result = WM.storage.restoreTrashGroup(entry.groupId);
        refreshUI();
        if (!result) return;
        if (result.bundleFailed) showToast(WM.i18n.t('toast_bundle_restore_failed'));
        else if (result.restored) showRestoredToast(result.kind);
        return;
      }
      tryRestoreTrashEntry(entry);
    });
  }

  function getTrashHandlers() {
    return {
      onRestoreTrash: function (entryId) {
        var entry = WM.storage.getTrash().find(function (t) { return t.id === entryId; });
        tryRestoreTrashEntry(entry);
      },
      onPurgeTrash: function (entryId) {
        if (!confirm(WM.i18n.t('confirm_delete_forever'))) return;
        var refs = WM.storage.purgeTrashEntry(entryId);
        deleteTrashPhotos(refs);
        refreshUI();
      },
      onEmptyTrash: function () {
        var isAll = trashKindFilter === 'all';
        if (!confirm(WM.i18n.t(isAll ? 'confirm_empty_trash' : 'confirm_empty_trash_filtered'))) return;
        var refs = WM.storage.emptyTrash(isAll ? null : [trashKindFilter]);
        deleteTrashPhotos(refs);
        refreshUI();
      }
    };
  }

  function refreshTrashModal() {
    WM.render.renderTrashModal(WM.storage.getState(), trashKindFilter);
  }

  function openTrashModal() {
    trashKindFilter = 'all';
    refreshTrashModal();
    openModal('trashModal');
  }

  function openCategoryModal(catId) {
    var tab = WM.storage.getActiveTab();
    var cat = catId ? tab.categories.find(function (c) { return c.id === catId; }) : null;
    document.getElementById('categoryModalTitle').textContent = WM.i18n.t(cat ? 'cat_modal_edit' : 'cat_modal_new');
    document.getElementById('categoryIdInput').value = cat ? cat.id : '';
    document.getElementById('categoryNameInput').value = cat ? cat.name : '';
    document.getElementById('categoryBudgetInput').value = cat && cat.budget > 0 ? cat.budget : '';
    document.getElementById('deleteCategoryBtn').classList.toggle('hidden', !cat);
    setupCategoryTransferUI(cat);
    openModal('categoryModal');
    captureFormSnapshot('categoryModal');
    setTimeout(function () {
      document.getElementById('categoryNameInput').focus();
    }, 50);
  }

  function openTabModal(tabId) {
    var state = WM.storage.getState();
    var tab = tabId ? state.tabs.find(function (t) { return t.id === tabId; }) : null;
    document.getElementById('tabModalTitle').textContent = WM.i18n.t(tab ? 'tab_modal_edit' : 'tab_modal_new');
    document.getElementById('tabIdInput').value = tab ? tab.id : '';
    document.getElementById('tabNameInput').value = tab ? tab.name : '';
    document.getElementById('deleteTabBtn').classList.toggle('hidden', !tab || state.tabs.length <= 1);
    openModal('tabModal');
    captureFormSnapshot('tabModal');
    setTimeout(function () {
      document.getElementById('tabNameInput').focus();
    }, 50);
  }

  function switchSettingsTab(tabKey) {
    settingsActiveTab = (tabKey === 'sync' || tabKey === 'about') ? tabKey : 'general';
    document.querySelectorAll('#settingsModalTabs [data-settings-tab]').forEach(function (btn) {
      var active = btn.getAttribute('data-settings-tab') === settingsActiveTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.getElementById('settingsTabGeneral').classList.toggle('hidden', settingsActiveTab !== 'general');
    document.getElementById('settingsTabSync').classList.toggle('hidden', settingsActiveTab !== 'sync');
    document.getElementById('settingsTabAbout').classList.toggle('hidden', settingsActiveTab !== 'about');
  }

  // --- Онбординг-тур (4 шага) ---
  function renderTourSlide() {
    var stepNum = tourStep + 1;
    document.getElementById('tourSlideKicker').textContent = WM.i18n.t('tour_s' + stepNum + '_kicker');
    document.getElementById('tourSlideTitle').textContent = WM.i18n.t('tour_s' + stepNum + '_title');
    document.getElementById('tourSlideText').textContent = WM.i18n.t('tour_s' + stepNum + '_text');

    var dots = document.getElementById('tourDots');
    dots.innerHTML = '';
    for (var i = 0; i < 4; i++) {
      var dot = document.createElement('span');
      dot.className = 'tour-dot' + (i === tourStep ? ' active' : '');
      dots.appendChild(dot);
    }

    document.getElementById('tourPrevBtn').classList.toggle('hidden', tourStep === 0);
    document.getElementById('tourNextBtn').textContent = tourStep === 3 ? WM.i18n.t('tour_done') : WM.i18n.t('tour_next');
  }

  function openOnboardingTour() {
    tourStep = 0;
    renderTourSlide();
    openModal('onboardingModal');
  }

  function finishOnboardingTour() {
    try { localStorage.setItem(TOUR_DONE_KEY, '1'); } catch (e) {}
    closeModal('onboardingModal');
  }

  // --- Умное напоминание о локальном бэкапе (выезжает сверху по центру) ---
  function hideBackupBanner() {
    var el = document.getElementById('backupReminderBanner');
    if (!el) return;
    el.classList.remove('show');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('inert', '');
  }

  function checkBackupReminder() {
    var days = WM.storage.getBackupReminderDays();
    if (!days || days <= 0) {
      hideBackupBanner();
      return;
    }
    if (WM.storage.getTotalItemsCount() === 0) return;

    var now = Date.now();
    try {
      var snoozeUntil = Number(localStorage.getItem(BACKUP_SNOOZE_KEY) || 0);
      if (snoozeUntil > now) return;

      var lastBackup = Number(localStorage.getItem(LAST_BACKUP_KEY) || 0);
      if (!lastBackup) {
        // Первый запуск с настройкой - фиксируем точку отсчёта, чтобы не беспокоить в первый же день
        localStorage.setItem(LAST_BACKUP_KEY, String(now));
        return;
      }
      var elapsedDays = (now - lastBackup) / (24 * 60 * 60 * 1000);
      if (elapsedDays >= days) {
        var el = document.getElementById('backupReminderBanner');
        if (el) {
          el.classList.add('show');
          el.setAttribute('aria-hidden', 'false');
          el.removeAttribute('inert');
        }
      }
    } catch (e) {}
  }

  /* Предупреждение о заполнении хранилища: пороги от реального localStorage */
  function checkStoragePressure(force) {
    if (!navigator.storage || typeof navigator.storage.estimate !== 'function') return;
    try {
      navigator.storage.estimate().then(function (est) {
        var used = WM.utils.storageBytes(localStorage);
        var quota = WM.utils.storageQuotaBytes(est && est.quota);
        var level = WM.utils.storagePressure(used, quota);
        var show = WM.utils.shouldWarnStorage(level, lastStorageLevel, force);
        // Уровень обновляем всегда: после 'ok' следующий warn снова покажется
        lastStorageLevel = level;
        WM.storage.setStorageWarnLevel(level);
        if (!show) return;
        showToast(WM.i18n.t(level === 'danger' ? 'toast_storage_danger' : 'toast_storage_warn', {
          used: WM.utils.megabytes(used),
          quota: WM.utils.megabytes(quota)
        }));
      }).catch(function () {});
    } catch (e) {}
  }

  function getGeneralSettingsHandlers() {
    return {
      onRenameStorePref: function (storeId, currentName) {
        var next = prompt(WM.i18n.t('prompt_rename_store'), currentName);
        if (next === null) return;
        next = next.trim();
        if (!next || next === currentName) return;
        if (WM.storage.renameStore(storeId, next)) {
          refreshUI();
          showToast(WM.i18n.t('toast_store_renamed'));
        } else {
          showToast(WM.i18n.t('toast_store_dup'));
        }
      },
      onToggleStorePref: function (storeId) {
        if (WM.storage.toggleStoreHidden(storeId)) {
          refreshUI();
        }
      },
      onDeleteStorePref: function (storeId, name) {
        if (confirm(WM.i18n.t('confirm_delete_store', { name: name }))) {
          WM.storage.deleteStore(storeId);
          refreshUI();
          showToast(WM.i18n.t('toast_store_deleted'));
        }
      },
      onToggleBuiltinCreditPref: function (typeId) {
        if (WM.storage.toggleBuiltinCreditHidden(typeId)) {
          refreshUI();
        }
      },
      onEditSubscriptionPref: function (subId) { openSubscriptionModal(subId); },
      onToggleSubscriptionPref: function (subId) {
        if (WM.storage.toggleSubscriptionActive(subId)) refreshUI();
      },
      onDeleteSubscriptionPref: function (subId, subName) {
        confirmDeleteSubscription(subId, subName, false);
      },
      isNinjaRatesOpen: function () {
        return ninjaRatesPanelOpen;
      },
      onToggleNinjaRatesPanel: function () {
        ninjaRatesPanelOpen = !ninjaRatesPanelOpen;
        WM.render.renderGeneralSettings(getGeneralSettingsHandlers());
      },
      onUpdateNinjaRate: function (term, val) {
        if (WM.storage.setNinjaRate(term, val)) {
          showToast(WM.i18n.t('toast_ninja_rates_saved'));
        }
      },
      onResetNinjaRates: function () {
        WM.storage.resetNinjaRates();
        WM.render.renderGeneralSettings(getGeneralSettingsHandlers());
        showToast(WM.i18n.t('toast_ninja_rates_reset'));
      },
      onRenameCustomCreditPref: function (ctId, currentName) {
        var next = prompt(WM.i18n.t('prompt_rename_ct'), currentName);
        if (next === null) return;
        next = next.trim();
        if (!next || next === currentName) return;
        if (WM.storage.renameCustomCreditType(ctId, next)) {
          refreshUI();
          showToast(WM.i18n.t('toast_ct_renamed'));
        } else {
          showToast(WM.i18n.t('toast_ct_dup'));
        }
      },
      onToggleCustomCreditPref: function (ctId) {
        if (WM.storage.toggleCustomCreditHidden(ctId)) {
          refreshUI();
        }
      },
      onDeleteCustomCreditPref: function (ctId, name) {
        if (confirm(WM.i18n.t('confirm_delete_ct', { name: name }))) {
          WM.storage.deleteCustomCreditType(ctId);
          refreshUI();
          showToast(WM.i18n.t('toast_ct_deleted'));
        }
      }
    };
  }

  var selectedProviderInModal = 'local';

  function updateSyncTopbarBadge() {
    var p = WM.sync.getProvider();
    var s = WM.sync.getSettings();
    if (p === 'local' || !WM.sync.isConnected()) {
      setSyncStatus('', syncStatusLine('LOCAL', WM.i18n.t('sync_status_offline')));
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncStatus('pending', WM.sync.hasPendingChanges()
        ? syncStatusLine(WM.i18n.t('sync_status_offline'), WM.i18n.t('sync_status_saved'))
        : syncStatusLine(WM.i18n.t('sync_status_offline'), 'LOCAL'));
      return;
    }
    var badge = WM.sync.getProviderBadge();
    setSyncStatus('ok', s.lastSyncAt
      ? syncStatusLine(badge, WM.utils.formatTime(s.lastSyncAt))
      : syncStatusLine(badge, WM.i18n.t('sync_status_ready')));
  }

  function renderSyncProviderUI(provider, showSwitchBanner) {
    selectedProviderInModal = provider || 'local';
    var s = WM.sync.getSettings();

    document.querySelectorAll('#syncProviderGrid .provider-card').forEach(function (card) {
      card.classList.toggle('active', card.getAttribute('data-provider') === selectedProviderInModal);
    });

    document.getElementById('syncPanelLocal').classList.toggle('hidden', selectedProviderInModal !== 'local');
    document.getElementById('syncPanelGithub').classList.toggle('hidden', selectedProviderInModal !== 'github');
    document.getElementById('syncPanelGitlab').classList.toggle('hidden', selectedProviderInModal !== 'gitlab');
    document.getElementById('syncPanelDropbox').classList.toggle('hidden', selectedProviderInModal !== 'dropbox');
    document.getElementById('cloudCommonControls').classList.toggle('hidden', selectedProviderInModal === 'local');

    var banner = document.getElementById('providerSwitchBanner');
    if (banner) {
      var hasLocalItems = WM.storage.getTotalItemsCount() > 0;
      banner.classList.toggle('hidden', !(showSwitchBanner && selectedProviderInModal !== 'local' && hasLocalItems));
    }

    var dbxConnected = !!(s.dropboxRefreshToken || s.dropboxAccessToken);
    var dbxStatusEl = document.getElementById('dbxAccountStatus');
    var dbxConnectBtn = document.getElementById('connectDropboxBtn');
    var dbxDisconnectBtn = document.getElementById('disconnectDropboxBtn');
    if (dbxStatusEl) {
      dbxStatusEl.textContent = dbxConnected
        ? WM.i18n.t('sync_dbx_status_connected', { name: s.dropboxAccountName || 'Dropbox' })
        : WM.i18n.t('sync_dbx_status_disconnected');
      dbxStatusEl.classList.toggle('connected', dbxConnected);
    }
    if (dbxConnectBtn) dbxConnectBtn.classList.toggle('hidden', dbxConnected);
    if (dbxDisconnectBtn) dbxDisconnectBtn.classList.toggle('hidden', !dbxConnected);

    var advDetails = document.getElementById('dbxAdvancedDetails');
    if (advDetails && s.dropboxAppKey) {
      advDetails.open = true;
    }
  }

  function openProviderHelpModal(provider) {
    var titleEl = document.getElementById('providerHelpTitle');
    var stepsEl = document.getElementById('providerHelpSteps');
    var noteEl = document.getElementById('providerHelpNote');
    var linkEl = document.getElementById('providerHelpExtLink');
    if (!titleEl || !stepsEl) return;

    var map = {
      github: {
        title: 'guide_modal_title_github',
        steps: ['guide_gh_s1', 'guide_gh_s2', 'guide_gh_s3'],
        note: 'guide_gh_note',
        linkText: 'guide_gh_link',
        url: 'https://github.com/settings/tokens'
      },
      gitlab: {
        title: 'guide_modal_title_gitlab',
        steps: ['guide_gl_s1', 'guide_gl_s2', 'guide_gl_s3'],
        note: 'guide_gl_note',
        linkText: 'guide_gl_link',
        url: 'https://gitlab.com/-/user_settings/personal_access_tokens'
      },
      dropbox: {
        title: 'guide_modal_title_dropbox',
        steps: ['guide_dbx_s1', 'guide_dbx_s2', 'guide_dbx_s3'],
        note: 'guide_dbx_note',
        linkText: 'guide_dbx_link',
        url: 'https://www.dropbox.com/developers/apps'
      }
    };
    var info = map[provider];
    if (!info) return;

    titleEl.textContent = WM.i18n.t(info.title);
    stepsEl.innerHTML = '';
    info.steps.forEach(function (k) {
      var li = document.createElement('li');
      li.textContent = WM.i18n.t(k);
      stepsEl.appendChild(li);
    });
    if (noteEl) noteEl.textContent = WM.i18n.t(info.note);
    if (linkEl) {
      linkEl.textContent = WM.i18n.t(info.linkText);
      linkEl.href = info.url;
    }
    openModal('providerHelpModal');
  }

  function openSyncModal(defaultTab, showSwitchBanner) {
    var s = WM.sync.getSettings();
    document.getElementById('ghTokenInput').value = s.token;
    document.getElementById('ghGistIdInput').value = s.gistId;
    document.getElementById('glTokenInput').value = s.gitlabToken;
    document.getElementById('glSnippetIdInput').value = s.gitlabSnippetId;
    document.getElementById('dbxAppKeyInput').value = s.dropboxAppKey || '';
    document.getElementById('ghAutoSyncCheck').checked = !!s.autoSync;
    document.getElementById('syncModalStatus').textContent = s.lastSyncAt
      ? WM.i18n.t('sync_last_at', { t: WM.utils.formatTime(s.lastSyncAt) })
      : WM.i18n.t('sync_never');
    renderSyncProviderUI(s.provider || 'local', !!showSwitchBanner);
    WM.render.renderGeneralSettings(getGeneralSettingsHandlers());
    switchSettingsTab(defaultTab || 'general');
    openModal('syncModal');
  }

  function saveSyncFieldsFromModal() {
    WM.sync.saveSettings({
      provider: selectedProviderInModal,
      token: document.getElementById('ghTokenInput').value,
      gistId: document.getElementById('ghGistIdInput').value,
      gitlabToken: document.getElementById('glTokenInput').value,
      gitlabSnippetId: document.getElementById('glSnippetIdInput').value,
      dropboxAppKey: document.getElementById('dbxAppKeyInput').value,
      autoSync: document.getElementById('ghAutoSyncCheck').checked
    });
  }

  async function runAutoPull(force) {
    var updated = await WM.sync.checkForRemoteUpdates(force);
    if (updated) {
      refreshUI();
      updateSyncTopbarBadge();
      showToast(WM.i18n.t('toast_pulled_cloud'));
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var modalId = btn.getAttribute('data-close-modal');
        if (modalId === 'itemModal' && btn.classList.contains('btn-ghost')) {
          var isNewItem = !document.getElementById('itemIdInput').value;
          if (isNewItem && WM.photos) {
            var cancelPhotos = readPhotoInputValues();
            WM.photos.untrackUnsavedPhotos(cancelPhotos);
            WM.photos.deletePhotosAndEmptyFolders(cancelPhotos, []);
          }
          clearNewItemDraft();
          closeModal(modalId);
          return;
        }
        tryCloseModal(modalId, false);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        // Окно общего списка закрывается только крестиком или «Отменой»
        if (backdrop.id === 'sharePreviewModal') return;
        if (e.target === backdrop) tryCloseModal(backdrop.id, false);
      });
    });

    // Авторасширение поля «Заметка / характеристики» + автосохранение черновика новой позиции
    var noteTa = document.getElementById('itemNoteInput');
    noteTa.addEventListener('input', function () {
      autoResizeTextarea(noteTa);
      saveNewItemDraft();
    });
    ['itemTitleInput', 'itemCategorySelect', 'itemPriceInput', 'itemPrioritySelect', 'itemStoreSelect', 'itemCustomStoreInput', 'itemLinkInput', 'itemCheckedInput'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', saveNewItemDraft);
        el.addEventListener('change', saveNewItemDraft);
      }
    });

    document.getElementById('closeDrawerBtn').addEventListener('click', closeItemDrawer);
    document.getElementById('itemDetailDrawer').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeItemDrawer();
    });
    document.getElementById('drawerEditBtn').addEventListener('click', function () {
      if (!viewingItemId) return;
      openItemModal(viewingItemId, null);
    });
    document.getElementById('drawerPrintBtn').addEventListener('click', printItemCard);

    document.getElementById('drawerArchiveBtn').addEventListener('click', function () {
      if (!viewingItemId) return;
      var found = WM.storage.findItemAcrossTabs(viewingItemId);
      if (!found) return;
      var wasArchived = !!found.item.archived;
      var changed = wasArchived
        ? WM.storage.unarchiveItem(viewingItemId)
        : WM.storage.archiveItem(viewingItemId);
      if (!changed) return;
      refreshUI();
      showToast(WM.i18n.t(wasArchived ? 'toast_restored' : 'toast_archived'));
    });
    document.getElementById('printListBtn').addEventListener('click', printCurrentList);
    document.getElementById('shareListBtn').addEventListener('click', openShareModal);
    function bindPasswordToggle(inputId, buttonId) {
      var btn = document.getElementById(buttonId);
      var inp = document.getElementById(inputId);
      if (!btn || !inp) return;
      btn.addEventListener('click', function () {
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        var labelKey = show ? 'share_password_hide' : 'share_password_show';
        btn.setAttribute('data-i18n-aria-label', labelKey);
        var label = WM.i18n.t(labelKey);
        btn.setAttribute('aria-label', label);
        btn.setAttribute('title', label);
        btn.querySelector('.eye-on').classList.toggle('hidden', !show);
        btn.querySelector('.eye-off').classList.toggle('hidden', show);
      });
    }
    bindPasswordToggle('sharePasswordInput', 'sharePasswordToggle');
    bindPasswordToggle('shareOpenPasswordInput', 'shareOpenPasswordToggle');
    document.getElementById('shareTree').addEventListener('change', onShareTreeChange);
    document.getElementById('shareGenerateBtn').addEventListener('click', generateShareLink);
    document.getElementById('shareCopyBtn').addEventListener('click', copyShareLink);
    document.getElementById('shareDownloadBtn').addEventListener('click', downloadShareFile);
    document.getElementById('shareFileInput').addEventListener('change', function (e) {
      readShareFile(e.target);
    });
    document.getElementById('shareOpenBtn').addEventListener('click', function () {
      loadSharedToken(document.getElementById('shareOpenPasswordInput').value);
    });
    document.getElementById('shareOpenPasswordInput').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      loadSharedToken(e.target.value);
    });
    document.getElementById('shareTargetTabSelect').addEventListener('change', function () {
      refreshShareMergeCategories();
      syncShareMode();
    });
    document.getElementById('shareModeSelect').addEventListener('change', syncShareMode);
    document.getElementById('shareImportBtn').addEventListener('click', importSharedList);
    document.getElementById('drawerCheckedToggle').addEventListener('change', function (e) {
      if (!viewingItemId) return;
      WM.storage.toggleItemChecked(viewingItemId, e.target.checked);
      refreshUI();
    });

    // Динамические поля фото (1 -> 2 -> 3)
    getPhotoInputs().forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener('input', function () {
        updatePhotoInputsVisibility();
        saveNewItemDraft();
      });
    });

    // Галерея в выдвижной панели + тихое скрытие битых ссылок + Lightbox
    var galleryImg = document.getElementById('drawerGalleryImg');
    if (galleryImg) {
      galleryImg.addEventListener('error', function () {
        if (drawerGalleryUrls.length > 0) {
          drawerGalleryUrls.splice(drawerGalleryIdx, 1);
          updateGalleryView();
        }
      });
      galleryImg.addEventListener('click', openPhotoLightbox);
    }
    document.getElementById('galleryPrevBtn').addEventListener('click', function () {
      drawerGalleryIdx--;
      updateGalleryView();
    });
    document.getElementById('galleryNextBtn').addEventListener('click', function () {
      drawerGalleryIdx++;
      updateGalleryView();
    });
    document.getElementById('lightboxCloseBtn').addEventListener('click', closePhotoLightbox);
    document.getElementById('photoLightbox').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closePhotoLightbox();
    });
    document.getElementById('lightboxPrevBtn').addEventListener('click', function () {
      drawerGalleryIdx--;
      updateLightboxView();
      updateGalleryView();
    });
    document.getElementById('lightboxNextBtn').addEventListener('click', function () {
      drawerGalleryIdx++;
      updateLightboxView();
      updateGalleryView();
    });

    // Поиск и фильтр «Уже в кредитах» в окне «Оформить в кредит»
    document.getElementById('bundlePickerSearch').addEventListener('input', renderBundlePickerList);
    document.getElementById('bundleShowUsedCheck').addEventListener('change', renderBundlePickerList);

    window.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        e.stopPropagation();
        if (isModalOpen('globalSearchModal')) closeModal('globalSearchModal');
        else openGlobalSearch();
        return;
      }
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      var isEditable = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      if (!isEditable && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') {
        var anyModalOpen = document.querySelectorAll('.modal-backdrop.open').length > 0;
        if (!anyModalOpen) {
          e.preventDefault();
          openGlobalSearch();
          return;
        }
      }
      if (e.key === 'Escape') {
        var finPop = document.getElementById('financePopover');
        if (finPop && finPop.classList.contains('open')) {
          setFinancePopoverOpen(false);
          return;
        }
        // Закрываем верхний слой из стека, как и Tab-ловушка
        var topLayer = overlayStack.length > 0 ? overlayStack[overlayStack.length - 1] : null;
        if (topLayer) {
          // Окно общего списка закрывается только крестиком или «Отменой»
          if (topLayer.id === 'sharePreviewModal') return;
          if (topLayer.id === 'photoLightbox') closePhotoLightbox();
          else if (topLayer.id === 'itemDetailDrawer') closeItemDrawer();
          else tryCloseModal(topLayer.id, false);
        }
      }
      // Запираем Tab внутри верхнего открытого слоя
      if (e.key === 'Tab') {
        var activeBox = overlayStack.length > 0 ? overlayStack[overlayStack.length - 1] : null;
        if (activeBox) {
          var focusables = getFocusable(activeBox);
          if (focusables.length > 0) {
            var first = focusables[0];
            var last = focusables[focusables.length - 1];
            var outside = !activeBox.contains(document.activeElement);
            if (e.shiftKey && (document.activeElement === first || outside)) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && (document.activeElement === last || outside)) {
              e.preventDefault();
              first.focus();
            }
          }
        }
      }
    }, true);

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) runAutoPull(false);
    });
    window.addEventListener('focus', function () {
      runAutoPull(false);
    });

    document.getElementById('themeToggleBtn').addEventListener('click', function () {
      var nextMode = { auto: 'light', light: 'dark', dark: 'auto' };
      applyTheme(nextMode[currentThemeMode] || 'auto');
    });

    window.addEventListener('beforeprint', function () {
      preparePrintHeader();
      if (document.getElementById('itemDetailDrawer').classList.contains('open')) {
        document.body.classList.add('printing-drawer');
      }
    });
    window.addEventListener('afterprint', function () {
      document.body.classList.remove('printing-drawer');
    });

    // «Финансы»: поповер с кредитами, подписками и итогом за месяц
    document.getElementById('financeMenuBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      toggleFinancePopover();
    });
    // Карточка «В месяц» открывает тот же поповер; stopPropagation - чтобы клик не закрыл его сразу
    var monthlyCard = document.getElementById('summaryMonthlyCard');
    if (monthlyCard) {
      monthlyCard.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleFinancePopover();
      });
      monthlyCard.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFinancePopover();
        }
      });
    }
    document.getElementById('financeOpenCreditsBtn').addEventListener('click', function () {
      setFinancePopoverOpen(false);
      openCreditsModal();
    });
    document.getElementById('financeOpenSubscriptionsBtn').addEventListener('click', function () {
      setFinancePopoverOpen(false);
      openSubscriptionsModal();
    });
    document.getElementById('financeOpenAnalyticsBtn').addEventListener('click', function () {
      setFinancePopoverOpen(false);
      var periodSel = document.getElementById('analyticsPeriodSelect');
      if (periodSel) periodSel.value = 'month';
      WM.render.renderAnalyticsModal('month');
      openModal('analyticsModal');
    });
    document.getElementById('analyticsPeriodSelect').addEventListener('change', function () {
      WM.render.renderAnalyticsModal(this.value);
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#financeMenuWrap')) return;
      setFinancePopoverOpen(false);
    });

    document.getElementById('editIncomeBtn').addEventListener('click', function () {
      setFinancePopoverOpen(false);
      var input = document.getElementById('incomeInput');
      var income = WM.storage.calculateIncomeLoad().income;
      input.value = income > 0 ? income : '';
      openModal('incomeModal');
    });

    document.getElementById('incomeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      WM.storage.setMonthlyIncome(document.getElementById('incomeInput').value);
      closeModal('incomeModal');
      refreshUI();
    });

    document.getElementById('addSubscriptionBtn').addEventListener('click', function () {
      openSubscriptionModal(null);
    });
    document.getElementById('addSubscriptionPrefBtn').addEventListener('click', function () {
      openSubscriptionModal(null);
    });
    document.getElementById('subscriptionsFilter').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-subs-filter]');
      if (!chip) return;
      subscriptionsFilter = chip.getAttribute('data-subs-filter');
      WM.render.renderSubscriptionsModal(subscriptionsFilter, getCommonHandlers());
    });

    document.getElementById('addBundleFromCreditsBtn').addEventListener('click', function () {
      openBundleModal(null);
    });

    document.getElementById('cardLimitInput').addEventListener('input', function (e) {
      WM.storage.setCardLimit(e.target.value);
      WM.render.renderGlobalCreditsModal(creditsTypeFilter, getCommonHandlers());
    });

    document.querySelectorAll('#creditsTypeFilter [data-ctype]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#creditsTypeFilter [data-ctype]').forEach(function (b) {
          b.classList.remove('active');
        });
        btn.classList.add('active');
        creditsTypeFilter = btn.getAttribute('data-ctype');
        WM.render.renderGlobalCreditsModal(creditsTypeFilter, getCommonHandlers());
      });
    });

    document.getElementById('archiveBtn').addEventListener('click', openArchiveModal);
    document.querySelector('.archive-tabs-bar').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-archive-tab]');
      if (!chip) return;
      archiveTabFilter = chip.getAttribute('data-archive-tab');
      refreshArchiveModal();
    });
    document.querySelectorAll('[data-archive-filter]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var group = chip.getAttribute('data-archive-filter');
        var val = chip.getAttribute('data-archive-val');
        if (group === 'status') archiveStatusFilter = archiveStatusFilter === val ? '' : val;
        else archivePayFilter = archivePayFilter === val ? '' : val;
        refreshArchiveModal();
      });
    });
    document.getElementById('archiveAllCheckedBtn').addEventListener('click', function () {
      var count = WM.storage.archiveCheckedItems(getArchiveView());
      if (count === 0) return;
      refreshUI();
      showToast(WM.i18n.t('toast_archived'));
    });
    document.getElementById('archiveRestoreAllBtn').addEventListener('click', function () {
      var count = WM.storage.unarchiveAll(getArchiveView());
      if (count === 0) return;
      refreshUI();
      showToast(WM.i18n.t('toast_restored'));
    });
    document.getElementById('archiveList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-archive-action]');
      if (!btn) return;
      var itemId = btn.getAttribute('data-item-id');
      if (!itemId) return;
      if (btn.getAttribute('data-archive-action') === 'restore') restoreArchivedItem(itemId);
      else deleteArchivedItem(itemId);
    });

    // Корзина: открытие, фильтр, срок хранения и действия со строками
    document.getElementById('openTrashBtn').addEventListener('click', openTrashModal);
    document.getElementById('trashRetentionSelect').addEventListener('change', function (e) {
      WM.storage.setTrashRetentionDays(e.target.value);
      // Новый срок применяется сразу: чистим просроченное без перезагрузки
      deleteTrashPhotos(WM.storage.purgeExpiredTrash());
      refreshUI();
    });
    document.getElementById('trashFilterChips').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-trash-filter]');
      if (!chip) return;
      trashKindFilter = chip.getAttribute('data-trash-filter');
      refreshTrashModal();
    });
    document.getElementById('trashEmptyBtn').addEventListener('click', function () {
      getTrashHandlers().onEmptyTrash();
    });
    document.getElementById('trashList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-trash-action]');
      if (!btn) return;
      var entryId = btn.getAttribute('data-trash-id');
      if (!entryId) return;
      var trashHandlers = getTrashHandlers();
      if (btn.getAttribute('data-trash-action') === 'restore') trashHandlers.onRestoreTrash(entryId);
      else trashHandlers.onPurgeTrash(entryId);
    });
    document.getElementById('manageTabsBtn').addEventListener('click', function () {
      WM.render.renderTabsManager(WM.storage.getState(), getCommonHandlers());
      openModal('tabsManagerModal');
    });
    document.getElementById('addTabFromManagerBtn').addEventListener('click', function () {
      openTabModal(null);
    });
    document.getElementById('toggleAllCategoriesBtn').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      var allCollapsed = btn.dataset.allCollapsed === '1';
      WM.storage.setAllCategoriesCollapsed(!allCollapsed);
      refreshUI();
    });

    document.getElementById('manageCategoriesBtn').addEventListener('click', function () {
      WM.render.renderCategoriesManager(WM.storage.getActiveTab(), getCommonHandlers());
      openModal('categoriesManagerModal');
    });
    document.getElementById('addCategoryFromManagerBtn').addEventListener('click', function () {
      openCategoryModal(null);
    });
    document.getElementById('addItemBtn').addEventListener('click', function () { openItemModal(null, null); });
    document.getElementById('addCategoryBtn').addEventListener('click', function () { openCategoryModal(null); });
    document.getElementById('addBundleBtn').addEventListener('click', function () { openBundleModal(null); });
    document.getElementById('allTabBtn').addEventListener('click', function () {
      closeItemDrawer();
      WM.storage.setActiveTab(WM.CONFIG.ALL_TAB_ID);
      resetFilters(false);
      refreshUI();
    });

    document.querySelectorAll('#spotlightChips .spotlight-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var grp = btn.getAttribute('data-chip-group');
        var val = btn.getAttribute('data-chip-val');
        spotlightChipFilters[grp] = (spotlightChipFilters[grp] === val) ? '' : val;
        spotlightIdx = 0;
        syncSpotlightChipButtons();
        refreshSpotlight();
        document.getElementById('globalSearchInput').focus();
      });
    });

    document.querySelectorAll('#settingsModalTabs [data-settings-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchSettingsTab(btn.getAttribute('data-settings-tab'));
      });
    });

    document.getElementById('currencyPresetSelect').addEventListener('change', function (e) {
      var val = e.target.value;
      var customGroup = document.getElementById('customCurrencyGroup');
      var customInp = document.getElementById('customCurrencyInput');
      if (val === '__custom__') {
        customGroup.classList.remove('hidden');
        customInp.value = WM.storage.getCurrency();
        customInp.focus();
      } else {
        customGroup.classList.add('hidden');
        WM.storage.setCurrency(val);
        refreshUI();
        showToast(WM.i18n.t('toast_currency_changed', { v: val }));
      }
    });

    document.getElementById('applyCustomCurrencyBtn').addEventListener('click', function () {
      var val = document.getElementById('customCurrencyInput').value.trim();
      if (!val) {
        showToast(WM.i18n.t('toast_enter_currency'));
        return;
      }
      WM.storage.setCurrency(val);
      refreshUI();
      showToast(WM.i18n.t('toast_currency_changed', { v: val }));
    });

    document.getElementById('addStorePrefBtn').addEventListener('click', function () {
      var inp = document.getElementById('newStorePrefInput');
      var name = inp.value.trim();
      if (!name) return;
      if (WM.storage.addCustomStore(name)) {
        inp.value = '';
        refreshUI();
        showToast(WM.i18n.t('toast_store_added'));
      } else {
        showToast(WM.i18n.t('toast_store_dup'));
      }
    });

    document.getElementById('addCreditTypePrefBtn').addEventListener('click', function () {
      var inp = document.getElementById('newCreditTypePrefInput');
      var name = inp.value.trim();
      if (!name) return;
      if (WM.storage.addCustomCreditType(name)) {
        inp.value = '';
        refreshUI();
        showToast(WM.i18n.t('toast_ct_added'));
      } else {
        showToast(WM.i18n.t('toast_ct_dup'));
      }
    });

    document.getElementById('langSelect').addEventListener('change', async function (e) {
      var nextLang = e.target.value;
      await WM.i18n.setLang(nextLang, true);
      updateThemeToggleLabel();
      var s = WM.sync.getSettings();
      document.getElementById('syncModalStatus').textContent = s.lastSyncAt
        ? WM.i18n.t('sync_last_at', { t: WM.utils.formatTime(s.lastSyncAt) })
        : WM.i18n.t('sync_never');
      refreshUI();
      showToast(WM.i18n.t('toast_lang_changed'));
    });

    document.getElementById('formatPresetSelect').addEventListener('change', function (e) {
      var preset = e.target.value;
      if (preset === 'custom') {
        // Custom ничего не меняет, только раскрывает вложенные селекты
        var row = document.getElementById('formatCustomRow');
        if (row) row.classList.remove('hidden');
        return;
      }
      if (preset === 'auto') {
        WM.utils.setFormatPrefs({ number: 'auto', date: 'auto', time: 'auto', currencyPosition: 'auto' });
      } else {
        WM.utils.setFormatPrefs(WM.utils.getLocaleFormatDefaults(preset));
      }
      refreshUI();
    });

    [['numberFormatSelect', 'number'], ['dateFormatSelect', 'date'], ['timeFormatSelect', 'time'], ['currencyPositionSelect', 'currencyPosition']].forEach(function (pair) {
      document.getElementById(pair[0]).addEventListener('change', function (e) {
        var patch = {};
        patch[pair[1]] = e.target.value;
        WM.utils.setFormatPrefs(patch);
        refreshUI();
      });
    });

    document.getElementById('backupReminderSelect').addEventListener('change', function (e) {
      WM.storage.setBackupReminderDays(e.target.value);
      if (Number(e.target.value) === 0) hideBackupBanner();
      else checkBackupReminder();
    });

    document.getElementById('backupBannerSaveBtn').addEventListener('click', function () {
      WM.sync.downloadJsonFile();
      hideBackupBanner();
      showToast(WM.i18n.t('toast_backup_saved'));
    });

    document.getElementById('backupBannerLaterBtn').addEventListener('click', function () {
      try { localStorage.setItem(BACKUP_SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (e) {}
      hideBackupBanner();
      showToast(WM.i18n.t('toast_backup_snoozed'));
    });

    document.getElementById('backupBannerCloseBtn').addEventListener('click', function () {
      try { localStorage.setItem(BACKUP_SNOOZE_KEY, String(Date.now() + 24 * 60 * 60 * 1000)); } catch (e) {}
      hideBackupBanner();
    });

    document.getElementById('openDonateModalBtn').addEventListener('click', function () {
      WM.render.renderDonateLinks('modalDonateLinks');
      openModal('donateModal');
    });

    document.getElementById('openPrivacyModalBtn').addEventListener('click', function () {
      openModal('privacyModal');
    });

    document.getElementById('openTermsModalBtn').addEventListener('click', function () {
      openModal('termsModal');
    });

    document.getElementById('aboutPrivacyBtn').addEventListener('click', function () {
      closeModal('syncModal');
      openModal('privacyModal');
    });

    document.getElementById('aboutTermsBtn').addEventListener('click', function () {
      closeModal('syncModal');
      openModal('termsModal');
    });

    document.getElementById('replayTourBtn').addEventListener('click', function () {
      closeModal('syncModal');
      openOnboardingTour();
    });

    document.getElementById('tourCloseBtn').addEventListener('click', finishOnboardingTour);
    document.getElementById('tourSkipBtn').addEventListener('click', finishOnboardingTour);
    document.getElementById('tourPrevBtn').addEventListener('click', function () {
      if (tourStep > 0) { tourStep--; renderTourSlide(); }
    });
    document.getElementById('tourNextBtn').addEventListener('click', function () {
      if (tourStep < 3) { tourStep++; renderTourSlide(); }
      else finishOnboardingTour();
    });

    document.getElementById('openSyncModalBtn').addEventListener('click', function () {
      openSyncModal('general');
    });

    document.getElementById('quickSyncBtn').addEventListener('click', async function () {
      if (!WM.sync.isConnected()) {
        openSyncModal('sync');
        return;
      }
      setSyncStatus('pending', syncStatusLine('SYNC', WM.i18n.t('sync_status_pull')));
      try {
        await WM.sync.pullFromCloud(false);
        refreshUI();
        updateSyncTopbarBadge();
        showToast(WM.i18n.t('toast_pulled_cloud'));
      } catch (err) {
        setSyncStatus('error', syncStatusLine('SYNC', WM.i18n.t('sync_status_error')));
        showToast(err.message);
      }
    });

    document.getElementById('sortFilter').addEventListener('change', function (e) {
      filters.sort = e.target.value;
      refreshUI();
    });

    document.getElementById('openSearchModalBtn').addEventListener('click', openGlobalSearch);
    document.getElementById('globalSearchInput').addEventListener('input', function () {
      spotlightIdx = 0;
      refreshSpotlight();
    });
    document.getElementById('globalSearchInput').addEventListener('keydown', function (e) {
      if (!spotlightMatches.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        spotlightIdx = (spotlightIdx + 1) % spotlightMatches.length;
        refreshSpotlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        spotlightIdx = (spotlightIdx - 1 + spotlightMatches.length) % spotlightMatches.length;
        refreshSpotlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var hit = spotlightMatches[spotlightIdx];
        if (hit) {
          closeModal('globalSearchModal');
          if (WM.storage.getActiveTab().id !== hit.tab.id) {
            WM.storage.setActiveTab(hit.tab.id);
            resetFilters(false);
          }
          refreshUI();
          openItemDrawer(hit.item.id);
        }
      }
    });
    document.getElementById('statusFilter').addEventListener('change', function (e) {
      filters.status = e.target.value;
      refreshUI();
    });
    document.getElementById('priorityFilter').addEventListener('change', function (e) {
      filters.priority = e.target.value;
      refreshUI();
    });
    document.getElementById('storeFilter').addEventListener('change', function (e) {
      filters.store = e.target.value;
      refreshUI();
    });

    document.getElementById('itemCategorySelect').addEventListener('change', function (e) {
      var isNew = e.target.value === '__new_category__';
      document.getElementById('newCategoryGroup').classList.toggle('hidden', !isNew);
      if (isNew) document.getElementById('itemNewCategoryInput').focus();
    });

    document.getElementById('clearItemFormBtn').addEventListener('click', function () {
      var tab = WM.storage.getActiveTab();
      var prevPhotos = readPhotoInputValues();
      if (WM.photos && prevPhotos.length > 0) {
        WM.photos.untrackUnsavedPhotos(prevPhotos);
        WM.photos.deletePhotosAndEmptyFolders(prevPhotos, []);
      }
      clearNewItemDraft();
      document.getElementById('itemTitleInput').value = '';
      document.getElementById('itemPriceInput').value = '';
      document.getElementById('itemPrioritySelect').value = 'medium';
      var firstVisibleStore = WM.storage.getStores(false)[0];
      document.getElementById('itemStoreSelect').value = firstVisibleStore ? firstVisibleStore.name : WM.CONFIG.CUSTOM_STORE_VALUE;
      document.getElementById('itemCustomStoreInput').value = '';
      document.getElementById('customStoreGroup').classList.add('hidden');
      document.getElementById('itemLinkInput').value = '';
      setPhotoInputValues([]);
      var noteTa = document.getElementById('itemNoteInput');
      noteTa.value = '';
      autoResizeTextarea(noteTa);
      document.getElementById('itemCheckedInput').checked = false;
      var defCat = tab.categories.length > 0 ? tab.categories[0].id : '__new_category__';
      document.getElementById('itemCategorySelect').value = defCat;
      document.getElementById('itemNewCategoryInput').value = '';
      document.getElementById('newCategoryGroup').classList.toggle('hidden', defCat !== '__new_category__');
      captureFormSnapshot('itemModal');
      document.getElementById('itemTitleInput').focus();
      showToast(WM.i18n.t('toast_fields_cleared'));
    });

    document.getElementById('itemStoreSelect').addEventListener('change', function (e) {
      var isCustom = e.target.value === WM.CONFIG.CUSTOM_STORE_VALUE;
      document.getElementById('customStoreGroup').classList.toggle('hidden', !isCustom);
      if (isCustom) document.getElementById('itemCustomStoreInput').focus();
    });

    document.getElementById('bundleTypeSelect').addEventListener('change', syncBundleCreditTypeUI);
    ['bundleTotalInput', 'bundleMonthsInput', 'bundleMonthlyInput', 'bundleStartDateInput', 'bundleFirstPaymentInput', 'bundleDueDateInput', 'bundleGraceTotalInput'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', function () { if (id === 'bundleMonthsInput' && document.getElementById('bundleTypeSelect').value === 'ninja') { selectedNinjaTerm = null; renderNinjaPresetChips(); } updateBundleCalcHints(); });
    });

    document.getElementById('itemTransferTabSelect').addEventListener('change', function (e) {
      var activeTab = WM.storage.getActiveTab();
      var curCatId = document.getElementById('itemCategorySelect').value;
      var curCat = activeTab.categories.find(function (c) { return c.id === curCatId; });
      populateItemTransferCats(e.target.value, curCat ? curCat.name : '');
    });

    function handleItemTransfer(mode) {
      var itemId = document.getElementById('itemIdInput').value;
      var targetTabId = document.getElementById('itemTransferTabSelect').value;
      var targetCatId = document.getElementById('itemTransferCatSelect').value;
      if (!itemId || !targetTabId) return;
      var ok = WM.storage.transferItem(itemId, targetTabId, targetCatId, mode);
      if (ok) {
        var dstTab = WM.storage.getState().tabs.find(function (t) { return t.id === targetTabId; });
        closeModal('itemModal');
        if (mode === 'move' && viewingItemId === itemId) closeItemDrawer();
        refreshUI();
        showToast(WM.i18n.t(mode === 'move' ? 'toast_moved_tab' : 'toast_copied_tab', { name: dstTab ? dstTab.name : '' }));
      }
    }

    document.getElementById('moveItemTabBtn').addEventListener('click', function () { handleItemTransfer('move'); });
    document.getElementById('copyItemTabBtn').addEventListener('click', function () { handleItemTransfer('copy'); });

    function handleCategoryTransfer(mode) {
      var catId = document.getElementById('categoryIdInput').value;
      var targetTabId = document.getElementById('categoryTransferTabSelect').value;
      if (!catId || !targetTabId) return;
      // Модалка закроется без submit: сохраняем уже введённый лимит до переноса
      var budget = WM.utils.toNumber(document.getElementById('categoryBudgetInput').value);
      var srcCat = WM.storage.getActiveTab().categories.find(function (c) { return c.id === catId; });
      if (srcCat && budget !== srcCat.budget) WM.storage.setCategoryBudget(catId, budget);
      var ok = WM.storage.transferCategory(catId, targetTabId, mode);
      if (ok) {
        var dstTab = WM.storage.getState().tabs.find(function (t) { return t.id === targetTabId; });
        closeModal('categoryModal');
        if (mode === 'move') closeItemDrawer();
        refreshUI();
        showToast(WM.i18n.t(mode === 'move' ? 'toast_cat_moved' : 'toast_cat_copied', { name: dstTab ? dstTab.name : '' }));
      }
    }

    document.getElementById('moveCategoryTabBtn').addEventListener('click', function () { handleCategoryTransfer('move'); });
    document.getElementById('copyCategoryTabBtn').addEventListener('click', function () { handleCategoryTransfer('copy'); });

    // Сохранение позиции
    document.getElementById('itemForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = document.getElementById('itemTitleInput').value.trim();
      if (!title) return;

      var storeVal = document.getElementById('itemStoreSelect').value;
      if (storeVal === WM.CONFIG.CUSTOM_STORE_VALUE) {
        storeVal = document.getElementById('itemCustomStoreInput').value.trim() || WM.i18n.t('credit_type_custom');
        if (storeVal !== WM.i18n.t('credit_type_custom')) {
          WM.storage.ensureStoreInPrefs(storeVal);
        }
      }

      var selectedCatId = document.getElementById('itemCategorySelect').value;
      if (selectedCatId === '__new_category__') {
        var newCatName = document.getElementById('itemNewCategoryInput').value.trim();
        if (!newCatName) {
          showToast(WM.i18n.t('toast_enter_new_cat'));
          document.getElementById('itemNewCategoryInput').focus();
          return;
        }
        if (WM.storage.hasCategoryName(newCatName, null)) {
          showToast(WM.i18n.t('toast_cat_dup_select', { name: newCatName }));
          document.getElementById('itemNewCategoryInput').focus();
          return;
        }
        var createdCat = WM.storage.addCategory(newCatName);
        selectedCatId = createdCat.id;
      }

      WM.storage.saveItem({
        id: document.getElementById('itemIdInput').value || null,
        title: title,
        categoryId: selectedCatId,
        price: document.getElementById('itemPriceInput').value,
        priority: document.getElementById('itemPrioritySelect').value,
        store: storeVal,
        link: document.getElementById('itemLinkInput').value,
        images: readPhotoInputValues(),
        note: document.getElementById('itemNoteInput').value,
        checked: document.getElementById('itemCheckedInput').checked
      });

      if (WM.photos && WM.photos.untrackUnsavedPhotos) {
        WM.photos.untrackUnsavedPhotos(readPhotoInputValues());
      }
      clearNewItemDraft();
      closeModal('itemModal');
      refreshUI();
      showSavedToast('toast_item_saved');
    });

    document.getElementById('deleteItemBtn').addEventListener('click', function () {
      var id = document.getElementById('itemIdInput').value;
      if (!id) return;
      if (confirm(WM.i18n.t('confirm_delete_item'))) {
        var entry = WM.storage.moveItemToTrash(id);
        closeModal('itemModal');
        if (viewingItemId === id) closeItemDrawer();
        refreshUI();
        showTrashUndo(entry);
      }
    });

    // Сохранение кредита / рассрочки
    document.getElementById('bundleForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var itemIds = Object.keys(bundlePickerSelected).filter(function (id) {
        return !!bundlePickerSelected[id];
      });

      if (itemIds.length === 0) {
        showToast(WM.i18n.t('toast_pick_one_item'));
        return;
      }

      var rawType = document.getElementById('bundleTypeSelect').value;
      var bType = rawType;
      var customTypeVal = document.getElementById('bundleCustomTypeInput').value.trim();
      if (rawType.indexOf('custom_preset:') === 0) {
        bType = 'custom';
        customTypeVal = rawType.slice('custom_preset:'.length);
      } else if (rawType === 'custom' && customTypeVal) {
        WM.storage.ensureCustomCreditType(customTypeVal);
      }
      var isGrace = bType === 'grace';
      var totalVal = isGrace
        ? document.getElementById('bundleGraceTotalInput').value
        : document.getElementById('bundleTotalInput').value;

      if (!totalVal && totalVal !== '0') {
        showToast(WM.i18n.t('toast_enter_total'));
        return;
      }

      WM.storage.saveCreditBundle({
        id: document.getElementById('bundleIdInput').value || null,
        name: document.getElementById('bundleNameInput').value,
        type: bType,
        customType: customTypeVal,
        itemIds: itemIds,
        startDate: isGrace ? '' : document.getElementById('bundleStartDateInput').value,
        firstPaymentDate: isGrace ? '' : document.getElementById('bundleFirstPaymentInput').value,
        months: isGrace ? 0 : document.getElementById('bundleMonthsInput').value,
        monthlyPayment: isGrace ? 0 : document.getElementById('bundleMonthlyInput').value,
        totalAmount: totalVal,
        dueDate: isGrace ? document.getElementById('bundleDueDateInput').value : '',
        checked: document.getElementById('bundleCheckedInput').checked
      });

      closeModal('bundleModal');
      refreshUI();
      showSavedToast('toast_credit_saved');
    });

    document.getElementById('deleteBundleBtn').addEventListener('click', function () {
      var id = document.getElementById('bundleIdInput').value;
      if (!id) return;
      if (confirm(WM.i18n.t('confirm_delete_bundle'))) {
        var entry = WM.storage.moveBundleToTrash(id);
        closeModal('bundleModal');
        refreshUI();
        showTrashUndo(entry);
      }
    });

    // Подписка: сохранение и удаление
    document.getElementById('subscriptionPresetSelect').addEventListener('change', function (e) {
      var isCustom = e.target.value === '__custom__';
      document.getElementById('subscriptionCustomNameGroup').classList.toggle('hidden', !isCustom);
      if (isCustom) document.getElementById('subscriptionNameInput').focus();
    });

    document.getElementById('subscriptionForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var preset = document.getElementById('subscriptionPresetSelect').value;
      var name = preset === '__custom__'
        ? document.getElementById('subscriptionNameInput').value.trim()
        : preset;
      if (!name) {
        showToast(WM.i18n.t('subs_need_name'));
        document.getElementById('subscriptionNameInput').focus();
        return;
      }
      var amount = parseFloat(document.getElementById('subscriptionAmountInput').value);
      if (!isFinite(amount) || amount < 0) {
        showToast(WM.i18n.t('subs_need_amount'));
        document.getElementById('subscriptionAmountInput').focus();
        return;
      }
      var payload = {
        name: name,
        amount: amount,
        period: document.getElementById('subscriptionPeriodSelect').value,
        nextDate: document.getElementById('subscriptionNextDateInput').value,
        active: document.getElementById('subscriptionActiveInput').checked,
        note: document.getElementById('subscriptionNoteInput').value
      };
      var editId = document.getElementById('subscriptionIdInput').value;
      if (editId) WM.storage.updateSubscription(editId, payload);
      else WM.storage.addSubscription(payload);
      closeModal('subscriptionModal');
      refreshUI();
      showSavedToast('toast_sub_saved');
    });

    document.getElementById('deleteSubscriptionBtn').addEventListener('click', function () {
      var id = document.getElementById('subscriptionIdInput').value;
      if (!id) return;
      var sub = WM.storage.getSubscriptions().find(function (s) { return s.id === id; });
      confirmDeleteSubscription(id, sub ? sub.name : '', true);
    });

    document.getElementById('toggleBundlePaidOffBtn').addEventListener('click', function () {
      var id = document.getElementById('bundleIdInput').value;
      if (!id) return;
      var bundle = WM.storage.getState().creditBundles.find(function (b) { return b.id === id; });
      if (!bundle) return;
      var nextPaid = !bundle.paidOff;
      WM.storage.toggleBundlePaidOff(id, nextPaid);
      closeModal('bundleModal');
      refreshUI();
      showToast(WM.i18n.t(nextPaid ? 'toast_credit_paid_off' : 'toast_credit_returned_active'));
    });

    // Категория
    document.getElementById('categoryForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var id = document.getElementById('categoryIdInput').value;
      var name = document.getElementById('categoryNameInput').value.trim();
      if (!name) return;
      if (WM.storage.hasCategoryName(name, id || null)) {
        showToast(WM.i18n.t('toast_cat_dup', { name: name }));
        document.getElementById('categoryNameInput').focus();
        return;
      }
      var budget = WM.utils.toNumber(document.getElementById('categoryBudgetInput').value);
      if (id) {
        var cat = WM.storage.getActiveTab().categories.find(function (c) { return c.id === id; });
        var prevBudget = cat ? cat.budget : 0;
        WM.storage.renameCategory(id, name);
        if (budget !== prevBudget) WM.storage.setCategoryBudget(id, budget);
        showSavedToast('toast_cat_renamed');
      } else {
        var createdCat = WM.storage.addCategory(name);
        if (budget > 0) WM.storage.setCategoryBudget(createdCat.id, budget);
        showSavedToast('toast_cat_created');
      }
      closeModal('categoryModal');
      refreshUI();
    });

    document.getElementById('deleteCategoryBtn').addEventListener('click', function () {
      var id = document.getElementById('categoryIdInput').value;
      if (!id) return;
      if (confirm(WM.i18n.t('confirm_delete_cat'))) {
        var entry = WM.storage.moveCategoryToTrash(id);
        closeModal('categoryModal');
        refreshUI();
        showTrashUndo(entry);
      }
    });

    // Вкладка
    document.getElementById('tabForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var id = document.getElementById('tabIdInput').value;
      var name = document.getElementById('tabNameInput').value.trim();
      if (!name) return;
      if (WM.storage.hasTabName(name, id || null)) {
        showToast(WM.i18n.t('toast_tab_dup', { name: name }));
        document.getElementById('tabNameInput').focus();
        return;
      }
      if (id) {
        WM.storage.renameTab(id, name);
        showSavedToast('toast_tab_renamed');
      } else {
        WM.storage.addTab(name);
        resetFilters(false);
        showSavedToast('toast_tab_created');
      }
      closeModal('tabModal');
      refreshUI();
    });

    document.getElementById('deleteTabBtn').addEventListener('click', function () {
      var id = document.getElementById('tabIdInput').value;
      if (!id) return;
      if (confirm(WM.i18n.t('confirm_delete_tab'))) {
        var entry = WM.storage.moveTabToTrash(id);
        closeModal('tabModal');
        resetFilters(false);
        refreshUI();
        showTrashUndo(entry);
      }
    });

    // Загрузка WebP-фото в Dropbox внутри модалки позиции
    var photoFileInput = document.getElementById('itemPhotoFileInput');
    if (photoFileInput) {
      photoFileInput.addEventListener('change', async function (e) {
        var files = Array.prototype.slice.call(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        var currentVals = readPhotoInputValues();
        if (currentVals.length >= WM.CONFIG.MAX_PHOTOS) {
          showToast(WM.i18n.t('photo_limit_reached', { n: WM.CONFIG.MAX_PHOTOS }));
          return;
        }

        var hintEl = document.getElementById('itemPhotoUploadHint');
        var origHint = hintEl ? hintEl.textContent : '';
        if (hintEl) hintEl.textContent = WM.i18n.t('photo_uploading');

        var existingId = document.getElementById('itemIdInput').value;
        if (!existingId && !pendingDraftPhotoFolderId) {
          pendingDraftPhotoFolderId = WM.utils.uid('itm');
        }
        var itemId = existingId || pendingDraftPhotoFolderId;
        try {
          for (var i = 0; i < files.length; i++) {
            currentVals = readPhotoInputValues();
            if (currentVals.length >= WM.CONFIG.MAX_PHOTOS) {
              showToast(WM.i18n.t('photo_limit_reached', { n: WM.CONFIG.MAX_PHOTOS }));
              break;
            }
            var res = await WM.photos.uploadItemPhoto(itemId, files[i]);
            if (!existingId && WM.photos.trackUnsavedPhoto) {
              WM.photos.trackUnsavedPhoto(res.ref);
            }
            currentVals.push(res.ref);
            setPhotoInputValues(currentVals);
            saveNewItemDraft();
            showToast(WM.i18n.t('photo_uploaded_toast', { kb: Math.max(1, Math.round(res.sizeBytes / 1024)) }));
          }
        } catch (err) {
          showToast(err.message);
        } finally {
          if (hintEl) hintEl.textContent = origHint || WM.i18n.t('photo_upload_hint', { n: WM.CONFIG.MAX_PHOTOS });
        }
      });
    }

    getPhotoInputs().forEach(function (inp) {
      if (inp) {
        inp.addEventListener('change', renderItemPhotoThumbs);
      }
    });

    // Выбор провайдера облака и ?-инструкции
    document.querySelectorAll('#syncProviderGrid .provider-card').forEach(function (card) {
      var selectProvider = function () {
        var nextProv = card.getAttribute('data-provider');
        var prevProv = WM.sync.getProvider();
        var switched = nextProv !== prevProv;
        WM.sync.saveSettings({ provider: nextProv });
        renderSyncProviderUI(nextProv, switched);
        updateSyncTopbarBadge();
        refreshUI();
      };
      card.addEventListener('click', function (e) {
        if (e.target.closest('.provider-help-btn')) return;
        selectProvider();
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectProvider();
        }
      });
    });

    document.querySelectorAll('[data-provider-help]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        openProviderHelpModal(btn.getAttribute('data-provider-help'));
      });
    });

    // Настройки синхронизации
    document.getElementById('saveSyncSettingsBtn').addEventListener('click', function () {
      saveSyncFieldsFromModal();
      updateSyncTopbarBadge();
      refreshUI();
      document.getElementById('syncModalStatus').textContent = WM.i18n.t('sync_log_saved_local');
      showToast(WM.i18n.t('toast_settings_saved'));
    });

    document.getElementById('findGistBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      log.textContent = WM.i18n.t('sync_log_searching');
      try {
        var found = await WM.sync.findExistingGist();
        if (found) {
          document.getElementById('ghGistIdInput').value = found;
          log.textContent = WM.i18n.t('sync_log_found', { id: found });
          showToast(WM.i18n.t('toast_gist_found'));
        } else {
          log.textContent = WM.i18n.t('sync_log_not_found', { file: WM.CONFIG.GIST_FILENAME });
        }
      } catch (err) {
        log.textContent = err.message;
      }
    });

    document.getElementById('findGitlabSnippetBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      log.textContent = WM.i18n.t('sync_log_gl_searching');
      try {
        var found = await WM.sync.findExistingGitLabSnippet();
        if (found) {
          document.getElementById('glSnippetIdInput').value = found;
          log.textContent = WM.i18n.t('sync_log_gl_found', { id: found });
          showToast(WM.i18n.t('toast_gl_found'));
        } else {
          log.textContent = WM.i18n.t('sync_log_gl_not_found', { file: WM.CONFIG.GIST_FILENAME });
        }
      } catch (err) {
        log.textContent = err.message;
      }
    });

    document.getElementById('connectDropboxBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      try {
        await WM.sync.startDropboxOAuth(document.getElementById('dbxAppKeyInput').value);
      } catch (err) {
        log.textContent = err.message;
        showToast(err.message);
      }
    });

    document.getElementById('disconnectDropboxBtn').addEventListener('click', async function () {
      await WM.sync.disconnectDropbox();
      renderSyncProviderUI('dropbox', false);
      updateSyncTopbarBadge();
      showToast(WM.i18n.t('toast_dbx_disconnected'));
    });

    document.getElementById('pushGistBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      log.textContent = WM.i18n.t('sync_log_pushing');
      setSyncStatus('pending', syncStatusLine('SYNC', WM.i18n.t('sync_status_push')));
      try {
        await WM.sync.pushToCloud(true);
        var s = WM.sync.getSettings();
        document.getElementById('ghGistIdInput').value = s.gistId;
        document.getElementById('glSnippetIdInput').value = s.gitlabSnippetId;
        var t = WM.utils.formatTime(s.lastSyncAt);
        log.textContent = WM.i18n.t('sync_log_pushed_cloud', { provider: WM.sync.getProviderBadge(), t: t });
        updateSyncTopbarBadge();
        document.getElementById('providerSwitchBanner').classList.add('hidden');
        showToast(WM.i18n.t('toast_pushed_cloud'));
      } catch (err) {
        log.textContent = err.message;
        setSyncStatus('error', syncStatusLine('SYNC', WM.i18n.t('sync_status_error')));
      }
    });

    document.getElementById('pullGistBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      log.textContent = WM.i18n.t('sync_log_pulling');
      setSyncStatus('pending', syncStatusLine('SYNC', WM.i18n.t('sync_status_pull')));
      try {
        await WM.sync.pullFromCloud(false);
        var s = WM.sync.getSettings();
        document.getElementById('ghGistIdInput').value = s.gistId;
        document.getElementById('glSnippetIdInput').value = s.gitlabSnippetId;
        var t = WM.utils.formatTime(s.lastSyncAt);
        log.textContent = WM.i18n.t('sync_log_pulled_cloud', { provider: WM.sync.getProviderBadge(), t: t });
        updateSyncTopbarBadge();
        document.getElementById('providerSwitchBanner').classList.add('hidden');
        refreshUI();
        showToast(WM.i18n.t('toast_pulled_cloud'));
      } catch (err) {
        log.textContent = err.message;
        setSyncStatus('error', syncStatusLine('SYNC', WM.i18n.t('sync_status_error')));
      }
    });

    document.getElementById('mergeCloudBtn').addEventListener('click', async function () {
      saveSyncFieldsFromModal();
      var log = document.getElementById('syncModalStatus');
      log.textContent = WM.i18n.t('sync_log_pulling');
      setSyncStatus('pending', syncStatusLine('SYNC', WM.i18n.t('sync_status_merge')));
      try {
        await WM.sync.pullFromCloud(true);
        var s = WM.sync.getSettings();
        document.getElementById('ghGistIdInput').value = s.gistId;
        document.getElementById('glSnippetIdInput').value = s.gitlabSnippetId;
        var t = WM.utils.formatTime(s.lastSyncAt);
        log.textContent = WM.i18n.t('sync_log_pulled_cloud', { provider: WM.sync.getProviderBadge(), t: t });
        updateSyncTopbarBadge();
        document.getElementById('providerSwitchBanner').classList.add('hidden');
        refreshUI();
        showToast(WM.i18n.t('toast_merged_cloud'));
      } catch (err) {
        log.textContent = err.message;
        setSyncStatus('error', syncStatusLine('SYNC', WM.i18n.t('sync_status_error')));
      }
    });

    document.getElementById('exportFileBtn').addEventListener('click', function () {
      WM.sync.downloadJsonFile();
      showToast(WM.i18n.t('toast_json_downloaded'));
    });

    document.getElementById('importFileInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        try {
          var parsed = JSON.parse(text);
          if (!parsed || !Array.isArray(parsed.tabs)) throw new Error(WM.i18n.t('err_bad_json'));
          pendingImportText = text;
          var itemCount = parsed.tabs.reduce(function (s, t) { return s + (Array.isArray(t.items) ? t.items.length : 0); }, 0);
          document.getElementById('importConfirmSummary').textContent = WM.i18n.t('import_confirm_summary', { tabs: String(parsed.tabs.length), items: String(itemCount) });
          openModal('importConfirmModal');
        } catch (err) {
          showToast(WM.i18n.t('toast_error_prefix', { msg: err.message }));
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    /* Применяет выбранный файл один раз: текст забирается до закрытия модалки */
    function applyPendingImport(mode) {
      if (!pendingImportText) return;
      var text = pendingImportText;
      pendingImportText = '';
      closeModal('importConfirmModal');
      try {
        WM.sync.importJsonText(text, mode);
        refreshUI();
        showToast(WM.i18n.t(mode === 'merge' ? 'toast_import_merged' : 'toast_json_imported'));
      } catch (err) {
        showToast(WM.i18n.t('toast_error_prefix', { msg: err.message }));
      }
    }

    document.getElementById('importMergeBtn').addEventListener('click', function () { applyPendingImport('merge'); });
    document.getElementById('importReplaceBtn').addEventListener('click', function () { applyPendingImport('replace'); });
    document.getElementById('importCancelBtn').addEventListener('click', function () { closeModal('importConfirmModal'); });

    document.getElementById('copyJsonBtn').addEventListener('click', async function () {
      var text = JSON.stringify(WM.storage.getState(), null, 2);
      try {
        await navigator.clipboard.writeText(text);
        showToast(WM.i18n.t('toast_json_copied'));
      } catch (err) {
        showToast(WM.i18n.t('toast_json_copy_fail'));
      }
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', function () {
      if (confirm(WM.i18n.t('confirm_clear_all'))) {
        if (WM.photos && WM.photos.deletePhotosAndEmptyFolders) {
          // Чистим всё вместе с корзиной: собираем фото из живых вкладок и записей корзины
          WM.photos.deletePhotosAndEmptyFolders(collectRemainingPhotoRefs(), []);
        }
        WM.storage.resetAll();
        closeItemDrawer();
        resetFilters(false);
        refreshUI();
        closeModal('syncModal');
        showToast(WM.i18n.t('toast_all_cleared'));
      }
    });
  }

  /* Быстрые действия PWA и share target: ?action=new-item|search, ?url=, ?text=, ?title= */
  /* Хвостовая пунктуация и лишние закрывающие скобки в ссылке из текста */
  function trimSharedUrl(raw) {
    var url = String(raw || '').trim();
    var pairs = { ')': '(', ']': '[', '}': '{' };
    var count = function (s, ch) { return s.split(ch).length - 1; };
    var changed = true;
    while (url && changed) {
      changed = false;
      var last = url.charAt(url.length - 1);
      if (/[.,;!?'"<>]/.test(last)) {
        url = url.slice(0, -1);
        changed = true;
      } else if (pairs[last] && count(url, last) > count(url, pairs[last])) {
        url = url.slice(0, -1);
        changed = true;
      }
    }
    return url;
  }

  function handleLaunchActions() {
    var params;
    try {
      params = new URLSearchParams(location.search);
    } catch (e) {
      return false;
    }

    var action = params.get('action');
    var sharedTitle = (params.get('title') || '').trim();
    var sharedText = params.get('text') || '';
    var sharedLink = WM.utils.sanitizeUrl(params.get('url') || '');
    if (!sharedLink && sharedText) {
      var match = sharedText.match(/https?:\/\/[^\s]+/i);
      if (match) sharedLink = WM.utils.sanitizeUrl(trimSharedUrl(match[0]));
    }
    // Если название не пришло, пробуем остаток текста без ссылки
    if (!sharedTitle && sharedText) {
      var titleGuess = sharedText.replace(/https?:\/\/[^\s]+/gi, ' ').replace(/\s+/g, ' ').trim();
      titleGuess = titleGuess.replace(/^[\s\-:|·•"'«»\u2013\u2014]+|[\s\-:|·•"'«»\u2013\u2014]+$/g, '');
      if (titleGuess && titleGuess.length <= 120 && titleGuess.indexOf('\n') === -1) {
        sharedTitle = titleGuess;
      }
    }
    var hasShareParams = params.has('url') || params.has('text') || params.has('title');

    var handled = false;
    if (action === 'search') {
      openGlobalSearch();
      handled = true;
    } else if (action === 'new-item' || sharedLink) {
      // Форма новой позиции привязана к конкретной вкладке: из режима «Все» возвращаемся в последнюю обычную
      if (WM.storage.isAllTabActive()) {
        var targetTabId = WM.storage.getLastNonAllTabId();
        if (targetTabId) {
          WM.storage.setActiveTab(targetTabId);
          refreshUI();
        }
      }
      openItemModal(null, null, { link: sharedLink, title: sharedTitle });
      handled = true;
    }

    // Параметры запуска обработаны или были share-параметры - убираем их из адресной строки
    if (handled || hasShareParams) {
      try {
        history.replaceState({}, document.title, location.pathname + location.hash);
      } catch (e) {}
    }
    return handled;
  }

  /* ---------- Ссылка на список: создание, файл, предпросмотр и импорт ---------- */

  var shareSelection = {};
  var sharePending = null;
  var shareLastToken = '';
  var shareLastSnapshot = null;
  var shareSessionId = 0;

  function getShareSelectedItems() {
    var tab = WM.storage.getActiveTab();
    return tab.items.filter(function (it) { return !it.archived && !!shareSelection[it.id]; });
  }

  function updateShareSummary() {
    var node = document.getElementById('shareSummary');
    var items = getShareSelectedItems();
    var sum = 0;
    items.forEach(function (it) { sum += it.price; });
    if (node) {
      node.textContent = items.length > 0
        ? WM.i18n.t('share_selected', { n: items.length, sum: WM.utils.formatMoney(sum) })
        : WM.i18n.t('share_empty');
    }
    var btn = document.getElementById('shareGenerateBtn');
    if (btn) btn.disabled = items.length === 0;
  }

  /* Сброс поля пароля и глазика к скрытому состоянию */
  function resetPasswordField(inputId, buttonId) {
    var inp = document.getElementById(inputId);
    var btn = document.getElementById(buttonId);
    if (inp) {
      inp.value = '';
      inp.type = 'password';
    }
    if (!btn) return;
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('data-i18n-aria-label', 'share_password_show');
    btn.setAttribute('aria-label', WM.i18n.t('share_password_show'));
    btn.removeAttribute('title');
    var on = btn.querySelector('.eye-on');
    var off = btn.querySelector('.eye-off');
    if (on) on.classList.add('hidden');
    if (off) off.classList.remove('hidden');
  }

  function openShareModal() {
    if (WM.storage.isAllTabActive()) return;
    shareSelection = {};
    shareLastToken = '';
    shareLastSnapshot = null;
    resetPasswordField('sharePasswordInput', 'sharePasswordToggle');
    document.getElementById('shareResult').classList.add('hidden');
    document.getElementById('shareTooLong').classList.add('hidden');
    document.getElementById('shareUrlRow').classList.remove('hidden');
    document.getElementById('shareCopyBtn').classList.remove('hidden');
    document.getElementById('shareUrlInput').value = '';
    WM.render.renderShareModal(WM.storage.getActiveTab(), shareSelection);
    updateShareSummary();
    openModal('shareModal');
  }

  function syncShareCategoryBox(tab, itemId) {
    var found = tab.items.find(function (it) { return it.id === itemId; });
    if (!found) return;
    var catBox = document.querySelector('#shareTree [data-share-cat="' + found.categoryId + '"]');
    if (!catBox) return;
    var catItems = tab.items.filter(function (it) { return !it.archived && it.categoryId === found.categoryId; });
    var chosen = catItems.filter(function (it) { return !!shareSelection[it.id]; }).length;
    catBox.checked = catItems.length > 0 && chosen === catItems.length;
    catBox.indeterminate = chosen > 0 && chosen < catItems.length;
  }

  function onShareTreeChange(e) {
    var box = e.target;
    if (!box || box.type !== 'checkbox') return;
    var tab = WM.storage.getActiveTab();

    if (box.hasAttribute('data-share-cat')) {
      if (box.indeterminate) {
        // Клик по частичному выбору дорисовывает категорию целиком
        box.checked = true;
        box.indeterminate = false;
      }
      var catId = box.getAttribute('data-share-cat');
      tab.items.forEach(function (it) {
        if (it.archived || it.categoryId !== catId) return;
        if (box.checked) shareSelection[it.id] = true;
        else delete shareSelection[it.id];
      });
      var group = box.closest('.share-group');
      if (group) {
        group.querySelectorAll('[data-share-item]').forEach(function (cb) { cb.checked = box.checked; });
      }
    } else if (box.hasAttribute('data-share-item')) {
      var itemId = box.getAttribute('data-share-item');
      if (box.checked) shareSelection[itemId] = true;
      else delete shareSelection[itemId];
      syncShareCategoryBox(tab, itemId);
    }
    updateShareSummary();
  }

  function generateShareLink() {
    var password = document.getElementById('sharePasswordInput').value;
    if (password && password.length < 8) {
      showToast(WM.i18n.t('share_password_short'));
      document.getElementById('sharePasswordInput').focus();
      return;
    }
    var tab = WM.storage.getActiveTab();
    var items = getShareSelectedItems();
    if (items.length === 0) return;

    var categories = tab.categories.map(function (cat) {
      return {
        name: cat.name,
        items: items.filter(function (it) { return it.categoryId === cat.id; })
      };
    }).filter(function (c) { return c.items.length > 0; });

    var snapshot = WM.share.buildSnapshot({
      name: tab.name,
      currency: WM.storage.getCurrency(),
      categories: categories
    });

    var btn = document.getElementById('shareGenerateBtn');
    btn.disabled = true;
    WM.share.encode(snapshot, password).then(function (token) {
      shareLastToken = token;
      shareLastSnapshot = snapshot;
      var url = location.href.split('#')[0] + (password ? '#share-enc=' : '#share=') + token;
      var level = WM.utils.shareLengthLevel(url.length);
      var overSoft = level !== 'ok';
      var overHard = level === 'blocked';

      document.getElementById('shareUrlInput').value = overHard ? '' : url;
      document.getElementById('shareUrlRow').classList.toggle('hidden', overHard);
      document.getElementById('shareCopyBtn').classList.toggle('hidden', overHard);
      // Число длины - отдельный span: краснеет только оно, текст подсказки остаётся обычным
      var hintEl = document.getElementById('shareLengthHint');
      // {len} не передаём: он остаётся в тексте как место для подсветки текущей длины
      var hintParts = WM.i18n.t('share_length_hint', { n: WM.CONFIG.SHARE_SOFT_LIMIT }).split('{len}');
      var valueClass = level === 'blocked' ? 'is-blocked' : (level === 'over' ? 'is-over' : '');
      var valueSpan = document.createElement('span');
      valueSpan.className = 'share-length-value' + (valueClass ? ' ' + valueClass : '');
      valueSpan.textContent = url.length + ' / ' + WM.CONFIG.SHARE_SOFT_LIMIT;
      hintEl.textContent = '';
      hintEl.appendChild(document.createTextNode(hintParts[0] || ''));
      hintEl.appendChild(valueSpan);
      hintEl.appendChild(document.createTextNode(hintParts.slice(1).join('{len}') || ''));
      var tooLongText = document.getElementById('shareTooLongText');
      if (tooLongText) tooLongText.textContent = WM.i18n.t(overHard ? 'share_link_hidden' : 'share_too_long', { n: WM.CONFIG.SHARE_SOFT_LIMIT });
      document.getElementById('shareTooLong').classList.toggle('hidden', !overSoft);
      document.getElementById('shareResult').classList.remove('hidden');
      btn.disabled = false;
    }).catch(function () {
      btn.disabled = false;
      showToast(WM.i18n.t('share_error_create'));
    });
  }

  function copyShareLink() {
    var input = document.getElementById('shareUrlInput');
    if (!input || !input.value) return;
    var done = function () { showToast(WM.i18n.t('share_copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).then(done).catch(function () {
        input.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
      });
      return;
    }
    input.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
  }

  function downloadShareFile() {
    if (!shareLastToken) return;
    var text = WM.share.wrapFile(shareLastToken, shareLastSnapshot ? shareLastSnapshot.n : '');
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    a.href = url;
    a.download = 'wm-share-' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function readShareFile(input) {
    var file = input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data = WM.share.unwrapFile(reader.result);
      if (!data) {
        showToast(WM.i18n.t('share_file_invalid'));
        return;
      }
      closeModal('shareModal');
      openSharePreview(data.token, false);
    };
    reader.onerror = function () {
      showToast(WM.i18n.t('share_file_invalid'));
    };
    reader.readAsText(file);
    input.value = '';
  }

  function openSharePreview(token, encrypted) {
    // Файл не знает, шифрованный ли токен: смотрим на конверт, чтобы не показывать
    // ошибку пароля до первой попытки
    var isEncrypted = !!encrypted || (WM.share.isEncryptedToken && WM.share.isEncryptedToken(token));
    // Номер сессии отличает повторное открытие того же токена от старой попытки
    shareSessionId++;
    sharePending = { token: token, encrypted: isEncrypted, snapshot: null, session: shareSessionId };
    document.getElementById('sharePreviewBody').classList.add('hidden');
    document.getElementById('shareOpenError').classList.add('hidden');
    var pwd = document.getElementById('shareOpenPasswordInput');
    resetPasswordField('shareOpenPasswordInput', 'shareOpenPasswordToggle');
    document.getElementById('sharePasswordGate').classList.toggle('hidden', !isEncrypted);
    openModal('sharePreviewModal');
    if (isEncrypted) setTimeout(function () { pwd.focus(); }, 40);
    else loadSharedToken('');
  }

  /* Пароль и ключ живут только в этой попытке: ничего не сохраняем и не кешируем */
  function loadSharedToken(password) {
    if (!sharePending) return;
    var token = sharePending.token;
    var session = sharePending.session;
    var errorHint = document.getElementById('shareOpenError');
    var openBtn = document.getElementById('shareOpenBtn');
    errorHint.classList.add('hidden');
    if (openBtn) openBtn.disabled = true;

    return WM.share.decode(token, password).then(function (snap) {
      if (openBtn) openBtn.disabled = false;
      // Модалку могли успеть закрыть или открыть заново, пока шла расшифровка
      if (!sharePending || sharePending.token !== token || sharePending.session !== session) return;
      if (!snap) {
        var err = WM.share.getLastError();
        if (err === 'password') {
          document.getElementById('sharePasswordGate').classList.remove('hidden');
          errorHint.classList.remove('hidden');
          var pwd = document.getElementById('shareOpenPasswordInput');
          pwd.value = '';
          pwd.focus();
        } else if (err === 'unsupported') {
          closeModal('sharePreviewModal');
          showToast(WM.i18n.t('share_error_unsupported'));
        } else {
          closeModal('sharePreviewModal');
          showToast(WM.i18n.t('share_error_format'));
        }
        return;
      }
      document.getElementById('shareOpenPasswordInput').value = '';
      showSharePreview(snap);
    });
  }

  function showSharePreview(snapshot) {
    if (!sharePending) return;
    sharePending.snapshot = snapshot;
    WM.render.renderSharePreview(snapshot);
    document.getElementById('sharePasswordGate').classList.add('hidden');
    document.getElementById('sharePreviewBody').classList.remove('hidden');
    refreshShareTargets();
  }

  function refreshShareTargets() {
    var select = document.getElementById('shareTargetTabSelect');
    select.innerHTML = '';
    var newOpt = document.createElement('option');
    newOpt.value = 'new';
    newOpt.textContent = WM.i18n.t('share_new_tab');
    select.appendChild(newOpt);
    WM.storage.getState().tabs.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.name;
      select.appendChild(opt);
    });
    select.value = 'new';
    refreshShareMergeCategories();
    syncShareMode();
  }

  function refreshShareMergeCategories() {
    var targetId = document.getElementById('shareTargetTabSelect').value;
    var select = document.getElementById('shareMergeCategorySelect');
    select.innerHTML = '';
    var tab = targetId === 'new'
      ? null
      : WM.storage.getState().tabs.find(function (t) { return t.id === targetId; });

    if (!tab || tab.categories.length === 0) {
      var emptyOpt = document.createElement('option');
      emptyOpt.value = '';
      emptyOpt.textContent = WM.i18n.t('share_new_tab');
      select.appendChild(emptyOpt);
      return;
    }
    tab.categories.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      select.appendChild(opt);
    });
  }

  function syncShareMode() {
    var targetId = document.getElementById('shareTargetTabSelect').value;
    var modeSelect = document.getElementById('shareModeSelect');
    var mergeOption = modeSelect.querySelector('option[value="merge"]');
    var canMerge = targetId !== 'new';
    if (mergeOption) mergeOption.disabled = !canMerge;
    if (!canMerge) modeSelect.value = 'author';
    document.getElementById('shareMergeCategoryGroup').classList.toggle(
      'hidden',
      !(canMerge && modeSelect.value === 'merge')
    );
  }

  function importSharedList() {
    if (!sharePending || !sharePending.snapshot) return;
    var snapshot = sharePending.snapshot;
    var count = 0;
    snapshot.c.forEach(function (c) {
      if (Array.isArray(c.i)) count += c.i.length;
    });
    if (count > 200) count = 200;

    var res = WM.storage.importSharedSnapshot(snapshot, {
      targetTabId: document.getElementById('shareTargetTabSelect').value,
      mode: document.getElementById('shareModeSelect').value,
      mergeCategoryId: document.getElementById('shareMergeCategorySelect').value
    });
    if (!res) {
      showToast(WM.i18n.t('share_import_error'));
      return;
    }
    closeModal('sharePreviewModal');
    resetFilters(false);
    refreshUI();
    showToast(WM.i18n.t('share_imported', { n: count }));
  }

  async function init() {
    initTheme();
    WM.storage.load();

    // Ссылка #share=/#share-enc=: фрагмент сразу убираем из адресной строки,
    // а токен держим в памяти до открытия предпросмотра после инициализации локали
    var pendingShare = (WM.share && WM.share.parseHash) ? WM.share.parseHash(location.hash) : null;
    var shareHashBroken = false;
    if (pendingShare) {
      try { history.replaceState({}, document.title, location.pathname + location.search); } catch (e) {}
    } else if (String(location.hash || '').indexOf('#share') === 0) {
      // #share= без токена и прочие обрывки: чистим адрес и предупреждаем после загрузки локали
      shareHashBroken = true;
      try { history.replaceState({}, document.title, location.pathname + location.search); } catch (e) {}
    }

    WM.sync.loadSettings();

    /* Язык интерфейса строго локальный на устройстве (wm_checklist_lang_v1), как и тема */
    await WM.i18n.init();
    // Локаль загружена - переводим подпись кнопки темы на текущий режим
    updateThemeToggleLabel();

    var oauthRes = await WM.sync.handleOAuthCallbackIfPresent();

    WM.storage.onChange(function () {
      WM.sync.scheduleAutoPush(setSyncStatus);
    });

    // Постоянное хранилище и предупреждения о нехватке места
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      try { navigator.storage.persist().catch(function () {}); } catch (e) {}
    }
    // Последний показанный уровень с прошлой сессии; ошибки до подписки не теряем
    lastStorageLevel = WM.storage.getStorageWarnLevel();
    WM.storage.onPersistError(function () {
      // Не спамим одинаковым тостом: одно предупреждение на серию ошибок
      var now = Date.now();
      if (now - lastStorageToastAt >= 30000) {
        lastStorageToastAt = now;
        // Откладываем на конец задачи: иначе тост действия с сообщением об успехе затрёт ошибку
        setTimeout(function () { showToast(WM.i18n.t('toast_storage_save_failed')); }, 0);
      }
      checkStoragePressure(true);
    });
    if (WM.storage.getLastPersistError()) {
      setTimeout(function () { showToast(WM.i18n.t('toast_storage_save_failed')); }, 0);
    }
    checkStoragePressure(false);

    // Автоочистка корзины по сроку: фото Dropbox удаляются только здесь
    deleteTrashPhotos(WM.storage.purgeExpiredTrash());
    // Очередь удаления фото, оставшаяся с прошлого запуска без Dropbox
    if (WM.photos && WM.sync.canUploadPhotos()) {
      WM.photos.processPendingPhotoDeletes(collectRemainingPhotoRefs());
    }

    bindEvents();
    initTabsHorizontalScroll();
    refreshUI();
    var launchHandled = handleLaunchActions();
    var shareHandled = false;
    if (pendingShare) {
      shareHandled = true;
      openSharePreview(pendingShare.token, pendingShare.encrypted);
    } else if (shareHashBroken) {
      shareHandled = true;
      showToast(WM.i18n.t('share_error_format'));
    }

    if (oauthRes && oauthRes.handled) {
      if (oauthRes.connected) {
        showToast(WM.i18n.t('toast_dbx_connected'));
        openSyncModal('sync', true);
      } else if (oauthRes.error) {
        showToast(oauthRes.error);
      }
    }

    // Показываем онбординг-тур 1 раз новым пользователям на пустой базе
    try {
      if (!launchHandled && !shareHandled && WM.storage.getTotalItemsCount() === 0 && !localStorage.getItem(TOUR_DONE_KEY)) {
        setTimeout(openOnboardingTour, 350);
      }
    } catch (e) {}

    // Проверяем, не пора ли напомнить о локальном бэкапе
    setTimeout(checkBackupReminder, 1200);

    window.addEventListener('offline', function () {
      setSyncStatus('pending', syncStatusLine(WM.i18n.t('sync_status_offline'), 'LOCAL'));
    });

    window.addEventListener('online', function () {
      if (!WM.sync.isConnected()) return;
      setSyncStatus('pending', syncStatusLine('SYNC', WM.i18n.t('sync_status_merge')));
      runAutoPull(true);
    });

    updateSyncTopbarBadge();
    if (WM.photos && typeof WM.photos.cleanupOrphanDraftPhotos === 'function') {
      WM.photos.cleanupOrphanDraftPhotos(WM.storage.getState());
    }
    if (WM.sync.isConnected() && !(typeof navigator !== 'undefined' && navigator.onLine === false)) {
      if (!(oauthRes && oauthRes.connected)) {
        runAutoPull(true);
      }
    }

    setInterval(function () {
      runAutoPull(false);
    }, WM.CONFIG.AUTO_PULL_INTERVAL_MS);

    // Регистрация Service Worker для офлайн-режима и установки как PWA
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);

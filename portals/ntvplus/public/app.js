(function () {
  'use strict';

  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';

  function byId(id) { return document.getElementById(id); }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var els = {
    newObjectBtn: byId('newObjectBtn'),
    addRecordBtn: byId('addRecordBtn'),
    objectSelect: byId('objectSelect'),
    filterSelect: byId('filterSelect'),
    serviceSelect: byId('serviceSelect'),
    editObjectBtn: byId('editObjectBtn'),
    deleteObjectBtn: byId('deleteObjectBtn'),
    searchInput: byId('searchInput'),
    viewTitle: byId('viewTitle'),
    viewSub: byId('viewSub'),
    runSelectedBtn: byId('runSelectedBtn'),
    stopRunBtn: byId('stopRunBtn'),
    exportBtn: byId('exportBtn'),
    exportDialog: byId('exportDialog'),
    exportForm: byId('exportForm'),
    exportScreenHint: byId('exportScreenHint'),
    exportAllHint: byId('exportAllHint'),
    exportColumnsHint: byId('exportColumnsHint'),
    exportSubmitBtn: byId('exportSubmitBtn'),
    columnsBtn: byId('columnsBtn'),
    columnsDialog: byId('columnsDialog'),
    columnsForm: byId('columnsForm'),
    columnsShowAllBtn: byId('columnsShowAllBtn'),
    columnsSaveBtn: byId('columnsSaveBtn'),
    settingsBtn: byId('settingsBtn'),
    colorBtn: byId('colorBtn'),
    accentColor: byId('accentColor'),
    accentPresets: byId('accentPresets'),
    notice: byId('notice'),
    tableWrap: byId('tableWrap'),
    registerTable: byId('registerTable'),
    registerHead: byId('registerHead'),
    registerBody: byId('registerBody'),
    registerFoot: byId('registerFoot'),
    emptyState: byId('emptyState'),
    emptyTitle: byId('emptyTitle'),
    emptyText: byId('emptyText'),
    emptyAction: byId('emptyAction'),
    objectDialog: byId('objectDialog'),
    objectForm: byId('objectForm'),
    objectDialogTitle: byId('objectDialogTitle'),
    objectId: byId('objectId'),
    objectName: byId('objectName'),
    objectNote: byId('objectNote'),
    objectSaveBtn: byId('objectSaveBtn'),
    recordDialog: byId('recordDialog'),
    recordForm: byId('recordForm'),
    recordDialogTitle: byId('recordDialogTitle'),
    recordObjectId: byId('recordObjectId'),
    recordId: byId('recordId'),
    recordQuery: byId('recordQuery'),
    recordLastname: byId('recordLastname'),
    recordEmail: byId('recordEmail'),
    recordSubscriber: byId('recordSubscriber'),
    recordLabel: byId('recordLabel'),
    recordCard: byId('recordCard'),
    recordIgnored: byId('recordIgnored'),
    recordTv: byId('recordTv'),
    recordExtraMonthly: byId('recordExtraMonthly'),
    recordArchiveMonthly: byId('recordArchiveMonthly'),
    recordBalanceBefore: byId('recordBalanceBefore'),
    recordExtraAnnual: byId('recordExtraAnnual'),
    recordArchiveAnnual: byId('recordArchiveAnnual'),
    recordTvAnnualTotal: byId('recordTvAnnualTotal'),
    recordExtraAnnualTotal: byId('recordExtraAnnualTotal'),
    recordArchiveAnnualTotal: byId('recordArchiveAnnualTotal'),
    recordBalanceTotal: byId('recordBalanceTotal'),
    recordToPayTotal: byId('recordToPayTotal'),
    recordPlanTotal: byId('recordPlanTotal'),
    recordNote: byId('recordNote'),
    recordSaveBtn: byId('recordSaveBtn'),
    moveDialog: byId('moveDialog'),
    moveForm: byId('moveForm'),
    moveSourceObjectId: byId('moveSourceObjectId'),
    moveRecordId: byId('moveRecordId'),
    moveSummary: byId('moveSummary'),
    moveTarget: byId('moveTarget'),
    moveSaveBtn: byId('moveSaveBtn'),
    bulkBar: byId('bulkBar'),
    bulkCount: byId('bulkCount'),
    bulkRequestBtn: byId('bulkRequestBtn'),
    bulkMoveBtn: byId('bulkMoveBtn'),
    bulkDeleteBtn: byId('bulkDeleteBtn'),
    bulkClearBtn: byId('bulkClearBtn'),
    bulkMoveDialog: byId('bulkMoveDialog'),
    bulkMoveForm: byId('bulkMoveForm'),
    bulkMoveSummary: byId('bulkMoveSummary'),
    bulkMoveTarget: byId('bulkMoveTarget'),
    bulkMoveSaveBtn: byId('bulkMoveSaveBtn'),
    schedulerBtn: byId('schedulerBtn'),
    schedulerDialog: byId('schedulerDialog'),
    schedulerForm: byId('schedulerForm'),
    schedTzLabel: byId('schedTzLabel'),
    schedBody: byId('schedBody'),
    schedFormTitle: byId('schedFormTitle'),
    schedEditId: byId('schedEditId'),
    schedName: byId('schedName'),
    schedTime: byId('schedTime'),
    schedObject: byId('schedObject'),
    schedDays: byId('schedDays'),
    schedTelegram: byId('schedTelegram'),
    schedJobEnabled: byId('schedJobEnabled'),
    schedCancelBtn: byId('schedCancelBtn'),
    schedSaveBtn: byId('schedSaveBtn'),
    schedMsg: byId('schedMsg'),
    settingsDialog: byId('settingsDialog'),
    settingsForm: byId('settingsForm'),
    schedTimezone: byId('schedTimezone'),
    warnDays: byId('warnDays'),
    checkDelaySec: byId('checkDelaySec'),
    tgEnabled: byId('tgEnabled'),
    tgState: byId('tgState'),
    tgTestBtn: byId('tgTestBtn'),
    tgTestResult: byId('tgTestResult'),
    settingsMsg: byId('settingsMsg'),
    settingsSaveBtn: byId('settingsSaveBtn'),
    balanceReportBtn: byId('balanceReportBtn'),
    balanceReportDialog: byId('balanceReportDialog'),
    balCalToggle: byId('balCalToggle'),
    balSelectedLabel: byId('balSelectedLabel'),
    balObjectFilter: byId('balObjectFilter'),
    balPrintBtn: byId('balPrintBtn'),
    balCalendar: byId('balCalendar'),
    balPrevMonth: byId('balPrevMonth'),
    balNextMonth: byId('balNextMonth'),
    balMonthLabel: byId('balMonthLabel'),
    balCalGrid: byId('balCalGrid'),
    balReportWrap: byId('balReportWrap'),
    balReportEmpty: byId('balReportEmpty'),
    balReportContent: byId('balReportContent'),
    balReportDate: byId('balReportDate'),
    balReportSummary: byId('balReportSummary'),
    balReportBody: byId('balReportBody'),
    balReportTotal: byId('balReportTotal'),
    balReportCurrentTotal: byId('balReportCurrentTotal'),
    balReportFootCount: byId('balReportFootCount'),
    toast: byId('toast')
  };

  if (!els.objectSelect || !els.objectForm) return;
  window.addEventListener('resize', syncStickyHeaderOffset);

  var HIDEABLE_COLUMNS = ['object', 'label', 'card', 'contract', 'lastname', 'email', 'status', 'events', 'pkgMain', 'pkgExtra', 'pkgArchive', 'smsInfo', 'checked', 'paidUntil', 'balance', 'plan', 'toPay', 'toPayRound'];
  var COLUMNS_STORAGE_KEY = 'ntvplus.hiddenColumns.v1';

  function loadHiddenColumns() {
    try {
      var raw = JSON.parse(window.localStorage.getItem(COLUMNS_STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return new Set();
      return new Set(raw.filter(function (key) { return HIDEABLE_COLUMNS.indexOf(key) !== -1; }));
    } catch (e) {
      return new Set();
    }
  }

  function saveHiddenColumns() {
    var hiddenList = Array.from(state.hiddenColumns);
    try {
      window.localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(hiddenList));
    } catch (e) { /* localStorage may be unavailable */ }
    try {
      return api('/columns', { method: 'PUT', body: { hidden: hiddenList } }).catch(function () { /* server sync is best-effort */ });
    } catch (e) { return Promise.resolve(); }
  }

  function loadColumnsFromServer() {
    return api('/columns').then(function (data) {
      if (data && data.saved && Array.isArray(data.hidden)) {
        state.hiddenColumns = new Set(data.hidden.filter(function (key) { return HIDEABLE_COLUMNS.indexOf(key) !== -1; }));
        try { window.localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(Array.from(state.hiddenColumns))); } catch (e) { /* ignore */ }
        renderTable();
      } else if (state.hiddenColumns.size) {
        saveHiddenColumns();
      }
    }).catch(function () { /* fall back to localStorage */ });
  }

  var state = {
    overview: null,
    selectedId: null,
    search: '',
    filter: 'all',
    serviceFilter: 'on',
    running: false,
    pendingPlan: null,
    selectedRecords: new Set(),
    hiddenColumns: loadHiddenColumns(),
    emptyAction: null,
    toastTimer: null
  };

  var moneyFmt = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  var money0Fmt = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0
  });
  var plainNumberFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

  function isCardLikeQuery(value) {
    var q = String(value || '').replace(/[\s-]+/g, '');
    return /^\d{12}$/.test(q) || (/[A-Za-zА-Яа-яЁё]/.test(q) && /^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(q));
  }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  async function api(path, options) {
    options = options || {};
    var method = String(options.method || 'GET').toUpperCase();
    var headers = { Accept: 'application/json' };
    var key;
    for (key in options.headers || {}) {
      if (Object.prototype.hasOwnProperty.call(options.headers, key)) headers[key] = options.headers[key];
    }
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD') {
      var token = csrfToken();
      if (token) headers['X-CSRF-Token'] = token;
    }
    var response;
    try {
      response = await fetch(API + path, {
        method: method,
        credentials: 'same-origin',
        headers: headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        cache: 'no-store'
      });
    } catch (e) {
      var netErr = new Error('Не удалось связаться с сервером портала. Проверьте соединение и обновите страницу.');
      netErr.code = 'client_network';
      throw netErr;
    }
    var data = null;
    try { data = await response.json(); } catch (e) { /* not JSON */ }
    if (!response.ok || !data || data.ok === false) {
      var message;
      if (data && data.error) message = data.error;
      else if (response.status === 401) message = 'Сессия истекла. Обновите страницу и войдите снова.';
      else message = 'Сервер портала вернул ошибку ' + response.status + '.';
      var err = new Error(message);
      err.code = (data && data.code) || ('http_' + response.status);
      err.status = response.status;
      throw err;
    }
    return data;
  }

  function errorMessage(err) {
    if (!err) return 'Неизвестная ошибка.';
    if (err.status === 401 && String(err.code || '').indexOf('http_') === 0) {
      return 'Сессия истекла. Обновите страницу и войдите снова.';
    }
    return err.message || 'Не удалось выполнить запрос.';
  }

  function applyAccentColor(color) {
    var v = String(color || '').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return;
    var n = parseInt(v.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var st = document.documentElement.style;
    st.setProperty('--accent', v);
    st.setProperty('--accentHover', v);
    st.setProperty('--accentSoft', 'rgba(' + r + ',' + g + ',' + b + ',0.13)');
    st.setProperty('--ntv-crimson', v);
    st.setProperty('--ntv-crimson-soft', 'rgba(' + r + ',' + g + ',' + b + ',0.11)');
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    var key;
    for (key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
      var value = attrs[key];
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.indexOf('data-') === 0) node.setAttribute(key, String(value));
      else node.setAttribute(key, value === true ? '' : String(value));
    }
    for (var i = 2; i < arguments.length; i++) appendChild(node, arguments[i]);
    return node;
  }

  function appendChild(node, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (item) { appendChild(node, item); });
      return;
    }
    if (child instanceof Node) node.appendChild(child);
    else node.appendChild(document.createTextNode(String(child)));
  }

  function fmtMoney(n, compact) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
    return compact ? money0Fmt.format(Number(n)) : moneyFmt.format(Number(n));
  }

  function fmtPlan(n) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return '';
    return String(Number(n));
  }

  function parsePlanAmount(value) {
    var raw = String(value || '').trim();
    if (raw === '') return null;
    var compact = raw.replace(/\s+/g, '');
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(compact)) return NaN;
    var n = Number(compact.replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }

  function readPlanComponents() {
    var items = [
      { el: els.recordTv, key: 'tvAnnual', label: 'Общее ТВ (пакет на год)' },
      { el: els.recordExtraMonthly, key: 'extraMonthly', label: 'ДопПакеты (в месяц)' },
      { el: els.recordArchiveMonthly, key: 'archiveMonthly', label: 'ДопПакеты-Архивные, VIP-кино (в месяц)' },
      { el: els.recordBalanceBefore, key: 'balanceBefore', label: 'Баланс до пополнения' }
    ];
    var out = {
      tvAnnual: null, extraMonthly: null, archiveMonthly: null, balanceBefore: null, smsAnnual: null,
      invalid: null, ignored: Boolean(els.recordIgnored && els.recordIgnored.checked)
    };
    items.forEach(function (item) {
      var n = parsePlanAmount(item.el.value);
      if (Number.isNaN(n)) {
        if (!out.invalid) out.invalid = item;
        return;
      }
      out[item.key] = n;
    });
    var extraAnnual = out.extraMonthly === null ? null : Math.round(out.extraMonthly * 12 * 100) / 100;
    var archiveAnnual = out.archiveMonthly === null ? null : Math.round(out.archiveMonthly * 12 * 100) / 100;
    var subtotal = (out.tvAnnual !== null || extraAnnual !== null)
      ? Math.round(((out.tvAnnual || 0) + (extraAnnual || 0)) * 100) / 100 : null;
    var hasPlan = out.tvAnnual !== null || extraAnnual !== null || archiveAnnual !== null;
    var total = hasPlan
      ? Math.round(((out.tvAnnual || 0) + (extraAnnual || 0) + (archiveAnnual || 0)) * 100) / 100 : null;
    var sms = 0;
    var currentBalance = toNumberOrNull(els.recordForm && els.recordForm.dataset ? els.recordForm.dataset.currentBalance : null);
    var calcBalance = currentBalance !== null ? currentBalance : (out.balanceBefore || 0);
    var toPay = total === null ? 0 : Math.max(0, Math.round((total + sms - calcBalance) * 100) / 100);
    if (out.ignored) {
      out.display = { extraAnnual: 0, archiveAnnual: 0, subtotal: 0, total: 0, toPay: 0 };
    } else {
      out.display = {
        extraAnnual: extraAnnual || 0, archiveAnnual: archiveAnnual || 0,
        subtotal: subtotal || 0, total: total || 0, toPay: toPay || 0
      };
    }
    out.raw = { extraAnnual: extraAnnual, archiveAnnual: archiveAnnual, subtotal: subtotal, total: total, toPay: toPay };
    return out;
  }

  function updateRecordPlanTotal() {
    var plan = readPlanComponents();
    var invalid = Boolean(plan.invalid);
    var targets = [els.recordExtraAnnual, els.recordArchiveAnnual, els.recordTvAnnualTotal, els.recordExtraAnnualTotal, els.recordArchiveAnnualTotal, els.recordBalanceTotal, els.recordPlanTotal, els.recordToPayTotal].filter(Boolean);
    targets.forEach(function (el) { if (el) el.classList.toggle('is-invalid', invalid); });
    if (invalid) {
      targets.forEach(function (el) { if (el) el.textContent = '—'; });
      return;
    }
    var d = plan.display;
    els.recordExtraAnnual.textContent = fmtMoney(d.extraAnnual || 0);
    els.recordArchiveAnnual.textContent = fmtMoney(d.archiveAnnual || 0);
    var tvValue = plan.tvAnnual === null ? 0 : plan.tvAnnual;
    var currentBalance = toNumberOrNull(els.recordForm && els.recordForm.dataset ? els.recordForm.dataset.currentBalance : null);
    var balanceValue = currentBalance !== null ? currentBalance : (plan.balanceBefore || 0);
    if (els.recordTvAnnualTotal) els.recordTvAnnualTotal.textContent = fmtMoney(tvValue);
    if (els.recordExtraAnnualTotal) els.recordExtraAnnualTotal.textContent = fmtMoney(d.extraAnnual || 0);
    if (els.recordArchiveAnnualTotal) els.recordArchiveAnnualTotal.textContent = fmtMoney(d.archiveAnnual || 0);
    if (els.recordBalanceTotal) els.recordBalanceTotal.textContent = fmtMoney(balanceValue);
    els.recordPlanTotal.textContent = fmtMoney(d.total || 0);
    els.recordToPayTotal.textContent = fmtMoney(d.toPay || 0);
    els.recordToPayTotal.classList.toggle('is-zero', (d.toPay || 0) === 0);
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
  }

  var PAID_FRESH_MONTHS = 2;
  function paidYearsOf(rec) {
    var arr = rec && Array.isArray(rec.paidYears) ? rec.paidYears : [];
    var map = {};
    arr.forEach(function (item) {
      var year = Number(item && item.year);
      var ts = Date.parse(String((item && (item.markedAt || item.at)) || ''));
      if (!Number.isInteger(year) || year < 2027 || year > 2100 || !Number.isFinite(ts)) return;
      map[year] = { year: year, markedAt: new Date(ts).toISOString() };
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.year - b.year; });
  }
  function paidThroughYear(rec) {
    var list = paidYearsOf(rec);
    return list.length ? Math.max.apply(null, list.map(function (x) { return x.year; })) : null;
  }
  function addCalendarMonths(date, months) {
    var d = new Date(date.getTime());
    var day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    var lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
    return d;
  }
  function paidFreshUntil(rec) {
    var list = paidYearsOf(rec);
    var latest = null;
    list.forEach(function (item) {
      var d = new Date(item.markedAt);
      if (Number.isNaN(d.getTime())) return;
      var until = addCalendarMonths(d, PAID_FRESH_MONTHS);
      if (!latest || until.getTime() > latest.getTime()) latest = until;
    });
    return latest;
  }
  function isPaidFresh(rec) {
    var until = paidFreshUntil(rec);
    return !!(until && until.getTime() > Date.now());
  }

  function shortText(text, max) {
    var s = String(text || '');
    return s.length > max ? s.slice(0, max - 1).trim() + '…' : s;
  }

  function showToast(message, isError) {
    if (!message) return;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle('is-error', Boolean(isError));
    els.toast.hidden = false;
    state.toastTimer = setTimeout(function () { els.toast.hidden = true; }, 5200);
  }

  function setNotice(message) {
    if (!message) {
      els.notice.hidden = true;
      els.notice.textContent = '';
      return;
    }
    els.notice.textContent = message;
    els.notice.hidden = false;
  }

  function setBusy(button, busy, busyText) {
    if (!button) return;
    var label = button.querySelector('.ntv-btn-label') || button;
    if (!button.dataset.idleText) button.dataset.idleText = label.textContent;
    button.disabled = Boolean(busy);
    button.classList.toggle('is-loading', Boolean(busy && button.querySelector('.ntv-btn-label')));
    label.textContent = busy && busyText ? busyText : button.dataset.idleText;
  }

  function setButtonIdleText(button, text) {
    if (!button) return;
    var label = button.querySelector('.ntv-btn-label') || button;
    label.textContent = text;
    button.dataset.idleText = text;
  }

  function openDialog(id) {
    var d = byId(id);
    if (d && !d.open) d.showModal();
  }

  function closeDialog(id) {
    var d = byId(id);
    if (d && d.open) d.close();
  }

  function getSelectedObject() {
    if (!state.overview || state.selectedId === '__all__') return null;
    return state.overview.objects.find(function (o) { return o.id === state.selectedId; }) || null;
  }

  function getSelectedObjects() {
    if (!state.overview) return [];
    if (state.selectedId === '__all__') return state.overview.objects.slice();
    var obj = getSelectedObject();
    return obj ? [obj] : [];
  }

  function rowMatches(row) {
    var rec = row.rec;
    var obj = row.obj;
    var events = rec.events || [];
    if (state.serviceFilter === 'on' && rec.ignored === true) return false;
    if (state.serviceFilter === 'off' && rec.ignored !== true) return false;
    if (state.filter === 'events' && !events.length) return false;
    if (state.filter === 'errors' && !rec.lastError) return false;
    if (state.search) {
      var r = rec.result || {};
      var hay = [
        obj.name, rec.label, rec.query, rec.lastname, rec.email, rec.note,
        r.card, r.contract, r.status, recordPackages(rec).join(' '),
        paidYearsOf(rec).map(function (x) { return 'оплачено ' + x.year + ' ' + x.year; }).join(' '),
        events.map(function (e) { return e.text; }).join(' ')
      ].join(' ').toLowerCase();
      if (hay.indexOf(state.search) === -1) return false;
    }
    return true;
  }

  function getRows() {
    var rows = [];
    getSelectedObjects().forEach(function (obj) {
      obj.records.forEach(function (rec) {
        var row = { obj: obj, rec: rec };
        if (rowMatches(row)) rows.push(row);
      });
    });
    return rows;
  }

  function allRows() {
    var rows = [];
    if (!state.overview) return rows;
    state.overview.objects.forEach(function (obj) {
      obj.records.forEach(function (rec) { rows.push({ obj: obj, rec: rec }); });
    });
    return rows;
  }

  function selectedRecordIds() {
    return Array.from(state.selectedRecords);
  }

  function clearSelection() {
    state.selectedRecords.clear();
  }

  function updateBulkBar() {
    var count = state.selectedRecords.size;
    els.bulkBar.hidden = count === 0;
    els.bulkCount.textContent = 'Выбрано: ' + count;
    var busy = state.running;
    els.bulkRequestBtn.disabled = busy || count === 0;
    els.bulkMoveBtn.disabled = busy || count === 0;
    els.bulkDeleteBtn.disabled = busy || count === 0;
  }

  function toNumberOrNull(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function roundMoney(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function recordPackages(rec) {
    var auto = rec && rec.result && Array.isArray(rec.result.packages) ? rec.result.packages : [];
    var manual = rec && Array.isArray(rec.manualPackages) ? rec.manualPackages : [];
    var seen = {};
    var out = [];
    auto.concat(manual).forEach(function (raw) {
      var name = String(raw || '').replace(/\s+/g, ' ').trim();
      var key = name.toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      out.push(name);
    });
    return out;
  }

  function normPkgName(name) {
    return String(name || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/ё/g, 'е');
  }

  function recordsPackageClass(name) {
    var dir = state.overview && Array.isArray(state.overview.packages) ? state.overview.packages : [];
    var key = normPkgName(name);
    var info = null;
    for (var i = 0; i < dir.length; i++) {
      if (normPkgName(dir[i].name) === key) { info = dir[i]; break; }
    }
    if (info && info.isMain === true) return 'main';
    if (info && info.isArchive === true) return 'archive';
    if (info && info.isExtra === true) return 'extra';
    if (/^(базов|все и сразу)/.test(key)) return 'main';
    if (/(^|\s)(vip|вип)(\s|$)|архив/.test(key)) return 'archive';
    return 'extra';
  }

  function classifyRecordPackages(rec) {
    var groups = { main: [], extra: [], archive: [] };
    recordPackages(rec).forEach(function (name) {
      groups[recordsPackageClass(name)].push(name);
    });
    return groups;
  }

  function renderPackageCell(cls, names) {
    if (!names || !names.length) return el('td', { class: cls }, '—');
    var dir = state.overview && Array.isArray(state.overview.packages) ? state.overview.packages : [];
    var pkgMap = {};
    dir.forEach(function (p) { pkgMap[normPkgName(p.name)] = p; });
    var nodes = [];
    names.forEach(function (name, index) {
      var info = pkgMap[normPkgName(name)];
      var price = info ? toNumberOrNull(info.price) : null;
      var monthly = info ? toNumberOrNull(info.priceMonthly) : null;
      var annual = info ? toNumberOrNull(info.priceAnnual) : null;
      var isAnnual = info && info.isAnnual === true;
      if (price === null) price = isAnnual ? annual : monthly;
      var priceText = '';
      if (price !== null) {
        if (isAnnual) priceText = money0Fmt.format(price) + '/год';
        else priceText = money0Fmt.format(price) + '/мес' + (annual !== null ? ' · ' + money0Fmt.format(annual) + '/год' : '');
      }
      var tooltip = name + (priceText ? ' — ' + priceText : '');
      if (info && info.note) tooltip += ' · ' + info.note;
      nodes.push(el('span', { class: 'ntv-pkg-item', title: tooltip, text: name }));
      if (index < names.length - 1) nodes.push(el('span', { class: 'ntv-pkg-sep', 'aria-hidden': 'true', text: ' / ' }));
    });
    return el('td', { class: cls }, el('div', { class: 'ntv-packages-text' }, nodes));
  }

  function recordHasSmsInfo(rec) {
    return recordPackages(rec).some(function (raw) {
      var name = String(raw || '').toLowerCase().replace(/ё/g, 'е');
      return /sms[\s\-_]*информ|sms[\s\-_]*info/.test(name);
    });
  }

  function recRawPlan(rec) {
    var tv = toNumberOrNull(rec.tvAnnual);
    var extraMonthly = toNumberOrNull(rec.extraMonthly);
    var archiveMonthly = toNumberOrNull(rec.archiveMonthly);
    if (tv !== null || extraMonthly !== null || archiveMonthly !== null) {
      var extraAnnual = extraMonthly === null ? 0 : roundMoney(extraMonthly * 12);
      var archiveAnnual = archiveMonthly === null ? 0 : roundMoney(archiveMonthly * 12);
      return roundMoney((tv || 0) + extraAnnual + archiveAnnual);
    }
    return toNumberOrNull(rec.planAnnual);
  }

  function recPackageBreakdown(rec) {
    var parts = recordPackages(rec);
    if (!parts.length) return null;
    var dir = state.overview && Array.isArray(state.overview.packages) ? state.overview.packages : [];
    var map = {};
    var normName = function (name) { return String(name || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
    dir.forEach(function (p) { map[normName(p.name)] = p; });
    var seen = {};
    var baseAnnual = 0;
    var extraMonthly = 0;
    var archiveMonthly = 0;
    var priced = 0;
    parts.forEach(function (name) {
      var key = normName(name);
      if (!key || seen[key]) return;
      seen[key] = true;
      var pkg = map[key];
      if (!pkg) return;
      var priceAnnual = toNumberOrNull(pkg.priceAnnual);
      if (priceAnnual === null) return;
      priced += 1;
      var monthly = toNumberOrNull(pkg.priceMonthly);
      if (monthly === null) monthly = roundMoney(priceAnnual / 12);
      var plain = key.replace(/ё/g, 'е');
      var isArchive = plain.indexOf('vip') !== -1 || plain.indexOf('вип') !== -1 || plain.indexOf('архив') !== -1;
      var isBase = plain.indexOf('базов') === 0 || plain === 'все и сразу';
      if (isArchive) archiveMonthly += monthly;
      else if (isBase) baseAnnual += priceAnnual;
      else extraMonthly += monthly;
    });
    if (!priced) return null;
    return {
      baseAnnual: roundMoney(baseAnnual),
      extraMonthly: roundMoney(extraMonthly),
      archiveMonthly: roundMoney(archiveMonthly),
      totalAnnual: roundMoney(baseAnnual + extraMonthly * 12 + archiveMonthly * 12),
      priced: priced
    };
  }

  function recPackagePlan(rec) {
    var breakdown = recPackageBreakdown(rec);
    return breakdown ? breakdown.totalAnnual : null;
  }

  function recEffectivePlan(rec) {
    if (rec.ignored === true) return 0;
    var hasManualParts = rec.tvAnnual !== null && rec.tvAnnual !== undefined
      || rec.extraMonthly !== null && rec.extraMonthly !== undefined
      || rec.archiveMonthly !== null && rec.archiveMonthly !== undefined;
    var raw = recRawPlan(rec);
    if (hasManualParts && raw !== null) return raw;
    var fromPackages = recPackagePlan(rec);
    if (fromPackages !== null) return fromPackages;
    return raw;
  }

  function planToPay(rec) {
    if (rec.ignored === true) return 0;
    var plan = recEffectivePlan(rec);
    if (plan === null) return null;
    var sms = 0;
    var balance = null;
    if (rec.result && rec.result.balance && Number.isFinite(Number(rec.result.balance.amount))) {
      balance = Number(rec.result.balance.amount);
    } else if (rec.balanceBefore !== null && rec.balanceBefore !== undefined && Number.isFinite(Number(rec.balanceBefore))) {
      balance = Number(rec.balanceBefore);
    }
    if (balance === null) balance = 0;
    return Math.max(0, roundMoney(plan + sms - balance));
  }

  function roundUpToHundred(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) return null;
    if (n <= 0) return 0;
    return Math.ceil((n - 1e-9) / 100) * 100;
  }

  function renderObjectSelect() {
    var all = state.overview.objects;
    els.objectSelect.replaceChildren();
    els.objectSelect.appendChild(el('option', { value: '__all__' }, 'Все объекты (' + allRows().length + ')'));
    all.forEach(function (obj) {
      els.objectSelect.appendChild(el('option', { value: obj.id }, obj.name + ' (' + obj.records.length + ')'));
    });
    var exists = state.selectedId === '__all__' || all.some(function (o) { return o.id === state.selectedId; });
    els.objectSelect.value = exists ? state.selectedId : '__all__';
    var sel = getSelectedObject();
    var canEditObjects = !state.overview || state.overview.isAdmin !== false;
    els.editObjectBtn.hidden = !sel || !canEditObjects;
    els.deleteObjectBtn.hidden = !sel || !canEditObjects;
  }

  function renderViewHeader() {
    var selObj = getSelectedObject();
    var totalRecords = 0;
    getSelectedObjects().forEach(function (o) { totalRecords += o.records.length; });
    var shown = getRows().length;
    var lastRun = null;
    var title;
    var note = '';
    if (state.selectedId === '__all__' || !selObj) {
      state.overview.objects.forEach(function (o) { if (o.lastRunAt && (!lastRun || o.lastRunAt > lastRun)) lastRun = o.lastRunAt; });
      title = 'Все объекты';
    } else {
      title = selObj.name;
      note = selObj.note || '';
      lastRun = selObj.lastRunAt;
    }
    els.viewTitle.textContent = title;
    els.viewTitle.title = note || title;
    var countText = shown === totalRecords
      ? ('Договоров: ' + totalRecords)
      : ('Показано: ' + shown + ' из ' + totalRecords);
    var sub = countText + (lastRun ? ' · проверка: ' + fmtDate(lastRun) : '');
    if (note) sub += ' · ' + note;
    els.viewSub.textContent = sub;
    els.viewSub.title = sub;
  }

  function buildColumns(showObject) {
    var cols = [];
    var hidden = state.hiddenColumns || new Set();
    cols.push({ key: 'drag', label: '', cls: 'ntv-cell-drag', rowSpan: 2 });
    cols.push({ key: 'sel', label: '', cls: 'ntv-cell-check', rowSpan: 2 });
    if (showObject && !hidden.has('object')) cols.push({ key: 'object', label: 'Объект', cls: 'ntv-cell-object', rowSpan: 2 });
    cols.push({ key: 'idx', label: '№', cls: 'ntv-row-index', rowSpan: 2 });
    function grouped(key, label, cls, group, groupLabel, groupStart) {
      if (hidden.has(key)) return;
      var title = groupLabel || (group === 'card' ? 'Договор' : (group === 'check' ? 'Проверка' : 'Оплата'));
      cols.push({ key: key, label: label, cls: cls, group: group, groupLabel: title, groupStart: Boolean(groupStart) });
    }
    grouped('label', 'Название договора', 'ntv-cell-label', 'card', 'Договор', true);
    grouped('card', 'Карта', 'ntv-id', 'card');
    grouped('contract', 'Договор', 'ntv-id', 'card');
    grouped('lastname', 'ФИО', 'ntv-cell-fio', 'card');
    grouped('email', 'E-mail', 'ntv-cell-email', 'card');
    grouped('status', 'Статус', 'ntv-cell-status', 'check', 'Проверка', true);
    grouped('events', 'События', 'ntv-cell-events', 'check');
    grouped('checked', 'Проверено', 'ntv-cell-checked', 'check');
    grouped('pkgMain', 'Основной пакет', 'ntv-cell-packages', 'packs', 'Пакеты', true);
    grouped('pkgExtra', 'Доппакеты', 'ntv-cell-packages', 'packs');
    grouped('pkgArchive', 'Архивный пакет', 'ntv-cell-packages', 'packs');
    grouped('smsInfo', 'SMS', 'ntv-cell-smsinfo', 'packs');
    grouped('paidUntil', 'Оплачено за', 'ntv-cell-paiduntil', 'pay', 'Оплата', true);
    grouped('balance', 'Баланс', 'ntv-num ntv-balance', 'pay', 'Оплата');
    grouped('plan', 'План на год', 'ntv-num', 'pay', 'Оплата', true);
    grouped('toPay', 'К оплате*', 'ntv-num ntv-to-pay', 'pay');
    grouped('toPayRound', 'К оплате (округл.)', 'ntv-num ntv-to-pay ntv-to-pay-rounded', 'pay');
    var lastGroup = null;
    cols.forEach(function (col) {
      if (col.group) {
        col.groupStart = col.group !== lastGroup;
        lastGroup = col.group;
      } else {
        lastGroup = null;
      }
    });
    if (!cols.some(function (col) { return col.group; })) {
      grouped('label', 'Название договора', 'ntv-cell-label', 'card', 'Договор', true);
    }
    cols.push({ key: 'actions', label: 'Действия', cls: 'ntv-cell-actions', rowSpan: 2 });
    return cols;
  }

  function renderStatusChip(rec) {
    var r = rec.result;
    if (r && r.status) {
      var cls = '';
      if ((rec.events || []).some(function (e) { return e.code === 'status_inactive'; })) cls = ' is-inactive';
      else if ((rec.events || []).some(function (e) { return e.code === 'status_warning'; })) cls = ' is-warning';
      return el('span', { class: 'ntv-status-chip' + cls, text: r.status, title: r.status });
    }
    if (rec.lastError) return el('span', { class: 'ntv-status-chip is-inactive', text: 'Ошибка проверки', title: 'Ошибка проверки' });
    return el('span', { class: 'ntv-status-chip is-unknown', text: 'Не проверялось', title: 'Не проверялось' });
  }

  function renderCell(col, row, index) {
    var rec = row.rec;
    var obj = row.obj;
    var r = rec.result || {};
    switch (col.key) {
      case 'drag': {
        return el('td', { class: col.cls },
          el('span', {
            class: 'ntv-drag-handle',
            title: 'Перетащить строку',
            'aria-label': 'Переместить договор',
            'aria-hidden': 'false'
          }));
      }
      case 'sel': {
        var check = el('input', {
          type: 'checkbox',
          class: 'ntv-row-check',
        'aria-label': 'Выбрать договор',
          'data-record-id': rec.id
        });
        check.checked = state.selectedRecords.has(rec.id);
        check.addEventListener('change', function () {
          if (check.checked) state.selectedRecords.add(rec.id);
          else state.selectedRecords.delete(rec.id);
          renderTable();
          updateBulkBar();
        });
        return el('td', { class: col.cls }, check);
      }
      case 'object':
        return el('td', { class: col.cls, title: obj.name }, el('div', { class: 'ntv-clamp-2', text: obj.name }));
      case 'idx':
        return el('td', { class: col.cls }, String(index + 1));
      case 'label': {
        var label = rec.label || '—';
        var noteBtn = el('button', {
          class: 'ntv-note-btn' + (rec.note ? ' has-note' : ' is-empty'),
          type: 'button',
          'data-note': rec.note || '',
          title: rec.note ? '' : 'Добавить примечание',
          'aria-label': rec.note ? ('Заметка: ' + rec.note) : 'Добавить примечание'
        }, rec.note ? 'есть заметка' : '＋ заметка');
        noteBtn.addEventListener('click', function () { openRecordDialog(obj, rec, 'note'); });
        var nameSpan = el('span', {
          class: 'ntv-card-name ntv-clamp-2',
          text: label,
          title: label + ' — двойной клик, чтобы открыть договор'
        });
        nameSpan.addEventListener('dblclick', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var selection = window.getSelection ? window.getSelection() : null;
          if (selection && selection.removeAllRanges) selection.removeAllRanges();
          openRecordDialog(obj, rec);
        });
        var titleRow = el('div', { class: 'ntv-card-title-row' },
          nameSpan,
          rec.ignored ? el('span', { class: 'ntv-off-badge', text: 'OFF', title: 'Не учитывается: не участвует в проверках и не входит в итоги' }) : null
        );
        return el('td', { class: col.cls }, titleRow, noteBtn);
      }
      case 'card': {
        var card = rec.cardNumber || r.card || (isCardLikeQuery(rec.query) ? rec.query : '');
        var cardText = card || '—';
        return el('td', { class: col.cls, title: cardText }, el('div', { class: 'ntv-clamp-2', text: cardText }));
      }
      case 'contract': {
        var contract = r.contract || (String(rec.query).length === 10 ? rec.query : '');
        var contractText = contract || '—';
        return el('td', { class: col.cls, title: contractText }, el('div', { class: 'ntv-clamp-2', text: contractText }));
      }
      case 'lastname':
        return el('td', { class: col.cls, title: rec.lastname || 'Фамилия не указана' }, el('div', { class: 'ntv-clamp-2', text: rec.lastname || '—' }));
      case 'email':
        return el('td', { class: col.cls, title: rec.email || 'E-mail не указан' }, el('div', { class: 'ntv-clamp-2', text: rec.email || '—' }));
      case 'balance': {
        var amount = r.balance ? Number(r.balance.amount) : NaN;
        if (!Number.isFinite(amount)) return el('td', { class: col.cls }, '—');
        return el('td', { class: col.cls + (amount < 0 ? ' is-negative' : '') }, fmtMoney(amount));
      }
      case 'status':
        return el('td', { class: col.cls }, renderStatusChip(rec));
      case 'events':
        var evs = rec.events || [];
        if (!evs.length) return el('td', { class: col.cls }, '—');
        var evText = evs.map(function (e) { return e.text; }).join('; ');
        var evSev = evs.some(function (e) { return e.severity === 'danger'; }) ? 'is-danger' : 'is-warning';
        return el('td', { class: col.cls, title: evText }, el('div', { class: 'ntv-events-text ntv-clamp-2 ' + evSev, text: evText }));
      case 'pkgMain':
      case 'pkgExtra':
      case 'pkgArchive': {
        var pkgGroups = classifyRecordPackages(rec);
        var list = col.key === 'pkgMain' ? pkgGroups.main : (col.key === 'pkgArchive' ? pkgGroups.archive : pkgGroups.extra);
        return renderPackageCell(col.cls, list);
      }
      case 'smsInfo': {
        if (!recordHasSmsInfo(rec)) {
          return el('td', { class: col.cls, title: 'SMS не подключён' }, el('span', { class: 'ntv-sms-no', text: '—' }));
        }
        return el('td', { class: col.cls, title: 'SMS подключён' },
          el('span', { class: 'ntv-sms-yes', title: 'SMS подключён', 'aria-label': 'SMS подключён' }, '✓'));
      }
      case 'expiries': {
        var exp = Array.isArray(r.expiries) ? r.expiries : [];
        if (!exp.length) return el('td', { class: col.cls }, '—');
        var expText = exp.map(function (e) { return (e.label || 'Срок') + ': ' + (e.date || ''); }).join('; ');
        return el('td', { class: col.cls, title: expText }, el('div', { class: 'ntv-clamp-2', text: expText }));
      }
      case 'paidUntil': {
        var paidList = paidYearsOf(rec);
        var paidYear = paidThroughYear(rec);
        if (!paidList.length || paidYear === null) return el('td', { class: col.cls, title: 'Оплата по годам не отмечена' }, '—');
        var freshUntil = paidFreshUntil(rec);
        var freshNow = isPaidFresh(rec);
        var paidTitle = 'Оплачено: ' + paidList.map(function (item) {
          return item.year + ' год (отметка ' + fmtDate(item.markedAt) + ')';
        }).join('; ');
        if (freshUntil) {
          paidTitle += freshNow
            ? ' · зелёная подсветка строки до ' + fmtDate(freshUntil.toISOString())
            : ' · зелёная подсветка уже завершена';
        }
        return el('td', { class: col.cls + (freshNow ? ' is-paid-fresh-cell' : ''), title: paidTitle },
          el('span', { class: 'ntv-paid-until' + (freshNow ? ' is-fresh' : '') }, String(paidYear)));
      }
      case 'plan': {
        var planValue = recEffectivePlan(rec);
        if (planValue === null || planValue === undefined || !Number.isFinite(Number(planValue))) return el('td', { class: col.cls }, '—');
        return el('td', { class: col.cls, title: 'План на год (расчёт)' }, fmtPlan(planValue));
      }
      case 'toPay': {
        var pay = planToPay(rec);
        if (pay === null) return el('td', { class: col.cls }, '—');
        return el('td', { class: col.cls + (pay === 0 ? ' is-zero' : '') }, fmtMoney(pay));
      }
      case 'toPayRound': {
        var payRounded = roundUpToHundred(planToPay(rec));
        if (payRounded === null) return el('td', { class: col.cls }, '—');
        return el('td', { class: col.cls + (payRounded === 0 ? ' is-zero' : ''), title: 'К оплате, округлено вверх до сотни, без копеек' }, money0Fmt.format(payRounded));
      }
      case 'checked': {
        var time = rec.lastCheckedAt ? fmtDate(rec.lastCheckedAt) : 'Не проверялось';
        var fullChecked = time + (rec.lastError ? ' · Ошибка: ' + rec.lastError : '');
        var errNode = rec.lastError ? el('span', { class: 'ntv-error-line', text: 'Ошибка: ' + rec.lastError }) : null;
        return el('td', { class: col.cls, title: fullChecked }, el('div', { class: 'ntv-clamp-2' }, el('span', { class: 'ntv-checked-time', text: time }), errNode));
      }
      case 'actions': {
        var checkBtn = el('button', {
          class: 'ntv-icon-btn ntv-row-check-btn', type: 'button',
          title: 'Проверить только этот договор',
          'aria-label': 'Проверить договор ' + (rec.label || rec.query)
        }, '▶');
        checkBtn.addEventListener('click', function () { requestSingleRecord(obj, rec, checkBtn); });
        var editBtn = el('button', { class: 'ntv-icon-btn', type: 'button', title: 'Редактировать договор', 'aria-label': 'Редактировать договор' }, '✎');
        editBtn.addEventListener('click', function () { openRecordDialog(obj, rec); });
        var moveBtn = el('button', { class: 'ntv-icon-btn', type: 'button', title: 'Переместить в другой объект', 'aria-label': 'Переместить в другой объект' }, '⇄');
        moveBtn.addEventListener('click', function () { openMoveDialog(obj, rec); });
        var delBtn = el('button', { class: 'ntv-icon-btn is-danger', type: 'button', title: 'Удалить договор', 'aria-label': 'Удалить договор' }, '✕');
        delBtn.addEventListener('click', function () { deleteRecord(obj, rec); });
        return el('td', { class: col.cls }, checkBtn, editBtn, moveBtn, delBtn);
      }
      default:
        return el('td', {}, '');
    }
  }

  function syncStickyHeaderOffset() {
    if (!els.registerHead) return;
    var groupRow = els.registerHead.querySelector('tr.ntv-group-row');
    if (!groupRow) return;
    var height = groupRow.getBoundingClientRect().height;
    if (height > 0) els.registerHead.style.setProperty('--ntv-group-row-h', (Math.round(height * 100) / 100) + 'px');
    var pageHeader = document.querySelector('.ntv-app .ntv-hdr');
    if (pageHeader) {
      var pageHeaderHeight = pageHeader.getBoundingClientRect().height;
      if (pageHeaderHeight > 0) {
        els.registerHead.style.setProperty('--ntv-page-hdr-h', (Math.round(pageHeaderHeight * 100) / 100) + 'px');
      }
    }
  }

  function renderTable() {
    var showObject = state.selectedId === '__all__';
    var rows = getRows();
    var cols = buildColumns(showObject);
    var hasRows = rows.length > 0;

    els.registerTable.hidden = !hasRows;
    els.emptyState.hidden = hasRows;
    if (!hasRows) {
      updateBulkBar();
      setEmptyState();
      return;
    }
    var visibleIds = rows.map(function (r) { return r.rec.id; });
    var visibleSet = new Set(visibleIds);
    Array.from(state.selectedRecords).forEach(function (id) {
      if (!visibleSet.has(id)) state.selectedRecords.delete(id);
    });
    updateBulkBar();

    var REGISTER_COL_WIDTHS = {
      drag: '26px', sel: '20px', object: '86px', idx: '20px', label: '86px',
      card: '66px', contract: '64px', lastname: '60px', status: '54px',
      pkgMain: '70px', pkgExtra: '122px', pkgArchive: '74px',
      smsInfo: '28px', paidUntil: '54px', balance: '66px', plan: '66px',
      toPay: '66px', toPayRound: '74px', checked: '64px', actions: '80px'
    };
    var colGroup = els.registerTable.querySelector('colgroup');
    if (!colGroup) {
      colGroup = el('colgroup');
      els.registerTable.insertBefore(colGroup, els.registerTable.firstChild);
    }
    colGroup.replaceChildren.apply(colGroup, cols.map(function (col) {
      var colEl = el('col');
      if (REGISTER_COL_WIDTHS[col.key]) colEl.style.width = REGISTER_COL_WIDTHS[col.key];
      return colEl;
    }));

  function headerClass(col) {
    var cls = [];
    if (col.cls.indexOf('ntv-num') !== -1) cls.push('ntv-num');
    if (col.key === 'actions') cls.push('ntv-cell-actions');
    if (col.key === 'sel') cls.push('ntv-cell-check');
    if (col.key === 'drag') cls.push('ntv-cell-drag');
    if (col.key === 'label') cls.push('ntv-header-label');
    if (col.key === 'toPayRound') cls.push('ntv-header-wrap');
    if (col.key === 'toPay') cls.push('ntv-header-topay');
    if (col.groupStart) cls.push('ntv-group-start');
      return cls.join(' ');
    }
    var groupRow = el('tr', { class: 'ntv-group-row' });
    var columnHeaders = [];
    var ci = 0;
    while (ci < cols.length) {
      var col = cols[ci];
      if (!col.group) {
        if (col.key === 'sel') {
          var selectAll = el('input', {
            type: 'checkbox',
            class: 'ntv-row-check',
            id: 'selectAllRows',
            'aria-label': 'Выбрать все видимые договоры'
          });
          var selectedVisible = visibleIds.filter(function (id) { return state.selectedRecords.has(id); });
          selectAll.checked = visibleIds.length > 0 && selectedVisible.length === visibleIds.length;
          selectAll.indeterminate = selectedVisible.length > 0 && selectedVisible.length < visibleIds.length;
          selectAll.addEventListener('change', function () {
            if (selectAll.checked) visibleIds.forEach(function (id) { state.selectedRecords.add(id); });
            else visibleIds.forEach(function (id) { state.selectedRecords.delete(id); });
            renderTable();
            updateBulkBar();
          });
          groupRow.appendChild(el('th', { rowspan: String(col.rowSpan || 2), class: headerClass(col) }, selectAll));
        } else {
          groupRow.appendChild(el('th', { rowspan: String(col.rowSpan || 2), class: headerClass(col) }, col.label));
        }
        ci += 1;
        continue;
      }
      var start = ci;
      var span = 0;
      while (ci < cols.length && cols[ci].group === col.group) { span += 1; ci += 1; }
      groupRow.appendChild(el('th', {
        colspan: String(span),
        class: 'ntv-group-th' + (col.groupStart ? ' ntv-group-start' : '')
      }, col.groupLabel));
      for (var k = start; k < start + span; k++) {
        columnHeaders.push(el('th', { class: headerClass(cols[k]) }, cols[k].label));
      }
    }
    els.registerHead.replaceChildren(groupRow, el('tr', { class: 'ntv-cols-row' }, columnHeaders));
    syncStickyHeaderOffset();

    var bodyRows = rows.map(function (row, index) {
      var evs = row.rec.events || [];
      var rowCls = '';
      if (row.rec.lastError || evs.some(function (e) { return e.severity === 'danger'; })) rowCls = 'ntv-row-danger';
      else if (evs.some(function (e) { return e.severity === 'warning'; })) rowCls = 'ntv-row-warning';
      if (row.rec.ignored !== true && isPaidFresh(row.rec)) rowCls = (rowCls ? rowCls + ' ' : '') + 'is-paid-fresh';
      if (row.rec.ignored === true) rowCls = (rowCls ? rowCls + ' ' : '') + 'is-ignored';
      if (state.selectedRecords.has(row.rec.id)) rowCls = (rowCls ? rowCls + ' ' : '') + 'is-selected';
      return el('tr', {
        class: rowCls,
        'data-record-id': row.rec.id,
        'data-object-id': row.obj.id
      }, cols.map(function (col) {
        var cell = renderCell(col, row, index);
        if (col.groupStart) cell.classList.add('ntv-group-start');
        return cell;
      }));
    });
    els.registerBody.replaceChildren.apply(els.registerBody, bodyRows);

    var sumPlan = 0, planKnown = 0;
    var sumToPay = 0, toPayKnown = 0, sumToPayRound = 0, toPayRoundKnown = 0;
    rows.forEach(function (row) {
      if (row.rec.ignored === true) return;
      var planValue = recEffectivePlan(row.rec);
      if (planValue !== null && planValue !== undefined && Number.isFinite(Number(planValue))) { sumPlan += Number(planValue); planKnown += 1; }
      var pay = planToPay(row.rec);
      if (pay !== null) {
        sumToPay += pay; toPayKnown += 1;
        var payRound = roundUpToHundred(pay);
        if (payRound !== null) { sumToPayRound += payRound; toPayRoundKnown += 1; }
      }
    });
    var ignoredCount = rows.filter(function (r) { return r.rec.ignored === true; }).length;
    var countLabel = 'Договоров: ' + rows.length + (ignoredCount ? ' · OFF: ' + ignoredCount : '');
    var footCells = cols.map(function (col) {
      var content = '';
      switch (col.key) {
        case 'object': content = 'ИТОГО'; break;
        case 'label': content = showObject ? countLabel : 'ИТОГО'; break;
        case 'card': content = showObject ? '' : countLabel; break;
        case 'balance': content = ''; break;
        case 'plan': content = planKnown ? fmtMoney(sumPlan) : '—'; break;
        case 'toPay': content = toPayKnown ? el('span', { class: 'ntv-to-pay' + (sumToPay === 0 ? ' is-zero' : '') }, fmtMoney(sumToPay)) : '—'; break;
        case 'toPayRound': content = toPayRoundKnown ? el('span', { class: 'ntv-to-pay' + (sumToPayRound === 0 ? ' is-zero' : '') }, money0Fmt.format(sumToPayRound)) : '—'; break;
        default: content = '';
      }
      return el('td', { class: col.cls + (col.groupStart ? ' ntv-group-start' : '') }, content);
    });
    els.registerFoot.replaceChildren(el('tr', {}, footCells));
  }

  function setEmptyState() {
    var hasObjects = state.overview && state.overview.objects.length > 0;
    if (!hasObjects) {
      els.emptyTitle.textContent = 'Нет объектов';
      els.emptyText.textContent = 'Создайте объект и добавьте договоры.';
      els.emptyAction.textContent = '＋ Создать объект';
      state.emptyAction = 'newObject';
      return;
    }
    var selectedHasRecords = getSelectedObjects().some(function (o) { return o.records.length > 0; });
    if (selectedHasRecords && getRows().length === 0) {
      els.emptyTitle.textContent = 'Ничего не найдено';
      els.emptyText.textContent = 'Измените поиск или сбросьте фильтр.';
      els.emptyAction.textContent = 'Сбросить фильтр';
      state.emptyAction = 'resetFilters';
      return;
    }
    var sel = getSelectedObject();
    if (sel) {
      els.emptyTitle.textContent = 'Нет договоров';
      els.emptyText.textContent = 'Добавьте номер договора или карты и фамилию.';
      els.emptyAction.textContent = '＋ Добавить договор';
      state.emptyAction = 'addRecord';
      return;
    }
    els.emptyTitle.textContent = 'Нет договоров';
    els.emptyText.textContent = 'Добавьте договор в ведомость объекта.';
    els.emptyAction.textContent = '＋ Добавить договор';
    state.emptyAction = 'addRecord';
  }

  function updateToolbar() {
    var targetObjects = getSelectedObjects();
    var hasRecords = targetObjects.some(function (o) { return o.records.length > 0; });
    var running = state.running;
    var selectedObj = getSelectedObject();
    els.addRecordBtn.disabled = running || state.selectedId === '__all__' || !selectedObj;
    els.addRecordBtn.title = state.selectedId === '__all__'
      ? 'Выберите объект, затем добавьте договор'
      : (selectedObj ? 'Добавить договор в ведомость объекта' : 'Сначала создайте объект');
    var label = els.runSelectedBtn.querySelector('.ntv-btn-label');
    if (label) {
      label.textContent = running
        ? 'Проверка…'
        : (state.selectedId === '__all__' ? 'Запросить все объекты' : 'Запросить объект');
    }
    els.runSelectedBtn.classList.toggle('is-loading', running);
    els.runSelectedBtn.disabled = running || !hasRecords;
    if (els.stopRunBtn) {
      els.stopRunBtn.disabled = !running;
      els.stopRunBtn.classList.toggle('is-running', running);
    }
    els.exportBtn.classList.toggle('is-disabled', !hasRecords);
    els.exportBtn.setAttribute('aria-disabled', hasRecords ? 'false' : 'true');
    els.exportBtn.disabled = !hasRecords;
  }

  function renderAll() {
    if (!state.overview) return;
    renderObjectSelect();
    renderViewHeader();
    renderTable();
    updateToolbar();
    updateBulkBar();
    if (els.schedulerDialog && els.schedulerDialog.open) renderSchedules();
  }

  function applyOverview(data) {
    state.overview = data;
    state.running = Boolean(data.running);
    document.body.classList.toggle('ntv-nonadmin', Boolean(data && data.isAdmin === false));
    if (els.newObjectBtn) els.newObjectBtn.style.display = (data && data.isAdmin === false) ? 'none' : '';
    applyAccentColor(data && data.settings && data.settings.accentColor);
    if (!state.selectedId) {
      state.selectedId = data.objects.length ? data.objects[0].id : '__all__';
    }
    if (state.selectedId !== '__all__' && !data.objects.some(function (o) { return o.id === state.selectedId; })) {
      state.selectedId = data.objects.length ? data.objects[0].id : '__all__';
    }
    renderAll();
  }

  function setRunning(running) {
    state.running = Boolean(running);
    updateToolbar();
    updateBulkBar();
    if (running) {
      els.runSelectedBtn.disabled = true;
    }
  }

  async function deleteObject(obj) {
    var question = 'Удалить объект «' + obj.name + '» вместе с ведомостью (' + obj.records.length + ' договор' + (obj.records.length === 1 ? '' : 'ов') + ')?';
    if (!window.confirm(question)) return;
    try {
      var data = await api('/objects/' + encodeURIComponent(obj.id), { method: 'DELETE' });
      applyOverview(data);
      showToast('Объект удалён.');
    } catch (err) {
      showToast(errorMessage(err), true);
    }
  }

  async function deleteRecord(obj, rec) {
    var question = 'Удалить договор ' + rec.query + ' (' + rec.lastname + ') из ведомости «' + obj.name + '»?';
    if (!window.confirm(question)) return;
    try {
      var data = await api('/objects/' + encodeURIComponent(obj.id) + '/records/' + encodeURIComponent(rec.id), { method: 'DELETE' });
      applyOverview(data);
      showToast('Договор удалён из ведомости.');
    } catch (err) {
      showToast(errorMessage(err), true);
    }
  }

  function openObjectDialog(obj) {
    els.objectId.value = obj ? obj.id : '';
    els.objectDialogTitle.textContent = obj ? 'Редактировать объект' : 'Новый объект';
    els.objectName.value = obj ? obj.name : '';
    els.objectNote.value = obj ? (obj.note || '') : '';
    openDialog('objectDialog');
    setTimeout(function () { els.objectName.focus(); }, 30);
  }

  var manualPackagesDraft = [];
  var lastAutoPackages = [];
  var lastAutoPackagesAt = '';
  var manualPackageDates = {};
  var paidYearsDraft = [];

  function dateToInputValue(d) {
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
    function p2(n) { return n < 10 ? '0' + n : String(n); }
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }

  function lastInputDatePart(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
  }

  function inputDateToIso(value) {
    var p = lastInputDatePart(value);
    if (!p) return '';
    var dt = new Date(p.y, p.m, p.d, 12, 0, 0, 0);
    if (Number.isNaN(dt.getTime()) || dt.getFullYear() !== p.y || dt.getMonth() !== p.m || dt.getDate() !== p.d) return '';
    return dt.toISOString();
  }

  function addYearsToInputDate(value, years) {
    var p = lastInputDatePart(value);
    if (!p) return '';
    var y = p.y + Number(years || 0);
    var dt = new Date(y, p.m, p.d, 12, 0, 0, 0);
    if (dt.getMonth() !== p.m) dt = new Date(y, p.m + 1, 0, 12, 0, 0, 0);
    return dateToInputValue(dt);
  }

  function todayInputValue() {
    return dateToInputValue(new Date());
  }

  function paidDateShort(iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit' });
  }

  function syncPaidYearInputDefault() {
    var input = byId('recordPaidYearInput');
    if (!input) return;
    var maxYear = 0;
    paidYearsDraft.forEach(function (item) {
      var y = Number(item && item.year);
      if (Number.isInteger(y) && y > maxYear) maxYear = y;
    });
    var next = Math.min(2100, Math.max(2027, maxYear + 1));
    input.value = String(next);
  }

  function renderPaidYears() {
    var box = byId('recordPaidYears');
    if (!box) return;
    box.replaceChildren();
    var list = paidYearsDraft
      .filter(function (item) {
        var y = Number(item && item.year);
        return Number.isInteger(y) && y >= 2027 && y <= 2100;
      })
      .sort(function (a, b) { return Number(a.year) - Number(b.year); });
    if (!list.length) {
      box.appendChild(el('div', { class: 'ntv-paid-empty', text: 'Годы оплаты не добавлены. Начните с 2027: введите год и нажмите «Добавить год».' }));
      return;
    }
    list.forEach(function (item) {
      var year = Number(item.year);
      var fresh = false;
      var marked = new Date(item.markedAt);
      if (!Number.isNaN(marked.getTime())) fresh = addCalendarMonths(marked, PAID_FRESH_MONTHS).getTime() > Date.now();
      var checkbox = el('input', { type: 'checkbox', 'data-paid-year': String(year), 'aria-label': 'Оплачено на ' + year + ' год' });
      checkbox.checked = true;
      checkbox.addEventListener('change', function () {
        var idx = paidYearsDraft.findIndex(function (x) { return Number(x.year) === year; });
        if (!checkbox.checked && idx >= 0) {
          paidYearsDraft.splice(idx, 1);
          var msg = byId('recordPaidYearMsg');
          if (msg) msg.textContent = 'Год ' + year + ' удалён из оплаты.';
          renderPaidYears();
          syncPaidYearInputDefault();
        }
      });
      var body = el('span', { class: 'ntv-paid-year-text' });
      body.appendChild(el('b', { text: String(year) }));
      body.appendChild(el('em', { text: 'отм. ' + paidDateShort(item.markedAt) }));
      var label = el('label', {
        class: 'ntv-paid-year-chip is-paid' + (fresh ? ' is-fresh' : ''),
        title: 'Оплачено на ' + year + ' год · отметка ' + fmtDate(item.markedAt) + '. Снимите галочку, чтобы убрать год.'
      }, checkbox, body);
      box.appendChild(label);
    });
  }

  function addPaidYearFromCard() {
    var input = byId('recordPaidYearInput');
    var msg = byId('recordPaidYearMsg');
    if (!input) return;
    var year = Math.floor(Number(input.value));
    if (!Number.isInteger(year) || year < 2027 || year > 2100) {
      if (msg) msg.textContent = 'Укажите год с 2027 по 2100.';
      input.focus();
      return;
    }
    if (paidYearsDraft.some(function (item) { return Number(item.year) === year; })) {
      if (msg) msg.textContent = 'Год ' + year + ' уже добавлен.';
      return;
    }
    var paidDateInput = byId('recordPaidDateInput');
    var paidDateVal = paidDateInput && paidDateInput.value ? paidDateInput.value : todayInputValue();
    var paidIso = inputDateToIso(paidDateVal);
    if (!paidIso) {
      if (msg) msg.textContent = 'Укажите корректную дату фиксации оплаты.';
      if (paidDateInput) paidDateInput.focus();
      return;
    }
    paidYearsDraft.push({ year: year, markedAt: paidIso });
    paidYearsDraft.sort(function (a, b) { return Number(a.year) - Number(b.year); });
    var nextVal = addYearsToInputDate(paidDateVal, 1);
    var nextInput = byId('recordNextPayDate');
    if (nextInput && nextVal) nextInput.value = nextVal;
    var dateRu = String(paidDateVal).split('-').reverse().join('.');
    if (msg) msg.textContent = 'Год ' + year + ' добавлен: оплата зафиксирована ' + dateRu + (nextVal ? ', дата след. оплаты ' + String(nextVal).split('-').reverse().join('.') : '') + '. Не забудьте сохранить карточку.';
    renderPaidYears();
    syncPaidYearInputDefault();
  }

  function renderManualPackages() {
    var box = byId('recordManualPackagesList');
    if (!box) return;
    box.replaceChildren();
    var dir = state.overview && Array.isArray(state.overview.packages) ? state.overview.packages : [];
    var pkgMap = {};
    dir.forEach(function (pkg) {
      var key = String(pkg && pkg.name || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (key) pkgMap[key] = pkg;
    });
    var rows = [];
    var seen = {};
    lastAutoPackages.forEach(function (raw) {
      var name = String(raw || '').replace(/\s+/g, ' ').trim();
      var key = name.toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      rows.push({ name: name, manual: false });
    });
    manualPackagesDraft.forEach(function (raw) {
      var name = String(raw || '').replace(/\s+/g, ' ').trim();
      var key = name.toLowerCase();
      if (!key || seen[key]) return;
      seen[key] = true;
      rows.push({ name: name, manual: true });
    });
    if (!rows.length) {
      box.appendChild(el('div', { class: 'ntv-manual-pkg-empty', text: 'Пакетов пока нет — запросите договор или добавьте пакет из справочника.' }));
    } else {
      var mini = el('div', { class: 'ntv-mini-pkg-table' });
      var head = el('div', { class: 'ntv-mini-pkg-row ntv-mini-pkg-head' },
        el('div', { class: 'ntv-mini-pkg-cell', text: 'Пакет' }),
        el('div', { class: 'ntv-mini-pkg-cell', text: 'Период' }),
        el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-price', text: 'Стоимость' }),
        el('div', { class: 'ntv-mini-pkg-cell', text: 'Источник' }),
        el('div', { class: 'ntv-mini-pkg-cell', text: 'Когда' }),
        el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-act' })
      );
      mini.appendChild(head);
      rows.forEach(function (row) {
        var pkg = pkgMap[row.name.toLowerCase()];
        var period = '—';
        var price = '—';
        if (pkg) {
          var isAnnual = pkg.isAnnual === true;
          period = isAnnual ? 'на год' : 'в месяц';
          var monthly = toNumberOrNull(pkg.priceMonthly);
          var annual = toNumberOrNull(pkg.priceAnnual);
          var basePrice = toNumberOrNull(pkg.price);
          if (annual === null && basePrice !== null) annual = basePrice;
          if (monthly === null && !isAnnual && basePrice !== null) monthly = basePrice;
          if (isAnnual && annual !== null) price = fmtMoney(annual);
          else if (monthly !== null) price = fmtMoney(monthly);
          else if (annual !== null) price = fmtMoney(annual);
        }
        var tr = el('div', { class: 'ntv-mini-pkg-row' });
        tr.appendChild(el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-name', text: row.name, title: row.name }));
        tr.appendChild(el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-period', text: period }));
        tr.appendChild(el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-price', text: price }));
        var srcCell = el('div', { class: 'ntv-mini-pkg-cell' });
        srcCell.appendChild(el('span', { class: 'ntv-mini-pkg-source ' + (row.manual ? 'is-manual' : 'is-auto'), text: row.manual ? 'вручную' : 'авто' }));
        tr.appendChild(srcCell);
        var whenRaw = row.manual ? (manualPackageDates[row.name.toLowerCase()] || '') : lastAutoPackagesAt;
        tr.appendChild(el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-when', text: whenRaw ? fmtDate(whenRaw) : '—', title: whenRaw ? fmtDate(whenRaw) : '' }));
        var actCell = el('div', { class: 'ntv-mini-pkg-cell ntv-mini-pkg-act' });
        if (row.manual) {
          var remove = el('button', { type: 'button', class: 'ntv-mini-pkg-remove', title: 'Убрать пакет из карточки', 'aria-label': 'Убрать пакет ' + row.name, text: '✕' });
          remove.addEventListener('click', function () {
            var idx = manualPackagesDraft.findIndex(function (x) { return String(x).toLowerCase() === row.name.toLowerCase(); });
            if (idx >= 0) manualPackagesDraft.splice(idx, 1);
            delete manualPackageDates[row.name.toLowerCase()];
            renderManualPackages();
            syncFinanceFromPackages();
          });
          actCell.appendChild(remove);
        }
        tr.appendChild(actCell);
        mini.appendChild(tr);
      });
      box.appendChild(mini);
    }
    var select = byId('recordManualPackage');
    if (select) {
      var used = {};
      rows.forEach(function (row) { used[row.name.toLowerCase()] = true; });
      var available = dir.filter(function (pkg) {
        return pkg && String(pkg.name || '').trim() && !used[String(pkg.name).trim().toLowerCase()];
      });
      var previous = select.value;
      select.replaceChildren();
      if (!available.length) {
        select.appendChild(el('option', { value: '' }, dir.length ? 'Все пакеты из справочника уже добавлены' : 'Справочник «Пакеты» пуст'));
        select.disabled = true;
      } else {
        select.appendChild(el('option', { value: '' }, 'Выберите пакет из справочника…'));
        available.forEach(function (pkg) {
          var name = String(pkg.name || '').trim();
          var isAnnual = pkg.isAnnual === true;
          var monthly = toNumberOrNull(pkg.priceMonthly);
          var annual = toNumberOrNull(pkg.priceAnnual);
          var price = toNumberOrNull(pkg.price);
          if (annual === null && price !== null) annual = price;
          if (monthly === null && !isAnnual && price !== null) monthly = price;
          var priceText = '';
          if (isAnnual) {
            if (annual !== null) priceText = ' — ' + fmtMoney(annual) + '/год';
          } else if (monthly !== null) {
            priceText = ' — ' + fmtMoney(monthly) + '/мес' + (annual !== null ? ' (' + fmtMoney(annual) + '/год)' : '');
          } else if (annual !== null) {
            priceText = ' — ' + fmtMoney(annual) + '/год';
          }
          var label = name + priceText;
          select.appendChild(el('option', { value: name }, label));
        });
        select.disabled = false;
        if (previous && available.some(function (pkg) { return String(pkg.name || '').trim() === previous; })) select.value = previous;
      }
      var selectAddBtn = byId('recordManualPackageAdd');
      if (selectAddBtn) selectAddBtn.disabled = !available.length;
    }
    var autoBox = byId('recordAutoPackages');
    if (autoBox) {
      var autoCount = rows.filter(function (row) { return !row.manual; }).length;
      var manualCount = rows.filter(function (row) { return row.manual; }).length;
      autoBox.textContent = rows.length
        ? ('Всего пакетов: ' + rows.length + ' · автоматически: ' + autoCount + ' · вручную: ' + manualCount)
        : 'Автоматически пакеты пока не определены — добавьте из справочника.';
    }
  }

  function addManualPackage() {
    var select = byId('recordManualPackage');
    if (!select || select.disabled) return;
    var name = String(select.value || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!name) { select.focus(); return; }
    var key = name.toLowerCase();
    var exists = manualPackagesDraft.some(function (x) { return String(x).toLowerCase() === key; })
      || lastAutoPackages.some(function (x) { return String(x).toLowerCase() === key; });
    if (!exists) manualPackagesDraft.push(name);
    if (!exists) manualPackageDates[key] = new Date().toISOString();
    select.value = '';
    renderManualPackages();
    syncFinanceFromPackages();
    select.focus();
  }

  function syncFinanceFromPackages() {
    var breakdown = recPackageBreakdown({
      result: { packages: lastAutoPackages },
      manualPackages: manualPackagesDraft
    });
    if (!breakdown) return;
    els.recordTv.value = fmtPlan(breakdown.baseAnnual);
    els.recordExtraMonthly.value = fmtPlan(breakdown.extraMonthly);
    els.recordArchiveMonthly.value = fmtPlan(breakdown.archiveMonthly);
    els.recordForm.dataset.financeAuto = '1';
    updateRecordPlanTotal();
  }

  function openRecordDialog(obj, rec, focusField) {
    els.recordObjectId.value = obj.id;
    els.recordId.value = rec ? rec.id : '';
    els.recordDialogTitle.textContent = rec ? 'Редактировать договор' : 'Добавить договор';
    setButtonIdleText(els.recordSaveBtn, rec ? 'Сохранить' : 'Добавить договор');
    els.recordQuery.value = rec ? rec.query : '';
    els.recordLastname.value = rec ? rec.lastname : '';
    els.recordEmail.value = rec ? (rec.email || '') : '';
    els.recordLabel.value = rec ? (rec.label || '') : '';
    var cardText = rec
      ? (rec.cardNumber || (rec.result && rec.result.card) || (isCardLikeQuery(rec.query) ? rec.query : ''))
      : '';
    els.recordCard.value = cardText || '';
    var currentBalanceRaw = rec && rec.result && rec.result.balance && Number.isFinite(Number(rec.result.balance.amount))
      ? Number(rec.result.balance.amount) : null;
    var currentBalance = currentBalanceRaw === null ? '' : String(currentBalanceRaw);
    els.recordForm.dataset.currentBalance = currentBalance;
    var hasManualFinance = rec && (
      (rec.tvAnnual !== null && rec.tvAnnual !== undefined)
      || (rec.extraMonthly !== null && rec.extraMonthly !== undefined)
      || (rec.archiveMonthly !== null && rec.archiveMonthly !== undefined)
    );
    var autoFinance = rec && !hasManualFinance ? recPackageBreakdown(rec) : null;
    if (autoFinance) {
      els.recordTv.value = fmtPlan(autoFinance.baseAnnual);
      els.recordExtraMonthly.value = fmtPlan(autoFinance.extraMonthly);
      els.recordArchiveMonthly.value = fmtPlan(autoFinance.archiveMonthly);
      els.recordForm.dataset.financeAuto = '1';
    } else {
      var tvPlan = rec ? (rec.tvAnnual !== null && rec.tvAnnual !== undefined ? rec.tvAnnual : rec.planAnnual) : null;
      els.recordTv.value = fmtPlan(tvPlan);
      els.recordExtraMonthly.value = rec ? fmtPlan(rec.extraMonthly) : '';
      els.recordArchiveMonthly.value = rec ? fmtPlan(rec.archiveMonthly) : '';
      els.recordForm.dataset.financeAuto = '0';
    }
    els.recordBalanceBefore.value = rec ? fmtPlan(rec.balanceBefore) : '';
    if (rec && (rec.balanceBefore === null || rec.balanceBefore === undefined) && currentBalanceRaw !== null) {
      els.recordBalanceBefore.value = fmtPlan(currentBalanceRaw);
      els.recordForm.dataset.balanceAuto = '1';
    } else {
      els.recordForm.dataset.balanceAuto = '0';
    }
    els.recordNote.value = rec ? (rec.note || '') : '';
    els.recordIgnored.checked = rec ? rec.ignored === true : false;
    paidYearsDraft = paidYearsOf(rec).map(function (item) { return { year: item.year, markedAt: item.markedAt }; });
    var paidDateInput = byId('recordPaidDateInput');
    if (paidDateInput) paidDateInput.value = todayInputValue();
    var nextPayInput = byId('recordNextPayDate');
    if (nextPayInput) {
      var storedNext = rec && rec.nextPayDate ? String(rec.nextPayDate) : '';
      if (!storedNext && paidYearsDraft.length) {
        var sortedPaid = paidYearsDraft.slice().sort(function (a, b) {
          return new Date(b.markedAt).getTime() - new Date(a.markedAt).getTime();
        });
        var latestPaidDate = sortedPaid[0] && sortedPaid[0].markedAt ? dateToInputValue(new Date(sortedPaid[0].markedAt)) : '';
        storedNext = latestPaidDate ? addYearsToInputDate(latestPaidDate, 1) : '';
      }
      nextPayInput.value = storedNext;
    }
    renderPaidYears();
    syncPaidYearInputDefault();
    var paidYearMsg = byId('recordPaidYearMsg');
    if (paidYearMsg) paidYearMsg.textContent = '';
    lastAutoPackages = rec && rec.result && Array.isArray(rec.result.packages) ? rec.result.packages.slice() : [];
    manualPackagesDraft = rec && Array.isArray(rec.manualPackages) ? rec.manualPackages.slice() : [];
    lastAutoPackagesAt = rec && rec.result && rec.result.fetchedAt
      ? rec.result.fetchedAt
      : (rec && rec.lastCheckedAt ? rec.lastCheckedAt : '');
    manualPackageDates = {};
    if (rec && manualPackagesDraft.length) {
      var loadedAt = rec.updatedAt || rec.createdAt || '';
      manualPackagesDraft.forEach(function (name) {
        manualPackageDates[String(name || '').toLowerCase()] = loadedAt;
      });
    }
    var manualPkgInput = byId('recordManualPackage');
    if (manualPkgInput) manualPkgInput.value = '';
    renderManualPackages();
    if (manualPackagesDraft.length) syncFinanceFromPackages();
    populateSubscriberSelect(rec);
    updateRecordPlanTotal();
    openDialog('recordDialog');
    setTimeout(function () {
      var target = els.recordQuery;
      if (focusField === 'note') target = els.recordNote;
      target.focus();
    }, 30);
  }

  function populateSubscriberSelect(rec) {
    var subs = state.overview && Array.isArray(state.overview.subscribers) ? state.overview.subscribers : [];
    els.recordSubscriber.replaceChildren();
    els.recordSubscriber.appendChild(el('option', { value: '' }, '— выберите абонента —'));
    subs.forEach(function (sub) {
      els.recordSubscriber.appendChild(el('option', { value: sub.id }, sub.name));
    });
    var lastname = rec && rec.lastname ? String(rec.lastname).trim().toLowerCase() : '';
    var match = subs.find(function (sub) {
      return String(sub.name || '').trim().toLowerCase() === lastname;
    });
    els.recordSubscriber.value = match ? match.id : '';
  }

  function openMoveDialog(obj, rec) {
    var r = rec.result || {};
    els.moveSourceObjectId.value = obj.id;
    els.moveRecordId.value = rec.id;
    els.moveSummary.replaceChildren(
      el('strong', { text: rec.label || ('Договор ' + rec.query) }),
      el('span', { text: [rec.lastname, r.card || (String(rec.query).length === 12 ? rec.query : ''), r.contract || (String(rec.query).length === 10 ? rec.query : '')].filter(Boolean).join(' · ') })
    );
    var targets = state.overview.objects.filter(function (o) { return o.id !== obj.id; });
    els.moveTarget.replaceChildren();
    if (!targets.length) {
      els.moveTarget.appendChild(el('option', { value: '' }, 'Других объектов пока нет'));
      els.moveSaveBtn.disabled = true;
    } else {
      targets.forEach(function (o) { els.moveTarget.appendChild(el('option', { value: o.id }, o.name)); });
      els.moveTarget.value = targets[0].id;
      els.moveSaveBtn.disabled = false;
    }
    openDialog('moveDialog');
  }

  var SCHED_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
  var SCHED_DAY_LABELS = { 0: 'Вс', 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб' };

  function formatScheduleDays(days) {
    var unique = (days || []).filter(function (d, i, a) { return a.indexOf(d) === i; })
      .sort(function (a, b) { return SCHED_DAY_ORDER.indexOf(a) - SCHED_DAY_ORDER.indexOf(b); });
    if (unique.length === 7) return 'Ежедневно';
    if (unique.length === 5 && [1, 2, 3, 4, 5].every(function (d) { return unique.indexOf(d) !== -1; })) return 'Пн–Пт';
    return unique.map(function (d) { return SCHED_DAY_LABELS[d] || String(d); }).join(', ');
  }

  function getSchedDays() {
    return qsa('#schedDays input[data-day]:checked').map(function (cb) { return Number(cb.getAttribute('data-day')); });
  }

  function setSchedDays(days) {
    qsa('#schedDays input[data-day]').forEach(function (cb) {
      cb.checked = (days || []).indexOf(Number(cb.getAttribute('data-day'))) !== -1;
    });
  }

  function setSchedSaveLabel(text) {
    var label = els.schedSaveBtn.querySelector('.ntv-btn-label');
    if (label) label.textContent = text;
    els.schedSaveBtn.dataset.idleText = text;
  }

  function resetSchedForm() {
    els.schedEditId.value = '';
    els.schedFormTitle.textContent = 'Новое задание';
    els.schedName.value = '';
    els.schedTime.value = '09:00';
    els.schedObject.value = '';
    setSchedDays([1, 2, 3, 4, 5]);
    els.schedTelegram.checked = true;
    els.schedJobEnabled.checked = true;
    els.schedCancelBtn.hidden = true;
    els.schedMsg.textContent = '';
    setSchedSaveLabel('Добавить задание');
  }

  function fillSchedObjectSelect() {
    var current = els.schedObject.value;
    els.schedObject.replaceChildren(el('option', { value: '' }, 'Все объекты'));
    (state.overview.objects || []).forEach(function (o) {
      els.schedObject.appendChild(el('option', { value: o.id }, o.name));
    });
    if (current && (state.overview.objects || []).some(function (o) { return o.id === current; })) els.schedObject.value = current;
    else els.schedObject.value = '';
  }

  function renderSchedules() {
    fillSchedObjectSelect();
    var tz = (state.overview.settings && state.overview.settings.timezone) || 'Europe/Moscow';
    els.schedTzLabel.textContent = 'Часовой пояс: ' + tz + ' (изменить можно в «Настройках»).';
    var list = state.overview.schedules || [];
    els.schedBody.replaceChildren();
    if (!list.length) {
      els.schedBody.appendChild(el('tr', {}, el('td', { colspan: '8', class: 'ntv-history-empty', text: 'Заданий нет — создайте ниже.' })));
      return;
    }
    list.forEach(function (job) {
      var obj = (state.overview.objects || []).find(function (o) { return o.id === job.objectId; });
      var lastCell = el('td', {}, el('span', { text: job.lastRunAt ? fmtDate(job.lastRunAt) : '—' }));
      if (job.lastRunStatus) {
        var stClass = job.lastRunStatus === 'ok' ? 'is-ok' : (job.lastRunStatus === 'partial' ? 'is-partial' : 'is-error');
        var stText = job.lastRunStatus === 'ok' ? 'OK' : (job.lastRunStatus === 'partial' ? 'частично' : ((job.lastRunSummary && job.lastRunSummary.message) || 'Ошибка'));
        lastCell.appendChild(el('span', { class: 'ntv-sched-row-status ' + stClass, text: stText, title: stText }));
      }
      var editBtn = el('button', { class: 'ntv-icon-btn', type: 'button', title: 'Редактировать задание', 'aria-label': 'Редактировать задание' }, '✎');
      editBtn.addEventListener('click', function () { editSchedule(job); });
      var runBtn = el('button', { class: 'ntv-icon-btn', type: 'button', title: 'Запустить сейчас', 'aria-label': 'Запустить сейчас' }, '▶');
      runBtn.addEventListener('click', function () { runScheduleJob(job); });
      var delBtn = el('button', { class: 'ntv-icon-btn is-danger', type: 'button', title: 'Удалить задание', 'aria-label': 'Удалить задание' }, '✕');
      delBtn.addEventListener('click', function () { deleteScheduleJob(job); });
      els.schedBody.appendChild(el('tr', {},
        el('td', {}, el('b', { text: job.name })),
        el('td', { text: job.time }),
        el('td', { text: formatScheduleDays(job.days) }),
        el('td', { text: obj ? obj.name : 'Все объекты' }),
        el('td', { class: 'ntv-center', text: job.telegram ? '✓' : '—' }),
        el('td', { class: 'ntv-center', text: job.enabled ? '✓' : '—' }),
        lastCell,
        el('td', { class: 'ntv-cell-actions' }, editBtn, runBtn, delBtn)
      ));
    });
  }

  function openScheduler() {
    resetSchedForm();
    renderSchedules();
    openDialog('schedulerDialog');
  }

  function editSchedule(job) {
    els.schedEditId.value = job.id;
    els.schedFormTitle.textContent = 'Изменить задание';
    els.schedName.value = job.name;
    els.schedTime.value = job.time || '09:00';
    fillSchedObjectSelect();
    els.schedObject.value = job.objectId || '';
    setSchedDays(job.days || [1, 2, 3, 4, 5]);
    els.schedTelegram.checked = job.telegram !== false;
    els.schedJobEnabled.checked = Boolean(job.enabled);
    els.schedCancelBtn.hidden = false;
    els.schedMsg.textContent = '';
    setSchedSaveLabel('Сохранить задание');
  }

  async function runScheduleJob(job) {
    if (!window.confirm('Запустить задание «' + job.name + '» сейчас?')) return;
    if (state.running) {
      showToast('Проверка уже выполняется.', true);
      return;
    }
    setRunning(true);
    try {
      var data = await api('/schedules/' + encodeURIComponent(job.id) + '/run', { method: 'POST', body: {} });
      applyOverview(data.overview);
      if (els.schedulerDialog.open) renderSchedules();
      var r = data.run;
      if (r.cancelled) {
        showToast('Проверка остановлена: проверено ' + r.total + ', успешно ' + r.ok);
      } else {
        var msg = 'Задание выполнено: ' + r.ok + ' из ' + r.total + ' успешно';
        if (r.errors) msg += ', ошибок: ' + r.errors;
        if (r.newEventCount) msg += ', новых событий: ' + r.newEventCount;
        showToast(msg, r.errors > 0 && r.ok === 0);
      }
    } catch (err) {
      var m = errorMessage(err);
      els.schedMsg.textContent = m;
      showToast(m, true);
    } finally {
      setRunning(false);
      if (els.schedulerDialog.open) renderSchedules();
    }
  }

  async function deleteScheduleJob(job) {
    if (!window.confirm('Удалить задание «' + job.name + '»?')) return;
    try {
      var data = await api('/schedules/' + encodeURIComponent(job.id), { method: 'DELETE' });
      if (els.schedEditId.value === job.id) resetSchedForm();
      applyOverview(data);
      if (els.schedulerDialog.open) renderSchedules();
      showToast('Задание удалено.');
    } catch (err) {
      showToast(errorMessage(err), true);
    }
  }

  function openSettings() {
    var s = state.overview.settings;
    els.schedTimezone.value = s.timezone || 'Europe/Moscow';
    els.warnDays.value = String(s.expiryWarningDays);
    els.checkDelaySec.value = String(s.checkDelaySec === null || s.checkDelaySec === undefined ? 10 : s.checkDelaySec);
    if (els.accentColor) els.accentColor.value = s.accentColor || '#d92d4b';
    els.tgEnabled.checked = Boolean(s.telegram.enabled);
    els.tgTestResult.textContent = '';
    els.settingsMsg.textContent = '';
    els.tgState.textContent = state.overview.telegramConfigured
      ? 'Telegram-бот настроен. Получатели задаются в разделе «Telegram».'
      : 'Telegram-бот пока не настроен. Укажите токен и получателей в разделе «Telegram» — без этого события в Telegram не уйдут.';
    openDialog('settingsDialog');
  }

  async function requestRun(objectId) {
    if (state.running) return;
    if (state.pendingPlan) {
      try { await state.pendingPlan; } catch (e) { /* сохранение плана уже показало ошибку */ }
    }
    if (state.running) return;
    setNotice('');
    setRunning(true);
    try {
      var data = await api('/request', { method: 'POST', body: { objectId: objectId || null } });
      applyOverview(data.overview);
      var r = data.run;
      if (r.cancelled) {
        var cancelMsg = 'Проверка остановлена: проверено ' + r.total + ', успешно ' + r.ok;
        if (r.errors) cancelMsg += ', ошибок: ' + r.errors;
        showToast(cancelMsg);
      } else {
        var msg = 'Проверка завершена: ' + r.ok + ' из ' + r.total + ' успешно';
        if (r.errors) msg += ', ошибок: ' + r.errors;
        if (r.newEventCount) msg += ', новых событий: ' + r.newEventCount;
        if (r.notified) msg += ', Telegram: отправлено';
        showToast(msg, r.errors > 0 && r.ok === 0);
      }
      if (r.errors && r.errors === r.total) {
        setNotice('Не удалось получить данные НТВ-ПЛЮС. Проверьте доступ сервера в интернет и повторите позже.');
      }
    } catch (err) {
      setRunning(false);
      setNotice(errorMessage(err));
      showToast(errorMessage(err), true);
    }
  }

  async function stopCurrentRun() {
    if (!state.running || !els.stopRunBtn || els.stopRunBtn.disabled) return;
    var label = els.stopRunBtn.querySelector('.ntv-btn-label');
    var oldText = label ? label.textContent : '';
    els.stopRunBtn.disabled = true;
    if (label) label.textContent = 'Останавливаем…';
    try {
      var data = await api('/request/stop', { method: 'POST', body: {} });
      showToast(data.stopped ? 'Остановка проверки…' : 'Проверка уже завершена.');
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      if (label) label.textContent = oldText;
      if (els.stopRunBtn) els.stopRunBtn.disabled = !state.running;
    }
  }

  async function savePlan(input) {
    if (!state.overview) return;
    var objId = input.getAttribute('data-object-id');
    var recId = input.getAttribute('data-record-id');
    var obj = state.overview.objects.find(function (o) { return o.id === objId; });
    var rec = obj && obj.records.find(function (r) { return r.id === recId; });
    if (!obj || !rec) return;
    var raw = input.value.trim();
    if (raw !== '' && !/^\d+(?:[.,]\d{1,2})?$/.test(raw.replace(/\s+/g, ''))) {
      showToast('План на год должен быть неотрицательным числом (например, 3117 или 3117,50).', true);
      renderAll();
      return;
    }
    var promise = (async function () {
      try {
        var data = await api('/objects/' + encodeURIComponent(objId) + '/records/' + encodeURIComponent(recId), {
          method: 'PATCH',
          body: {
            query: rec.query,
            lastname: rec.lastname,
            label: rec.label,
            note: rec.note,
            planAnnual: raw === '' ? null : raw.replace(/\s+/g, '').replace(',', '.')
          }
        });
        applyOverview(data);
        showToast('План на год сохранён.');
      } catch (err) {
        showToast(errorMessage(err), true);
        try { applyOverview(await api('/overview')); } catch (e) { /* ignore */ }
      } finally {
        if (state.pendingPlan === promise) state.pendingPlan = null;
      }
    })();
    state.pendingPlan = promise;
    await promise;
  }

  async function requestSingleRecord(obj, rec, btn) {
    if (state.running) {
      showToast('Проверка уже выполняется. Дождитесь завершения.', true);
      return;
    }
    if (rec.ignored === true) {
      showToast('Договор помечен «Не учитываем (OFF)» — проверка пропущена.', true);
      return;
    }
    if (!String(rec.lastname || '').trim()) {
      showToast('Укажите абонента (ФИО) перед проверкой договора.', true);
      return;
    }
    var idleText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '…';
      btn.classList.add('is-loading');
    }
    setNotice('');
    setRunning(true);
    try {
      var data = await api('/request', { method: 'POST', body: { recordIds: [rec.id] } });
      applyOverview(data.overview);
      var r = data.run || {};
      if (r.cancelled) {
        showToast('Проверка остановлена.');
      } else if (!r.total) {
        showToast('Проверка не выполнена: договор скрыт или не заполнена фамилия.', true);
      } else {
        var msg = 'Проверка договора «' + (rec.label || rec.query) + '»: ' + (r.ok ? 'успешно' : 'ошибка');
        if (r.newEventCount) msg += ', новых событий: ' + r.newEventCount;
        showToast(msg, !r.ok && r.ok === 0);
      }
    } catch (err) {
      setRunning(false);
      setNotice(errorMessage(err));
      showToast(errorMessage(err), true);
      if (btn) {
        btn.disabled = false;
        btn.textContent = idleText;
        btn.classList.remove('is-loading');
      }
    } finally {
      setRunning(false);
    }
  }

  async function requestSelectedRecords() {
    var ids = selectedRecordIds();
    if (!ids.length || state.running) return;
    setNotice('');
    setRunning(true);
    try {
      var data = await api('/request', { method: 'POST', body: { recordIds: ids } });
      applyOverview(data.overview);
      var r = data.run;
      if (r.cancelled) {
        showToast('Проверка остановлена: проверено ' + r.total + ', успешно ' + r.ok);
      } else {
        var msg = 'Проверка выбранных: ' + r.ok + ' из ' + r.total + ' успешно';
        if (r.errors) msg += ', ошибок: ' + r.errors;
        if (r.newEventCount) msg += ', новых событий: ' + r.newEventCount;
        showToast(msg, r.errors > 0 && r.ok === 0);
      }
    } catch (err) {
      setRunning(false);
      setNotice(errorMessage(err));
      showToast(errorMessage(err), true);
    } finally {
      setRunning(false);
    }
  }

  function openBulkMoveDialog() {
    var ids = selectedRecordIds();
    if (!ids.length) return;
    var picked = [];
    state.overview.objects.forEach(function (obj) {
      obj.records.forEach(function (rec) {
        if (state.selectedRecords.has(rec.id)) picked.push({ obj: obj, rec: rec });
      });
    });
    els.bulkMoveSummary.replaceChildren(
      el('strong', { text: 'Выбрано договоров: ' + picked.length }),
      el('span', { text: picked.slice(0, 5).map(function (x) { return x.rec.label || x.rec.lastname; }).join(', ') + (picked.length > 5 ? ' …' : '') })
    );
    els.bulkMoveTarget.replaceChildren();
    state.overview.objects.forEach(function (obj) {
      els.bulkMoveTarget.appendChild(el('option', { value: obj.id }, obj.name));
    });
    var firstSource = picked[0] && picked[0].obj.id;
    var preferred = state.overview.objects.find(function (o) { return o.id !== firstSource; }) || state.overview.objects[0];
    if (preferred) els.bulkMoveTarget.value = preferred.id;
    els.bulkMoveSaveBtn.disabled = !state.overview.objects.length;
    openDialog('bulkMoveDialog');
  }

  async function deleteSelectedRecords() {
    var ids = selectedRecordIds();
    if (!ids.length || state.running) return;
    if (!window.confirm('Удалить выбранные договоры (' + ids.length + ')?')) return;
    setNotice('');
    setRunning(true);
    try {
      var data = await api('/records/delete', { method: 'POST', body: { recordIds: ids } });
      clearSelection();
      applyOverview(data);
      showToast('Удалено договоров: ' + data.removed);
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      setRunning(false);
    }
  }

  function openColumnsDialog() {
    qsa('input[data-col]', els.columnsForm).forEach(function (cb) {
      cb.checked = !state.hiddenColumns.has(cb.getAttribute('data-col'));
    });
    openDialog('columnsDialog');
  }

  function openExportDialog() {
    var rows = getRows();
    var allCount = allRows().length;
    var showObject = state.selectedId === '__all__';
    var cols = buildColumns(showObject);
    var visibleDataCols = cols.filter(function (c) { return ['sel', 'idx', 'actions'].indexOf(c.key) === -1; });
    var screenRadio = qs('input[name="exportScope"][value="screen"]', els.exportForm);
    var allRadio = qs('input[name="exportScope"][value="all"]', els.exportForm);
    screenRadio.disabled = rows.length === 0;
    allRadio.disabled = allCount === 0;
    if (rows.length === 0) allRadio.checked = true;
    else screenRadio.checked = true;
    els.exportScreenHint.textContent = rows.length
      ? ('Видимые строки: ' + rows.length + ' · колонок: ' + visibleDataCols.length + ' (с учётом поиска, фильтра и скрытых колонок).')
      : 'На экране сейчас нет строк — выберите «Всё» или сбросьте фильтр.';
    var obj = getSelectedObject();
    els.exportAllHint.textContent = showObject
      ? ('Все объекты: ' + state.overview.objects.length + ' об. · ' + allCount + ' договоров · все колонки, без фильтров.')
      : ('Объект «' + (obj ? obj.name : '') + '»: ' + (obj ? obj.records.length : 0) + ' договоров · все колонки, без фильтров.');
    els.exportColumnsHint.textContent = state.hiddenColumns.size
      ? ('Скрыто колонок в таблице: ' + state.hiddenColumns.size + '. В режиме «Что на экране» они не попадут в файл, в режиме «Всё» выгружаются все колонки.')
      : 'В режиме «Что на экране» выгружаются только видимые колонки, в режиме «Всё» — все колонки.';
    openDialog('exportDialog');
  }

  async function submitExport(ev) {
    ev.preventDefault();
    var scopeInput = qs('input[name="exportScope"]:checked', els.exportForm);
    var scope = scopeInput ? scopeInput.value : 'all';
    var params = new URLSearchParams();
    params.set('objectId', state.selectedId || '__all__');
    params.set('scope', scope);
    if (scope === 'screen') {
      params.set('search', state.search || '');
      params.set('filter', state.filter || 'all');
      params.set('serviceFilter', state.serviceFilter || 'on');
      var cols = buildColumns(state.selectedId === '__all__');
      params.set('columns', cols.filter(function (c) { return ['sel', 'idx', 'actions'].indexOf(c.key) === -1; })
        .map(function (c) { return c.key; }).join(','));
    }
    setBusy(els.exportSubmitBtn, true, 'Формируем…');
    try {
      var res = await fetch(API + '/export.xlsx?' + params.toString(), { credentials: 'same-origin' });
      if (!res.ok) {
        var data = await res.json().catch(function () { return {}; });
        throw new Error(data.error || 'Не удалось сформировать XLSX.');
      }
      var blob = await res.blob();
      var cd = res.headers.get('Content-Disposition') || '';
      var m = /filename\*=UTF-8''([^;]+)/i.exec(cd);
      var filename = m ? decodeURIComponent(m[1]) : 'ntvplus.xlsx';
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      closeDialog('exportDialog');
      showToast('XLSX выгружен: ' + filename);
    } catch (err) {
      showToast(err && err.message ? err.message : String(err), true);
    } finally {
      setBusy(els.exportSubmitBtn, false);
    }
  }

  // ── События интерфейса ──────────────────────────────────────────────────
  els.newObjectBtn.addEventListener('click', function () { openObjectDialog(null); });
  els.columnsBtn.addEventListener('click', openColumnsDialog);
  els.columnsForm.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var boxes = qsa('input[data-col]', els.columnsForm);
    var dataVisible = boxes.filter(function (cb) {
      return cb.getAttribute('data-col') !== 'object' && cb.checked;
    }).length;
    if (!dataVisible) {
      showToast('Оставьте хотя бы одну колонку данных.', true);
      return;
    }
    var hidden = new Set();
    boxes.forEach(function (cb) {
      if (!cb.checked) hidden.add(cb.getAttribute('data-col'));
    });
    state.hiddenColumns = hidden;
    saveHiddenColumns();
    closeDialog('columnsDialog');
    renderTable();
    showToast('Настройки колонок сохранены.');
  });
  els.columnsShowAllBtn.addEventListener('click', function () {
    qsa('input[data-col]', els.columnsForm).forEach(function (cb) { cb.checked = true; });
    state.hiddenColumns = new Set();
    saveHiddenColumns();
    closeDialog('columnsDialog');
    renderTable();
    showToast('Показаны все колонки.');
  });
  els.exportBtn.addEventListener('click', function (ev) {
    if (els.exportBtn.disabled || els.exportBtn.classList.contains('is-disabled')) {
      ev.preventDefault();
      return;
    }
    openExportDialog();
  });
  els.exportForm.addEventListener('submit', submitExport);
  var manualAddBtn = byId('recordManualPackageAdd');
  if (manualAddBtn) manualAddBtn.addEventListener('click', addManualPackage);
  var manualPkgInputEl = byId('recordManualPackage');
  if (manualPkgInputEl) manualPkgInputEl.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); addManualPackage(); }
  });
  var paidYearAddBtn = byId('recordPaidYearAdd');
  if (paidYearAddBtn) paidYearAddBtn.addEventListener('click', addPaidYearFromCard);
  var paidYearInput = byId('recordPaidYearInput');
  if (paidYearInput) paidYearInput.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); addPaidYearFromCard(); }
  });
  [els.recordTv, els.recordExtraMonthly, els.recordArchiveMonthly, els.recordBalanceBefore].forEach(function (input) {
    input.addEventListener('input', updateRecordPlanTotal);
  });
  [els.recordTv, els.recordExtraMonthly, els.recordArchiveMonthly].forEach(function (input) {
    input.addEventListener('input', function () { els.recordForm.dataset.financeAuto = '0'; });
  });
  els.recordBalanceBefore.addEventListener('input', function () { els.recordForm.dataset.balanceAuto = '0'; });
  els.recordIgnored.addEventListener('change', updateRecordPlanTotal);
  if (els.recordSubscriber) {
    els.recordSubscriber.addEventListener('change', function () {
      var subs = state.overview && Array.isArray(state.overview.subscribers) ? state.overview.subscribers : [];
      var sub = subs.find(function (s) { return s.id === els.recordSubscriber.value; });
      if (!sub) return;
      els.recordLastname.value = sub.name || '';
    });
  }
  els.recordQuery.addEventListener('input', function () {
    var raw = els.recordQuery.value.replace(/[\s-]+/g, '');
    if (isCardLikeQuery(raw)) {
      els.recordCard.value = raw;
    }
  });
  els.objectSelect.addEventListener('change', function () {
    state.selectedId = els.objectSelect.value || '__all__';
    clearSelection();
    renderAll();
  });
  els.editObjectBtn.addEventListener('click', function () {
    var obj = getSelectedObject();
    if (obj) openObjectDialog(obj);
  });
  els.deleteObjectBtn.addEventListener('click', function () {
    var obj = getSelectedObject();
    if (obj) deleteObject(obj);
  });
  els.bulkClearBtn.addEventListener('click', function () {
    clearSelection();
    renderTable();
    updateBulkBar();
  });
  els.bulkRequestBtn.addEventListener('click', requestSelectedRecords);
  els.bulkMoveBtn.addEventListener('click', openBulkMoveDialog);
  els.bulkDeleteBtn.addEventListener('click', deleteSelectedRecords);
  els.bulkMoveForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var ids = selectedRecordIds();
    var targetId = els.bulkMoveTarget.value;
    if (!ids.length || !targetId) return;
    setBusy(els.bulkMoveSaveBtn, true, 'Перемещаем…');
    try {
      var data = await api('/records/move', { method: 'POST', body: { recordIds: ids, targetObjectId: targetId } });
      clearSelection();
      applyOverview(data);
      closeDialog('bulkMoveDialog');
      var msg = 'Перемещено договоров: ' + data.moved;
      if (data.skipped) msg += ', пропущено (уже есть в объекте): ' + data.skipped;
      showToast(msg);
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      setBusy(els.bulkMoveSaveBtn, false);
    }
  });
  els.addRecordBtn.addEventListener('click', function () {
    var obj = getSelectedObject();
    if (!obj) {
      showToast('Выберите объект, затем нажмите «＋ Договор».', true);
      return;
    }
    openRecordDialog(obj, null);
  });

  els.searchInput.addEventListener('input', function () {
    state.search = String(els.searchInput.value || '').trim().toLowerCase();
    clearSelection();
    renderTable();
    renderViewHeader();
  });

  if (els.filterSelect) {
    els.filterSelect.addEventListener('change', function () {
      state.filter = els.filterSelect.value || 'all';
      clearSelection();
      renderTable();
      renderViewHeader();
    });
  }

  if (els.serviceSelect) {
    els.serviceSelect.addEventListener('change', function () {
      state.serviceFilter = els.serviceSelect.value || 'on';
      clearSelection();
      renderTable();
      renderViewHeader();
      updateToolbar();
      updateBulkBar();
    });
  }

  els.emptyAction.addEventListener('click', function () {
    if (state.emptyAction === 'resetFilters') {
      state.search = '';
      state.filter = 'all';
      state.serviceFilter = 'on';
      els.searchInput.value = '';
      if (els.filterSelect) els.filterSelect.value = 'all';
      if (els.serviceSelect) els.serviceSelect.value = 'on';
      renderAll();
      return;
    }
    if (state.emptyAction === 'newObject') {
      openObjectDialog(null);
      return;
    }
    var obj = getSelectedObject() || (state.overview.objects[0] || null);
    if (obj) openRecordDialog(obj, null);
  });

  els.runSelectedBtn.addEventListener('click', function () {
    requestRun(state.selectedId === '__all__' ? null : state.selectedId);
  });
  if (els.stopRunBtn) els.stopRunBtn.addEventListener('click', stopCurrentRun);

  els.settingsBtn.addEventListener('click', openSettings);
  if (els.colorBtn) els.colorBtn.addEventListener('click', function () {
    var dd = els.colorBtn.closest ? els.colorBtn.closest('details') : null;
    if (dd) dd.removeAttribute('open');
    var dot = document.getElementById('colorDot');
    if (dot) dot.click();
  });
  els.schedulerBtn.addEventListener('click', openScheduler);
  els.schedCancelBtn.addEventListener('click', resetSchedForm);
  if (els.balanceReportBtn) els.balanceReportBtn.addEventListener('click', openBalanceReport);
  if (els.balPrevMonth) els.balPrevMonth.addEventListener('click', function () { moveBalanceMonth(-1); });
  if (els.balNextMonth) els.balNextMonth.addEventListener('click', function () { moveBalanceMonth(1); });
  if (els.balCalToggle) els.balCalToggle.addEventListener('click', function () {
    if (els.balCalendar) els.balCalendar.hidden = !els.balCalendar.hidden;
  });
  if (els.balObjectFilter) els.balObjectFilter.addEventListener('change', function () {
    balanceState.objectId = els.balObjectFilter.value || '__all__';
    if (balanceState.selectedDate) loadBalanceReport(balanceState.selectedDate);
  });
  if (els.balPrintBtn) els.balPrintBtn.addEventListener('click', function () { window.print(); });

  els.registerBody.addEventListener('change', function (ev) {
    var input = ev.target && ev.target.closest ? ev.target.closest('.ntv-plan-input') : null;
    if (input) savePlan(input);
  });

  els.registerBody.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target && ev.target.classList && ev.target.classList.contains('ntv-plan-input')) {
      ev.preventDefault();
      ev.target.blur();
    }
  });

  els.objectForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var name = els.objectName.value.trim();
    if (name.length < 2) {
      showToast('Укажите название объекта (минимум 2 символа).', true);
      els.objectName.focus();
      return;
    }
    var id = els.objectId.value;
    setBusy(els.objectSaveBtn, true, 'Сохраняем…');
    try {
      var prevIds = state.overview.objects.map(function (o) { return o.id; });
      var data = await api(id ? '/objects/' + encodeURIComponent(id) : '/objects', {
        method: id ? 'PATCH' : 'POST',
        body: { name: name, note: els.objectNote.value }
      });
      if (!id) {
        var created = data.objects.find(function (o) { return prevIds.indexOf(o.id) === -1; });
        if (created) state.selectedId = created.id;
      }
      applyOverview(data);
      closeDialog('objectDialog');
      showToast(id ? 'Объект сохранён.' : 'Объект создан. Добавьте в его ведомость договоры.');
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      setBusy(els.objectSaveBtn, false);
    }
  });

  els.recordForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var objId = els.recordObjectId.value;
    var recId = els.recordId.value;
    var query = els.recordQuery.value.replace(/[\s-]+/g, '');
    var queryIsContract = /^\d{10}$/.test(query);
    var queryIsCard = isCardLikeQuery(query);
    if (!queryIsContract && !queryIsCard) {
      showToast('Введите 10 цифр номера договора или номер карты: 12 цифр либо буквы и цифры (4–32 символа).', true);
      els.recordQuery.focus();
      return;
    }
    var lastname = els.recordLastname.value.trim();
    var cardNumber = els.recordCard.value.replace(/[\s-]+/g, '').trim();
    if (cardNumber && !/^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(cardNumber)) {
      showToast('Номер карты может содержать цифры и буквы (4–32 символа).', true);
      els.recordCard.focus();
      return;
    }
    var email = els.recordEmail.value.trim();
    if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      showToast('Укажите корректный e-mail (например, ntv12@nole.ru).', true);
      els.recordEmail.focus();
      return;
    }
    var plan = readPlanComponents();
    if (plan.invalid) {
      showToast(plan.invalid.label + ': сумма должна быть неотрицательным числом (например, 2400 или 2400,50).', true);
      plan.invalid.el.focus();
      return;
    }
    var financeAuto = els.recordForm.dataset.financeAuto === '1';
    var balanceAuto = els.recordForm.dataset.balanceAuto === '1';
    var nextPayDateInput = byId('recordNextPayDate');
    var nextPayDate = nextPayDateInput && nextPayDateInput.value ? nextPayDateInput.value : null;
    setBusy(els.recordSaveBtn, true, 'Сохраняем…');
    try {
      var url = '/objects/' + encodeURIComponent(objId) + '/records' + (recId ? '/' + encodeURIComponent(recId) : '');
      var data = await api(url, {
        method: recId ? 'PATCH' : 'POST',
        body: {
          query: query,
          cardNumber: cardNumber,
          lastname: lastname,
          email: email,
          label: els.recordLabel.value,
          note: els.recordNote.value,
          tvAnnual: financeAuto ? null : plan.tvAnnual,
          extraMonthly: financeAuto ? null : plan.extraMonthly,
          archiveMonthly: financeAuto ? null : plan.archiveMonthly,
          balanceBefore: balanceAuto ? null : plan.balanceBefore,
          smsAnnual: null,
          ignored: els.recordIgnored.checked,
          manualPackages: manualPackagesDraft.slice(),
          paidYears: paidYearsDraft.map(function (item) { return { year: Number(item.year), markedAt: item.markedAt }; }),
          nextPayDate: nextPayDate
        }
      });
      state.selectedId = objId;
      applyOverview(data);
      closeDialog('recordDialog');
      showToast(recId ? 'Изменения сохранены.' : 'Договор добавлен. Нажмите «Запросить объект», чтобы проверить баланс.');
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      setBusy(els.recordSaveBtn, false);
    }
  });

  els.moveForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var sourceId = els.moveSourceObjectId.value;
    var recId = els.moveRecordId.value;
    var targetId = els.moveTarget.value;
    if (!targetId) {
      showToast('Сначала создайте второй объект — перемещать договор пока некуда.', true);
      return;
    }
    setBusy(els.moveSaveBtn, true, 'Перемещаем…');
    try {
      var data = await api('/objects/' + encodeURIComponent(sourceId) + '/records/' + encodeURIComponent(recId) + '/move', {
        method: 'POST',
        body: { targetObjectId: targetId }
      });
      var targetObj = data.objects.find(function (o) { return o.id === targetId; });
      if (state.selectedId !== '__all__') state.selectedId = targetId;
      applyOverview(data);
      closeDialog('moveDialog');
      showToast('Договор перемещён в «' + (targetObj ? targetObj.name : 'другой объект') + '».');
    } catch (err) {
      showToast(errorMessage(err), true);
    } finally {
      setBusy(els.moveSaveBtn, false);
    }
  });

  els.schedulerForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    els.schedMsg.textContent = '';
    var id = els.schedEditId.value;
    var name = els.schedName.value.trim();
    if (name.length < 2) {
      els.schedMsg.textContent = 'Укажите название задания (минимум 2 символа).';
      els.schedName.focus();
      return;
    }
    var time = els.schedTime.value;
    if (!/^\d{2}:\d{2}$/.test(time)) {
      els.schedMsg.textContent = 'Укажите время.';
      els.schedTime.focus();
      return;
    }
    var days = getSchedDays();
    if (!days.length) {
      els.schedMsg.textContent = 'Выберите хотя бы один день недели.';
      return;
    }
    var body = {
      name: name,
      time: time,
      days: days,
      objectId: els.schedObject.value || null,
      telegram: els.schedTelegram.checked,
      enabled: els.schedJobEnabled.checked
    };
    setBusy(els.schedSaveBtn, true, id ? 'Сохраняем…' : 'Добавляем…');
    try {
      var data = await api(id ? '/schedules/' + encodeURIComponent(id) : '/schedules', {
        method: id ? 'PATCH' : 'POST',
        body: body
      });
      applyOverview(data);
      resetSchedForm();
      showToast(id ? 'Задание сохранено.' : 'Задание добавлено.');
    } catch (err) {
      els.schedMsg.textContent = errorMessage(err);
    } finally {
      setBusy(els.schedSaveBtn, false);
    }
  });

  els.settingsForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    els.settingsMsg.textContent = '';
    setBusy(els.settingsSaveBtn, true, 'Сохраняем…');
    try {
      var data = await api('/settings', {
        method: 'POST',
        body: {
          timezone: els.schedTimezone.value.trim(),
          telegram: { enabled: els.tgEnabled.checked },
          expiryWarningDays: Number(els.warnDays.value),
          checkDelaySec: Number(els.checkDelaySec.value),
          accentColor: els.accentColor ? els.accentColor.value : '#d92d4b'
        }
      });
      applyOverview(data);
      applyAccentColor(data && data.settings && data.settings.accentColor);
      closeDialog('settingsDialog');
      showToast('Настройки сохранены.');
    } catch (err) {
      els.settingsMsg.textContent = errorMessage(err);
    } finally {
      setBusy(els.settingsSaveBtn, false);
    }
  });

  if (els.accentPresets) {
    els.accentPresets.addEventListener('click', function (ev) {
      var sw = ev.target && ev.target.closest ? ev.target.closest('.ntv-swatch') : null;
      if (sw && els.accentColor) els.accentColor.value = sw.getAttribute('data-color') || '#d92d4b';
    });
  }

  els.tgTestBtn.addEventListener('click', async function () {
    els.tgTestResult.textContent = '';
    setBusy(els.tgTestBtn, true, 'Отправляем…');
    try {
      var data = await api('/telegram/test', { method: 'POST', body: {} });
      els.tgTestResult.textContent = data.message || (data.sent ? 'Отправлено.' : 'Не отправлено.');
    } catch (err) {
      els.tgTestResult.textContent = errorMessage(err);
    } finally {
      setBusy(els.tgTestBtn, false);
    }
  });

  qsa('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () { closeDialog(btn.getAttribute('data-close')); });
  });
  qsa('dialog.ntv-dialog').forEach(function (dialog) {
    dialog.addEventListener('click', function (ev) {
      if (ev.target === dialog) dialog.close();
    });
  });

  // ===== История балансов: календарь доступных дат и отчёт на выбранную дату =====
  var balanceState = { dates: [], loaded: false, viewYear: 0, viewMonth: 0, selectedDate: null, objectId: '__all__', report: null };
  var MONTH_NAMES_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

  function pad2(n) { n = Number(n) || 0; return n < 10 ? '0' + n : String(n); }
  function escBalHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fmtDateRu(dateStr) {
    var p = String(dateStr || '').split('-');
    if (p.length !== 3) return dateStr || '';
    return p[2] + '.' + p[1] + '.' + p[0];
  }
  function fmtTimeShort(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function balHasData(dateStr) { return balanceState.dates.indexOf(dateStr) !== -1; }

  function fillBalObjectFilter() {
    var sel = els.balObjectFilter;
    if (!sel) return;
    var objs = state.overview && Array.isArray(state.overview.objects) ? state.overview.objects : [];
    var cur = balanceState.objectId || '__all__';
    sel.innerHTML = '';
    var all = document.createElement('option');
    all.value = '__all__'; all.textContent = 'Все объекты';
    sel.appendChild(all);
    objs.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.id; op.textContent = o.name || 'Объект';
      sel.appendChild(op);
    });
    var exists = Array.prototype.some.call(sel.options, function (op) { return op.value === cur; });
    sel.value = exists ? cur : '__all__';
    balanceState.objectId = sel.value;
  }

  function openBalanceReport() {
    openDialog('balanceReportDialog');
    fillBalObjectFilter();
    if (els.balCalendar) els.balCalendar.hidden = false;
    loadBalanceDates(true);
  }

  async function loadBalanceDates() {
    if (els.balReportEmpty) { els.balReportEmpty.hidden = false; els.balReportEmpty.textContent = 'Загружаем даты…'; }
    try {
      var data = await api('/balance-dates');
      balanceState.dates = Array.isArray(data.dates) ? data.dates.slice() : [];
      balanceState.loaded = true;
      var base = balanceState.selectedDate || balanceState.dates[balanceState.dates.length - 1] || new Date().toISOString().slice(0, 10);
      var p = base.split('-');
      balanceState.viewYear = Number(p[0]) || new Date().getFullYear();
      balanceState.viewMonth = (Number(p[1]) || (new Date().getMonth() + 1)) - 1;
      renderBalanceCalendar();
      if (!balanceState.dates.length) {
        if (els.balReportEmpty) {
          els.balReportEmpty.hidden = false;
          els.balReportEmpty.textContent = 'Пока нет сохранённых балансов. Они появятся после первой проверки договоров — история ведётся по дням.';
        }
        if (els.balReportContent) els.balReportContent.hidden = true;
        if (els.balPrintBtn) els.balPrintBtn.disabled = true;
        return;
      }
      if (balanceState.selectedDate) {
        loadBalanceReport(balanceState.selectedDate);
      } else {
        if (els.balReportEmpty) {
          els.balReportEmpty.hidden = false;
          els.balReportEmpty.textContent = 'Выберите дату с галочкой в календаре — откроется отчёт с балансами на этот день.';
        }
        if (els.balReportContent) els.balReportContent.hidden = true;
        if (els.balPrintBtn) els.balPrintBtn.disabled = true;
      }
    } catch (err) {
      if (els.balReportEmpty) {
        els.balReportEmpty.hidden = false;
        els.balReportEmpty.textContent = 'Не удалось загрузить историю балансов: ' + errorMessage(err);
      }
    }
  }

  function renderBalanceCalendar() {
    if (!els.balCalGrid || !els.balMonthLabel) return;
    var y = balanceState.viewYear, m = balanceState.viewMonth;
    els.balMonthLabel.textContent = MONTH_NAMES_RU[m] + ' ' + y;
    var offset = (new Date(y, m, 1).getDay() + 6) % 7;
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var now = new Date();
    var todayStr = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
    var html = '';
    for (var i = 0; i < offset; i++) html += '<span class="ntv-bal-cal-pad" aria-hidden="true"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var ds = y + '-' + pad2(m + 1) + '-' + pad2(d);
      var has = balHasData(ds);
      var cls = 'ntv-bal-day' + (has ? ' has-data' : '') + (ds === balanceState.selectedDate ? ' is-selected' : '') + (ds === todayStr ? ' is-today' : '');
      var title = has ? 'Открыть отчёт на ' + fmtDateRu(ds) : 'На эту дату балансов нет';
      html += '<button type="button" class="' + cls + '" data-date="' + ds + '"' + (has ? '' : ' disabled') + ' title="' + title + '">' +
        '<span class="ntv-bal-daynum">' + d + '</span>' +
        (has ? '<span class="ntv-bal-check" aria-hidden="true">✓</span>' : '') +
      '</button>';
    }
    els.balCalGrid.innerHTML = html;
    var btns = els.balCalGrid.querySelectorAll('.ntv-bal-day.has-data');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () { loadBalanceReport(b.getAttribute('data-date')); });
    });
  }

  function moveBalanceMonth(delta) {
    var m = balanceState.viewMonth + delta, y = balanceState.viewYear;
    while (m < 0) { m += 12; y -= 1; }
    while (m > 11) { m -= 12; y += 1; }
    balanceState.viewMonth = m; balanceState.viewYear = y;
    renderBalanceCalendar();
  }

  async function loadBalanceReport(date) {
    if (!date) return;
    balanceState.selectedDate = date;
    if (els.balSelectedLabel) els.balSelectedLabel.textContent = 'Дата: ' + fmtDateRu(date);
    renderBalanceCalendar();
    if (els.balReportEmpty) { els.balReportEmpty.hidden = false; els.balReportEmpty.textContent = 'Загружаем отчёт…'; }
    if (els.balReportContent) els.balReportContent.hidden = true;
    try {
      var q = '/balance-report?date=' + encodeURIComponent(date) + '&objectId=' + encodeURIComponent(balanceState.objectId || '__all__');
      var data = await api(q);
      balanceState.report = data;
      renderBalanceReport(data);
    } catch (err) {
      if (els.balReportEmpty) { els.balReportEmpty.hidden = false; els.balReportEmpty.textContent = 'Не удалось получить отчёт: ' + errorMessage(err); }
      if (els.balPrintBtn) els.balPrintBtn.disabled = true;
    }
  }

  function renderBalanceReport(data) {
    var rows = Array.isArray(data && data.rows) ? data.rows : [];
    if (els.balReportDate) els.balReportDate.textContent = fmtDateRu(data.date);
    if (els.balReportEmpty) els.balReportEmpty.hidden = true;
    if (!rows.length) {
      if (els.balReportContent) els.balReportContent.hidden = true;
      if (els.balReportEmpty) {
        els.balReportEmpty.hidden = false;
        els.balReportEmpty.textContent = 'На ' + fmtDateRu(data.date) + ' по выбранному объекту сохранённых балансов нет.';
      }
      if (els.balPrintBtn) els.balPrintBtn.disabled = true;
      return;
    }
    var html = '';
    rows.forEach(function (r) {
      var amount = (r.amount === null || r.amount === undefined) ? null : Number(r.amount);
      var amountCls = 'ntv-bal-num' + (amount !== null && amount < 0 ? ' is-negative' : '');
      var currentAmount = (r.currentAmount === null || r.currentAmount === undefined) ? null : Number(r.currentAmount);
      var currentCls = 'ntv-bal-num' + (currentAmount !== null && currentAmount < 0 ? ' is-negative' : '');
      var contract = String(r.query || '');
      if (r.cardNumber && r.cardNumber !== contract) contract += (contract ? ' · ' : '') + r.cardNumber;
      html += '<tr>' +
        '<td>' + escBalHtml(r.objectName || '—') + '</td>' +
        '<td>' + escBalHtml(r.label || contract || '—') + (r.ignored ? ' <span class="ntv-bal-off">OFF</span>' : '') + '</td>' +
        '<td>' + escBalHtml(contract || '—') + '</td>' +
        '<td>' + escBalHtml(r.lastname || '—') + '</td>' +
        '<td class="' + amountCls + '">' + (amount === null ? '—' : fmtMoney(amount)) + '</td>' +
        '<td class="' + currentCls + '">' + (currentAmount === null ? '—' : fmtMoney(currentAmount)) + '</td>' +
        '<td>' + escBalHtml(r.status || '—') + '</td>' +
        '<td>' + escBalHtml(fmtTimeShort(r.at)) + '</td>' +
      '</tr>';
    });
    if (els.balReportBody) els.balReportBody.innerHTML = html;
    var totals = (data && data.totals) || {};
    var count = totals.count === undefined ? rows.length : totals.count;
    var withAmount = totals.withAmount === undefined ? rows.length : totals.withAmount;
    var withCurrent = totals.withCurrent === undefined ? rows.length : totals.withCurrent;
    if (els.balReportSummary) els.balReportSummary.textContent = 'Договоров в отчёте: ' + count + ' · с балансом: ' + withAmount + ' · итого на выбранную дату: ' + fmtMoney(totals.sum === undefined ? 0 : totals.sum) + ' · итого на текущую дату: ' + fmtMoney(totals.sumCurrent === undefined ? 0 : totals.sumCurrent);
    if (els.balReportTotal) els.balReportTotal.textContent = fmtMoney(totals.sum === undefined ? 0 : totals.sum);
    if (els.balReportCurrentTotal) els.balReportCurrentTotal.textContent = fmtMoney(totals.sumCurrent === undefined ? 0 : totals.sumCurrent);
    if (els.balReportFootCount) els.balReportFootCount.textContent = 'Договоров: ' + rows.length;
    if (els.balReportContent) els.balReportContent.hidden = false;
    if (els.balPrintBtn) els.balPrintBtn.disabled = false;
  }

  function mergeHeaderIntoMenuRow() {
    var top = document.querySelector('.ntv-topbar');
    var hdr = document.querySelector('.ntv-hdr');
    var actions = document.querySelector('.ntv-topbar .ntv-top-actions');
    var target = hdr ? hdr.querySelector('.ntv-hdr-actions') : null;
    if (top && hdr && actions && target) {
      target.appendChild(actions);
      top.remove();
    }
  }

  function initRowSorting() {
    if (!window.Sortable || !els.registerBody) return;
    window.Sortable.create(els.registerBody, {
      animation: 150,
      handle: '.ntv-drag-handle',
      draggable: 'tr[data-record-id]',
      ghostClass: 'ntv-sortable-ghost',
      chosenClass: 'ntv-sortable-chosen',
      dragClass: 'ntv-sortable-drag',
      fallbackClass: 'ntv-sortable-fallback',
      forceFallback: false,
      direction: 'vertical',
      filter: 'input,button,a,select,textarea,label',
      onMove: function () {
        if (state.running) return false;
        if (state.selectedId === '__all__') return false;
        return true;
      },
      onEnd: function (evt) {
        if (!evt || evt.oldIndex === evt.newIndex) return;
        if (state.selectedId === '__all__') {
          renderTable();
          showToast('Выберите объект, чтобы менять порядок строк.', true);
          return;
        }
        var objId = state.selectedId;
        var obj = state.overview && state.overview.objects.find(function (o) { return o.id === objId; });
        if (!obj) { renderTable(); return; }
        var trs = Array.prototype.slice.call(els.registerBody.children).filter(function (tr) {
          return tr.getAttribute('data-record-id') && tr.getAttribute('data-object-id') === objId;
        });
        var visibleIds = trs.map(function (tr) { return tr.getAttribute('data-record-id'); });
        var oldIds = obj.records.map(function (r) { return r.id; });
        var visibleSet = new Set(visibleIds);
        var slots = [];
        oldIds.forEach(function (id, idx) { if (visibleSet.has(id)) slots.push(idx); });
        if (slots.length !== visibleIds.length) { renderTable(); return; }
        var newIds = oldIds.slice();
        slots.forEach(function (slot, i) { newIds[slot] = visibleIds[i]; });
        if (newIds.join('|') === oldIds.join('|')) return;
        api('/objects/' + encodeURIComponent(objId) + '/records/reorder', {
          method: 'POST',
          body: { recordIds: newIds }
        }).then(function (data) {
          applyOverview(data);
          showToast('Порядок строк сохранён.');
        }).catch(function (err) {
          renderTable();
          showToast(errorMessage(err), true);
        });
      }
    });
  }

  async function init() {
    try {
      var data = await api('/overview');
      applyOverview(data);
      await loadColumnsFromServer();
    } catch (err) {
      setNotice(errorMessage(err));
    }
  }

  mergeHeaderIntoMenuRow();
  initRowSorting();
  init();
})();

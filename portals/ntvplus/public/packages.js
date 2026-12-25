(function () {
  'use strict';

  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  var state = { packages: [], busy: false, timer: null, editingId: null, selected: new Set(), sortKey: 'name', sortDir: 1 };

  function byId(id) { return document.getElementById(id); }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function fmtMoney(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
    return new Intl.NumberFormat('ru-RU', {
      style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(Number(value));
  }

  function fmtPriceInput(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return '';
    return String(Number(value));
  }

  function parseAmount(value) {
    var raw = String(value || '').trim();
    if (raw === '') return null;
    var compact = raw.replace(/\s+/g, '');
    if (!/^\d+(?:[.,]\d{1,2})?$/.test(compact)) return NaN;
    var n = Number(compact.replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  }

  function effectivePrice(pkg) {
    if (!pkg) return null;
    if (pkg.price !== null && pkg.price !== undefined && Number.isFinite(Number(pkg.price))) return Number(pkg.price);
    if (pkg.priceMonthly !== null && pkg.priceMonthly !== undefined && Number.isFinite(Number(pkg.priceMonthly))) return Number(pkg.priceMonthly);
    if (pkg.priceAnnual !== null && pkg.priceAnnual !== undefined && Number.isFinite(Number(pkg.priceAnnual))) return Number(pkg.priceAnnual);
    return null;
  }

  function effectiveAnnual(pkg) {
    if (!pkg) return null;
    if (pkg.priceAnnual !== null && pkg.priceAnnual !== undefined && Number.isFinite(Number(pkg.priceAnnual))) return Number(pkg.priceAnnual);
    var price = effectivePrice(pkg);
    if (price === null) return null;
    return pkg.isAnnual === true ? price : Math.round(price * 12 * 100) / 100;
  }

  function updatePackageYear() {
    var n = parseAmount(byId('packagePrice').value);
    var isAnnual = Boolean(byId('packageAnnual') && byId('packageAnnual').checked);
    var unit = byId('packagePriceUnit');
    if (unit) unit.textContent = isAnnual ? '₽ / год' : '₽ / мес';
    var el = byId('packageYear');
    el.classList.toggle('is-invalid', Number.isNaN(n));
    el.textContent = n === null || Number.isNaN(n) ? '—' : fmtMoney(isAnnual ? n : Math.round(n * 12 * 100) / 100);
  }

  function showNotice(message, isError) {
    var box = byId('packagesNotice');
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (!message) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = message;
    box.classList.toggle('is-error', Boolean(isError));
    state.timer = setTimeout(function () { box.hidden = true; }, 5000);
  }

  async function apiRequest(path, options) {
    options = options || {};
    var method = String(options.method || 'GET').toUpperCase();
    var headers = { Accept: 'application/json' };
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
      throw new Error('Не удалось связаться с порталом. Проверьте соединение и обновите страницу.');
    }
    var data = null;
    try { data = await response.json(); } catch (e) { data = null; }
    if (!response.ok) throw new Error((data && data.error) || 'Ошибка запроса.');
    return data || {};
  }

  function openDialog(id) {
    var d = byId(id);
    if (d && !d.open) d.showModal();
  }

  function closeDialog(id) {
    var d = byId(id);
    if (d && d.open) d.close();
  }

  function makeCell(text, className, title) {
    var td = document.createElement('td');
    if (className) td.className = className;
    if (title) td.title = title;
    var div = document.createElement('div');
    div.className = 'ntv-clamp-2';
    div.textContent = text == null ? '' : String(text);
    td.appendChild(div);
    return td;
  }

  function sortPackages(list) {
    var key = state.sortKey;
    var dir = state.sortDir < 0 ? -1 : 1;
    if (!key) return list.slice();
    return list.slice().sort(function (a, b) {
      var va;
      var vb;
      switch (key) {
        case 'name':
          return String(a.name || '').localeCompare(String(b.name || ''), 'ru') * dir;
        case 'price':
          va = effectivePrice(a); vb = effectivePrice(b);
          if (va === null) va = -Infinity;
          if (vb === null) vb = -Infinity;
          break;
        case 'period':
          va = a.isAnnual === true ? 1 : 0;
          vb = b.isAnnual === true ? 1 : 0;
          break;
        case 'priceAnnual':
          va = effectiveAnnual(a); vb = effectiveAnnual(b);
          if (va === null) va = -Infinity;
          if (vb === null) vb = -Infinity;
          break;
        case 'count':
          va = Number(a.count) || 0; vb = Number(b.count) || 0;
          break;
        case 'objects':
          va = (a.objectNames || []).join(', '); vb = (b.objectNames || []).join(', ');
          return String(va).localeCompare(String(vb), 'ru') * dir;
        case 'note':
          va = a.note || ''; vb = b.note || '';
          return String(va).localeCompare(String(vb), 'ru') * dir;
        default:
          return 0;
      }
      if (typeof va === 'number' && typeof vb === 'number') {
        if (va === vb) return String(a.name || '').localeCompare(String(b.name || ''), 'ru') * dir;
        return (va - vb) * dir;
      }
      return String(va).localeCompare(String(vb), 'ru') * dir;
    });
  }

  function updateSortHeaders() {
    document.querySelectorAll('.ntv-sort-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-sort') === state.sortKey;
      btn.classList.toggle('is-active', active);
      var arrow = btn.querySelector('.ntv-sort-arrow');
      if (arrow) arrow.textContent = active ? (state.sortDir < 0 ? '↓' : '↑') : '';
      var th = btn.closest('th');
      if (th) th.setAttribute('aria-sort', active ? (state.sortDir < 0 ? 'descending' : 'ascending') : 'none');
    });
  }

  function render() {
    var body = byId('packagesBody');
    var count = byId('packagesCount');
    var refreshBtn = byId('packagesRefreshBtn');
    var addBtn = byId('packagesAddBtn');
    body.replaceChildren();
    count.textContent = 'Пакетов: ' + state.packages.length;
    refreshBtn.disabled = state.busy;
    if (addBtn) addBtn.disabled = state.busy;

    var allCheck = byId('packagesSelectAll');
    if (allCheck) {
      var selectedVisible = state.packages.filter(function (p) { return state.selected.has(p.id); }).length;
      allCheck.disabled = state.busy || !state.packages.length;
      allCheck.checked = state.packages.length > 0 && selectedVisible === state.packages.length;
      allCheck.indeterminate = selectedVisible > 0 && selectedVisible < state.packages.length;
    }
    var bulkBar = byId('packagesBulkBar');
    if (bulkBar) bulkBar.hidden = state.selected.size === 0;
    var bulkCount = byId('packagesBulkCount');
    if (bulkCount) bulkCount.textContent = 'Выбрано: ' + state.selected.size;
    ['packagesBulkAnnualBtn', 'packagesBulkMonthlyBtn', 'packagesBulkDeleteBtn', 'packagesBulkClearBtn'].forEach(function (id) {
      var btn = byId(id);
      if (btn) btn.disabled = state.busy || state.selected.size === 0;
    });

    if (!state.packages.length) {
      var tr = document.createElement('tr');
      var td = document.createElement('td');
      td.colSpan = 9;
      td.className = 'ntv-history-empty';
      td.textContent = 'Пакетов пока нет. Запустите проверку договоров — пакеты из результатов появятся здесь автоматически.';
      tr.appendChild(td);
      body.appendChild(tr);
      updateSortHeaders();
      return;
    }

    sortPackages(state.packages).forEach(function (pkg) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-package-id', pkg.id);
      if (state.selected.has(pkg.id)) tr.className = 'is-selected';

      var checkCell = document.createElement('td');
      checkCell.className = 'ntv-pkg-check-cell';
      var check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'ntv-pkg-check';
      check.checked = state.selected.has(pkg.id);
      check.disabled = state.busy;
      check.setAttribute('aria-label', 'Выбрать пакет ' + pkg.name);
      check.addEventListener('click', function (ev) { ev.stopPropagation(); });
      check.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
      check.addEventListener('change', function () {
        if (check.checked) state.selected.add(pkg.id);
        else state.selected.delete(pkg.id);
        render();
      });
      checkCell.appendChild(check);
      tr.appendChild(checkCell);

      var priceValue = effectivePrice(pkg);
      var isAnnual = pkg.isAnnual === true;
      var nameCell = makeCell(pkg.name, 'ntv-pkg-name-cell', pkg.name);
      var nameWrap = nameCell.firstChild;
      if (pkg.isArchive === true) {
        var archiveBadge = document.createElement('span');
        archiveBadge.className = 'ntv-pkg-prop-badge is-archive';
        archiveBadge.textContent = 'архив';
        nameWrap.appendChild(archiveBadge);
      }
      if (pkg.isPromo === true) {
        var promoBadge = document.createElement('span');
        promoBadge.className = 'ntv-pkg-prop-badge is-promo';
        promoBadge.textContent = 'акция';
        nameWrap.appendChild(promoBadge);
      }
      tr.appendChild(nameCell);
      tr.appendChild(makeCell(fmtMoney(priceValue), 'ntv-pkg-price'));
      tr.appendChild(makeCell(isAnnual ? 'на год' : 'в месяц', 'ntv-pkg-period'));
      tr.appendChild(makeCell(fmtMoney(effectiveAnnual(pkg)), 'ntv-pkg-price'));
      tr.appendChild(makeCell(String(pkg.count || 0), 'ntv-nowrap'));
      var objects = (pkg.objectNames || []).join(', ') || '—';
      tr.appendChild(makeCell(objects, 'ntv-pkg-objects', objects));
      tr.appendChild(makeCell(pkg.note || '—', 'ntv-pkg-note', pkg.note || ''));

      var actionCell = document.createElement('td');
      actionCell.className = 'ntv-history-row-actions';
      var actWrap = document.createElement('div');
      actWrap.className = 'ntv-row-actions';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ntv-icon-btn';
      btn.textContent = '✎';
      btn.title = 'Открыть карточку пакета';
      btn.setAttribute('aria-label', 'Открыть карточку пакета ' + pkg.name);
      btn.disabled = state.busy;
      btn.addEventListener('click', function (ev) { ev.stopPropagation(); openPackageDialog(pkg.id); });
      btn.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
      actWrap.appendChild(btn);
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ntv-icon-btn is-danger';
      delBtn.textContent = '✕';
      delBtn.title = 'Удалить пакет из справочника';
      delBtn.setAttribute('aria-label', 'Удалить пакет ' + pkg.name);
      delBtn.disabled = state.busy;
      delBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        deletePackage(pkg);
      });
      delBtn.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
      actWrap.appendChild(delBtn);
      actionCell.appendChild(actWrap);
      tr.appendChild(actionCell);
      tr.addEventListener('dblclick', function () { openPackageDialog(pkg.id); });
      body.appendChild(tr);
    });
    updateSortHeaders();
  }

  function openPackageDialog(packageId) {
    var pkg = state.packages.find(function (p) { return p.id === packageId; });
    if (!pkg) return;
    state.editingId = pkg.id;
    var createName = byId('packageCreateName');
    if (createName) createName.hidden = true;
    var previewWrap = byId('packageNamePreviewWrap');
    if (previewWrap) previewWrap.hidden = false;
    byId('packageId').value = pkg.id;
    byId('packageDialogTitle').textContent = 'Карточка пакета';
    byId('packageNameDisplay').textContent = pkg.name;
    var priceValue = pkg.price !== null && pkg.price !== undefined ? pkg.price : pkg.priceMonthly;
    byId('packagePrice').value = fmtPriceInput(priceValue);
    byId('packageAnnual').checked = pkg.isAnnual === true;
    byId('packageArchive').checked = pkg.isArchive === true;
    byId('packagePromo').checked = pkg.isPromo === true;
    byId('packageNote').value = pkg.note || '';
    updatePackageYear();
    openDialog('packageDialog');
    setTimeout(function () { byId('packagePrice').focus(); }, 30);
  }

  function openNewPackageDialog() {
    if (state.busy) return;
    state.editingId = null;
    var createName = byId('packageCreateName');
    if (createName) createName.hidden = false;
    var previewWrap = byId('packageNamePreviewWrap');
    if (previewWrap) previewWrap.hidden = true;
    byId('packageId').value = '';
    byId('packageDialogTitle').textContent = 'Новый пакет';
    byId('packageNameInput').value = '';
    byId('packagePrice').value = '';
    byId('packageAnnual').checked = false;
    byId('packageArchive').checked = false;
    byId('packagePromo').checked = false;
    byId('packageNote').value = '';
    updatePackageYear();
    openDialog('packageDialog');
    setTimeout(function () { byId('packageNameInput').focus(); }, 30);
  }

  async function loadPackages(showSuccess) {
    if (state.busy) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/packages');
      state.packages = Array.isArray(data.packages) ? data.packages : [];
      state.selected.forEach(function (id) {
        if (!state.packages.some(function (p) { return p.id === id; })) state.selected.delete(id);
      });
      state.busy = false;
      render();
      if (showSuccess) showNotice('Справочник обновлён.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function setSelectedAnnual(isAnnual) {
    if (state.busy || !state.selected.size) return;
    var ids = Array.from(state.selected);
    state.busy = true;
    render();
    try {
      var last = null;
      for (var i = 0; i < ids.length; i++) {
        last = await apiRequest('/packages/' + encodeURIComponent(ids[i]), { method: 'PATCH', body: { isAnnual: isAnnual } });
      }
      if (last && Array.isArray(last.packages)) state.packages = last.packages;
      state.busy = false;
      state.selected.clear();
      render();
      showNotice(isAnnual ? 'Выбранные пакеты переведены на год.' : 'Выбранные пакеты переведены в месяц.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function deletePackage(pkg) {
    if (state.busy || !pkg) return;
    var suffix = pkg.count
      ? '\n\nПакет используется в договорах: ' + pkg.count + '. Он будет убран из этих карточек.'
      : '';
    if (!window.confirm('Удалить пакет «' + pkg.name + '» из справочника?' + suffix)) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/packages/' + encodeURIComponent(pkg.id), { method: 'DELETE' });
      state.packages = Array.isArray(data.packages) ? data.packages : state.packages.filter(function (p) { return p.id !== pkg.id; });
      state.selected.delete(pkg.id);
      state.busy = false;
      render();
      showNotice('Пакет «' + pkg.name + '» удалён из справочника.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function deleteSelectedPackages() {
    if (state.busy || !state.selected.size) return;
    var ids = Array.from(state.selected);
    var names = ids.map(function (id) {
      var p = state.packages.find(function (x) { return x.id === id; });
      return p ? p.name : id;
    });
    if (!window.confirm('Удалить выбранные пакеты (' + ids.length + ') из справочника?\n\n' + names.join(', ') + '\n\nОни также будут убраны из карточек договоров.')) return;
    state.busy = true;
    render();
    try {
      var last = null;
      for (var i = 0; i < ids.length; i++) {
        last = await apiRequest('/packages/' + encodeURIComponent(ids[i]), { method: 'DELETE' });
      }
      if (last && Array.isArray(last.packages)) state.packages = last.packages;
      state.selected.clear();
      state.busy = false;
      render();
      showNotice('Выбранные пакеты удалены из справочника.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  byId('packagesRefreshBtn').addEventListener('click', function () { loadPackages(true); });
  var packagesAddBtn = byId('packagesAddBtn');
  if (packagesAddBtn) packagesAddBtn.addEventListener('click', openNewPackageDialog);
  document.querySelectorAll('.ntv-sort-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sort');
      if (!key) return;
      if (state.sortKey === key) state.sortDir = state.sortDir < 0 ? 1 : -1;
      else { state.sortKey = key; state.sortDir = 1; }
      render();
    });
  });
  var selectAll = byId('packagesSelectAll');
  if (selectAll) {
    selectAll.addEventListener('change', function () {
      if (state.busy) { render(); return; }
      if (selectAll.checked) state.packages.forEach(function (p) { state.selected.add(p.id); });
      else state.selected.clear();
      render();
    });
  }
  var bulkAnnual = byId('packagesBulkAnnualBtn');
  if (bulkAnnual) bulkAnnual.addEventListener('click', function () { setSelectedAnnual(true); });
  var bulkMonthly = byId('packagesBulkMonthlyBtn');
  if (bulkMonthly) bulkMonthly.addEventListener('click', function () { setSelectedAnnual(false); });
  var bulkClear = byId('packagesBulkClearBtn');
  if (bulkClear) bulkClear.addEventListener('click', function () { state.selected.clear(); render(); });
  var bulkDelete = byId('packagesBulkDeleteBtn');
  if (bulkDelete) bulkDelete.addEventListener('click', deleteSelectedPackages);

  byId('packageForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    if (state.busy) return;
    var priceRaw = byId('packagePrice').value.trim();
    if (priceRaw !== '' && !/^\d+(?:[.,]\d{1,2})?$/.test(priceRaw.replace(/\s+/g, ''))) {
      showNotice('Стоимость пакета должна быть неотрицательным числом (например, 1200 или 1200,50).', true);
      byId('packagePrice').focus();
      return;
    }
    var payload = {
      price: priceRaw === '' ? null : priceRaw.replace(/\s+/g, '').replace(',', '.'),
      isAnnual: Boolean(byId('packageAnnual').checked),
      isArchive: Boolean(byId('packageArchive').checked),
      isPromo: Boolean(byId('packagePromo').checked),
      note: byId('packageNote').value
    };
    if (!state.editingId) {
      var name = String(byId('packageNameInput').value || '').replace(/\s+/g, ' ').trim();
      if (name.length < 2) {
        showNotice('Укажите название пакета (минимум 2 символа).', true);
        byId('packageNameInput').focus();
        return;
      }
      payload.name = name;
    }
    state.busy = true;
    byId('packageSaveBtn').disabled = true;
    try {
      var data = state.editingId
        ? await apiRequest('/packages/' + encodeURIComponent(state.editingId), { method: 'PATCH', body: payload })
        : await apiRequest('/packages', { method: 'POST', body: payload });
      state.packages = Array.isArray(data.packages) ? data.packages : state.packages;
      state.busy = false;
      byId('packageSaveBtn').disabled = false;
      closeDialog('packageDialog');
      render();
      showNotice(state.editingId ? 'Данные пакета сохранены.' : 'Пакет добавлен в справочник.', false);
    } catch (err) {
      state.busy = false;
      byId('packageSaveBtn').disabled = false;
      render();
      showNotice(err.message || String(err), true);
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close="packageDialog"]'), function (btn) {
    btn.addEventListener('click', function () { closeDialog('packageDialog'); });
  });
  byId('packagePrice').addEventListener('input', updatePackageYear);
  byId('packageAnnual').addEventListener('change', updatePackageYear);

  render();
  loadPackages(false);
})();

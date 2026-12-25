(function () {
  'use strict';

  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  var state = { subscribers: [], busy: false, timer: null, editingId: null };

  function byId(id) { return document.getElementById(id); }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function showNotice(message, isError) {
    var box = byId('subscribersNotice');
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

  function render() {
    var body = byId('subscribersBody');
    body.replaceChildren();
    byId('subscribersCount').textContent = 'Абонентов: ' + state.subscribers.length;
    byId('subscribersRefreshBtn').disabled = state.busy;
    byId('subscriberAddBtn').disabled = state.busy;
    if (!state.subscribers.length) {
      var trEmpty = document.createElement('tr');
      var tdEmpty = document.createElement('td');
      tdEmpty.colSpan = 5;
      tdEmpty.className = 'ntv-history-empty';
      tdEmpty.textContent = 'Абонентов пока нет. Добавьте абонента или укажите фамилию/e-mail в договоре.';
      trEmpty.appendChild(tdEmpty);
      body.appendChild(trEmpty);
      return;
    }
    state.subscribers.forEach(function (sub) {
      var tr = document.createElement('tr');
      tr.appendChild(makeCell(sub.name, 'ntv-pkg-name-cell', sub.name));
      tr.appendChild(makeCell(sub.note || '—', 'ntv-pkg-note', sub.note || ''));
      tr.appendChild(makeCell(String(sub.count || 0), 'ntv-nowrap'));
      var objects = (sub.objects || []).join(', ') || '—';
      tr.appendChild(makeCell(objects, 'ntv-pkg-objects', objects));
      var actionCell = document.createElement('td');
      actionCell.className = 'ntv-history-row-actions';
      var actWrap = document.createElement('div');
      actWrap.className = 'ntv-row-actions';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ntv-icon-btn';
      btn.textContent = '✎';
      btn.title = 'Редактировать абонента';
      btn.setAttribute('aria-label', 'Редактировать абонента ' + sub.name);
      btn.disabled = state.busy;
      btn.addEventListener('click', function () { openSubscriberDialog(sub); });
      actWrap.appendChild(btn);
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ntv-icon-btn is-danger';
      delBtn.textContent = '✕';
      delBtn.title = 'Удалить абонента из справочника';
      delBtn.setAttribute('aria-label', 'Удалить абонента ' + sub.name);
      delBtn.disabled = state.busy;
      delBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        deleteSubscriber(sub);
      });
      actWrap.appendChild(delBtn);
      actionCell.appendChild(actWrap);
      tr.appendChild(actionCell);
      tr.addEventListener('dblclick', function () { openSubscriberDialog(sub); });
      body.appendChild(tr);
    });
  }

  function openSubscriberDialog(sub) {
    state.editingId = sub ? sub.id : null;
    byId('subscriberId').value = sub ? sub.id : '';
    byId('subscriberDialogTitle').textContent = sub ? 'Редактировать абонента' : 'Добавить абонента';
    byId('subscriberName').value = sub ? sub.name : '';
    byId('subscriberNote').value = sub ? (sub.note || '') : '';
    openDialog('subscriberDialog');
    setTimeout(function () { byId('subscriberName').focus(); }, 30);
  }

  async function deleteSubscriber(sub) {
    if (state.busy || !sub) return;
    var suffix = sub.count
      ? '\n\nАбонент используется в договорах: ' + sub.count + '. Он будет убран из справочника, ФИО в договорах сохранится.'
      : '';
    if (!window.confirm('Удалить абонента «' + sub.name + '» из справочника?' + suffix)) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/subscribers/' + encodeURIComponent(sub.id), { method: 'DELETE' });
      state.subscribers = Array.isArray(data.subscribers) ? data.subscribers : state.subscribers.filter(function (s) { return s.id !== sub.id; });
      state.busy = false;
      render();
      showNotice('Абонент «' + sub.name + '» удалён из справочника.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function loadSubscribers(showSuccess) {
    if (state.busy) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/subscribers');
      state.subscribers = Array.isArray(data.subscribers) ? data.subscribers : [];
      state.busy = false;
      render();
      if (showSuccess) showNotice('Справочник обновлён.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  byId('subscriberAddBtn').addEventListener('click', function () { openSubscriberDialog(null); });
  byId('subscribersRefreshBtn').addEventListener('click', function () { loadSubscribers(true); });
  byId('subscriberForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    if (state.busy) return;
    var name = byId('subscriberName').value.replace(/\s+/g, ' ').trim();
    if (name.length < 2) {
      showNotice('Укажите ФИО абонента (минимум 2 символа).', true);
      byId('subscriberName').focus();
      return;
    }
    var payload = { name: name, note: byId('subscriberNote').value };
    state.busy = true;
    byId('subscriberSaveBtn').disabled = true;
    try {
      var path = state.editingId ? '/subscribers/' + encodeURIComponent(state.editingId) : '/subscribers';
      var data = await apiRequest(path, { method: state.editingId ? 'PATCH' : 'POST', body: payload });
      state.subscribers = Array.isArray(data.subscribers) ? data.subscribers : state.subscribers;
      state.busy = false;
      byId('subscriberSaveBtn').disabled = false;
      closeDialog('subscriberDialog');
      render();
      showNotice(state.editingId ? 'Абонент сохранён.' : 'Абонент добавлен.', false);
    } catch (err) {
      state.busy = false;
      byId('subscriberSaveBtn').disabled = false;
      render();
      showNotice(err.message || String(err), true);
    }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close="subscriberDialog"]'), function (btn) {
    btn.addEventListener('click', function () { closeDialog('subscriberDialog'); });
  });

  render();
  loadSubscribers(false);
})();

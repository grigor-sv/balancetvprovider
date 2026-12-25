(function () {
  'use strict';

  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  var state = { history: [], busy: false, timer: null };

  function byId(id) { return document.getElementById(id); }

  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }

  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
  }

  function shortText(text, max) {
    var s = String(text || '');
    return s.length > max ? s.slice(0, max - 1).trim() + '…' : s;
  }

  function triggerLabel(trigger) {
    if (trigger === 'schedule') return 'По расписанию';
    if (trigger === 'manual') return 'Вручную';
    return trigger ? String(trigger) : '—';
  }

  function telegramLabel(h) {
    if (h.notified) return 'отправлено';
    if (h.notifyStatus === 'disabled') return 'выключен';
    if (h.notifyStatus === 'no token') return 'бот не настроен';
    if (h.notifyStatus === 'no recipients for event') return 'нет получателей';
    if (h.notifyStatus && h.notifyStatus !== 'no_new_events') return String(h.notifyStatus);
    return '—';
  }

  function showNotice(message, isError) {
    var box = byId('historyNotice');
    if (!box) return;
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

  function makeCell(text, className, title) {
    var td = document.createElement('td');
    if (className) td.className = className;
    td.textContent = text == null ? '' : String(text);
    if (title) td.title = title;
    return td;
  }

  function render() {
    var body = byId('historyBody');
    var count = byId('historyCount');
    var clearBtn = byId('historyClearBtn');
    var refreshBtn = byId('historyRefreshBtn');
    body.replaceChildren();
    count.textContent = state.history.length ? ('Всего записей: ' + state.history.length) : 'Записей нет';
    clearBtn.disabled = state.busy || state.history.length === 0;
    refreshBtn.disabled = state.busy;

    if (!state.history.length) {
      var emptyRow = document.createElement('tr');
      var emptyCell = document.createElement('td');
      emptyCell.colSpan = 9;
      emptyCell.className = 'ntv-history-empty';
      emptyCell.textContent = 'История проверок пуста. Запустите проверку на странице ведомостей — результат появится здесь.';
      emptyRow.appendChild(emptyCell);
      body.appendChild(emptyRow);
      return;
    }

    state.history.forEach(function (h) {
      var tr = document.createElement('tr');
      var names = (h.objectNames || []).join(', ') || '—';
      var eventsText = String(h.eventCount || 0);
      if (h.newEventCount) eventsText += ' (новых: ' + h.newEventCount + ')';
      tr.appendChild(makeCell(fmtDate(h.at), 'ntv-nowrap'));
      tr.appendChild(makeCell(triggerLabel(h.trigger), 'ntv-nowrap'));
      tr.appendChild(makeCell(shortText(names, 64), '', names));
      tr.appendChild(makeCell(String(h.ok || 0) + ' из ' + String(h.total || 0), 'ntv-nowrap'));
      tr.appendChild(makeCell(String(h.errors || 0), h.errors ? 'ntv-balance is-negative' : 'ntv-nowrap'));
      tr.appendChild(makeCell(eventsText));
      tr.appendChild(makeCell(telegramLabel(h)));
      tr.appendChild(makeCell(h.actor ? String(h.actor) : '—'));
      var actionCell = document.createElement('td');
      actionCell.className = 'ntv-history-row-actions';
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ntv-icon-btn is-danger';
      delBtn.textContent = '✕';
      delBtn.title = 'Удалить запись истории';
      delBtn.setAttribute('aria-label', 'Удалить запись истории от ' + fmtDate(h.at));
      delBtn.disabled = state.busy;
      delBtn.addEventListener('click', function () { deleteEntry(h.id); });
      actionCell.appendChild(delBtn);
      tr.appendChild(actionCell);
      body.appendChild(tr);
    });
  }

  async function loadHistory(showSuccess) {
    if (state.busy) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/history');
      state.history = Array.isArray(data.history) ? data.history : [];
      state.busy = false;
      render();
      if (showSuccess) showNotice('Список истории обновлён.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function deleteEntry(entryId) {
    if (state.busy) return;
    if (!window.confirm('Удалить эту запись истории проверки?')) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/history/' + encodeURIComponent(entryId), { method: 'DELETE' });
      state.history = Array.isArray(data.history) ? data.history : [];
      state.busy = false;
      render();
      showNotice('Запись удалена.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  async function clearHistory() {
    if (state.busy || !state.history.length) return;
    if (!window.confirm('Очистить всю историю проверок (' + state.history.length + ' записей)? Это действие нельзя отменить.')) return;
    state.busy = true;
    render();
    try {
      var data = await apiRequest('/history', { method: 'DELETE' });
      state.history = Array.isArray(data.history) ? data.history : [];
      state.busy = false;
      render();
      showNotice('История проверок очищена.', false);
    } catch (err) {
      state.busy = false;
      render();
      showNotice(err.message || String(err), true);
    }
  }

  byId('historyRefreshBtn').addEventListener('click', function () { loadHistory(true); });
  byId('historyClearBtn').addEventListener('click', clearHistory);
  render();
  loadHistory(false);
})();

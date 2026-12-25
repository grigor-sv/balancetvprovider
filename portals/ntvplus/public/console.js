(function () {
  'use strict';

  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  var STORAGE_KEY = 'ntvplus.console.rect.v1';
  var state = { open: false, minimized: false, entries: [], run: null, delaySec: 10, timer: null, loading: false, signature: '' };
  var els = {};
  var drag = null;
  var resizeState = null;

  function byId(id) { return document.getElementById(id); }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') || '' : '';
  }
  async function api(path, options) {
    options = options || {};
    var method = String(options.method || 'GET').toUpperCase();
    var headers = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET' && method !== 'HEAD') {
      var token = csrfToken();
      if (token) headers['X-CSRF-Token'] = token;
    }
    var response = await fetch(API + path, {
      method: method,
      credentials: 'same-origin',
      headers: headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });
    var data = null;
    try { data = await response.json(); } catch (e) { data = null; }
    if (!response.ok) throw new Error((data && data.error) || ('HTTP ' + response.status));
    return data || {};
  }
  function fmtTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    try { return d.toLocaleTimeString('ru-RU', { hour12: false }); } catch (e) { return d.toISOString().slice(11, 19); }
  }
  function levelLabel(level) {
    return level === 'ok' ? 'OK' : level === 'error' ? 'ERR' : level === 'warn' ? 'WARN' : level === 'step' ? 'STEP' : 'INFO';
  }
  function renderEntries() {
    var box = els.log;
    if (!box) return;
    if (!state.entries.length) {
      box.innerHTML = state.signature === '__cleared__'
        ? '<div class="ntv-console-empty">Консоль очищена. Новые события появятся здесь автоматически.</div>'
        : '<div class="ntv-console-empty">Логи появятся при выполнении операций…</div>';
      return;
    }
    var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    box.innerHTML = state.entries.map(function (e) {
      var level = e.level || 'info';
      return '<div class="ntv-console-line level-' + esc(level) + '">' +
        '<span class="ntv-console-time">' + esc(fmtTime(e.at)) + '</span>' +
        '<span class="ntv-console-lvl">' + esc(levelLabel(level)) + '</span>' +
        '<span class="ntv-console-msg">' + esc(e.message || '') + '</span>' +
      '</div>';
    }).join('');
    if (nearBottom) box.scrollTop = box.scrollHeight;
  }
  function updateStatus() {
    if (!els.status) return;
    var run = state.run || {};
    if (run.active) {
      els.status.textContent = 'Выполняется: ' + (run.done || 0) + ' / ' + (run.total || 0);
      if (els.dot) els.dot.classList.add('is-running');
    } else {
      var delay = Number(state.delaySec);
      els.status.textContent = Number.isFinite(delay) && delay > 0 ? 'Пауза между запросами: ' + delay + ' с' : 'Готово';
      if (els.dot) els.dot.classList.remove('is-running');
    }
  }
  async function load(force) {
    if (!state.open || state.loading) return;
    if (force) state.loading = false;
    if (state.loading) return;
    state.loading = true;
    try {
      var data = await api('/console?limit=300');
      state.entries = Array.isArray(data.entries) ? data.entries : [];
      state.run = data.run || null;
      state.delaySec = data.delaySec === undefined ? 10 : data.delaySec;
      var sig = state.entries.length + '|' + (state.entries.length ? state.entries[state.entries.length - 1].id + '|' + state.entries[state.entries.length - 1].at : '');
      if (sig !== state.signature) {
        state.signature = sig;
        renderEntries();
      }
      updateStatus();
    } catch (err) {
      if (els.status) els.status.textContent = 'Ошибка загрузки консоли: ' + (err && err.message || err);
    } finally {
      state.loading = false;
    }
  }
  function schedulePoll() {
    if (state.timer) clearTimeout(state.timer);
    if (!state.open) return;
    state.timer = setTimeout(function poll() {
      load(false).finally(function () {
        if (state.open) schedulePoll();
      });
    }, state.run && state.run.active ? 800 : 1500);
  }
  function restoreRect() {
    if (!els.box) return;
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved) return;
      if (Number.isFinite(saved.width) && saved.width >= 360) els.box.style.width = Math.min(saved.width, window.innerWidth - 20) + 'px';
      if (Number.isFinite(saved.height) && saved.height >= 180) els.box.style.height = Math.min(saved.height, window.innerHeight - 100) + 'px';
      if (Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
        els.box.style.left = Math.max(0, Math.min(window.innerWidth - 80, saved.left)) + 'px';
        els.box.style.top = Math.max(0, Math.min(window.innerHeight - 40, saved.top)) + 'px';
        els.box.style.right = 'auto';
        els.box.style.bottom = 'auto';
      }
    } catch (e) { /* ignore */ }
  }
  function saveRect() {
    if (!els.box) return;
    var r = els.box.getBoundingClientRect();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        left: Math.round(r.left), top: Math.round(r.top),
        width: Math.round(r.width), height: state.minimized ? undefined : Math.round(r.height),
      }));
    } catch (e) { /* ignore */ }
  }
  function openConsole() {
    if (!els.box) return;
    state.open = true;
    els.box.hidden = false;
    restoreRect();
    if (els.btn) els.btn.classList.add('is-active');
    load(true).finally(function () {
      if (state.open) schedulePoll();
      if (els.log) els.log.scrollTop = els.log.scrollHeight;
    });
  }
  function closeConsole() {
    state.open = false;
    if (els.box) els.box.hidden = true;
    if (els.btn) els.btn.classList.remove('is-active');
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
  }
  function toggleConsole() {
    if (state.open) closeConsole();
    else openConsole();
  }
  function toggleMinimized() {
    if (!els.box) return;
    state.minimized = !state.minimized;
    els.box.classList.toggle('is-min', state.minimized);
    if (els.min) {
      els.min.textContent = state.minimized ? '▢' : '—';
      els.min.title = state.minimized ? 'Развернуть окно' : 'Свернуть окно';
    }
  }
  async function clearConsole() {
    try {
      await api('/console', { method: 'DELETE' });
      state.entries = [];
      state.signature = '__cleared__';
      renderEntries();
    } catch (err) {
      if (els.status) els.status.textContent = 'Не удалось очистить: ' + (err && err.message || err);
    }
  }
  function copyConsole() {
    var text = state.entries.map(function (e) {
      return '[' + fmtTime(e.at) + '] [' + levelLabel(e.level || 'info') + '] ' + (e.message || '');
    }).join('\n');
    if (!text) return;
    function fallbackCopy() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
      if (els.status) els.status.textContent = 'Скопировано в буфер обмена';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (els.status) els.status.textContent = 'Скопировано в буфер обмена';
      }).catch(fallbackCopy);
    } else fallbackCopy();
  }
  function bindDrag() {
    if (!els.head || !els.box) return;
    els.head.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      var r = els.box.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId };
      try { els.head.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    els.head.addEventListener('pointermove', function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var left = Math.max(0, Math.min(window.innerWidth - 80, e.clientX - drag.dx));
      var top = Math.max(0, Math.min(window.innerHeight - 36, e.clientY - drag.dy));
      els.box.style.left = left + 'px';
      els.box.style.top = top + 'px';
      els.box.style.right = 'auto';
      els.box.style.bottom = 'auto';
    });
    function endDrag(e) {
      if (!drag || (e && drag.id !== e.pointerId)) return;
      drag = null;
      saveRect();
    }
    els.head.addEventListener('pointerup', endDrag);
    els.head.addEventListener('pointercancel', endDrag);
  }
  function bindResize() {
    if (!els.grip || !els.box) return;
    els.grip.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var r = els.box.getBoundingClientRect();
      resizeState = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, id: e.pointerId };
      try { els.grip.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    els.grip.addEventListener('pointermove', function (e) {
      if (!resizeState || resizeState.id !== e.pointerId || state.minimized) return;
      var w = Math.max(360, Math.min(window.innerWidth - 20, resizeState.w + (e.clientX - resizeState.x)));
      var h = Math.max(180, Math.min(window.innerHeight - 100, resizeState.h + (e.clientY - resizeState.y)));
      els.box.style.width = w + 'px';
      els.box.style.height = h + 'px';
    });
    function endResize(e) {
      if (!resizeState || (e && resizeState.id !== e.pointerId)) return;
      resizeState = null;
      saveRect();
    }
    els.grip.addEventListener('pointerup', endResize);
    els.grip.addEventListener('pointercancel', endResize);
  }
  function init() {
    els.box = byId('ntvConsoleBox');
    els.btn = byId('consoleBtn');
    els.head = byId('ntvConsoleDrag');
    els.log = byId('ntvConsoleLog');
    els.status = byId('ntvConsoleStatus');
    els.dot = byId('ntvConsoleDot');
    els.refresh = byId('ntvConsoleRefresh');
    els.copy = byId('ntvConsoleCopy');
    els.clear = byId('ntvConsoleClear');
    els.min = byId('ntvConsoleMin');
    els.close = byId('ntvConsoleClose');
    els.grip = byId('ntvConsoleGrip');
    if (!els.box || !els.btn) return;
    els.btn.addEventListener('click', toggleConsole);
    if (els.close) els.close.addEventListener('click', closeConsole);
    if (els.min) els.min.addEventListener('click', toggleMinimized);
    if (els.refresh) els.refresh.addEventListener('click', function () { state.signature = ''; load(true); });
    if (els.clear) els.clear.addEventListener('click', clearConsole);
    if (els.copy) els.copy.addEventListener('click', copyConsole);
    window.addEventListener('resize', function () {
      if (!state.open || !els.box) return;
      var r = els.box.getBoundingClientRect();
      if (r.left > window.innerWidth - 60) els.box.style.left = Math.max(0, window.innerWidth - r.width) + 'px';
      if (r.top > window.innerHeight - 36) els.box.style.top = Math.max(0, window.innerHeight - 40) + 'px';
    });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.open) closeConsole(); });
    bindDrag();
    bindResize();
    updateStatus();
    // Консоль всегда закрыта при входе на портал; открывается только кнопкой.
    try { localStorage.removeItem('ntvplus.console.open.v1'); } catch (e) { /* ignore */ }
    closeConsole();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

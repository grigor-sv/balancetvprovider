(function () {
  'use strict';
  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  function byId(id) { return document.getElementById(id); }
  var els = {
    form: byId('tgForm'), token: byId('tgToken'), list: byId('tgRecipients'),
    add: byId('tgAddRecipient'), enabled: byId('tgEnabled2'), manual: byId('tgManual2'),
    save: byId('tgSave'), test: byId('tgTest'), msg: byId('tgMsg')
  };
  if (!els.form) return;

  function csrf() { var m = document.querySelector('meta[name="csrf-token"]'); return m ? m.getAttribute('content') || '' : ''; }
  function show(text, ok) {
    els.msg.textContent = text || '';
    els.msg.className = ok ? 'ntv-info-ok' : 'ntv-info-err';
  }
  async function api(path, opts) {
    opts = opts || {};
    var headers = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.method && opts.method !== 'GET') headers['X-CSRF-Token'] = csrf();
    var res = await fetch(API + path, {
      method: opts.method || 'GET', credentials: 'same-origin', headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined, cache: 'no-store'
    });
    var data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || ('Ошибка ' + res.status));
    return data;
  }

  function addRow(name, chatId) {
    var row = document.createElement('div');
    row.className = 'tg-recipient-row';
    var inpName = document.createElement('input');
    inpName.type = 'text'; inpName.className = 'tg-recipient-name'; inpName.maxLength = 60;
    inpName.placeholder = 'Название (необязательно), например: Бухгалтерия';
    inpName.setAttribute('data-field', 'name');
    inpName.value = name || '';
    var inpChat = document.createElement('input');
    inpChat.type = 'text'; inpChat.className = 'tg-recipient-chat'; inpChat.maxLength = 64;
    inpChat.placeholder = 'Chat ID, например: -1001234567890';
    inpChat.spellcheck = false; inpChat.autocomplete = 'off';
    inpChat.setAttribute('data-field', 'chatId');
    inpChat.value = chatId || '';
    var del = document.createElement('button');
    del.type = 'button'; del.className = 'btn tg-recipient-remove';
    del.title = 'Удалить получателя'; del.setAttribute('aria-label', 'Удалить получателя');
    del.textContent = '✕';
    del.addEventListener('click', function () {
      row.remove();
      if (!els.list.children.length) addRow('', '');
      show('', true);
    });
    row.appendChild(inpName); row.appendChild(inpChat); row.appendChild(del);
    els.list.appendChild(row);
    return row;
  }

  function collect() {
    var out = [];
    var seen = {};
    var rows = els.list.querySelectorAll('.tg-recipient-row');
    for (var i = 0; i < rows.length; i++) {
      var chat = (rows[i].querySelector('[data-field="chatId"]').value || '').trim();
      var name = (rows[i].querySelector('[data-field="name"]').value || '').trim();
      if (!chat) continue;
      if (seen[chat]) continue;
      seen[chat] = true;
      out.push({ name: name, chatId: chat });
    }
    return out;
  }

  async function load() {
    try {
      var data = await api('/telegram/config');
      var c = data.config || {};
      els.token.value = c.botToken || '';
      els.list.innerHTML = '';
      var recs = Array.isArray(c.recipients) ? c.recipients : [];
      if (!recs.length && c.chatId) recs = [{ name: '', chatId: c.chatId }];
      if (!recs.length) recs = [{ name: '', chatId: '' }];
      recs.forEach(function (r) { addRow(r.name || '', r.chatId || ''); });
      els.enabled.checked = c.enabled !== false && Boolean(c.botToken || recs.some(function (r) { return r.chatId; }));
      els.manual.checked = data.manualRun !== false;
      var filled = recs.filter(function (r) { return r.chatId; }).length;
      show(c.botToken && filled ? 'Бот настроен, получателей: ' + filled + '.' : 'Бот пока не настроен — укажите токен и хотя бы одного получателя.', true);
    } catch (err) { show('Не удалось загрузить настройки: ' + (err.message || err), false); }
  }

  els.add.addEventListener('click', function () {
    var row = addRow('', '');
    var inp = row.querySelector('[data-field="chatId"]');
    if (inp) inp.focus();
  });

  els.form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var recipients = collect();
    if (els.enabled.checked && !recipients.length) { show('Добавьте хотя бы одного получателя (Chat ID) или выключите уведомления.', false); return; }
    els.save.disabled = true; show('Сохраняем…', true);
    try {
      var data = await api('/telegram/config', { method: 'POST', body: {
        botToken: els.token.value.trim(), recipients: recipients,
        enabled: els.enabled.checked, manualRun: els.manual.checked
      } });
      var saved = (data.config && Array.isArray(data.config.recipients)) ? data.config.recipients : recipients;
      els.list.innerHTML = '';
      if (!saved.length) saved = [{ name: '', chatId: '' }];
      saved.forEach(function (r) { addRow(r.name || '', r.chatId || ''); });
      var n = saved.filter(function (r) { return r.chatId; }).length;
      show(data.config && data.config.enabled && data.config.botToken && n ? 'Настройки сохранены, уведомления включены. Получателей: ' + n + '.' : 'Настройки сохранены.', true);
    } catch (err) { show('Ошибка: ' + (err.message || err), false); }
    finally { els.save.disabled = false; }
  });

  els.test.addEventListener('click', async function () {
    els.test.disabled = true; show('Отправляем…', true);
    try {
      var data = await api('/telegram/test', { method: 'POST', body: {} });
      show(data.message || (data.sent ? 'Отправлено.' : 'Не отправлено.'), Boolean(data.sent));
    } catch (err) { show('Ошибка: ' + (err.message || err), false); }
    finally { els.test.disabled = false; }
  });
  load();
})();

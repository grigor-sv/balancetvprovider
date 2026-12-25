(function () {
  'use strict';
  var BASE = String(window.NTVPLUS_BASE || '/ntvplus').replace(/\/+$/, '');
  var API = BASE + '/api';
  function byId(id) { return document.getElementById(id); }
  var els = { add: byId('addUserBtn'), list: byId('usersList'), msg: byId('usersMsg') };
  if (!els.add || !els.list) return;
  var state = { users: [], objects: [] };

  function csrf() { var m = document.querySelector('meta[name="csrf-token"]'); return m ? m.getAttribute('content') || '' : ''; }
  function show(text, ok) { els.msg.textContent = text || ''; els.msg.className = ok === false ? 'ntv-info-err' : 'ntv-info-ok'; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  async function api(path, opts) {
    opts = opts || {};
    var headers = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.method && opts.method !== 'GET') headers['X-CSRF-Token'] = csrf();
    var res = await fetch(API + path, { method: opts.method || 'GET', credentials: 'same-origin', headers: headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined, cache: 'no-store' });
    var data = null;
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok || !data || data.ok === false) throw new Error((data && data.error) || ('Ошибка ' + res.status));
    return data;
  }

  function renderObjectsChecks(container, selectedIds, disabled) {
    var set = {};
    (selectedIds || []).forEach(function (id) { set[String(id)] = true; });
    if (!state.objects.length) { container.innerHTML = '<div class="ntv-field-hint">Объектов пока нет — права «Все объекты» будут действовать и для новых объектов.</div>'; return; }
    container.innerHTML = state.objects.map(function (o) {
      var checked = set[String(o.id)] ? ' checked' : '';
      var dis = disabled ? ' disabled' : '';
      return '<label class="ntv-check user-obj-check"><input type="checkbox" data-object-id="' + esc(o.id) + '"' + checked + dis + '> <span>' + esc(o.name) + '</span></label>';
    }).join('');
  }

  function card(user) {
    var isNew = !user || !user.id;
    var u = user || { id: '', login: '', name: '', role: 'user', enabled: true, objectScope: 'all', objectIds: [] };
    var el = document.createElement('div');
    el.className = 'ntv-info-card user-card' + (isNew ? ' is-new' : '');
    el.setAttribute('data-id', u.id || '');
    var radioName = 'userScope_' + (u.id || 'new_' + Date.now());
    var scopeIsSelected = u.objectScope === 'selected';
    el.innerHTML =
      '<div class="user-card-head">' +
        '<div><h3 class="user-card-title">' + (isNew ? 'Новый пользователь' : esc(u.name || u.login)) + '</h3><div class="ntv-field-hint">' + (isNew ? 'Заполните карточку и нажмите «Сохранить».' : 'Логин: ' + esc(u.login) + ' · роль: ' + (u.role === 'admin' ? 'администратор' : 'пользователь')) + '</div></div>' +
        (isNew ? '' : '<button type="button" class="btn user-delete" title="Удалить пользователя">Удалить</button>') +
      '</div>' +
      '<div class="ntv-form-grid user-card-grid">' +
        '<div><label>Имя</label><input type="text" data-field="name" maxlength="80" value="' + esc(u.name || '') + '" placeholder="Например: Бухгалтер Иванова"></div>' +
        '<div><label>Логин</label><input type="text" data-field="login" maxlength="32" value="' + esc(u.login || '') + '" placeholder="латиница, цифры, . _ -" autocomplete="off"></div>' +
        '<div><label>' + (isNew ? 'Пароль' : 'Новый пароль (необязательно)') + '</label><input type="password" data-field="password" maxlength="72" placeholder="' + (isNew ? 'не короче 4 символов' : 'оставьте пустым — без изменений') + '" autocomplete="new-password"></div>' +
        '<div><label>Роль</label><select data-field="role"><option value="user"' + (u.role !== 'admin' ? ' selected' : '') + '>Пользователь</option><option value="admin"' + (u.role === 'admin' ? ' selected' : '') + '>Администратор</option></select></div>' +
      '</div>' +
      '<div class="user-access">' +
        '<label class="ntv-check"><input type="checkbox" data-field="enabled"' + (u.enabled !== false ? ' checked' : '') + '> <span>Доступ разрешён (пользователь может входить)</span></label>' +
        '<div class="user-scope-row">' +
          '<span class="user-scope-label">Права на объекты:</span>' +
          '<label class="ntv-check"><input type="radio" name="' + radioName + '" data-field="scope" value="all"' + (!scopeIsSelected ? ' checked' : '') + '> <span>Все объекты (включая новые)</span></label>' +
          '<label class="ntv-check"><input type="radio" name="' + radioName + '" data-field="scope" value="selected"' + (scopeIsSelected ? ' checked' : '') + '> <span>Только выбранные объекты</span></label>' +
        '</div>' +
        '<div class="user-objects" data-field="objects"></div>' +
      '</div>' +
      '<div class="ntv-form-actions">' +
        '<button type="button" class="btn primary user-save">Сохранить</button>' +
        (isNew ? '<button type="button" class="btn user-cancel">Отмена</button>' : '') +
      '</div>';

    var objectsBox = el.querySelector('[data-field="objects"]');
    renderObjectsChecks(objectsBox, u.objectIds, !scopeIsSelected);
    el.querySelectorAll('[data-field="scope"]').forEach(function (r) {
      r.addEventListener('change', function () {
        var mode = (el.querySelector('[data-field="scope"]:checked') || {}).value || 'all';
        renderObjectsChecks(objectsBox, mode === 'selected' ? collectedObjectIds(objectsBox) : [], mode === 'all');
      });
    });
    function collectedObjectIds(box) {
      return Array.prototype.slice.call(box.querySelectorAll('input[data-object-id]:checked')).map(function (i) { return i.getAttribute('data-object-id'); });
    }
    el.querySelector('.user-save').addEventListener('click', async function () {
      var btn = this;
      var name = el.querySelector('[data-field="name"]').value.trim();
      var login = el.querySelector('[data-field="login"]').value.trim().toLowerCase();
      var password = el.querySelector('[data-field="password"]').value;
      var role = el.querySelector('[data-field="role"]').value;
      var enabled = el.querySelector('[data-field="enabled"]').checked;
      var scopeEl = el.querySelector('[data-field="scope"]:checked');
      var objectScope = scopeEl ? scopeEl.value : 'all';
      var objectIds = objectScope === 'selected' ? collectedObjectIds(objectsBox) : [];
      if (!/^[a-z0-9._-]{2,32}$/.test(login)) { show('Логин: 2–32 символа, латиница, цифры, точка, дефис, подчёркивание.', false); return; }
      if (isNew && password.length < 4) { show('Пароль должен быть не короче 4 символов.', false); return; }
      if (password && password.length < 4) { show('Новый пароль должен быть не короче 4 символов (или оставьте поле пустым).', false); return; }
      if (objectScope === 'selected' && !objectIds.length) { show('Выберите хотя бы один объект или укажите «Все объекты».', false); return; }
      var body = { name: name, login: login, role: role, enabled: enabled, objectScope: objectScope, objectIds: objectIds };
      if (password) body.password = password;
      btn.disabled = true; show('Сохраняем…', true);
      try {
        var data;
        if (u.id) data = await api('/users/' + encodeURIComponent(u.id), { method: 'PATCH', body: body });
        else data = await api('/users', { method: 'POST', body: body });
        state.users = data.users || state.users;
        render();
        show(u.id ? 'Пользователь сохранён.' : 'Пользователь создан.', true);
      } catch (err) { show('Ошибка: ' + (err.message || err), false); }
      finally { btn.disabled = false; }
    });
    var delBtn = el.querySelector('.user-delete');
    if (delBtn) delBtn.addEventListener('click', async function () {
      if (!window.confirm('Удалить пользователя «' + (u.name || u.login) + '»?')) return;
      try {
        var data = await api('/users/' + encodeURIComponent(u.id), { method: 'DELETE' });
        state.users = data.users || [];
        render();
        show('Пользователь удалён.', true);
      } catch (err) { show('Ошибка: ' + (err.message || err), false); }
    });
    var cancelBtn = el.querySelector('.user-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { el.remove(); });
    return el;
  }

  function render() {
    els.list.innerHTML = '';
    state.users.forEach(function (u) { els.list.appendChild(card(u)); });
  }
  async function load() {
    try {
      var data = await api('/users');
      state.users = data.users || [];
      state.objects = data.objects || [];
      render();
    } catch (err) { show('Не удалось загрузить пользователей: ' + (err.message || err), false); }
  }
  els.add.addEventListener('click', function () {
    var existing = els.list.querySelector('.user-card.is-new');
    if (existing) { existing.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    var c = card(null);
    els.list.insertBefore(c, els.list.firstChild);
    c.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  load();
})();

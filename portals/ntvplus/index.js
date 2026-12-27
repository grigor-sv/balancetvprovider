'use strict';

/**
 * Портал «НТВ-ПЛЮС»: ведомости по объектам без личного кабинета.
 *
 * Проверка идёт только через публичную форму «Быстрая проверка баланса»
 * (номер договора/карты + фамилия). Логин и пароль НТВ-ПЛЮС не используются.
 */

const fs = require('fs');
const path = require('path');
const express = require('express');
const cron = require('node-cron');
const { registerPortalPerms, requirePortal } = require('../../core/lib/permissions');
const { layout, DEFAULT_ACCENT, normalizeHex } = require('../../core/lib/layout');
const { listPortals } = require('../../core/lib/portal_registry');
const { readCore, logEvent } = require('../../core/lib/store');
const { isAdmin } = require('../../core/lib/middleware');
const { notifyPortal, readConfig: readTelegramConfig, saveConfig: saveTelegramConfig } = require('../../core/lib/telegram-notify');
const { NtvError, createNtvClient } = require('./lib/client');
const {
  DEFAULT_TIMEZONE, nowIso, newId, loadState, updateState, syncPackages, normalizePackage, cleanPackageName,
  syncSubscribers, cleanSubscriberName, pushConsole, localDateOf, priceEntryAt,
} = require('./lib/store');
const { runChecks, stopRun, isRunning, getRunInfo, enqueuePortalRequest, checkDelayMsFromSettings, formatDelayDuration } = require('./lib/engine');
const { buildWorkbook, filterStateForScreen } = require('./lib/xlsx');
const usersLib = require('../../core/lib/users');

registerPortalPerms({
  'portal.ntvplus': 'Доступ к порталу «НТВ-ПЛЮС» (ведомости объектов, проверка баланса, планировщик)',
});

const scheduledTasks = new Map();
const ASSET_VERSION = '120';

function reqUser(req) { return (req && req.session && req.session.user) || {}; }
function userIsAdmin(req) { const u = reqUser(req); return !u || !u.role || u.role === 'admin'; }
function allowedObjectIdSet(req) {
  const u = reqUser(req);
  if (!u || !u.role || u.role === 'admin' || u.objectScope !== 'selected') return null;
  return new Set((u.objectIds || []).map(String));
}
function canObject(req, state, objId) {
  const set = allowedObjectIdSet(req);
  if (!set) return true;
  return Boolean(state && state.objects && state.objects.some((o) => String(o.id) === String(objId) && set.has(String(o.id))));
}
function accessibleObjects(req, state) {
  const set = allowedObjectIdSet(req);
  if (!set) return state.objects || [];
  return (state.objects || []).filter((o) => set.has(String(o.id)));
}
function reqLang(req) {
  return /(?:^|;\s*)ntvplus_lang=en(?:;|$)/.test(String((req && req.headers && req.headers.cookie) || '')) ? 'en' : 'ru';
}
function forbidden(message) { return new NtvError('forbidden', message || 'Недостаточно прав для доступа к этому объекту.'); }
function requireAdmin(req) { if (!userIsAdmin(req)) throw forbidden('Действие доступно только администратору портала.'); }
function requireObjectAccess(req, state, objId) {
  if (!canObject(req, state, objId)) throw forbidden('Нет прав на доступ к объекту «' + (objId || '') + '».');
}

function validationError(message) {
  return new NtvError('validation', message);
}

function cleanText(value, max) {
  return String(value ?? '')
    .replace(/\r/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);
}

function normalizeQuery(value) {
  return String(value ?? '').replace(/[\s-]+/g, '');
}

function validateQuery(query) {
  const id = normalizeQuery(query);
  const isContract = /^\d{10}$/.test(id);
  const isCard = /^\d{12}$/.test(id) || (/[A-Za-zА-Яа-яЁё]/.test(id) && /^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(id));
  if (!isContract && !isCard) {
    throw validationError('Введите 10 цифр номера договора или номер карты: 12 цифр либо буквы и цифры (4–32 символа).');
  }
  return id;
}

function queryLooksLikeCard(query) {
  const id = normalizeQuery(query);
  return /^\d{12}$/.test(id) || (/[A-Za-zА-Яа-яЁё]/.test(id) && /^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(id));
}

function validateLastname(value) {
  const lastname = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!lastname) return '';
  if (lastname.length > 60 || !/^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё'’\-\s]*$/.test(lastname)) {
    throw validationError('Фамилия указана некорректно: используйте буквы, пробел и дефис (до 60 символов).');
  }
  return lastname;
}

function validatePlan(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/\s+/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 1e9) {
    throw validationError('План на год должен быть числом от 0 до 1 000 000 000 ₽.');
  }
  return Math.round(n * 100) / 100;
}

function validatePlanComponent(value, label) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const n = Number(String(value).replace(/\s+/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 1e9) {
    throw validationError(`${label}: сумма должна быть числом от 0 до 1 000 000 000 ₽.`);
  }
  return Math.round(n * 100) / 100;
}

function sumPlanComponents(tvAnnual, extraAnnual, extraArchiveAnnual) {
  const values = [tvAnnual, extraAnnual, extraArchiveAnnual].filter((v) => v !== null);
  return values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) * 100) / 100 : null;
}

function validateObjectInput(body) {
  const name = cleanText(body && body.name, 120);
  if (name.length < 2) throw validationError('Укажите название объекта (минимум 2 символа).');
  return { name, note: cleanText(body && body.note, 500) };
}

function validateCardNumber(value) {
  const card = String(value || '').replace(/[\s-]+/g, '').trim();
  if (!card) return '';
  if (!/^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(card)) {
    throw validationError('Номер карты может содержать цифры и буквы (4–32 символа).');
  }
  return card;
}

function validateEmail(value) {
  const email = String(value || '').trim();
  if (!email) return '';
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw validationError('Укажите корректный e-mail (например, ntv12@nole.ru).');
  }
  return email;
}

function validateRecordInput(body) {
  const src = body && typeof body === 'object' ? body : {};
  const query = validateQuery(src.query);
  const explicitCard = validateCardNumber(src.cardNumber);
  const cardNumber = explicitCard || (queryLooksLikeCard(query) ? query : '');
  const ignored = src.ignored === true;
  const financeKeys = ['tvAnnual', 'extraMonthly', 'archiveMonthly', 'balanceBefore', 'smsAnnual'];
  const hasFinance = financeKeys.some((key) => Object.prototype.hasOwnProperty.call(src, key));
  let tvAnnual = null;
  let extraMonthly = null;
  let archiveMonthly = null;
  let balanceBefore = null;
  let smsAnnual = null;
  if (hasFinance) {
    tvAnnual = validatePlanComponent(src.tvAnnual, 'Общее ТВ');
    extraMonthly = validatePlanComponent(src.extraMonthly, 'ДопПакеты (в месяц)');
    archiveMonthly = validatePlanComponent(src.archiveMonthly, 'ДопПакеты-Архивные, VIP-кино (в месяц)');
    balanceBefore = validatePlanComponent(src.balanceBefore, 'Баланс до пополнения');
    smsAnnual = validatePlanComponent(src.smsAnnual, 'СМС уведомление');
  } else {
    const oldKeys = ['tvAnnual', 'extraAnnual', 'extraArchiveAnnual'];
    const hasOld = oldKeys.some((key) => Object.prototype.hasOwnProperty.call(src, key));
    if (hasOld) {
      tvAnnual = validatePlanComponent(src.tvAnnual, 'Общее ТВ');
      const oldExtra = validatePlanComponent(src.extraAnnual, 'ДопПакеты');
      const oldArchive = validatePlanComponent(src.extraArchiveAnnual, 'ДопПакеты (архивные)');
      if (oldExtra !== null) extraMonthly = Math.round((oldExtra / 12) * 100) / 100;
      if (oldArchive !== null) archiveMonthly = Math.round((oldArchive / 12) * 100) / 100;
    } else {
      // Обратная совместимость API: старый ручной «План на год» кладём в «Общее ТВ».
      tvAnnual = validatePlan(src.planAnnual);
    }
  }
  const extraAnnual = extraMonthly === null ? null : Math.round(extraMonthly * 12 * 100) / 100;
  const extraArchiveAnnual = archiveMonthly === null ? null : Math.round(archiveMonthly * 12 * 100) / 100;
  const hasPlan = tvAnnual !== null || extraAnnual !== null || extraArchiveAnnual !== null;
  const rawPlan = hasPlan
    ? Math.round(((tvAnnual || 0) + (extraAnnual || 0) + (extraArchiveAnnual || 0)) * 100) / 100
    : null;
  const planAnnual = ignored ? 0 : rawPlan;
  return {
    query,
    cardNumber,
    lastname: validateLastname(src.lastname),
    email: validateEmail(src.email),
    ignored,
    label: cleanText(src.label, 80),
    note: cleanText(src.note, 300),
    planAnnual,
    tvAnnual,
    extraMonthly,
    archiveMonthly,
    balanceBefore,
    smsAnnual,
    extraAnnual,
    extraArchiveAnnual,
    manualPackages: validateManualPackages(src.manualPackages),
    paidYears: validatePaidYears(src.paidYears),
    nextPayDate: validateNextPayDate(src.nextPayDate),
  };
}

function validateManualPackages(value) {
  const list = Array.isArray(value) ? value : [];
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    const name = cleanPackageName(raw).slice(0, 120);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= 100) break;
  }
  return out;
}

function validatePaidYears(value) {
  const list = Array.isArray(value) ? value : [];
  const map = new Map();
  for (const item of list) {
    const year = Number(item && item.year);
    if (!Number.isInteger(year) || year < 2027 || year > 2100) {
      throw validationError('Год оплаты должен быть в диапазоне 2027–2100.');
    }
    const ts = Date.parse(String((item && (item.markedAt || item.at)) || ''));
    const markedAt = Number.isFinite(ts) ? new Date(ts).toISOString() : nowIso();
    map.set(year, { year, markedAt });
    if (map.size >= 20) break;
  }
  return Array.from(map.values()).sort((a, b) => a.year - b.year);
}

function validateNextPayDate(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw validationError('Дата следующей оплаты должна быть в формате ГГГГ-ММ-ДД.');
  }
  const d = new Date(`${s}T00:00:00Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
    throw validationError('Указана некорректная дата следующей оплаты.');
  }
  return s;
}
function normalizeRecordIds(value) {
  if (!Array.isArray(value)) throw validationError('Не выбраны договоры.');
  const ids = [...new Set(value.map((v) => String(v || '').trim()).filter(Boolean))];
  if (!ids.length) throw validationError('Не выбраны договоры.');
  if (ids.length > 1000) throw validationError('Слишком много договоров за один раз (максимум 1000).');
  return ids;
}

function validateSettings(body) {
  const src = body && typeof body === 'object' ? body : {};
  const timezone = String(src.timezone || DEFAULT_TIMEZONE).trim();
  try {
    new Intl.DateTimeFormat('ru-RU', { timeZone: timezone }).format(new Date());
  } catch {
    throw validationError('Неизвестный часовой пояс. Пример: Europe/Moscow.');
  }
  const days = Number(src.expiryWarningDays);
  if (!Number.isInteger(days) || days < 0 || days > 365) {
    throw validationError('Порог предупреждения о сроке должен быть целым числом от 0 до 365 дней.');
  }
  const rawDelay = src.checkDelaySec;
  const delaySec = rawDelay === undefined || rawDelay === null || String(rawDelay).trim() === '' ? 10 : Number(rawDelay);
  if (!Number.isInteger(delaySec) || delaySec < 0 || delaySec > 600) {
    throw validationError('Пауза между запросами к НТВ-ПЛЮС должна быть целым числом от 0 до 600 секунд.');
  }
  const accentColor = normalizeHex(src.accentColor || DEFAULT_ACCENT);
  return {
    timezone,
    accentColor,
    expiryWarningDays: days,
    checkDelaySec: delaySec,
  };
}

function validateScheduleInput(body) {
  const src = body && typeof body === 'object' ? body : {};
  const name = cleanText(src.name, 80);
  if (name.length < 2) throw validationError('Укажите название задания (минимум 2 символа).');
  const time = String(src.time || '').trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw validationError('Укажите время в формате ЧЧ:ММ.');
  const days = Array.isArray(src.days)
    ? [...new Set(src.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))]
    : [];
  if (!days.length) throw validationError('Выберите хотя бы один день недели.');
  days.sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  return {
    name,
    time,
    days,
    objectId: src.objectId ? String(src.objectId) : null,
    telegram: src.telegram === true,
    enabled: src.enabled === true,
  };
}

function scheduleToCron(job) {
  const [hh, mm] = String(job.time).split(':').map(Number);
  return `${mm} ${hh} * * ${job.days.join(',')}`;
}

function stopScheduledTasks() {
  for (const task of scheduledTasks.values()) {
    try { task.stop(); } catch { /* ignore */ }
    try { if (typeof task.destroy === 'function') task.destroy(); } catch { /* ignore */ }
  }
  scheduledTasks.clear();
}

async function runScheduleJob(jobId, { trigger = 'schedule', actor = 'scheduler' } = {}) {
  const snapshot = await loadState();
  const job = snapshot.schedules.find((s) => s.id === jobId);
  if (!job) throw new NtvError('not_found', 'Задание планировщика не найдено.');
  try {
    const out = await runChecks({
      objectIds: job.objectId ? [job.objectId] : null,
      trigger,
      actor,
      notifyEnabled: job.telegram,
    });
    await updateState((state) => {
      const s = state.schedules.find((x) => x.id === jobId);
      if (s) {
        s.lastRunAt = out.run.at;
        s.lastRunStatus = out.run.errors === 0 ? 'ok' : (out.run.ok > 0 ? 'partial' : 'error');
        s.lastRunSummary = {
          total: out.run.total,
          ok: out.run.ok,
          errors: out.run.errors,
          eventCount: out.run.eventCount,
          newEventCount: out.run.newEventCount,
          notified: out.run.notified,
          message: out.run.errors === out.run.total ? 'Ошибка проверки' : '',
        };
      }
      return state;
    });
    return out;
  } catch (error) {
    if (!(error instanceof NtvError && error.code === 'busy')) {
      const message = (error && (error.userMessage || error.message)) || 'Ошибка проверки';
      await updateState((state) => {
        const s = state.schedules.find((x) => x.id === jobId);
        if (s) {
          s.lastRunAt = nowIso();
          s.lastRunStatus = 'error';
          s.lastRunSummary = {
            total: 0, ok: 0, errors: 1, eventCount: 0, newEventCount: 0, notified: false, message: String(message).slice(0, 300),
          };
        }
        return state;
      });
    }
    throw error;
  }
}

function syncScheduler(schedules, timezone) {
  stopScheduledTasks();
  for (const job of schedules || []) {
    if (!job.enabled) continue;
    const expr = scheduleToCron(job);
    if (!cron.validate(expr)) {
      console.warn(`[ntvplus] scheduler: invalid cron for job ${job.id}: ${expr}`);
      continue;
    }
    const task = cron.schedule(expr, () => {
      if (isRunning()) {
        console.log(`[ntvplus] scheduler: skip "${job.name}" — проверка уже выполняется`);
        return;
      }
      void runScheduleJob(job.id, { trigger: 'schedule', actor: 'scheduler' })
        .then((out) => {
          const r = out.run;
          console.log(`[ntvplus] scheduler "${job.name}": objects=${r.objectIds.length} total=${r.total} ok=${r.ok} errors=${r.errors} events=${r.eventCount} new=${r.newEventCount}`);
        })
        .catch((error) => {
          if (!(error instanceof NtvError && (error.code === 'validation' || error.code === 'busy'))) {
            console.warn(`[ntvplus] scheduler "${job.name}" failed:`, error.message || error);
          }
        });
    }, { scheduled: true, timezone: timezone || DEFAULT_TIMEZONE });
    scheduledTasks.set(job.id, task);
  }
}

async function buildOverview(req) {
  const state = await loadState();
  const tg = readTelegramConfig();
  const admin = !req || userIsAdmin(req);
  const u = req ? reqUser(req) : {};
  const objects = req ? accessibleObjects(req, state) : state.objects;
  return {
    ok: true,
    objects,
    schedules: admin ? state.schedules : [],
    settings: state.settings,
    history: state.history,
    packages: state.packages || [],
    subscribers: state.subscribers || [],
    running: isRunning(),
    telegramConfigured: admin ? Boolean(tg.enabled && tg.botToken && Array.isArray(tg.recipients) && tg.recipients.length > 0) : false,
    isAdmin: admin,
    currentUser: {
      login: u.login || 'admin',
      name: u.name || 'Администратор',
      role: admin ? 'admin' : 'user',
      objectScope: u.objectScope || 'all',
      objectIds: Array.isArray(u.objectIds) ? u.objectIds : [],
    },
    serverTime: nowIso(),
  };
}

function packagesWithUsage(state) {
  const usage = new Map();
  for (const obj of state.objects || []) {
    for (const rec of obj.records || []) {
      if (rec.ignored === true) continue;
      const names = [
        ...(rec.result && Array.isArray(rec.result.packages) ? rec.result.packages : []),
        ...(Array.isArray(rec.manualPackages) ? rec.manualPackages : []),
      ];
      const seen = new Set();
      for (const rawName of names) {
        const key = cleanPackageName(rawName).toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        let entry = usage.get(key);
        if (!entry) {
          entry = { count: 0, objects: new Set() };
          usage.set(key, entry);
        }
        entry.count += 1;
        entry.objects.add(obj.name);
      }
    }
  }
  return (state.packages || []).map((pkg) => {
    const entry = usage.get(pkg.name.toLowerCase()) || { count: 0, objects: new Set() };
    return { ...pkg, count: entry.count, objectNames: Array.from(entry.objects) };
  });
}

function subscribersWithUsage(state) {
  const subs = (state.subscribers || []).map((s) => ({ ...s, count: 0, objects: [] }));
  const index = new Map();
  for (const s of subs) {
    index.set(cleanSubscriberName(s.name).toLowerCase(), s);
  }
  for (const obj of state.objects || []) {
    for (const rec of obj.records || []) {
      const name = cleanSubscriberName(rec.lastname);
      if (!name) continue;
      const sub = index.get(name.toLowerCase());
      if (!sub) continue;
      sub.count += 1;
      if (!sub.objects.includes(obj.name)) sub.objects.push(obj.name);
    }
  }
  return subs;
}

const ERROR_STATUS = {
  forbidden: 403,
  validation: 400,
  busy: 409,
  rate_limit: 429,
  not_found: 404,
  upstream: 422,
  parse: 502,
  blocked: 503,
  upstream_unavailable: 502,
  network: 502,
  timeout: 504,
  unsafe_url: 502,
  internal: 500,
};

function sendError(res, error) {
  const known = error instanceof NtvError;
  const code = known ? error.code : 'internal';
  res.status(ERROR_STATUS[code] || 500).json({
    ok: false,
    error: known ? error.userMessage : 'Внутренняя ошибка портала НТВ-ПЛЮС.',
    code,
  });
}

function audit(req, action, ok, msg) {
  void logEvent({
    action,
    ok,
    msg,
    section: 'portal',
    portal: 'ntvplus',
    user: (req.session && req.session.user && req.session.user.login) || null,
  }).catch(() => {});
}

module.exports = async function ntvplusPortal({ portalId } = {}) {
  const id = portalId || 'ntvplus';
  const base = `/${id}`;

  try {
    const st = await loadState();
    syncScheduler(st.schedules, st.settings.timezone);
  } catch (error) {
    console.warn('[ntvplus] schedule init:', error.message || error);
  }

  const R = express.Router();

  R.use(requirePortal(id));
  R.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });
  R.use((req, res, next) => {
    if (req.method === 'GET' && req.originalUrl === base) {
      return res.redirect(302, `${base}/?v=${ASSET_VERSION}`);
    }
    next();
  });

  R.get(['/', ''], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = fs.readFileSync(path.join(__dirname, 'views', 'body.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'BalanceTVProvider',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Учет договоров · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/history', '/history/'], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = fs.readFileSync(path.join(__dirname, 'views', 'history.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · история проверок',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'История проверок · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/packages', '/packages/'], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = fs.readFileSync(path.join(__dirname, 'views', 'packages.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · справочник пакетов',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Справочник пакетов · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/subscribers', '/subscribers/'], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = fs.readFileSync(path.join(__dirname, 'views', 'subscribers.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · справочник абонентов',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Справочник абонентов · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/telegram', '/telegram/'], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      if (!isAdmin(req)) return res.redirect(base + '/');
      const template = fs.readFileSync(path.join(__dirname, 'views', 'telegram.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · Telegram-уведомления',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Telegram-уведомления · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/help', '/help/'], async (req, res, next) => {
    try {
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = (reqLang(req) === 'en' ? fs.readFileSync(path.join(__dirname, 'views', 'help.en.html'), 'utf8') : fs.readFileSync(path.join(__dirname, 'views', 'help.html'), 'utf8'));
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · справка и описание',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Справка и описание · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.get(['/users', '/users/'], async (req, res, next) => {
    try {
      if (!isAdmin(req)) return res.redirect(base + '/');
      const [portals, core] = await Promise.all([listPortals(), readCore()]);
      const st = await loadState();
      const template = fs.readFileSync(path.join(__dirname, 'views', 'users.html'), 'utf8');
      const content = template
        .replace(/__NTVPLUS_BASE__/g, base)
        .replace(/__NTVPLUS_BASE_JSON__/g, JSON.stringify(base).replace(/</g, '\\u003c'));
      res.setHeader('Clear-Site-Data', '"cache"');
      res.type('html').send(layout({
        title: 'НТВ-ПЛЮС · пользователи и права',
        user: req.session.user,
        content,
        section: 'main',
        portalId: id,
        portals,
        isAdmin: isAdmin(req),
        csrf: res.locals.csrf || '',
        siteName: core.settings && core.settings.siteName,
        headerSubOverride: 'Пользователи и права · НТВ-ПЛЮС',
        hideReadonlyBanner: true,
        lang: reqLang(req),
        currentUrl: req.originalUrl || base + '/',
        accentColor: normalizeHex((st.settings && st.settings.accentColor) || DEFAULT_ACCENT),
      }));
    } catch (error) {
      next(error);
    }
  });

  R.use(express.static(path.join(__dirname, 'public'), {
    index: false,
    maxAge: 0,
    etag: false,
    lastModified: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    },
  }));

  const COLUMN_KEYS = new Set(['object', 'label', 'card', 'contract', 'lastname', 'email', 'status', 'events', 'packages', 'smsInfo', 'checked', 'paidUntil', 'balance', 'plan', 'toPay', 'toPayRound']);

  R.post('/api/accent', async (req, res) => {
    try {
      const color = normalizeHex(req.body && req.body.accentColor);
      await updateState((state) => {
        state.settings = { ...(state.settings || {}), accentColor: color };
        return state;
      });
      res.json({ ok: true, accentColor: color });
    } catch (error) {
      sendError(res, error);
    }
  });

  async function sanitizeUserPayload(body) {
    const out = { ...(body && typeof body === 'object' ? body : {}) };
    if (Array.isArray(out.objectIds)) {
      const st = await loadState();
      const known = new Set((st.objects || []).map((o) => String(o.id)));
      out.objectIds = out.objectIds.map(String).filter((x) => known.has(x));
    }
    return out;
  }

  R.get('/api/users', async (req, res) => {
    try {
      requireAdmin(req);
      const st = await loadState();
      res.json({
        ok: true,
        users: usersLib.readUsers().map(usersLib.publicUser),
        objects: (st.objects || []).map((o) => ({ id: o.id, name: o.name })),
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/users', async (req, res) => {
    try {
      requireAdmin(req);
      const payload = await sanitizeUserPayload(req.body);
      const created = usersLib.createUser(payload);
      audit(req, 'ntvplus_user_create', true, `NTV+ user created: ${created.login}`);
      res.json({ ok: true, user: created, users: usersLib.readUsers().map(usersLib.publicUser) });
    } catch (error) {
      res.status(400).json({ ok: false, error: String((error && error.message) || error) });
    }
  });

  R.patch('/api/users/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const payload = await sanitizeUserPayload(req.body);
      const updated = usersLib.updateUser(req.params.id, payload);
      audit(req, 'ntvplus_user_update', true, `NTV+ user updated: ${updated.login}`);
      res.json({ ok: true, user: updated, users: usersLib.readUsers().map(usersLib.publicUser) });
    } catch (error) {
      res.status(400).json({ ok: false, error: String((error && error.message) || error) });
    }
  });

  R.delete('/api/users/:id', async (req, res) => {
    try {
      requireAdmin(req);
      usersLib.deleteUser(req.params.id);
      audit(req, 'ntvplus_user_delete', true, 'NTV+ user deleted');
      res.json({ ok: true, users: usersLib.readUsers().map(usersLib.publicUser) });
    } catch (error) {
      res.status(400).json({ ok: false, error: String((error && error.message) || error) });
    }
  });

  R.get('/api/columns', async (req, res) => {
    try {
      const login = String((req.session && req.session.user && req.session.user.login) || 'default');
      const state = await loadState();
      const prefs = state.columnPrefs || {};
      const saved = Object.prototype.hasOwnProperty.call(prefs, login);
      const hidden = saved && Array.isArray(prefs[login]) ? prefs[login].filter((key) => COLUMN_KEYS.has(key)) : [];
      res.json({ ok: true, saved, hidden });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.put('/api/columns', async (req, res) => {
    try {
      const login = String((req.session && req.session.user && req.session.user.login) || 'default');
      const hidden = Array.isArray(req.body && req.body.hidden)
        ? [...new Set(req.body.hidden.map(String).filter((key) => COLUMN_KEYS.has(key)))]
        : [];
      await updateState((state) => {
        state.columnPrefs = state.columnPrefs && typeof state.columnPrefs === 'object' ? state.columnPrefs : {};
        state.columnPrefs[login] = hidden;
      });
      res.json({ ok: true, hidden });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/overview', async (req, res) => {
    try {
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  /** Даты, за которые есть снимки балансов (для календаря). */
  R.get('/api/balance-dates', async (_req, res) => {
    try {
      const state = await loadState();
      const dates = new Set();
      let snapshots = 0;
      for (const obj of state.objects || []) {
        for (const rec of obj.records || []) {
          for (const snap of rec.balanceHistory || []) {
            if (snap && snap.date) { dates.add(snap.date); snapshots += 1; }
          }
        }
      }
      res.json({ ok: true, dates: Array.from(dates).sort(), snapshots });
    } catch (error) {
      sendError(res, error);
    }
  });

  /** Отчёт по балансам всех договоров на выбранную дату (YYYY-MM-DD). */
  R.get('/api/balance-report', async (req, res) => {
    try {
      const date = String(req.query.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw validationError('Укажите дату отчёта.');
      const objectFilter = req.query.objectId && req.query.objectId !== '__all__' ? String(req.query.objectId) : null;
      const state = await loadState();
      if (objectFilter && !state.objects.some((o) => o.id === objectFilter)) throw validationError('Выбранный объект не найден.');
      const rows = [];
      let sum = 0;
      let withoutBalance = 0;
      let sumCurrent = 0;
      let withCurrent = 0;
      for (const obj of state.objects || []) {
        if (objectFilter && obj.id !== objectFilter) continue;
        for (const rec of obj.records || []) {
          const list = Array.isArray(rec.balanceHistory) ? rec.balanceHistory : [];
          const snap = list.find((s) => s && s.date === date);
          if (!snap) continue;
          const amount = Number(snap.amount);
          const hasAmount = Number.isFinite(amount);
          if (hasAmount) sum += amount; else withoutBalance += 1;
          let currentAmount = null;
          if (rec.result && rec.result.balance && Number.isFinite(Number(rec.result.balance.amount))) {
            currentAmount = Math.round(Number(rec.result.balance.amount) * 100) / 100;
          } else if (Array.isArray(rec.balanceHistory) && rec.balanceHistory.length) {
            const lastSnap = rec.balanceHistory[rec.balanceHistory.length - 1];
            if (lastSnap && Number.isFinite(Number(lastSnap.amount))) currentAmount = Math.round(Number(lastSnap.amount) * 100) / 100;
          }
          if (currentAmount !== null) { sumCurrent += currentAmount; withCurrent += 1; }
          rows.push({
            objectId: obj.id,
            objectName: obj.name || '',
            recordId: rec.id,
            label: rec.label || '',
            query: rec.query || '',
            cardNumber: rec.cardNumber || '',
            lastname: rec.lastname || '',
            ignored: rec.ignored === true,
            amount: hasAmount ? Math.round(amount * 100) / 100 : null,
            currentAmount,
            status: snap.status || '',
            at: snap.at || null,
          });
        }
      }
      res.json({
        ok: true,
        date,
        rows,
        totals: {
          count: rows.length,
          withAmount: rows.length - withoutBalance,
          withoutBalance,
          sum: Math.round(sum * 100) / 100,
          withCurrent,
          sumCurrent: Math.round(sumCurrent * 100) / 100,
        },
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/console', async (req, res) => {
    try {
      const state = await loadState();
      const since = String(req.query.since || '');
      let entries = Array.isArray(state.console) ? state.console : [];
      if (since) entries = entries.filter((e) => e && String(e.at || '') > since);
      const limit = Math.min(400, Math.max(1, Number(req.query.limit) || 300));
      entries = entries.slice(-limit);
      res.json({
        ok: true,
        entries,
        run: getRunInfo(),
        delaySec: state.settings && state.settings.checkDelaySec,
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/console', async (req, res) => {
    try {
      requireAdmin(req);
      await updateState((state) => { state.console = []; });
      res.json({ ok: true, entries: [], run: getRunInfo() });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/history', async (_req, res) => {
    try {
      const state = await loadState();
      res.json({ ok: true, history: state.history || [] });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/history/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const entryId = String(req.params.id || '');
      let removed = 0;
      await updateState((state) => {
        const before = state.history.length;
        state.history = state.history.filter((h) => h.id !== entryId);
        removed = before - state.history.length;
        if (removed) pushConsole(state, 'info', 'История', `Удалена запись истории проверок (${entryId})`);
      });
      if (!removed) throw new NtvError('not_found', 'Запись истории не найдена. Обновите страницу.');
      audit(req, 'ntvplus_history_delete', true, 'NTV+ history entry deleted');
      res.json({ ok: true, removed, history: (await loadState()).history || [] });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/history', async (req, res) => {
    try {
      requireAdmin(req);
      let removed = 0;
      await updateState((state) => {
        removed = state.history.length;
        state.history = [];
        pushConsole(state, 'warn', 'История', `Очищена история проверок: удалено записей ${removed}`);
      });
      audit(req, 'ntvplus_history_clear', true, `NTV+ history cleared: removed=${removed}`);
      res.json({ ok: true, removed, history: [] });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/packages', async (_req, res) => {
    try {
      const state = await loadState();
      res.json({ ok: true, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/packages', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const name = cleanPackageName(body.name);
      if (name.length < 2) throw validationError('Укажите название пакета (минимум 2 символа).');
      const hasNewPrice = Object.prototype.hasOwnProperty.call(body, 'price');
      const hasMonthly = Object.prototype.hasOwnProperty.call(body, 'priceMonthly');
      const hasLegacyPrice = Object.prototype.hasOwnProperty.call(body, 'priceAnnual');
      const rawPrice = hasNewPrice ? body.price : (hasMonthly ? body.priceMonthly : body.priceAnnual);
      const price = (hasNewPrice || hasMonthly || hasLegacyPrice)
        ? validatePlanComponent(rawPrice, 'Стоимость пакета')
        : null;
  const isAnnual = body.isAnnual === true;
  const isMain = body.isMain === true;
  const isExtra = body.isExtra === true;
  const isArchive = body.isArchive === true;
  const isPromo = body.isPromo === true;
  const note = cleanText(body.note, 500);
  const priceFromRaw = String(body.priceFrom || '').trim();
  const priceFrom = /^\d{4}-\d{2}-\d{2}$/.test(priceFromRaw) ? priceFromRaw : (localDateOf(nowIso()) || new Date().toISOString().slice(0, 10));
      let created = null;
      await updateState((state) => {
        syncPackages(state);
        if (state.packages.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
          throw validationError('Пакет с таким названием уже есть в справочнике.');
        }
        const now = nowIso();
    const pkg = normalizePackage({ name, price, isAnnual, isMain, isExtra, isArchive, isPromo, note, createdAt: now, updatedAt: now, priceHistory: [{ from: priceFrom, price, isAnnual }] });
        if (!pkg) throw validationError('Не удалось создать пакет.');
        state.packages.push(pkg);
        syncPackages(state);
        created = { ...pkg };
        pushConsole(state, 'info', 'Пакет', `📦 Добавлен пакет «${pkg.name}» в справочник`);
      });
      audit(req, 'ntvplus_package_create', true, `NTV+ package created: ${created.name}`);
      const state = await loadState();
      res.json({ ok: true, package: created, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.patch('/api/packages/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const hasNewPrice = Object.prototype.hasOwnProperty.call(body, 'price');
      const hasMonthly = Object.prototype.hasOwnProperty.call(body, 'priceMonthly');
      const hasLegacyPrice = Object.prototype.hasOwnProperty.call(body, 'priceAnnual');
      const hasPrice = hasNewPrice || hasMonthly || hasLegacyPrice;
      const hasAnnual = Object.prototype.hasOwnProperty.call(body, 'isAnnual');
      const hasMain = Object.prototype.hasOwnProperty.call(body, 'isMain');
      const hasExtra = Object.prototype.hasOwnProperty.call(body, 'isExtra');
      const hasArchive = Object.prototype.hasOwnProperty.call(body, 'isArchive');
      const hasPromo = Object.prototype.hasOwnProperty.call(body, 'isPromo');
      const hasPriceFrom = Object.prototype.hasOwnProperty.call(body, 'priceFrom');
      const hasNote = Object.prototype.hasOwnProperty.call(body, 'note');
      const rawPrice = hasNewPrice ? body.price : (hasMonthly ? body.priceMonthly : body.priceAnnual);
      const price = hasPrice
        ? validatePlanComponent(rawPrice, 'Стоимость пакета')
        : null;
      const note = hasNote ? cleanText(body.note, 500) : '';
      let updated = null;
      await updateState((state) => {
        syncPackages(state);
        const pkg = state.packages.find((p) => p.id === req.params.id);
        if (!pkg) throw new NtvError('not_found', 'Пакет не найден в справочнике. Обновите страницу.');
        if (hasMain) pkg.isMain = body.isMain === true;
        if (hasExtra) pkg.isExtra = body.isExtra === true;
        if (hasArchive) pkg.isArchive = body.isArchive === true;
        if (hasPromo) pkg.isPromo = body.isPromo === true;
        if (hasPrice || hasAnnual || hasPriceFrom) {
          const fromRaw = String(body.priceFrom || '').trim();
          const from = /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? fromRaw : (localDateOf(nowIso()) || new Date().toISOString().slice(0, 10));
          const history = Array.isArray(pkg.priceHistory) ? pkg.priceHistory.slice() : [];
          const atEntry = priceEntryAt(history, from);
          const todayEntry = priceEntryAt(history, localDateOf(nowIso()) || from) || atEntry;
          const newPrice = hasPrice ? price : (atEntry ? atEntry.price : (todayEntry ? todayEntry.price : pkg.price));
          const newAnnual = hasAnnual ? body.isAnnual === true : (atEntry ? atEntry.isAnnual === true : (todayEntry ? todayEntry.isAnnual === true : pkg.isAnnual === true));
          const nextHistory = history.filter((e) => e && e.from !== from);
          nextHistory.push({ from, price: newPrice, isAnnual: newAnnual });
          nextHistory.sort((a, b) => a.from.localeCompare(b.from));
          pkg.priceHistory = nextHistory;
          const normalized = normalizePackage(pkg);
          if (normalized) Object.assign(pkg, normalized);
        }
        if (hasNote) pkg.note = note;
        pkg.updatedAt = nowIso();
        updated = { ...pkg };
        pushConsole(state, 'info', 'Пакет', `📦 Пакет «${pkg.name}»: стоимость ${pkg.price === null ? '—' : pkg.price + ' ₽'}, период ${pkg.isAnnual ? 'на год' : 'в месяц'}`);
      });
      audit(req, 'ntvplus_package_update', true, `NTV+ package updated: ${updated.name}`);
      const state = await loadState();
      res.json({ ok: true, package: updated, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  /** Добавить/обновить период стоимости пакета (действует с указанной даты). */
  R.post('/api/packages/:id/history', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const from = String(body.from || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw validationError('Укажите дату начала действия цены (ГГГГ-ММ-ДД).');
      const price = validatePlanComponent(body.price, 'Стоимость пакета');
      let updated = null;
      await updateState((state) => {
        syncPackages(state);
        const pkg = state.packages.find((p) => p.id === req.params.id);
        if (!pkg) throw new NtvError('not_found', 'Пакет не найден в справочнике. Обновите страницу.');
        const history = (Array.isArray(pkg.priceHistory) ? pkg.priceHistory.slice() : []).filter((e) => e && e.from !== from);
        history.push({ from, price, isAnnual: body.isAnnual === true });
        history.sort((a, b) => a.from.localeCompare(b.from));
        pkg.priceHistory = history;
        const normalized = normalizePackage(pkg);
        if (normalized) Object.assign(pkg, normalized);
        pkg.updatedAt = nowIso();
        updated = { ...pkg };
        pushConsole(state, 'info', 'Пакет', `📦 Пакет «${pkg.name}»: цена с ${from} — ${price === null ? '—' : price + ' ₽'} ${body.isAnnual === true ? '/год' : '/мес'}`);
      });
      audit(req, 'ntvplus_package_history', true, `NTV+ package price period saved: ${updated.name} from ${from}`);
      const state = await loadState();
      res.json({ ok: true, package: updated, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/packages/:id/history/:from', async (req, res) => {
    try {
      requireAdmin(req);
      const from = String(req.params.from || '').trim();
      let updated = null;
      await updateState((state) => {
        syncPackages(state);
        const pkg = state.packages.find((p) => p.id === req.params.id);
        if (!pkg) throw new NtvError('not_found', 'Пакет не найден в справочнике. Обновите страницу.');
        const history = (Array.isArray(pkg.priceHistory) ? pkg.priceHistory.slice() : []).filter((e) => e && e.from !== from);
        if (!history.length) {
          pkg.priceHistory = [];
          pkg.price = null;
          pkg.isAnnual = false;
          pkg.priceMonthly = null;
          pkg.priceAnnual = null;
        } else {
          pkg.priceHistory = history;
          const normalized = normalizePackage(pkg);
          if (normalized) Object.assign(pkg, normalized);
        }
        pkg.updatedAt = nowIso();
        updated = { ...pkg };
        pushConsole(state, 'info', 'Пакет', `📦 Пакет «${pkg.name}»: удалён период цены с ${from}`);
      });
      audit(req, 'ntvplus_package_history_delete', true, `NTV+ package price period deleted: ${updated.name} from ${from}`);
      const state = await loadState();
      res.json({ ok: true, package: updated, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/packages/:id', async (req, res) => {
    try {
      requireAdmin(req);
      let removed = { name: '', refs: 0 };
      await updateState((state) => {
        syncPackages(state);
        const pkg = state.packages.find((p) => p.id === req.params.id);
        if (!pkg) throw new NtvError('not_found', 'Пакет не найден в справочнике. Обновите страницу.');
        const key = String(pkg.name || '').trim().toLowerCase();
        state.packages = state.packages.filter((p) => p.id !== pkg.id);
        let refs = 0;
        for (const obj of state.objects || []) {
          for (const rec of obj.records || []) {
            if (Array.isArray(rec.manualPackages)) {
              const before = rec.manualPackages.length;
              rec.manualPackages = rec.manualPackages.filter((n) => String(n || '').trim().toLowerCase() !== key);
              refs += before - rec.manualPackages.length;
            }
            if (rec.result && Array.isArray(rec.result.packages)) {
              const before = rec.result.packages.length;
              rec.result.packages = rec.result.packages.filter((n) => String(n || '').trim().toLowerCase() !== key);
              refs += before - rec.result.packages.length;
            }
          }
        }
        syncPackages(state);
        removed = { name: pkg.name, refs };
        pushConsole(state, 'warn', 'Пакет', `🗑 Пакет «${pkg.name}» удалён из справочника${refs ? ` (ссылки в карточках убраны: ${refs})` : ''}`);
      });
      audit(req, 'ntvplus_package_delete', true, `NTV+ package deleted: ${removed.name}`);
      const state = await loadState();
      res.json({ ok: true, removed: removed.name, references: removed.refs, packages: packagesWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/subscribers', async (_req, res) => {
    try {
      const state = await loadState();
      res.json({ ok: true, subscribers: subscribersWithUsage(state) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/subscribers', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const name = cleanSubscriberName(body.name);
      if (name.length < 2) throw validationError('Укажите ФИО абонента (минимум 2 символа).');
      const note = cleanText(body.note, 500);
      await updateState((state) => {
        syncSubscribers(state);
        if (state.subscribers.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
          throw validationError('Такой абонент уже есть в справочнике.');
        }
        const now = nowIso();
        state.subscribers.push({ id: newId(), name, note, createdAt: now, updatedAt: now });
        state.hiddenSubscribers = (state.hiddenSubscribers || []).filter((n) => String(n || '').toLowerCase() !== name.toLowerCase());
        pushConsole(state, 'info', 'Абонент', `👤 Добавлен абонент «${name}»`);
      });
      audit(req, 'ntvplus_subscriber_create', true, `NTV+ subscriber created: ${name}`);
      res.json({ ok: true, subscribers: subscribersWithUsage(await loadState()) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.patch('/api/subscribers/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      let oldKey = null;
      let nextName = null;
      await updateState((state) => {
        syncSubscribers(state);
        const sub = state.subscribers.find((s) => s.id === req.params.id);
        if (!sub) throw new NtvError('not_found', 'Абонент не найден в справочнике. Обновите страницу.');
        const name = Object.prototype.hasOwnProperty.call(body, 'name') ? cleanSubscriberName(body.name) : sub.name;
        if (name.length < 2) throw validationError('Укажите ФИО абонента (минимум 2 символа).');
        const note = Object.prototype.hasOwnProperty.call(body, 'note') ? cleanText(body.note, 500) : sub.note;
        if (state.subscribers.some((s) => s.id !== sub.id && s.name.toLowerCase() === name.toLowerCase())) {
          throw validationError('Такой абонент уже есть в справочнике.');
        }
        oldKey = sub.name.toLowerCase();
        nextName = name;
        sub.name = name;
        sub.note = note;
        sub.updatedAt = nowIso();
        state.hiddenSubscribers = (state.hiddenSubscribers || []).filter((n) => String(n || '').toLowerCase() !== name.toLowerCase());
        for (const obj of state.objects) {
          for (const rec of obj.records) {
            const key = cleanSubscriberName(rec.lastname).toLowerCase();
            if (key === oldKey) {
              rec.lastname = name;
              rec.updatedAt = nowIso();
            }
          }
        }
        syncSubscribers(state);
        pushConsole(state, 'info', 'Абонент', `👤 Изменён абонент: «${oldKey}» → «${name}»`);
      });
      audit(req, 'ntvplus_subscriber_update', true, `NTV+ subscriber updated: ${nextName}`);
      res.json({ ok: true, subscribers: subscribersWithUsage(await loadState()) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/subscribers/:id', async (req, res) => {
    try {
      requireAdmin(req);
      let removed = { name: '', used: 0 };
      await updateState((state) => {
        syncSubscribers(state);
        const sub = state.subscribers.find((s) => s.id === req.params.id);
        if (!sub) throw new NtvError('not_found', 'Абонент не найден в справочнике. Обновите страницу.');
        const nameKey = cleanSubscriberName(sub.name).toLowerCase();
        let used = 0;
        for (const obj of state.objects || []) {
          for (const rec of obj.records || []) {
            if (cleanSubscriberName(rec.lastname).toLowerCase() === nameKey) used += 1;
          }
        }
        state.subscribers = state.subscribers.filter((s) => s.id !== sub.id);
        if (used > 0) {
          const hidden = new Set((state.hiddenSubscribers || []).map((n) => String(n || '').toLowerCase()));
          hidden.add(nameKey);
          state.hiddenSubscribers = Array.from(hidden);
        }
        syncSubscribers(state);
        removed = { name: sub.name, used };
        pushConsole(state, 'warn', 'Абонент', `🗑 Абонент «${sub.name}» удалён из справочника${used ? ` (в договорах остаётся ФИО, договоров: ${used})` : ''}`);
      });
      audit(req, 'ntvplus_subscriber_delete', true, `NTV+ subscriber deleted: ${removed.name}`);
      res.json({ ok: true, removed: removed.name, used: removed.used, subscribers: subscribersWithUsage(await loadState()) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/objects', async (req, res) => {
    try {
      requireAdmin(req);
      const input = validateObjectInput(req.body);
      await updateState((state) => {
        if (state.objects.some((o) => o.name.toLowerCase() === input.name.toLowerCase())) {
          throw validationError('Объект с таким названием уже есть.');
        }
        const now = nowIso();
        state.objects.push({
          id: newId(),
          name: input.name,
          note: input.note,
          createdAt: now,
          updatedAt: now,
          lastRunAt: null,
          lastRunSummary: null,
          records: [],
        });
        pushConsole(state, 'info', 'Объект', `🏢 Создан объект «${input.name}»`);
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.patch('/api/objects/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const input = validateObjectInput(req.body);
      await updateState((state) => {
        const obj = state.objects.find((o) => o.id === req.params.id);
        if (!obj) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        if (state.objects.some((o) => o.id !== obj.id && o.name.toLowerCase() === input.name.toLowerCase())) {
          throw validationError('Объект с таким названием уже есть.');
        }
        obj.name = input.name;
        obj.note = input.note;
        obj.updatedAt = nowIso();
        pushConsole(state, 'info', 'Объект', `🏢 Изменён объект: «${obj.name}»`);
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/objects/:id', async (req, res) => {
    try {
      requireAdmin(req);
      await updateState((state) => {
        const index = state.objects.findIndex((o) => o.id === req.params.id);
        if (index < 0) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        const removedObj = state.objects[index];
        pushConsole(state, 'warn', 'Объект', `🗑 Удалён объект «${removedObj.name}» вместе с договорами (${(removedObj.records || []).length})`);
        state.objects.splice(index, 1);
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/objects/:id/records', async (req, res) => {
    try {
      const __aclState = await loadState();
      requireObjectAccess(req, __aclState, req.params.id);
      const input = validateRecordInput(req.body);
      await updateState((state) => {
        const obj = state.objects.find((o) => o.id === req.params.id);
        if (!obj) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        if (input.manualPackages.length) {
          const known = new Set((state.packages || []).map((p) => String(p.name || '').trim().toLowerCase()));
          const unknown = input.manualPackages.find((name) => !known.has(name.toLowerCase()));
          if (unknown) throw validationError(`Пакета «${unknown}» нет в справочнике «Пакеты».`);
        }
        if (obj.records.some((r) => r.query === input.query && r.lastname.toLowerCase() === input.lastname.toLowerCase())) {
          throw validationError('Такой договор с этой фамилией уже внесён в ведомость объекта.');
        }
        const now = nowIso();
        obj.records.push({
          id: newId(),
          ...input,
          createdAt: now,
          updatedAt: now,
          result: null,
          events: [],
          notifiedCodes: [],
          lastCheckedAt: null,
          lastError: null,
        });
        obj.updatedAt = now;
        pushConsole(state, 'info', 'Договор', `➕ Добавлен договор «${input.label || input.query}» в объект «${obj.name}»`);
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/objects/:id/records/reorder', async (req, res) => {
    try {
      const __aclState = await loadState();
      requireObjectAccess(req, __aclState, req.params.id);
      const ids = normalizeRecordIds(req.body && req.body.recordIds);
      await updateState((state) => {
        const obj = state.objects.find((o) => o.id === req.params.id);
        if (!obj) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        const byId = new Map(obj.records.map((r) => [r.id, r]));
        if (ids.length !== obj.records.length || ids.some((id) => !byId.has(id))) {
          throw validationError('Порядок договоров устарел. Обновите страницу и повторите.');
        }
        obj.records = ids.map((id) => byId.get(id));
        obj.updatedAt = nowIso();
      });
      audit(req, 'ntvplus_records_reorder', true, 'NTV+ records reordered');
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.patch('/api/objects/:id/records/:recordId', async (req, res) => {
    try {
      const __aclState = await loadState();
      requireObjectAccess(req, __aclState, req.params.id);
      const input = validateRecordInput(req.body);
      const hasManualPackages = Boolean(req.body && Object.prototype.hasOwnProperty.call(req.body, 'manualPackages'));
      await updateState((state) => {
        const obj = state.objects.find((o) => o.id === req.params.id);
        if (!obj) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        if (hasManualPackages && input.manualPackages.length) {
          const known = new Set((state.packages || []).map((p) => String(p.name || '').trim().toLowerCase()));
          const unknown = input.manualPackages.find((name) => !known.has(name.toLowerCase()));
          if (unknown) throw validationError(`Пакета «${unknown}» нет в справочнике «Пакеты».`);
        }
        const rec = obj.records.find((r) => r.id === req.params.recordId);
        if (!rec) throw new NtvError('not_found', 'Договор не найден в ведомости. Обновите страницу.');
        if (obj.records.some((r) => r.id !== rec.id && r.query === input.query && r.lastname.toLowerCase() === input.lastname.toLowerCase())) {
          throw validationError('Такой договор с этой фамилией уже внесён в ведомость объекта.');
        }
        const identityChanged = rec.query !== input.query || rec.lastname.toLowerCase() !== input.lastname.toLowerCase();
        const oldCard = rec.cardNumber || (rec.result && rec.result.card) || (queryLooksLikeCard(rec.query) ? rec.query : '');
        const oldEmail = rec.email || '';
        const hasEmail = Boolean(req.body && Object.prototype.hasOwnProperty.call(req.body, 'email'));
        const oldIgnored = rec.ignored === true;
        const hasIgnored = Boolean(req.body && Object.prototype.hasOwnProperty.call(req.body, 'ignored'));
        const oldLabel = rec.label || rec.query;
        const oldManualPackages = Array.isArray(rec.manualPackages) ? rec.manualPackages : [];
        const hasPaidYears = Boolean(req.body && Object.prototype.hasOwnProperty.call(req.body, 'paidYears'));
        const oldPaidYears = Array.isArray(rec.paidYears) ? rec.paidYears : [];
        const hasNextPayDate = Boolean(req.body && Object.prototype.hasOwnProperty.call(req.body, 'nextPayDate'));
        const oldNextPayDate = rec.nextPayDate || null;
        Object.assign(rec, input);
        if (!hasEmail) rec.email = oldEmail;
        if (!hasIgnored) rec.ignored = oldIgnored;
        if (!hasManualPackages) rec.manualPackages = oldManualPackages;
        if (!hasPaidYears) rec.paidYears = oldPaidYears;
        if (!hasNextPayDate) rec.nextPayDate = oldNextPayDate;
        if (identityChanged) {
          rec.cardNumber = input.cardNumber || (queryLooksLikeCard(input.query) ? input.query : '');
          rec.result = null;
          rec.events = [];
          rec.notifiedCodes = [];
          rec.lastCheckedAt = null;
          rec.lastError = null;
        } else if (!rec.cardNumber) {
          rec.cardNumber = oldCard || (queryLooksLikeCard(input.query) ? input.query : '');
        }
        rec.updatedAt = nowIso();
        obj.updatedAt = rec.updatedAt;
        if (hasIgnored && oldIgnored !== (rec.ignored === true)) {
          pushConsole(state, rec.ignored ? 'warn' : 'info', rec.ignored ? 'Скрытие' : 'Возврат', rec.ignored
            ? `🙈 Договор «${rec.label || rec.query}» скрыт (OFF)`
            : `👁 Договор «${rec.label || rec.query}» возвращён в работу (ON)`);
        } else if (identityChanged) {
          pushConsole(state, 'info', 'Договор', `✏️ Изменены реквизиты договора «${oldLabel}» — результат проверки сброшен`);
        } else {
          pushConsole(state, 'info', 'Договор', `✏️ Изменён договор «${rec.label || rec.query}»`);
        }
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/objects/:id/records/:recordId/move', async (req, res) => {
    try {
      const __aclState = await loadState();
      requireObjectAccess(req, __aclState, req.params.id);
      const targetId = String((req.body && req.body.targetObjectId) || '').trim();
      if (!targetId) throw validationError('Выберите объект, в который нужно переместить договор.');
      requireObjectAccess(req, await loadState(), targetId);
      await updateState((state) => {
        const source = state.objects.find((o) => o.id === req.params.id);
        if (!source) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        const index = source.records.findIndex((r) => r.id === req.params.recordId);
        if (index < 0) throw new NtvError('not_found', 'Договор не найден в ведомости. Обновите страницу.');
        if (targetId === source.id) throw validationError('Договор уже находится в этом объекте.');
        const target = state.objects.find((o) => o.id === targetId);
        if (!target) throw new NtvError('not_found', 'Целевой объект не найден. Обновите страницу.');
        const rec = source.records[index];
        if (target.records.some((r) => r.query === rec.query && r.lastname.toLowerCase() === rec.lastname.toLowerCase())) {
          throw validationError(`В объекте «${target.name}» уже есть такой договор с этой фамилией.`);
        }
        source.records.splice(index, 1);
        const now = nowIso();
        rec.updatedAt = now;
        target.records.push(rec);
        source.updatedAt = now;
        target.updatedAt = now;
        pushConsole(state, 'info', 'Перемещение', `↪ Договор «${rec.label || rec.query}» перемещён: «${source.name}» → «${target.name}»`);
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/objects/:id/records/:recordId', async (req, res) => {
    try {
      const __aclState = await loadState();
      requireObjectAccess(req, __aclState, req.params.id);
      await updateState((state) => {
        const obj = state.objects.find((o) => o.id === req.params.id);
        if (!obj) throw new NtvError('not_found', 'Объект не найден. Обновите страницу.');
        const index = obj.records.findIndex((r) => r.id === req.params.recordId);
        if (index < 0) throw new NtvError('not_found', 'Договор не найден в ведомости. Обновите страницу.');
        const removedRec = obj.records[index];
        pushConsole(state, 'warn', 'Удаление', `🗑 Удалён договор «${removedRec.label || removedRec.query}» из объекта «${obj.name}»`);
        obj.records.splice(index, 1);
        obj.updatedAt = nowIso();
        return state;
      });
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/request', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const hasRecordIds = body.recordIds !== undefined && body.recordIds !== null;
      const recordIds = hasRecordIds ? normalizeRecordIds(body.recordIds) : null;
      const objectId = !hasRecordIds && body.objectId ? String(body.objectId) : null;
      const aclState = await loadState();
      const aclSet = allowedObjectIdSet(req);
      let runObjectIds = objectId ? [objectId] : null;
      if (objectId) {
        requireObjectAccess(req, aclState, objectId);
      } else if (aclSet) {
        runObjectIds = accessibleObjects(req, aclState).map((o) => o.id);
        if (!runObjectIds.length) throw forbidden('Нет доступных объектов для проверки. Обратитесь к администратору.');
      }
      const out = await runChecks({
        objectIds: runObjectIds,
        recordIds,
        trigger: 'manual',
        actor: (req.session && req.session.user && req.session.user.login) || null,
      });
      res.json({ ok: true, run: out.run, overview: await buildOverview(req) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/request/stop', async (req, res) => {
    try {
      const result = stopRun();
      audit(req, 'ntvplus_check_stop', true, `NTV+ check stop requested: stopped=${result.stopped}`);
      res.json({ ok: true, stopped: result.stopped, message: result.message, running: isRunning(), run: getRunInfo() });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/records/delete', async (req, res) => {
    try {
      const ids = normalizeRecordIds(req.body && req.body.recordIds);
      const wanted = new Set(ids);
      const aclSet = allowedObjectIdSet(req);
      const removed = await updateState((state) => {
        let count = 0;
        const now = nowIso();
        for (const obj of state.objects) {
          if (aclSet && !aclSet.has(String(obj.id))) continue;
          const before = obj.records.length;
          obj.records = obj.records.filter((r) => !wanted.has(r.id));
          if (obj.records.length !== before) {
            count += before - obj.records.length;
            obj.updatedAt = now;
          }
        }
        if (!count) throw new NtvError('not_found', 'Выбранные договоры не найдены. Обновите страницу.');
        pushConsole(state, 'warn', 'Удаление', `🗑 Массовое удаление: удалено договоров ${count}`);
        return count;
      });
      audit(req, 'ntvplus_bulk_delete', true, `NTV+ bulk delete: removed=${removed}`);
      res.json({ ...(await buildOverview(req)), removed });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/records/move', async (req, res) => {
    try {
      const ids = normalizeRecordIds(req.body && req.body.recordIds);
      const targetId = String((req.body && req.body.targetObjectId) || '').trim();
      if (!targetId) throw validationError('Выберите объект для перемещения.');
      requireObjectAccess(req, await loadState(), targetId);
      const aclSet = allowedObjectIdSet(req);
      const wanted = new Set(ids);
      const result = await updateState((state) => {
        const target = state.objects.find((o) => o.id === targetId);
        if (!target) throw new NtvError('not_found', 'Целевой объект не найден. Обновите страницу.');
        const now = nowIso();
        let moved = 0;
        let skipped = target.records.filter((r) => wanted.has(r.id)).length;
        for (const source of state.objects) {
          if (source.id === target.id) continue;
          if (aclSet && !aclSet.has(String(source.id))) continue;
          const remain = [];
          for (const rec of source.records) {
            if (!wanted.has(rec.id)) {
              remain.push(rec);
              continue;
            }
            const duplicate = target.records.some((r) => r.query === rec.query
              && r.lastname.toLowerCase() === rec.lastname.toLowerCase());
            if (duplicate) {
              skipped += 1;
              remain.push(rec);
              continue;
            }
            target.records.push(rec);
            moved += 1;
          }
          if (remain.length !== source.records.length) {
            source.records = remain;
            source.updatedAt = now;
          }
        }
        if (!moved && !skipped) throw new NtvError('not_found', 'Выбранные договоры не найдены. Обновите страницу.');
        if (moved) target.updatedAt = now;
        pushConsole(state, moved ? 'info' : 'warn', 'Перемещение', `↪ Массовое перемещение в «${target.name}»: перемещено ${moved}${skipped ? `, пропущено ${skipped}` : ''}`);
        return { moved, skipped };
      });
      audit(req, 'ntvplus_bulk_move', true, `NTV+ bulk move: moved=${result.moved} skipped=${result.skipped}`);
      res.json({ ...(await buildOverview(req)), ...result });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/settings', async (req, res) => {
    try {
      requireAdmin(req);
      const input = validateSettings(req.body);
      await updateState((state) => {
        const prev = state.settings || {};
        const tgEnabled = req.body && req.body.telegram && typeof req.body.telegram.enabled === 'boolean'
          ? req.body.telegram.enabled
          : Boolean(prev.telegram && prev.telegram.enabled);
        state.settings = { ...input, telegram: { enabled: tgEnabled } };
        pushConsole(state, 'info', 'Настройки', `⚙ Сохранены настройки: часовой пояс ${input.timezone}, пауза между запросами ${input.checkDelaySec} с, цвет ${input.accentColor}`);
        return state;
      });
      const st = await loadState();
      syncScheduler(st.schedules, input.timezone);
      audit(req, 'ntvplus_settings_update', true, `NTV+ settings updated: timezone=${input.timezone} accent=${input.accentColor}`);
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/schedules', async (req, res) => {
    try {
      requireAdmin(req);
      const input = validateScheduleInput(req.body);
      const created = await updateState((state) => {
        if (state.schedules.some((s) => s.name.toLowerCase() === input.name.toLowerCase())) {
          throw validationError('Задание с таким названием уже есть.');
        }
        if (input.objectId && !state.objects.some((o) => o.id === input.objectId)) {
          throw validationError('Выбранный объект не найден. Обновите страницу.');
        }
        const now = nowIso();
        const job = {
          id: newId(),
          ...input,
          createdAt: now,
          updatedAt: now,
          lastRunAt: null,
          lastRunStatus: null,
          lastRunSummary: null,
        };
        state.schedules.push(job);
        return job;
      });
      const st = await loadState();
      syncScheduler(st.schedules, st.settings.timezone);
      audit(req, 'ntvplus_schedule_create', true, `NTV+ schedule created: ${input.time} days=${input.days.join(',')} enabled=${input.enabled}`);
      res.json({ ...(await buildOverview(req)), item: created });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.patch('/api/schedules/:id', async (req, res) => {
    try {
      requireAdmin(req);
      const input = validateScheduleInput(req.body);
      await updateState((state) => {
        const job = state.schedules.find((s) => s.id === req.params.id);
        if (!job) throw new NtvError('not_found', 'Задание планировщика не найдено. Обновите страницу.');
        if (state.schedules.some((s) => s.id !== job.id && s.name.toLowerCase() === input.name.toLowerCase())) {
          throw validationError('Задание с таким названием уже есть.');
        }
        if (input.objectId && !state.objects.some((o) => o.id === input.objectId)) {
          throw validationError('Выбранный объект не найден. Обновите страницу.');
        }
        Object.assign(job, input, { updatedAt: nowIso() });
        return state;
      });
      const st = await loadState();
      syncScheduler(st.schedules, st.settings.timezone);
      audit(req, 'ntvplus_schedule_update', true, `NTV+ schedule updated: ${input.time} days=${input.days.join(',')} enabled=${input.enabled}`);
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.delete('/api/schedules/:id', async (req, res) => {
    try {
      requireAdmin(req);
      await updateState((state) => {
        const index = state.schedules.findIndex((s) => s.id === req.params.id);
        if (index < 0) throw new NtvError('not_found', 'Задание планировщика не найдено. Обновите страницу.');
        state.schedules.splice(index, 1);
        return state;
      });
      const st = await loadState();
      syncScheduler(st.schedules, st.settings.timezone);
      audit(req, 'ntvplus_schedule_delete', true, 'NTV+ schedule deleted');
      res.json(await buildOverview(req));
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/schedules/:id/run', async (req, res) => {
    try {
      requireAdmin(req);
      const out = await runScheduleJob(req.params.id, {
        trigger: 'manual',
        actor: (req.session && req.session.user && req.session.user.login) || null,
      });
      res.json({ ok: true, run: out.run, overview: await buildOverview(req) });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/telegram/config', async (req, res) => {
    try {
      requireAdmin(req);
      const cfg = readTelegramConfig();
      const st = await loadState();
      res.json({
        ok: true,
        config: { enabled: cfg.enabled, botToken: cfg.botToken, recipients: cfg.recipients, chatIds: cfg.chatIds, chatId: cfg.chatId },
        manualRun: Boolean(st.settings && st.settings.telegram && st.settings.telegram.enabled),
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/telegram/config', async (req, res) => {
    try {
      requireAdmin(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const saved = saveTelegramConfig({
        botToken: body.botToken,
        recipients: Array.isArray(body.recipients) ? body.recipients : undefined,
        chatIds: Array.isArray(body.chatIds) ? body.chatIds : undefined,
        chatId: body.chatId,
        enabled: body.enabled !== false,
      });
      const savedCfg = readTelegramConfig();
      await updateState((state) => {
        state.settings = { ...(state.settings || {}), telegram: { enabled: body.manualRun !== false } };
        pushConsole(state, 'info', 'Telegram', `✈ Настройки Telegram сохранены: получателей ${savedCfg.recipients.length}, ${saved.enabled && saved.botToken && savedCfg.recipients.length ? 'уведомления включены' : 'уведомления выключены'}`);
        return state;
      });
      audit(req, 'ntvplus_telegram_update', true, 'NTV+ telegram settings updated');
      const st = await loadState();
      res.json({
        ok: true,
        overview: await buildOverview(req),
        config: { enabled: saved.enabled, botToken: saved.botToken, recipients: savedCfg.recipients, chatIds: savedCfg.chatIds, chatId: savedCfg.chatId },
        manualRun: Boolean(st.settings && st.settings.telegram && st.settings.telegram.enabled),
      });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.post('/api/telegram/test', async (req, res) => {
    try {
      requireAdmin(req);
      const result = await notifyPortal({
        text: '<b>НТВ-ПЛЮС</b>: тестовое уведомление портала. Сюда будут приходить события по ведомостям.',
        event: 'ntvplus_alert',
        kind: 'alert',
        force: true,
        portal: 'ntvplus',
      });
      const sent = Boolean(result && result.ok);
      const sentCount = result && typeof result.sent === 'number' ? result.sent : 0;
      const total = result && typeof result.total === 'number' ? result.total : 0;
      const failedList = result && Array.isArray(result.failed) ? result.failed : [];
      let message;
      if (sent && failedList.length) message = `Отправлено ${sentCount} из ${total}. Не доставлено: ${failedList.map((f) => (f.name ? f.name + ' (' + f.chatId + ')' : f.chatId) + ': ' + f.error).join('; ')}.`;
      else if (sent) message = total > 1 ? `Тестовое сообщение отправлено всем получателям (${sentCount}).` : 'Тестовое сообщение отправлено.';
      else if (result && result.error === 'disabled') message = 'Telegram-уведомления выключены. Включите их в разделе «Настройки → Telegram».';
      else if (result && result.error === 'no token') message = 'Telegram-бот не настроен. Укажите токен бота и хотя бы одного получателя (Chat ID) в разделе «Настройки → Telegram».';
      else message = `Не удалось отправить: ${(result && (result.error || result.skipped)) || 'нет ответа'}${failedList.length ? ' (' + failedList.map((f) => f.chatId + ': ' + f.error).join('; ') + ')' : ''}.`;
      res.json({ ok: true, sent, message });
    } catch (error) {
      sendError(res, error);
    }
  });

  R.get('/api/export.xlsx', async (req, res) => {
    try {
      const objectId = req.query.objectId && req.query.objectId !== '__all__' ? String(req.query.objectId) : null;
      const scope = String(req.query.scope || 'all') === 'screen' ? 'screen' : 'all';
      const state = await loadState();
      const aclSet = allowedObjectIdSet(req);
      if (objectId) requireObjectAccess(req, state, objectId);
      if (aclSet) state.objects = state.objects.filter((o) => aclSet.has(String(o.id)));
      if (!state.objects.length || (objectId && !state.objects.some((o) => o.id === objectId))) {
        throw validationError('Нет данных для выгрузки.');
      }
      let exportState = state;
      let visibleKeys = null;
      let forceSummary = false;
      if (scope === 'screen') {
        const serviceFilterRaw = String(req.query.serviceFilter || 'on');
        const serviceFilter = ['on', 'off', 'all'].includes(serviceFilterRaw) ? serviceFilterRaw : 'on';
        exportState = filterStateForScreen(state, {
          objectId,
          search: req.query.search,
          filter: req.query.filter,
          serviceFilter,
        });
        if (!exportState.objects.length) throw validationError('На экране нет договоров для выгрузки.');
        const raw = String(req.query.columns || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (raw.length) {
          const map = {
            object: ['object'],
            label: ['label', 'note'],
            card: ['card'],
            contract: ['contract'],
            lastname: ['lastname'],
            balance: ['balance'],
            status: ['status'],
            events: ['events'],
            packages: ['packages'],
            smsInfo: ['smsInfo'],
            paidUntil: ['paidUntil'],
            checked: ['checked', 'error'],
            email: ['email'],
            plan: ['plan'],
            toPay: ['toPay'],
            toPayRound: ['toPayRound'],
          };
          const set = new Set(['n']);
          for (const key of raw) for (const mapped of (map[key] || [])) set.add(mapped);
          visibleKeys = Array.from(set);
        }
        forceSummary = !objectId && state.objects.length > 1;
      }
      const buffer = await buildWorkbook(exportState, { objectId, visibleKeys, forceSummary });
      const obj = objectId ? state.objects.find((o) => o.id === objectId) : null;
      const date = new Date().toISOString().slice(0, 10);
      const asciiName = obj ? `ntvplus-vedomost-${date}.xlsx` : `ntvplus-svodnaya-${date}.xlsx`;
      const suffix = scope === 'screen' ? ' (что на экране)' : '';
      const humanName = `${obj ? `НТВ-ПЛЮС - ${obj.name}` : 'НТВ-ПЛЮС - Сводная ведомость'}${suffix}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(humanName)}`);
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch (error) {
      sendError(res, error);
    }
  });

  // Старые методы личного кабинета и любые неизвестные API-пути.
  R.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Метод API не найден.', code: 'not_found' });
  });

  return R;
};

module.exports._internal = {
  validateQuery,
  validateLastname,
  validatePlan,
  validateObjectInput,
  validateRecordInput,
  validateSettings,
  validateScheduleInput,
  ERROR_STATUS,
};

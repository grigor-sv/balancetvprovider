'use strict';

const crypto = require('crypto');
const {
  readPortalStore, writePortalStore, withPortalLock,
} = require('../../../core/lib/store');

const PORTAL_ID = 'ntvplus';
const DEFAULT_CRON = '0 9 * * *';
const DEFAULT_TIMEZONE = 'Europe/Moscow';

function nowIso() {
  return new Date().toISOString();
}

function defaultSettings() {
  return {
    timezone: DEFAULT_TIMEZONE,
    accentColor: '#d92d4b',
    telegram: { enabled: false },
    expiryWarningDays: 30,
    checkDelaySec: 10,
  };
}

function defaultState() {
  return { version: 1, objects: [], schedules: [], settings: defaultSettings(), history: [], packages: [], subscribers: [], console: [], columnPrefs: {}, hiddenSubscribers: [] };
}

function normalizeSettings(raw) {
  const base = defaultSettings();
  const src = raw && typeof raw === 'object' ? raw : {};
  const tg = src.telegram && typeof src.telegram === 'object' ? src.telegram : {};
  const days = Number(src.expiryWarningDays);
  const delaySec = Number(src.checkDelaySec);
  return {
    timezone: String(src.timezone || (src.schedule && src.schedule.timezone) || DEFAULT_TIMEZONE).trim().slice(0, 80) || DEFAULT_TIMEZONE,
    accentColor: /^#[0-9a-fA-F]{6}$/.test(String(src.accentColor || '')) ? String(src.accentColor).toLowerCase() : '#d92d4b',
    telegram: { enabled: tg.enabled === true },
    expiryWarningDays: Number.isFinite(days) ? Math.min(365, Math.max(0, Math.round(days))) : 30,
    checkDelaySec: Number.isFinite(delaySec) ? Math.min(600, Math.max(0, Math.round(delaySec))) : 10,
  };
}

function normalizeSchedule(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const created = s.createdAt || nowIso();
  const days = Array.isArray(s.days)
    ? [...new Set(s.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))]
    : [1, 2, 3, 4, 5];
  days.sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b));
  return {
    id: String(s.id || ''),
    name: String(s.name || 'Задание').slice(0, 80),
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s.time || '')) ? String(s.time) : '09:00',
    days: days.length ? days : [1, 2, 3, 4, 5],
    objectId: s.objectId ? String(s.objectId) : null,
    telegram: s.telegram !== false,
    enabled: s.enabled === true,
    createdAt: created,
    updatedAt: s.updatedAt || created,
    lastRunAt: s.lastRunAt || null,
    lastRunStatus: s.lastRunStatus || null,
    lastRunSummary: s.lastRunSummary && typeof s.lastRunSummary === 'object' ? s.lastRunSummary : null,
  };
}

function normalizePaidYears(raw, fallbackIso) {
  const list = Array.isArray(raw) ? raw : [];
  const map = new Map();
  for (const item of list) {
    const year = Number(item && item.year);
    if (!Number.isInteger(year) || year < 2027 || year > 2100) continue;
    const rawAt = String((item && (item.markedAt || item.at)) || '');
    const ts = Date.parse(rawAt);
    const markedAt = Number.isFinite(ts) ? new Date(ts).toISOString() : (fallbackIso || nowIso());
    map.set(year, { year, markedAt });
  }
  return Array.from(map.values()).sort((a, b) => a.year - b.year).slice(0, 20);
}

function normalizeRecord(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const created = r.createdAt || nowIso();
  const toAmount = (value) => {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(Math.max(0, n) * 100) / 100 : null;
  };
  const ignored = r.ignored === true;
  const newFinanceKeys = ['tvAnnual', 'extraMonthly', 'archiveMonthly', 'balanceBefore', 'smsAnnual'];
  const hasNewFinance = newFinanceKeys.some((key) => Object.prototype.hasOwnProperty.call(r, key));
  let tvAnnual;
  let extraMonthly;
  let archiveMonthly;
  let balanceBefore;
  let smsAnnual;
  if (hasNewFinance) {
    tvAnnual = toAmount(r.tvAnnual);
    extraMonthly = toAmount(r.extraMonthly);
    archiveMonthly = toAmount(r.archiveMonthly);
    balanceBefore = toAmount(r.balanceBefore);
    smsAnnual = toAmount(r.smsAnnual);
  } else {
    // Совместимость со старыми записями: ручной «План на год» → «Общее ТВ»,
    // старые годовые доплаты пересчитываем в месячные.
    const oldKeys = ['tvAnnual', 'extraAnnual', 'extraArchiveAnnual'];
    const hasOld = oldKeys.some((key) => Object.prototype.hasOwnProperty.call(r, key)
      && r[key] !== undefined && r[key] !== null && String(r[key]).trim() !== '');
    tvAnnual = hasOld ? toAmount(r.tvAnnual) : toAmount(r.planAnnual);
    extraMonthly = null;
    archiveMonthly = null;
    balanceBefore = null;
    smsAnnual = null;
    const legacyExtra = toAmount(r.extraAnnual);
    const legacyArchive = toAmount(r.extraArchiveAnnual);
    if (legacyExtra !== null) extraMonthly = Math.round((legacyExtra / 12) * 100) / 100;
    if (legacyArchive !== null) archiveMonthly = Math.round((legacyArchive / 12) * 100) / 100;
  }
  const extraAnnual = extraMonthly === null ? null : Math.round(extraMonthly * 12 * 100) / 100;
  const extraArchiveAnnual = archiveMonthly === null ? null : Math.round(archiveMonthly * 12 * 100) / 100;
  const hasPlanComponents = tvAnnual !== null || extraAnnual !== null || extraArchiveAnnual !== null;
  const rawPlan = hasPlanComponents
    ? Math.round(((tvAnnual || 0) + (extraAnnual || 0) + (extraArchiveAnnual || 0)) * 100) / 100
    : null;
  const planAnnual = ignored ? 0 : rawPlan;
  const query = String(r.query || '');
  let cardNumber = String(r.cardNumber || '').trim();
  if (!cardNumber && r.result && r.result.card) cardNumber = String(r.result.card).trim();
  if (!cardNumber && (/^\d{12}$/.test(query) || (/[A-Za-zА-Яа-яЁё]/.test(query) && /^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(query)))) cardNumber = query;
  cardNumber = cardNumber.slice(0, 40);
  return {
    id: String(r.id || ''),
    label: String(r.label || '').slice(0, 80),
    query,
    cardNumber,
    lastname: String(r.lastname || ''),
    email: String(r.email || '').trim().slice(0, 120),
    ignored,
    planAnnual,
    tvAnnual,
    extraMonthly,
    archiveMonthly,
    balanceBefore,
    smsAnnual,
    manualPackages: Array.isArray(r.manualPackages)
      ? Array.from(new Set(r.manualPackages.map((name) => cleanPackageName(name)).filter(Boolean))).slice(0, 100)
      : [],
    extraAnnual,
    extraArchiveAnnual,
    note: String(r.note || '').slice(0, 300),
    paidYears: normalizePaidYears(r.paidYears, r.updatedAt || created),
    createdAt: created,
    updatedAt: r.updatedAt || created,
    result: r.result && typeof r.result === 'object' ? r.result : null,
    events: Array.isArray(r.events) ? r.events.filter((e) => e && e.code).slice(0, 12) : [],
    notifiedCodes: Array.isArray(r.notifiedCodes) ? r.notifiedCodes.map(String).slice(0, 20) : [],
    lastCheckedAt: r.lastCheckedAt || null,
    lastError: r.lastError ? String(r.lastError).slice(0, 500) : null,
  };
}

function cleanPackageName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 160);
}

function packageIdForName(name) {
  return 'pkg-' + crypto.createHash('sha1').update(cleanPackageName(name).toLowerCase()).digest('hex').slice(0, 12);
}

function normalizePackage(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const name = cleanPackageName(p.name);
  if (!name) return null;
  const created = p.createdAt || nowIso();
  const isAnnual = p.isAnnual === true || p.billingPeriod === 'annual';
  const rawPrice = p.price !== undefined && p.price !== null && String(p.price).trim() !== ''
    ? p.price
    : (p.priceMonthly !== undefined && p.priceMonthly !== null && String(p.priceMonthly).trim() !== ''
      ? p.priceMonthly : p.priceAnnual);
  let price = null;
  if (rawPrice !== null && rawPrice !== undefined && String(rawPrice).trim() !== '') {
    const n = Number(rawPrice);
    if (Number.isFinite(n)) price = Math.round(Math.max(0, n) * 100) / 100;
  }
  const priceMonthly = price === null || isAnnual ? null : price;
  const priceAnnual = price === null ? null : (isAnnual ? price : Math.round(price * 12 * 100) / 100);
  return {
    id: String(p.id || packageIdForName(name)),
    name,
    price,
    isAnnual,
    priceMonthly,
    priceAnnual,
    isArchive: p.isArchive === true,
    isPromo: p.isPromo === true,
    note: String(p.note || '').slice(0, 500),
    createdAt: created,
    updatedAt: p.updatedAt || created,
  };
}

/** Справочник пакетов: сохраняем введённые данные и добавляем пакеты, найденные при проверках. */
function syncPackages(state) {
  const byKey = new Map();
  const existing = Array.isArray(state.packages) ? state.packages : [];
  for (const raw of existing) {
    const pkg = normalizePackage(raw);
    if (pkg) byKey.set(pkg.name.toLowerCase(), pkg);
  }
  const objects = Array.isArray(state.objects) ? state.objects : [];
  for (const obj of objects) {
    for (const rec of obj.records || []) {
      const list = rec.result && Array.isArray(rec.result.packages) ? rec.result.packages : [];
      for (const rawName of list) {
        const name = cleanPackageName(rawName);
        if (!name) continue;
        const key = name.toLowerCase();
        if (!byKey.has(key)) byKey.set(key, normalizePackage({ name }));
      }
    }
  }
  state.packages = Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return state.packages;
}

function cleanSubscriberName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function normalizeSubscriber(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const name = cleanSubscriberName(s.name || s.lastname);
  if (!name) return null;
  const created = s.createdAt || nowIso();
  return {
    id: String(s.id || newId()),
    name,
    note: String(s.note || '').slice(0, 500),
    createdAt: created,
    updatedAt: s.updatedAt || created,
  };
}

function normalizeConsoleEntry(raw) {
  const e = raw && typeof raw === 'object' ? raw : {};
  const at = String(e.at || '').trim();
  const message = String(e.message || '').trim().slice(0, 1200);
  if (!message) return null;
  return {
    id: String(e.id || newId()),
    at: at || nowIso(),
    level: ['info', 'ok', 'step', 'warn', 'error'].includes(e.level) ? e.level : 'info',
    action: String(e.action || '').slice(0, 80),
    message,
  };
}

function pushConsole(state, level, action, message) {
  if (!Array.isArray(state.console)) state.console = [];
  const entry = normalizeConsoleEntry({ level, action, message });
  if (!entry) return null;
  state.console.push(entry);
  if (state.console.length > 400) state.console = state.console.slice(-400);
  return entry;
}

function subscriberKey(name) {
  return cleanSubscriberName(name).toLowerCase();
}

/** Справочник абонентов (ФИО): сохраняем введённые данные и добавляем абонентов из договоров. */
function syncSubscribers(state) {
  const byKey = new Map();
  const hidden = new Set((Array.isArray(state.hiddenSubscribers) ? state.hiddenSubscribers : []).map((name) => subscriberKey(name)).filter(Boolean));
  for (const raw of (Array.isArray(state.subscribers) ? state.subscribers : [])) {
    const sub = normalizeSubscriber(raw);
    if (sub && !hidden.has(subscriberKey(sub.name)) && !byKey.has(subscriberKey(sub.name))) byKey.set(subscriberKey(sub.name), sub);
  }
  for (const obj of (Array.isArray(state.objects) ? state.objects : [])) {
    for (const rec of obj.records || []) {
      const name = cleanSubscriberName(rec.lastname);
      if (!name) continue;
      const key = subscriberKey(name);
      if (!hidden.has(key) && !byKey.has(key)) byKey.set(key, normalizeSubscriber({ name }));
    }
  }
  state.subscribers = Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return state.subscribers;
}

function normalizeObject(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const created = o.createdAt || nowIso();
  return {
    id: String(o.id || ''),
    name: String(o.name || 'Без названия').slice(0, 120),
    note: String(o.note || '').slice(0, 500),
    createdAt: created,
    updatedAt: o.updatedAt || created,
    lastRunAt: o.lastRunAt || null,
    lastRunSummary: o.lastRunSummary && typeof o.lastRunSummary === 'object' ? o.lastRunSummary : null,
    records: Array.isArray(o.records) ? o.records.filter((r) => r && r.id).map(normalizeRecord) : [],
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return defaultState();
  const settings = normalizeSettings(raw.settings);
  let schedules = Array.isArray(raw.schedules) ? raw.schedules.filter((s) => s && s.id).map(normalizeSchedule) : [];
  // Мягкая миграция старой единственной настройки cron → одно задание планировщика.
  if (!Array.isArray(raw.schedules)) {
    const old = raw.settings && raw.settings.schedule;
    if (old && old.enabled === true) {
      const m = String(old.cron || '').trim().match(/^(\d{1,2})\s+(\d{1,2})\s+\*\s+\*\s+\*$/);
      const now = nowIso();
      schedules = [normalizeSchedule({
        id: 'legacy-schedule',
        name: 'Проверка по расписанию',
        time: m ? `${String(m[2]).padStart(2, '0')}:${String(m[1]).padStart(2, '0')}` : '09:00',
        days: [1, 2, 3, 4, 5, 6, 0],
        objectId: null,
        telegram: true,
        enabled: true,
        createdAt: now,
        updatedAt: now,
      })];
    }
  }
  const result = {
    version: 1,
    objects: Array.isArray(raw.objects) ? raw.objects.filter((o) => o && o.id).map(normalizeObject) : [],
    schedules,
    settings,
    history: Array.isArray(raw.history) ? raw.history.filter((h) => h && h.id).slice(0, 100) : [],
    packages: Array.isArray(raw.packages) ? raw.packages : [],
    subscribers: Array.isArray(raw.subscribers) ? raw.subscribers : [],
    console: Array.isArray(raw.console)
      ? raw.console.map(normalizeConsoleEntry).filter(Boolean).slice(-400)
      : [],
    columnPrefs: (raw.columnPrefs && typeof raw.columnPrefs === 'object' && !Array.isArray(raw.columnPrefs))
      ? Object.fromEntries(Object.entries(raw.columnPrefs).map(([key, value]) => [String(key), Array.isArray(value) ? value.map(String) : []]))
      : {},
    hiddenSubscribers: Array.isArray(raw.hiddenSubscribers)
      ? Array.from(new Set(raw.hiddenSubscribers.map((name) => cleanSubscriberName(name).toLowerCase()).filter(Boolean)))
      : [],
  };
  syncPackages(result);
  syncSubscribers(result);
  return result;
}

async function loadState() {
  const raw = await readPortalStore(PORTAL_ID, defaultState());
  return normalizeState(raw);
}

/** Атомарное чтение-изменение-запись зашифрованного хранилища портала. */
async function updateState(mutator) {
  return withPortalLock(PORTAL_ID, async () => {
    const state = normalizeState(await readPortalStore(PORTAL_ID, defaultState()));
    const result = await mutator(state);
    await writePortalStore(PORTAL_ID, state);
    return result === undefined ? state : result;
  });
}

function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
}

module.exports = {
  PORTAL_ID,
  DEFAULT_CRON,
  DEFAULT_TIMEZONE,
  nowIso,
  newId,
  defaultSettings,
  defaultState,
  normalizeSchedule,
  normalizePackage,
  syncPackages,
  syncSubscribers,
  normalizeSubscriber,
  cleanSubscriberName,
  normalizeConsoleEntry,
  pushConsole,
  packageIdForName,
  cleanPackageName,
  normalizeState,
  loadState,
  updateState,
};

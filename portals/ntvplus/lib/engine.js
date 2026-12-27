'use strict';

const { createNtvClient, NtvError } = require('./client');
const { loadState, updateState, newId, nowIso, syncPackages, pushConsole, upsertBalanceSnapshot } = require('./store');
const { notifyPortal } = require('../../../core/lib/telegram-notify');
const { logEvent } = require('../../../core/lib/store');

const INACTIVE_STATUS_RE = /(отключ|заблок|приостанов|неактив|не\s+актив|заморож|деактив|не\s*оплач|неоплач|blocked|disabled|suspended|inactive)/i;
const WARNING_STATUS_RE = /(скоро|истека|заканчив|ожида|предупрежд|warning)/i;

let activeRun = null;
let activeRunMeta = null;
let activeRunController = null;
let activeRunCancelled = false;
let lastPortalRequestAt = 0;
let portalQueue = Promise.resolve();

function isRunning() {
  return Boolean(activeRun);
}

function getRunInfo() {
  return activeRunMeta ? { ...activeRunMeta, active: true, cancelling: activeRunCancelled } : { active: false };
}

function stopRun() {
  if (!activeRun) return { stopped: false, message: 'Проверка сейчас не выполняется.' };
  activeRunCancelled = true;
  if (activeRunMeta) activeRunMeta.cancelling = true;
  if (activeRunController) {
    try { activeRunController.abort(); } catch { /* ignore */ }
  }
  return { stopped: true, message: 'Команда остановки проверки отправлена.' };
}

function checkDelayMsFromSettings(settings) {
  const rawEnv = Number(process.env.NTVPLUS_CHECK_DELAY_MS);
  if (Number.isFinite(rawEnv) && String(process.env.NTVPLUS_CHECK_DELAY_MS || '').trim() !== '') {
    return Math.max(0, Math.min(600000, rawEnv));
  }
  const sec = Number(settings && settings.checkDelaySec);
  return Number.isFinite(sec) ? Math.max(0, Math.min(600, sec)) * 1000 : 10000;
}

function formatDelayDuration(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return min > 0 ? `${min} мин ${sec} с` : `${sec} с`;
}

/** Ставит обращение к внешнему порталу НТВ-ПЛЮС в общую очередь с паузой. */
function enqueuePortalRequest(delayMs, task, onWait, signal) {
  const run = async () => {
    if (signal && signal.aborted) throw new NtvError('cancelled', 'Проверка остановлена.');
    let waitMs = 0;
    if (delayMs > 0 && lastPortalRequestAt > 0) {
      waitMs = Math.max(0, delayMs - (Date.now() - lastPortalRequestAt));
    }
    if (waitMs > 0) {
      if (typeof onWait === 'function') {
        try { await onWait(waitMs); } catch { /* логирование паузы не должно ломать запрос */ }
      }
      await sleep(waitMs, signal);
    }
    if (signal && signal.aborted) throw new NtvError('cancelled', 'Проверка остановлена.');
    lastPortalRequestAt = Date.now();
    return task();
  };
  const next = portalQueue.then(run, run);
  portalQueue = next.catch(() => {});
  return next;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatRub(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '—';
  return `${n.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽`;
}

function pluralDays(n) {
  const abs = Math.abs(Math.trunc(n));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return 'день';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'дня';
  return 'дней';
}

/** Разница в календарных днях между датой ISO и текущей датой сервера. */
function daysUntil(iso, now = Date.now()) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const target = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const cur = new Date(now);
  const today = Date.UTC(cur.getFullYear(), cur.getMonth(), cur.getDate());
  return Math.round((target - today) / 86400000);
}

/**
 * События по результату быстрой проверки:
 *   • отрицательный баланс;
 *   • отключён/заблокирован/приостановлен/не оплачен;
 *   • истекает или истёк срок «Оплачено до» (если сайт его показывает).
 */
function inferEvents(account, { expiryWarningDays = 30, now = Date.now() } = {}) {
  const events = [];
  if (!account) return events;

  const balanceAmount = account.balance ? Number(account.balance.amount) : NaN;
  if (Number.isFinite(balanceAmount) && balanceAmount < 0) {
    events.push({
      code: 'negative_balance',
      severity: 'danger',
      text: `Отрицательный баланс: ${formatRub(balanceAmount)}`,
    });
  }

  const status = String(account.status || '').trim();
  if (status) {
    if (INACTIVE_STATUS_RE.test(status)) {
      events.push({ code: 'status_inactive', severity: 'danger', text: `Статус: ${status}` });
    } else if (WARNING_STATUS_RE.test(status)) {
      events.push({ code: 'status_warning', severity: 'warning', text: `Статус: ${status}` });
    }
  }

  const warnDays = Number.isFinite(Number(expiryWarningDays)) ? Math.max(0, Number(expiryWarningDays)) : 30;
  for (const expiry of (account.expiries || [])) {
    const days = daysUntil(expiry.iso, now);
    if (days === null) continue;
    const label = `${expiry.label || 'Срок действия'} ${expiry.date}`;
    if (days < 0) {
      events.push({
        code: `expiry_expired:${expiry.iso}`,
        severity: 'danger',
        text: `${label} — срок истёк ${Math.abs(days)} ${pluralDays(days)} назад`,
      });
    } else if (warnDays > 0 && days <= warnDays) {
      events.push({
        code: `expiry_soon:${expiry.iso}`,
        severity: days <= 7 ? 'danger' : 'warning',
        text: days === 0 ? `${label} — истекает сегодня` : `${label} — осталось ${days} ${pluralDays(days)}`,
      });
    }
  }
  return events;
}

function buildNotificationText(pendingList, { trigger = 'manual' } = {}) {
  const lines = [
    '<b>НТВ-ПЛЮС: события проверки</b>',
    trigger === 'schedule' ? 'Запуск: по расписанию' : 'Запуск: вручную',
    '',
  ];
  for (const item of pendingList.slice(0, 40)) {
    const rec = item.record || {};
    const title = [rec.label, item.objectName].filter(Boolean).join(' · ');
    const ids = [rec.result && rec.result.contract ? `дог. ${rec.result.contract}` : '', rec.result && rec.result.card ? `карта ${rec.result.card}` : '']
      .filter(Boolean).join(', ');
    lines.push(`<b>${escapeHtml(title || 'Договор')}</b>${ids ? ` (${escapeHtml(ids)})` : ''}`);
    if (rec.lastname) lines.push(`Абонент: ${escapeHtml(rec.lastname)}`);
    for (const event of item.events) lines.push(`• ${escapeHtml(event.text)}`);
    if (rec.result && rec.result.balance) lines.push(`Баланс: ${escapeHtml(formatRub(rec.result.balance.amount))}`);
    lines.push('');
  }
  if (pendingList.length > 40) lines.push(`…и ещё ${pendingList.length - 40} позиц.`);
  let text = lines.join('\n').trim();
  if (text.length > 3900) text = `${text.slice(0, 3850)}\n…сообщение сокращено`;
  return text;
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal && signal.aborted) {
      reject(new NtvError('cancelled', 'Проверка остановлена.'));
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    function cleanup() {
      if (signal) signal.removeEventListener('abort', onAbort);
    }
    function onAbort() {
      clearTimeout(timer);
      cleanup();
      reject(new NtvError('cancelled', 'Проверка остановлена.'));
    }
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function runChecks({ objectIds = null, recordIds = null, trigger = 'manual', actor = null, notifyEnabled } = {}) {
  if (activeRun) {
    throw new NtvError('busy', 'Проверка уже выполняется. Дождитесь её завершения.');
  }
  const controller = new AbortController();
  activeRunController = controller;
  activeRunCancelled = false;
  const promise = executeRun({ objectIds, recordIds, trigger, actor, notifyEnabled, signal: controller.signal });
  activeRun = promise;
  try {
    return await promise;
  } finally {
    if (activeRun === promise) activeRun = null;
    activeRunMeta = null;
    if (activeRunController === controller) activeRunController = null;
    activeRunCancelled = false;
  }
}

async function executeRun({ objectIds, recordIds, trigger, actor, notifyEnabled, signal }) {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const stateAtStart = await loadState();
  const wanted = Array.isArray(objectIds) && objectIds.length ? new Set(objectIds.map(String)) : null;
  const wantedRecords = Array.isArray(recordIds) && recordIds.length ? new Set(recordIds.map(String)) : null;
  const targets = [];
  for (const obj of stateAtStart.objects) {
    if (wanted && !wanted.has(obj.id)) continue;
    const records = (wantedRecords ? obj.records.filter((r) => wantedRecords.has(r.id)) : obj.records)
      .filter((r) => r.ignored !== true && String(r.lastname || '').trim() !== '');
    if (records.length) targets.push({ ...obj, records });
  }

  if (wanted) {
    for (const id of wanted) {
      if (!stateAtStart.objects.some((o) => o.id === id)) {
        throw new NtvError('validation', 'Выбранный объект не найден. Обновите страницу.');
      }
    }
  }
  if (!targets.length) {
    throw new NtvError('validation', wantedRecords
      ? 'Выбранные договоры не участвуют в проверке: отмечены «Не учитываем» или не указана фамилия.'
      : 'Нет договоров для проверки: отмеченные «Не учитываем» и договоры без фамилии пропускаются.');
  }

  const delayMs = checkDelayMsFromSettings(stateAtStart.settings);
  const totalToCheck = targets.reduce((sum, o) => sum + o.records.length, 0);
  activeRunMeta = {
    startedAt,
    total: totalToCheck,
    done: 0,
    cancelling: false,
    objectNames: targets.map((o) => o.name),
    trigger,
  };
  await updateState((state) => {
    pushConsole(state, 'step', 'Проверка', `▶ Запуск проверки НТВ+: объектов ${targets.length}, договоров ${totalToCheck} (${trigger === 'schedule' ? 'по расписанию' : 'вручную'})`);
  });
  const client = createNtvClient({});
  const checks = [];
  let checkedIndex = 0;
  let cancelled = false;
  try {
    outer: for (const obj of targets) {
      for (const rec of obj.records) {
        if (signal && signal.aborted) { cancelled = true; break; }
        const currentIndex = checkedIndex + 1;
        const recLabel = rec.label || obj.name || rec.query;
        try {
          const res = await enqueuePortalRequest(delayMs, async () => {
            await updateState((state) => {
              pushConsole(state, 'step', 'Запрос НТВ+', `[${currentIndex}/${totalToCheck}] Запрос: ${recLabel} · ${rec.query}${rec.lastname ? ' · ' + rec.lastname : ''}`);
            });
            return await client.quickCheck({ id: rec.query, lastname: rec.lastname, signal });
          }, async (waitMs) => {
            await updateState((state) => {
              pushConsole(state, 'info', 'Пауза', `⏳ Пауза ${formatDelayDuration(waitMs)} перед запросом [${currentIndex}/${totalToCheck}]: ${recLabel}`);
            });
          });
          checkedIndex = currentIndex;
          checks.push({ objectId: obj.id, recordId: rec.id, error: null, res });
          const account = res.primary || {};
          const balText = account.balance && Number.isFinite(Number(account.balance.amount))
            ? `, баланс ${formatRub(account.balance.amount)}` : '';
          await updateState((state) => {
            pushConsole(state, 'ok', 'Ответ НТВ+', `✅ [${currentIndex}/${totalToCheck}] ${recLabel}: ${account.status || 'ответ получен'}${balText}`);
          });
        } catch (error) {
          if ((signal && signal.aborted) || (error && error.code === 'cancelled')) {
            cancelled = true;
            await updateState((state) => {
              pushConsole(state, 'warn', 'Проверка остановлена', `⏹ Проверка остановлена пользователем: ${recLabel}`);
            });
            break;
          }
          checkedIndex = currentIndex;
          const message = error instanceof NtvError
            ? error.userMessage
            : 'Не удалось выполнить проверку. Попробуйте позже.';
          checks.push({ objectId: obj.id, recordId: rec.id, error: message, res: null });
          await updateState((state) => {
            pushConsole(state, 'error', 'Ошибка НТВ+', `❌ [${currentIndex}/${totalToCheck}] ${recLabel}: ${message}`);
          });
        }
        if (activeRunMeta) activeRunMeta.done = checkedIndex;
      }
      if (cancelled) break outer;
    }
  } finally {
    if (typeof client.close === 'function') {
      try { await client.close(); } catch { /* */ }
    }
  }

  const runId = newId();
  const finishedAt = nowIso();
  const summary = {
    id: runId,
    at: startedAt,
    finishedAt,
    trigger,
    actor: actor || null,
    durationMs: Math.max(0, Date.now() - startedMs),
    objectIds: targets.map((o) => o.id),
    objectNames: targets.map((o) => o.name),
    total: checks.length,
    ok: 0,
    errors: 0,
    cancelled,
    eventCount: 0,
    newEventCount: 0,
    notified: false,
    notifyStatus: 'no_new_events',
  };

  const firstUpdate = await updateState((state) => {
    const perObject = new Map();
    for (const objId of targets.map((o) => o.id)) {
      perObject.set(objId, { id: objId, name: '', total: 0, ok: 0, errors: 0, eventCount: 0 });
    }
    const pendingList = [];
    const now = Date.now();

    for (const chk of checks) {
      const obj = state.objects.find((o) => o.id === chk.objectId);
      const rec = obj && obj.records.find((r) => r.id === chk.recordId);
      if (!obj || !rec) continue;
      const stats = perObject.get(obj.id);
      if (stats) {
        stats.name = obj.name;
        stats.total += 1;
      }

      if (chk.error) {
        rec.lastCheckedAt = nowIso();
        rec.lastError = chk.error;
        summary.errors += 1;
        if (stats) stats.errors += 1;
        continue;
      }

      const account = chk.res.primary;
      const manualPackagesBefore = Array.isArray(rec.manualPackages) ? rec.manualPackages.slice() : [];
      const prevCodes = new Set((rec.events || []).map((e) => e.code));
      const events = inferEvents(account, { expiryWarningDays: state.settings.expiryWarningDays, now });
      rec.result = { ...account, fetchedAt: chk.res.fetchedAt };
      // Ручные тарифы (например, SMS-информ) не должны исчезать после авто-проверки.
      rec.manualPackages = manualPackagesBefore;
      if (account.card) rec.cardNumber = String(account.card).trim();
      else if (!rec.cardNumber && (() => {
        const q = String(rec.query || '');
        return /^\d{12}$/.test(q) || (/[A-Za-zА-Яа-яЁё]/.test(q) && /^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(q));
      })()) rec.cardNumber = String(rec.query);
      rec.events = events;
      rec.lastCheckedAt = chk.res.fetchedAt || nowIso();
      upsertBalanceSnapshot(rec, rec.lastCheckedAt);
      rec.lastError = null;
      rec.notifiedCodes = (rec.notifiedCodes || []).filter((code) => events.some((e) => e.code === code));
      summary.ok += 1;
      summary.eventCount += events.length;
      summary.newEventCount += events.filter((e) => !prevCodes.has(e.code)).length;
      if (stats) {
        stats.ok += 1;
        stats.eventCount += events.length;
      }

      const pending = events.filter((e) => !rec.notifiedCodes.includes(e.code));
      if (pending.length) pendingList.push({ objectId: obj.id, recordId: rec.id, objectName: obj.name, record: JSON.parse(JSON.stringify(rec)), events: pending });
    }
    syncPackages(state);

    for (const [objId, stats] of perObject) {
      const obj = state.objects.find((o) => o.id === objId);
      if (!obj) continue;
      obj.lastRunAt = finishedAt;
      obj.lastRunSummary = { ...stats, trigger, runId, at: startedAt };
    }

    state.history.unshift({ ...summary });
    state.history = state.history.slice(0, 100);
    if (summary.cancelled) {
      pushConsole(state, 'warn', 'Проверка остановлена',
        `⏹ Проверка остановлена: проверено ${summary.total}, успешно ${summary.ok}, ошибок ${summary.errors}, время ${formatDelayDuration(summary.durationMs)}`);
    } else {
      pushConsole(state, summary.errors ? 'warn' : 'ok', 'Проверка завершена',
        `🏁 Проверка завершена: всего ${summary.total}, успешно ${summary.ok}, ошибок ${summary.errors}, событий ${summary.eventCount}, новых ${summary.newEventCount}, время ${formatDelayDuration(summary.durationMs)}`);
    }
    void now;
    return { pendingList, state };
  });

  const { pendingList } = firstUpdate;
  let notifyStatus = 'no_new_events';
  let notified = false;
  const allowNotify = notifyEnabled === undefined
    ? firstUpdate.state.settings.telegram.enabled
    : Boolean(notifyEnabled);
  if (pendingList.length && allowNotify) {
    try {
      const result = await notifyPortal({
        tg: { enabled: true },
        text: buildNotificationText(pendingList, { trigger }),
        event: 'ntvplus_alert',
        kind: 'alert',
        portal: 'ntvplus',
      });
      notified = Boolean(result && result.ok);
      notifyStatus = notified ? 'sent' : ((result && (result.error || result.skipped)) || 'not_sent');
    } catch (error) {
      notifyStatus = 'error';
    }
  } else if (pendingList.length) {
    notifyStatus = 'disabled';
  }

  await updateState((state) => {
    if (notified) {
      for (const item of pendingList) {
        const obj = state.objects.find((o) => o.id === item.objectId);
        const rec = obj && obj.records.find((r) => r.id === item.recordId);
        if (!rec) continue;
        const current = new Set((rec.events || []).map((e) => e.code));
        const codes = new Set(rec.notifiedCodes || []);
        for (const event of item.events) if (current.has(event.code)) codes.add(event.code);
        rec.notifiedCodes = [...codes];
      }
    }
    const entry = state.history.find((h) => h.id === runId);
    if (entry) {
      entry.notified = notified;
      entry.notifyStatus = notifyStatus;
      entry.durationMs = Math.max(0, Date.now() - startedMs);
    }
    return state;
  });

  summary.notified = notified;
  summary.notifyStatus = notifyStatus;
  summary.durationMs = Math.max(0, Date.now() - startedMs);
  const updated = await loadState();

  void logEvent({
    action: trigger === 'schedule' ? 'ntvplus_scheduled_check' : 'ntvplus_manual_check',
    ok: summary.errors === 0,
    msg: `NTV+ check: objects=${summary.objectIds.length} total=${summary.total} ok=${summary.ok} errors=${summary.errors} events=${summary.eventCount} new=${summary.newEventCount}`,
    section: 'portal',
    portal: 'ntvplus',
    user: actor || null,
  }).catch(() => {});

  return { run: summary, state: updated };
}

module.exports = {
  INACTIVE_STATUS_RE,
  WARNING_STATUS_RE,
  isRunning,
  getRunInfo,
  stopRun,
  runChecks,
  inferEvents,
  daysUntil,
  buildNotificationText,
  formatRub,
  enqueuePortalRequest,
  checkDelayMsFromSettings,
  formatDelayDuration,
  writeState: updateState,
  readState: loadState,
};

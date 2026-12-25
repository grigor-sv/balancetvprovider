'use strict';

const ExcelJS = require('exceljs');

function allRecordPackages(rec) {
  const auto = rec && rec.result && Array.isArray(rec.result.packages) ? rec.result.packages : [];
  const manual = rec && Array.isArray(rec.manualPackages) ? rec.manualPackages : [];
  const seen = new Set();
  const out = [];
  for (const raw of [...auto, ...manual]) {
    const name = String(raw || '').replace(/\s+/g, ' ').trim();
    const key = name.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

const BASE_COLUMNS = [
  { key: 'n', header: '№', width: 5, align: 'center' },
  { key: 'label', header: 'Название договора', width: 24 },
  { key: 'card', header: 'Карта', width: 18 },
  { key: 'contract', header: 'Договор', width: 13 },
  { key: 'lastname', header: 'ФИО', width: 20 },
  { key: 'status', header: 'Статус', width: 16 },
  { key: 'events', header: 'События', width: 38 },
  { key: 'packages', header: 'Пакеты', width: 32 },
  { key: 'smsInfo', header: 'SMS', width: 8, align: 'center' },
  { key: 'paidUntil', header: 'Оплачено за', width: 12, align: 'center' },
  { key: 'balance', header: 'Баланс, ₽', width: 14, money: true },
  { key: 'plan', header: 'План на год, ₽', width: 14, money: true },
  { key: 'toPay', header: 'К оплате, ₽', width: 14, money: true },
  { key: 'toPayRound', header: 'К оплате (округлено до сотни), ₽', width: 20, money0: true },
  { key: 'checked', header: 'Проверено', width: 18, date: true },
  { key: 'error', header: 'Ошибка проверки', width: 28 },
  { key: 'note', header: 'Примечание', width: 32 },
  { key: 'email', header: 'E-mail', width: 24 },
];

const SUMMARY_COLUMNS = [
  { key: 'object', header: 'Объект', width: 28 },
  ...BASE_COLUMNS,
];

const MONEY_FORMAT = '#,##0.00" ₽"';
const DATE_FORMAT = 'dd.mm.yyyy hh:mm';
const COLOR = {
  title: 'FF1F2937',
  accent: 'FFD13438',
  headerText: 'FFFFFFFF',
  muted: 'FF6B7280',
  line: 'FFE5E7EB',
  soft: 'FFF3F4F6',
  zebra: 'FFFAFBFC',
  problem: 'FFFFF2F2',
  red: 'FFB91C1C',
  subtitle: 'FF475569',
};

function colLetter(n) {
  let s = '';
  let x = n;
  while (x > 0) {
    const m = (x - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

function safeSheetName(name, used) {
  const base = String(name || 'Ведомость').replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Ведомость';
  let candidate = base;
  let i = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base.slice(0, 25)} (${i})`;
    i += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function formatDateLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
}

function formatExpiries(expiries) {
  return (expiries || []).map((e) => `${e.label || 'Срок'}: ${e.date}`).join('; ');
}

function thinBorder(argb = COLOR.line) {
  return { style: 'thin', color: { argb } };
}

function addSheet(wb, {
  sheetName, titleText, subtitleText, columns, entries, xSplit, packageMap = null,
}) {
  const ws = wb.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 3, xSplit }],
    properties: { defaultRowHeight: 20, tabColor: { argb: COLOR.accent } },
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9,
      margins: { left: 0.3, right: 0.3, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  });
  ws.columns = columns.map((c) => ({ key: c.key, width: c.width }));
  const lastCol = colLetter(columns.length);

  ws.mergeCells(`A1:${lastCol}1`);
  const title = ws.getCell('A1');
  title.value = titleText;
  title.font = { bold: true, size: 14, color: { argb: COLOR.headerText } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.title } };
  title.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 26;

  ws.mergeCells(`A2:${lastCol}2`);
  const sub = ws.getCell('A2');
  sub.value = subtitleText;
  sub.font = { size: 10, color: { argb: COLOR.subtitle } };
  sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.soft } };
  sub.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(2).height = 20;

  const headerRow = ws.getRow(3);
  headerRow.height = 32;
  columns.forEach((c, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, size: 10, color: { argb: COLOR.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.accent } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: thinBorder(),
      left: thinBorder(),
      bottom: thinBorder(),
      right: thinBorder(),
    };
  });

  const dataStart = 4;
  const totals = { balance: 0, plan: 0, toPay: 0, toPayRound: 0, balanceCount: 0, planCount: 0, toPayCount: 0, toPayRoundCount: 0 };
  const balanceIdx = columns.findIndex((c) => c.key === 'balance');
  const planIdx = columns.findIndex((c) => c.key === 'plan');
  const balanceCol = colLetter(balanceIdx + 1);
  const planCol = colLetter(planIdx + 1);
  const toPayIdx = columns.findIndex((c) => c.key === 'toPay') + 1;

  entries.forEach((entry, index) => {
    const rec = entry.rec;
    const obj = entry.obj;
    const r = rec.result || {};
    const balance = r.balance && Number.isFinite(Number(r.balance.amount)) ? Number(r.balance.amount) : null;
    const ignored = rec.ignored === true;
    const numOrNull = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
    const mdRound = (v) => Math.round(v * 100) / 100;
    const tvA = numOrNull(rec.tvAnnual);
    const extraM = numOrNull(rec.extraMonthly);
    const archM = numOrNull(rec.archiveMonthly);
    const balBefore = numOrNull(rec.balanceBefore);
    const sms = 0;
    const hasManualParts = tvA !== null || extraM !== null || archM !== null;
    let plan;
    let toPay;
    let toPayRound;
    let legacyFormula;
    if (ignored) {
      plan = 0;
      toPay = 0;
      toPayRound = 0;
      legacyFormula = false;
    } else if (hasManualParts) {
      const extraA = extraM === null ? 0 : mdRound(extraM * 12);
      const archA = archM === null ? 0 : mdRound(archM * 12);
      plan = mdRound((tvA || 0) + extraA + archA);
      const currentBalance = balance !== null ? balance : (balBefore !== null ? balBefore : 0);
      toPay = Math.max(0, mdRound(plan + (sms || 0) - currentBalance));
      toPayRound = toPay <= 0 ? 0 : Math.ceil((toPay - 1e-9) / 100) * 100;
      legacyFormula = (sms === null || sms === 0) && balance !== null;
    } else {
      let fromPackages = 0;
      let priced = 0;
      const seen = new Set();
      for (const name of allRecordPackages(rec)) {
        const key = String(name || '').trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const pkg = packageMap && packageMap.get(key);
        const annual = pkg ? numOrNull(pkg.priceAnnual) : null;
        if (annual !== null) { fromPackages += annual; priced += 1; }
      }
      plan = priced > 0
        ? mdRound(fromPackages)
        : (rec.planAnnual !== null && rec.planAnnual !== undefined && Number.isFinite(Number(rec.planAnnual)) ? Number(rec.planAnnual) : null);
      const currentBalance = balance !== null ? balance : (balBefore !== null ? balBefore : 0);
      toPay = plan === null ? null : Math.max(0, mdRound(plan + (sms || 0) - currentBalance));
      toPayRound = toPay === null ? null : (toPay <= 0 ? 0 : Math.ceil((toPay - 1e-9) / 100) * 100);
      legacyFormula = (sms === null || sms === 0) && balance !== null;
    }
    const events = (rec.events || []).map((e) => e.text).join('; ');
    const problem = Boolean(rec.lastError || (rec.events || []).length);
    const checked = rec.lastCheckedAt ? new Date(rec.lastCheckedAt) : null;

    if (rec.ignored !== true) {
      if (balance !== null) { totals.balance += balance; totals.balanceCount += 1; }
      if (plan !== null) { totals.plan += plan; totals.planCount += 1; }
      if (toPay !== null) { totals.toPay += toPay; totals.toPayCount += 1; }
      if (toPayRound !== null) { totals.toPayRound += toPayRound; totals.toPayRoundCount += 1; }
    }

    const data = {};
    columns.forEach((c) => {
      switch (c.key) {
        case 'n': data[c.key] = index + 1; break;
        case 'object': data[c.key] = obj ? obj.name : ''; break;
        case 'label': data[c.key] = rec.label || ''; break;
        case 'card': data[c.key] = rec.cardNumber || r.card || (String(rec.query).length === 12 ? rec.query : ''); break;
        case 'contract': data[c.key] = r.contract || (String(rec.query).length === 10 ? rec.query : ''); break;
        case 'lastname': data[c.key] = rec.lastname || ''; break;
        case 'balance': data[c.key] = balance; break;
        case 'status': data[c.key] = rec.ignored === true
          ? ('Не учитываем' + (r.status ? ' · ' + r.status : ''))
          : (r.status || (rec.lastError ? 'Ошибка проверки' : 'Не проверялось')); break;
        case 'events': data[c.key] = events; break;
        case 'packages': data[c.key] = allRecordPackages(rec).join(', '); break;
        case 'smsInfo': {
          const hasSms = allRecordPackages(rec).some((name) => /sms[\s\-_]*информ|sms[\s\-_]*info/i.test(String(name || '').toLowerCase().replace(/ё/g, 'е')));
          data[c.key] = hasSms ? '✓' : '—';
          break;
        }
        case 'expiries': data[c.key] = formatExpiries(r.expiries); break;
        case 'paidUntil': {
          const years = Array.isArray(rec.paidYears) ? rec.paidYears : [];
          const maxYear = years.reduce((max, item) => {
            const y = Number(item && item.year);
            return Number.isInteger(y) && y >= 2027 && y <= 2100 && y > max ? y : max;
          }, 0);
          data[c.key] = maxYear || '';
          break;
        }
        case 'plan': data[c.key] = plan; break;
        case 'toPay': data[c.key] = toPay; break;
        case 'toPayRound': data[c.key] = toPayRound; break;
        case 'checked': data[c.key] = checked && !Number.isNaN(checked.getTime()) ? checked : null; break;
        case 'error': data[c.key] = rec.lastError || ''; break;
        case 'note': data[c.key] = rec.note || ''; break;
        case 'email': data[c.key] = rec.email || ''; break;
        default: data[c.key] = '';
      }
    });

    const row = ws.addRow(data);
    columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      cell.alignment = {
        vertical: 'top',
        horizontal: c.money ? 'right' : (c.align || 'left'),
        wrapText: !c.money && !c.date && c.key !== 'n',
      };
      cell.border = {
        left: thinBorder(),
        right: thinBorder(),
        bottom: thinBorder(),
        top: thinBorder(),
      };
    if (c.money) cell.numFmt = MONEY_FORMAT;
    if (c.money0) cell.numFmt = '#,##0" ₽"';
      if (c.date) cell.numFmt = DATE_FORMAT;
      if (c.key === 'n') cell.font = { size: 9, color: { argb: COLOR.muted } };
      if (c.key === 'balance' && balance !== null && balance < 0) {
        cell.font = { bold: true, color: { argb: COLOR.red } };
      }
      if (c.key === 'toPay' && toPay === 0) cell.font = { color: { argb: COLOR.muted } };
      if (problem) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.problem } };
      } else if (index % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.zebra } };
      }
    });

    if (toPay !== null && toPayIdx > 0) {
      if (legacyFormula && balanceIdx >= 0 && planIdx >= 0) {
        row.getCell(toPayIdx).value = {
          formula: `MAX(0,${planCol}${row.number}-${balanceCol}${row.number})`,
          result: toPay,
        };
      } else {
        row.getCell(toPayIdx).value = toPay;
      }
      row.getCell(toPayIdx).numFmt = MONEY_FORMAT;
    }
  });

  const dataEnd = dataStart + entries.length - 1;
  const totalRowNumber = dataStart + entries.length;
  const totalRow = ws.getRow(totalRowNumber);
  totalRow.height = 22;
  let totalLabelIndex;
  if (columns[0].key === 'object') totalLabelIndex = 0;
  else if (columns.length > 1 && !columns[1].money && columns[1].key !== 'n') totalLabelIndex = 1;
  else totalLabelIndex = columns.findIndex((c) => !c.money && c.key !== 'n' && c.key !== 'object');
  if (totalLabelIndex < 0) totalLabelIndex = 0;
  columns.forEach((c, i) => {
    const cell = totalRow.getCell(i + 1);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.soft } };
    cell.font = { bold: true, size: 10 };
    cell.border = {
      top: { style: 'medium', color: { argb: COLOR.accent } },
      bottom: { style: 'double', color: { argb: COLOR.line } },
      left: thinBorder(),
      right: thinBorder(),
    };
    if (i === totalLabelIndex) cell.value = 'ИТОГО';
    if (c.money || c.money0) {
      if (c.key === 'balance') {
        // Итог по балансу не выводим — это лишняя сумма.
        cell.value = '';
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else if (c.key === 'toPayRound') {
        if (totals.toPayRoundCount > 0) {
          const letter = colLetter(i + 1);
          cell.value = {
            formula: `SUBTOTAL(109,${letter}${dataStart}:${letter}${dataEnd})`,
            result: Math.round(totals.toPayRound * 100) / 100,
          };
        } else {
          cell.value = '—';
        }
        cell.numFmt = '#,##0" ₽"';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        const field = c.key === 'plan' ? 'planCount' : 'toPayCount';
        const value = c.key === 'plan' ? totals.plan : totals.toPay;
        if (totals[field] > 0) {
          const letter = colLetter(i + 1);
          cell.value = {
            formula: `SUBTOTAL(109,${letter}${dataStart}:${letter}${dataEnd})`,
            result: Math.round(value * 100) / 100,
          };
        } else {
          cell.value = '—';
        }
        cell.numFmt = MONEY_FORMAT;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      }
    } else {
      cell.alignment = { vertical: 'middle', horizontal: i === totalLabelIndex ? 'left' : 'center' };
    }
  });

  if (entries.length) ws.autoFilter = `A3:${lastCol}${dataEnd}`;
  ws.pageSetup.printTitlesRow = '1:3';
  ws.headerFooter.oddFooter = '&LНТВ-ПЛЮС&C&A&RСтр. &P из &N';
  return ws;
}

function filterStateForScreen(state, { objectId = null, search = '', filter = 'all', serviceFilter = 'on' } = {}) {
  const query = String(search || '').trim().toLowerCase();
  const objects = [];
  for (const obj of (Array.isArray(state && state.objects) ? state.objects : [])) {
    if (objectId && obj.id !== String(objectId)) continue;
    const records = (obj.records || []).filter((rec) => {
      const events = rec.events || [];
      if (serviceFilter === 'on' && rec.ignored === true) return false;
      if (serviceFilter === 'off' && rec.ignored !== true) return false;
      if (filter === 'events' && !events.length) return false;
      if (filter === 'errors' && !rec.lastError) return false;
      if (query) {
        const r = rec.result || {};
        const hay = [
          obj.name, rec.label, rec.query, rec.lastname, rec.note,
          r.card, r.contract, r.status, allRecordPackages(rec).join(' '),
          events.map((e) => e.text).join(' '),
        ].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
    if (records.length) objects.push({ ...obj, records });
  }
  return { ...state, objects };
}

async function buildWorkbook(state, { objectId = null, visibleKeys = null, forceSummary = false } = {}) {
  const all = Array.isArray(state && state.objects) ? state.objects : [];
  let selected;
  if (objectId) {
    selected = all.filter((o) => o.id === String(objectId));
    if (!selected.length) throw new Error('Объект для выгрузки не найден');
  } else {
    selected = all;
  }
  // Договоры «Не учитываем» (OFF) не попадают ни в какую выгрузку.
  selected = selected
    .map((obj) => ({ ...obj, records: (obj.records || []).filter((rec) => rec.ignored !== true) }))
    .filter((obj) => obj.records.length > 0);
  if (!selected.length) throw new Error('Нет объектов для выгрузки');

  const wb = new ExcelJS.Workbook();
  wb.creator = 'BalanceTVProvider · by GSV';
  wb.created = new Date();
  wb.title = objectId ? `Ведомость НТВ-ПЛЮС · ${selected[0].name}` : 'Ведомости НТВ-ПЛЮС';
  wb.subject = 'Ведомость объектов НТВ-ПЛЮС';
  if (wb.calcProperties) wb.calcProperties.fullCalcOnLoad = true;
  const used = new Set();
  const packageMap = new Map((Array.isArray(state && state.packages) ? state.packages : [])
    .map((p) => [String(p.name || '').trim().toLowerCase(), p]));
  const now = new Date().toISOString();
  const includeSummary = !objectId && (forceSummary || selected.length > 1);
  const visible = Array.isArray(visibleKeys) ? new Set(visibleKeys) : null;
  const pickColumns = (cols) => {
    if (!visible) return cols;
    const picked = cols.filter((c) => c.key === 'n' || visible.has(c.key));
    return picked.length > 1 ? picked : cols;
  };
  const baseColumns = pickColumns(BASE_COLUMNS);
  const summaryColumns = pickColumns(SUMMARY_COLUMNS);

  if (includeSummary) {
    const entries = [];
    selected.forEach((obj) => obj.records.forEach((rec) => entries.push({ obj, rec })));
    addSheet(wb, {
      sheetName: safeSheetName('Сводная', used),
      titleText: 'Сводная ведомость НТВ-ПЛЮС',
      subtitleText: `Сформировано: ${formatDateLocal(now)} · объектов: ${selected.length} · договоров: ${entries.length}`,
      columns: summaryColumns,
      entries,
      xSplit: 2,
      packageMap,
    });
  }

  for (const obj of selected) {
    addSheet(wb, {
      sheetName: safeSheetName(obj.name, used),
      titleText: `Ведомость НТВ-ПЛЮС · ${obj.name}`,
      subtitleText: `Сформировано: ${formatDateLocal(now)} · договоров: ${obj.records.length}`
        + (obj.lastRunAt ? ` · последняя проверка: ${formatDateLocal(obj.lastRunAt)}` : ' · проверка ещё не выполнялась'),
      columns: baseColumns,
      entries: obj.records.map((rec) => ({ obj, rec })),
      xSplit: 1,
      packageMap,
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
}

module.exports = { buildWorkbook, filterStateForScreen, BASE_COLUMNS, SUMMARY_COLUMNS, colLetter };

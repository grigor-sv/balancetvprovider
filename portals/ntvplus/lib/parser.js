'use strict';

/**
 * Разбор HTML личного кабинета НТВ-ПЛЮС без внешних зависимостей.
 *
 * Сайт не является публичным API: вёрстка может меняться. Поэтому сначала
 * используются устойчивые классы текущей темы (contract--balance-item,
 * counter--digits, contract--offer-name и т.д.), а при их отсутствии —
 * текстовые шаблоны старых версий личного кабинета.
 */

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

const RAW_TAGS = new Set(['script', 'style', 'noscript', 'template']);

const NAMED_ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…',
  minus: '−', times: '×', rarr: '→', larr: '←', bull: '•',
  copy: '©', reg: '®', trade: '™',
};

function decodeEntities(text) {
  return String(text || '').replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (m, body) => {
    if (body[0] === '#') {
      const hex = body[1] && (body[1] === 'x' || body[1] === 'X');
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        try { return String.fromCodePoint(code); } catch { return m; }
      }
      return m;
    }
    const named = NAMED_ENTITIES[body.toLowerCase()];
    return named !== undefined ? named : m;
  });
}

function parseAttrs(text) {
  const attrs = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(text))) {
    const name = m[1].toLowerCase();
    if (!(name in attrs)) attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/** Лояльный HTML-парсер: строит дерево элементов и текстовых узлов. */
function parseHtml(html) {
  const source = String(html || '');
  const root = { type: 'root', tag: '#root', attrs: {}, children: [], parent: null };
  const stack = [root];
  let i = 0;

  const current = () => stack[stack.length - 1];
  const appendText = (raw) => {
    if (!raw) return;
    const text = decodeEntities(raw);
    if (!text) return;
    current().children.push({ type: 'text', text, parent: current() });
  };

  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      appendText(source.slice(i));
      break;
    }
    if (lt > i) appendText(source.slice(i, lt));

    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      i = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<!', lt) || source.startsWith('<?', lt)) {
      const end = source.indexOf('>', lt + 2);
      i = end < 0 ? source.length : end + 1;
      continue;
    }

    let j = lt + 1;
    let quote = null;
    for (; j < source.length; j++) {
      const ch = source[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '>') {
        break;
      }
    }
    if (j >= source.length) {
      appendText(source.slice(lt));
      break;
    }

    const inside = source.slice(lt + 1, j);
    i = j + 1;
    if (!inside) continue;

    const closing = inside[0] === '/';
    const m = inside.match(closing ? /^\/\s*([a-zA-Z0-9:-]+)/ : /^\s*([a-zA-Z0-9:-]+)/);
    if (!m) continue;
    const tag = m[1].toLowerCase();

    if (closing) {
      for (let k = stack.length - 1; k > 0; k--) {
        if (stack[k].tag === tag) {
          stack.length = k;
          break;
        }
      }
      continue;
    }

    const selfClosing = /\/\s*$/.test(inside);
    const node = {
      type: 'element',
      tag,
      attrs: parseAttrs(inside.slice(m[0].length)),
      children: [],
      parent: current(),
    };
    current().children.push(node);

    if (VOID_TAGS.has(tag) || selfClosing) continue;

    if (RAW_TAGS.has(tag)) {
      const closeRe = new RegExp(`</\\s*${tag}\\s*>`, 'i');
      const match = closeRe.exec(source.slice(i));
      if (!match) break;
      i += match.index + match[0].length;
      continue;
    }

    // Простое восстановление после незакрытых одиночных тегов.
    if (['p', 'li', 'option', 'tr', 'td', 'th'].includes(tag) && current().tag === tag) {
      stack.pop();
    }
    stack.push(node);
  }

  return root;
}

function classList(node) {
  const raw = node && node.attrs && node.attrs.class;
  return raw ? String(raw).split(/\s+/).filter(Boolean) : [];
}

function hasClass(node, name) {
  return Boolean(node && node.type === 'element' && classList(node).includes(name));
}

function findAll(root, predicate) {
  const out = [];
  if (!root) return out;
  const stack = [...(root.children || [])].reverse();
  while (stack.length) {
    const node = stack.pop();
    if (node.type === 'element' && predicate(node)) out.push(node);
    if (node.children && node.children.length) {
      for (let k = node.children.length - 1; k >= 0; k--) stack.push(node.children[k]);
    }
  }
  return out;
}

function hasAncestor(node, predicate) {
  let cur = node && node.parent;
  while (cur) {
    if (predicate(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

function hasAncestorClass(node, names) {
  const set = Array.isArray(names) ? new Set(names) : new Set([names]);
  return hasAncestor(node, (n) => n.type === 'element' && classList(n).some((c) => set.has(c)));
}

function firstByClass(root, name) {
  return findAll(root, (n) => hasClass(n, name))[0] || null;
}

function textOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text;
  const parts = [];
  for (const child of node.children || []) parts.push(textOf(child));
  return parts.join(' ');
}

function normText(node) {
  const raw = typeof node === 'string' ? node : textOf(node);
  return String(raw || '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Разбирает денежное/числовое значение: «1 234,56», «-150.00», «320 баллов». */
function parseNumber(value) {
  const text = String(value || '')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[−–—]/g, '-');
  const m = text.match(/-?\s*\d[\d\s]*(?:[.,]\d{1,2})?/);
  if (!m) return null;
  const raw = m[0].replace(/\s+/g, '').replace(',', '.');
  const amount = Number(raw);
  if (!Number.isFinite(amount) || Math.abs(amount) > 1e12) return null;
  return { amount, raw };
}

function digitsOf(text) {
  return String(text || '').replace(/\D+/g, '');
}

function pickContractLength(digits) {
  if (digits.length === 10 || digits.length === 12) return digits;
  const m = digits.match(/\d{10,12}/);
  return m ? m[0] : '';
}

function labeledDigits(text, labelRe, allowedLengths) {
  const re = new RegExp(`${labelRe.source}[^0-9]{0,30}((?:\\d[\\s-]?){10,12})`, labelRe.flags.includes('i') ? 'i' : '');
  const m = String(text || '').match(re);
  if (!m) return '';
  const digits = digitsOf(m[1]);
  if (digits.length > 12) return allowedLengths.includes(10) ? digits.slice(0, 10) : '';
  if (digits.length >= 10 && digits.length <= 12) {
    if (allowedLengths.includes(digits.length)) return digits;
    if (digits.length === 12 && allowedLengths.includes(10)) return digits.slice(0, 10);
  }
  return '';
}

function labeledCard(text) {
  const re = /(?:Номер\s+карты|Номер\s+карточки|Карта\s*№)[^0-9A-Za-zА-Яа-яЁё]{0,20}([A-Za-zА-Яа-яЁё0-9][A-Za-zА-Яа-яЁё0-9-]{3,39})/i;
  const m = String(text || '').match(re);
  if (!m) return '';
  const value = m[1].replace(/-/g, '');
  if (!/^[A-Za-zА-Яа-яЁё0-9]{4,32}$/.test(value)) return '';
  if (/^\d+$/.test(value) && value.length !== 12) return '';
  return value;
}

function findBalanceInText(text) {
  const source = String(text || '');
  const re = /баланс/gi;
  let m;
  while ((m = re.exec(source))) {
    const before = source.slice(Math.max(0, m.index - 32), m.index).toLowerCase();
    if (/бонус/.test(before)) continue;
    const after = source.slice(m.index + m[0].length, m.index + m[0].length + 110);
    const num = parseNumber(after);
    if (num) return { ...num, label: 'Баланс' };
  }
  return null;
}

function findBonusInText(text) {
  const source = String(text || '');
  const m = source.match(/Бонус(?:ный|ные|ов)?(?:\s+баланс)?/i);
  if (!m) return null;
  const after = source.slice(m.index + m[0].length, m.index + m[0].length + 100);
  const num = parseNumber(after);
  if (!num) return null;
  return { ...num, label: 'Бонусный баланс', unit: 'баллы' };
}

function normalizeDate(text) {
  const m = String(text || '').trim().match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  let year = Number(m[3]);
  if (year < 100) year += 2000;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Ищет в публичной странице сроки «Оплачено до», «Действует до» и т.п. */
function extractExpiries(text) {
  const source = String(text || '');
  const out = [];
  const seen = new Set();
  const add = (label, rawDate) => {
    const iso = normalizeDate(rawDate);
    if (!iso || seen.has(iso)) return;
    seen.add(iso);
    out.push({ label, date: rawDate, iso });
  };
  const DATE = '(\\d{1,2}[./]\\d{1,2}[./]\\d{2,4})';
  const patterns = [
    ['Оплачено до', new RegExp(`(?:Оплачено|Оплачен)\\s+до\\s*:?\\s*${DATE}`, 'gi')],
    ['Действует до', new RegExp(`Действует\\s+до\\s*:?\\s*${DATE}`, 'gi')],
    ['Подключено до', new RegExp(`Подключ[её]н(?:о|а)?\\s+до\\s*:?\\s*${DATE}`, 'gi')],
    ['Активен до', new RegExp(`Активен\\s+до\\s*:?\\s*${DATE}`, 'gi')],
    ['Срок действия', new RegExp(`Срок\\s+действия(?:\\s+до)?\\s*:?\\s*${DATE}`, 'gi')],
    ['Окончание', new RegExp(`Окончание(?:\\s+действия)?\\s*:?\\s*${DATE}`, 'gi')],
    ['Оплачено до', new RegExp(`(?:Оплачено|Оплачен|Подписка|Период|Пакет)[^.!?]{0,80}?до\\s+${DATE}`, 'gi')],
  ];
  for (const [label, re] of patterns) {
    let m;
    while ((m = re.exec(source))) add(label, m[1]);
  }
  out.sort((a, b) => String(a.iso).localeCompare(String(b.iso)));
  return out;
}

function cleanPackageName(raw) {
  let name = String(raw || '').replace(/\s+/g, ' ').trim();
  name = name.replace(/^[•·\-–—:,\s]+/, '').replace(/\s+/g, ' ').trim();
  if (!name) return '';
  if (/^(подключить|отключить|подробнее|изменить|все пакеты|архив)$/i.test(name)) return '';
  if (name.length > 90) name = name.slice(0, 90).trim();
  return name;
}

function extractPackages(root) {
  const names = [];
  const seen = new Set();
  const add = (raw) => {
    const name = cleanPackageName(raw);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) return;
    seen.add(key);
    names.push(name);
  };
  const inOverlay = (n) => hasAncestorClass(n, ['popover-box', 'modal', 'pay-modal']);

  const offerNames = findAll(root, (n) => (
    (hasClass(n, 'contract--offer-name') || hasClass(n, 'package-item--name') || hasClass(n, 'new-package--name'))
    && !inOverlay(n)
  ));
  for (const n of offerNames) add(normText(n));

  const cards = findAll(root, (n) => (
    (hasClass(n, 'package-item') || hasClass(n, 'new-package')) && !inOverlay(n)
  ));
  for (const n of cards) {
    // Вложенные карточки и карточки с явным именем уже обработаны выше.
    if (findAll(n, (c) => c !== n && (hasClass(c, 'package-item') || hasClass(c, 'new-package'))).length) continue;
    if (findAll(n, (c) => hasClass(c, 'contract--offer-name') || hasClass(c, 'package-item--name') || hasClass(c, 'new-package--name')).length) continue;
    add(normText(n));
  }

  if (!names.length) {
    const tags = findAll(root, (n) => (
      hasClass(n, 'tags--item') && !inOverlay(n) && !hasAncestorClass(n, ['status', 'popover-box'])
    ));
    for (const n of tags) add(normText(n));
  }
  return names.slice(0, 30);
}

function parseContract(container, { allowTextFallback = true } = {}) {
  const ownText = normText(container);
  let balance = null;
  let balanceLabel = 'Баланс';
  let bonus = null;
  const extras = [];

  const balanceRoot = firstByClass(container, 'contract--balance') || container;
  const items = findAll(balanceRoot, (n) => hasClass(n, 'contract--balance-item'));
  for (const item of items) {
    const labelNode = firstByClass(item, 'contract--label');
    const label = labelNode ? normText(labelNode) : '';
    const valueNode = firstByClass(item, 'counter--digits');
    let valueText = valueNode ? normText(valueNode) : normText(item);
    if (!valueNode && label) {
      const full = normText(item);
      if (full.startsWith(label)) valueText = full.slice(label.length).trim();
    }
    const num = parseNumber(valueText);
    if (!num) continue;

    if (/бонус/i.test(label)) {
      if (!bonus) bonus = { ...num, label: label || 'Бонусный баланс', unit: 'баллы' };
      continue;
    }
    if (/баланс/i.test(label) || (!label && !balance)) {
      if (!balance) {
        balance = num;
        balanceLabel = label || 'Баланс';
      } else {
        extras.push({ label: label || 'Показатель', ...num });
      }
      continue;
    }
    extras.push({ label: label || 'Показатель', ...num });
  }

  if (allowTextFallback && !balance) {
    const fallback = findBalanceInText(ownText);
    if (fallback) {
      balance = { amount: fallback.amount, raw: fallback.raw };
      balanceLabel = fallback.label;
    }
  }
  if (allowTextFallback && !bonus) bonus = findBonusInText(ownText);

  let contract = '';
  const numberNode = firstByClass(container, 'contract--number');
  if (numberNode) contract = pickContractLength(digitsOf(normText(numberNode)));
  if (!contract) {
    contract = labeledDigits(ownText, /(?:Номер\s+договора|Договор\s*№|Лицевой\s+сч[её]т)/i, [10, 12]);
  }

  let card = '';
  let cardFromLabel = labeledCard(ownText);
  if (!cardFromLabel) {
    const numericCard = labeledDigits(ownText, /(?:Номер\s+карты|Номер\s+карточки|Карта\s*№)/i, [12]);
    if (numericCard.length === 12) cardFromLabel = numericCard;
  }
  if (cardFromLabel) card = cardFromLabel;

  let status = '';
  const statusNode = findAll(container, (n) => hasClass(n, 'status--label') && !hasAncestorClass(n, ['popover-box', 'modal']))[0];
  if (statusNode) status = normText(statusNode).slice(0, 80);
  if (!status) {
    const m = ownText.match(/(?:Состояние|Статус)\s*:?\s*([A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s-]{1,40})/i);
    if (m) {
      const candidate = m[1].trim();
      if (!/^(подключ|баланс|пакет|услуг|договор|номер)/i.test(candidate)) status = candidate;
    }
  }

  const expiries = extractExpiries(ownText);

  return {
    contract: contract || null,
    card: card || null,
    balance: balance ? { ...balance } : null,
    balanceLabel,
    bonus: bonus ? { ...bonus } : null,
    status: status || null,
    packages: extractPackages(container),
    extras,
    expiries,
  };
}

/**
 * Возвращает { accounts: [...], primary: account|null }.
 * Страница может содержать несколько договоров — показываем все найденные.
 */
function parseAccountPage(html, { mode = 'account' } = {}) {
  const doc = parseHtml(html);
  const pageText = normText(doc);
  let roots = findAll(doc, (n) => (
    hasClass(n, 'contract--title')
    && !hasAncestorClass(n, ['popover-box', 'modal'])
    && !hasAncestor(n, (a) => a !== n && hasClass(a, 'contract--title'))
  ));

  let accounts = [];
  if (roots.length) {
    accounts = roots.map((root) => parseContract(root, { allowTextFallback: true }));
  } else {
    accounts = [parseContract(doc, { allowTextFallback: true })];
  }

  const seen = new Set();
  accounts = accounts.filter((a) => {
    if (!a || !a.balance) return false;
    const key = `${a.contract || ''}|${a.balance.raw}|${a.bonus ? a.bonus.raw : ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (!accounts.length && mode === 'quick') {
    const fallback = findBalanceInText(pageText);
    if (fallback) {
      accounts.push({
        contract: labeledDigits(pageText, /(?:Номер\s+договора|Договор\s*№)/i, [10, 12]) || null,
        card: null,
        balance: { amount: fallback.amount, raw: fallback.raw },
        balanceLabel: fallback.label,
        bonus: findBonusInText(pageText),
        status: null,
        packages: [],
        extras: [],
        expiries: extractExpiries(pageText),
      });
    }
  }

  return {
    accounts,
    primary: accounts[0] || null,
  };
}

module.exports = {
  parseHtml,
  normText,
  parseNumber,
  parseAccountPage,
  normalizeDate,
  extractExpiries,
  _internal: { findBalanceInText, findBonusInText, extractPackages, parseContract },
};

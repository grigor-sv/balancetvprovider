'use strict';

/**
 * Неофициальный HTTP-клиент service.ntvplus.ru.
 *
 * Используется только публичная форма «Быстрая проверка баланса»:
 * POST /account/action/quick-balance-action, затем GET ссылки из поля load.
 * Личный кабинет, логин и пароль НТВ-ПЛЮС не используются.
 *
 * Куки НТВ-ПЛЮС живут только в памяти одного вызова quickCheck().
 */

const DEFAULT_BASE_URL = 'https://service.ntvplus.ru';
const QUICK_BALANCE_PATH = '/account/action/quick-balance-action';
const CHROME_MAJOR = 159;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
  + `(KHTML, like Gecko) Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`;
const CHROME_CLIENT_HINTS = {
  'sec-ch-ua': `"Google Chrome";v="${CHROME_MAJOR}", "Chromium";v="${CHROME_MAJOR}", "Not_A Brand";v="24"`,
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
};
const NAV_ACCEPT = 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7';
const MAX_REDIRECTS = 5;

class NtvError extends Error {
  constructor(code, userMessage, { upstreamCode = null, cause = null } = {}) {
    super(userMessage);
    this.name = 'NtvError';
    this.code = code;
    this.userMessage = userMessage;
    this.upstreamCode = upstreamCode;
    this.cause = cause;
  }
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  setFromHeaders(headers) {
    let list = [];
    if (typeof headers.getSetCookie === 'function') {
      list = headers.getSetCookie();
    } else {
      const raw = headers.get('set-cookie');
      if (raw) list = raw.split(/,(?=\s*[A-Za-z0-9_.-]+=)/);
    }
    for (const line of list || []) {
      const parts = String(line).split(';');
      const pair = parts.shift() || '';
      const eq = pair.indexOf('=');
      if (eq <= 0) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (!name) continue;

      let remove = false;
      for (const attr of parts) {
        const idx = attr.indexOf('=');
        const key = (idx < 0 ? attr : attr.slice(0, idx)).trim().toLowerCase();
        const val = idx < 0 ? '' : attr.slice(idx + 1).trim();
        if (key === 'max-age') {
          const sec = Number(val);
          if (Number.isFinite(sec) && sec <= 0) remove = true;
        }
        if (key === 'expires') {
          const ts = Date.parse(val);
          if (Number.isFinite(ts) && ts <= Date.now()) remove = true;
        }
      }
      if (remove) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  clear() {
    this.cookies.clear();
  }
}

function sanitizeUpstreamText(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

function upstreamError(input) {
  const err = input && typeof input === 'object' ? input : { value: input };
  const code = String(err.code || '').toLowerCase();
  const raw = sanitizeUpstreamText(err.value || err.message || '');
  const lower = raw.toLowerCase();
  let message;

  if (/неверн.*(?:договор|номер)|формат.*договор|договор.*неверн/.test(lower)) {
    message = 'Проверьте номер договора или карты: НТВ-ПЛЮС не принял номер.';
  } else if (/не найден|не существует/.test(lower) && /(абонент|договор|карт|пользовател)/.test(lower)) {
    message = 'Абонент не найден. Проверьте номер договора/карты и фамилию.';
  } else if (/фамил/.test(lower)) {
    message = 'Проверьте фамилию абонента: НТВ-ПЛЮС не принял её.';
  } else if (/капч|captcha|robot|подтверд.*человек/.test(lower)) {
    message = 'НТВ-ПЛЮС запросил подтверждение (капчу). Повторите позже.';
  } else {
    message = raw ? `НТВ-ПЛЮС отклонил запрос: ${raw}` : 'НТВ-ПЛЮС отклонил запрос.';
  }
  return new NtvError('upstream', message, { upstreamCode: code || null });
}

function httpFailure(res) {
  if (res.status === 403 || res.status === 429) {
    return new NtvError(
      'blocked',
      'НТВ-ПЛЮС ограничил автоматический доступ (защита сайта или капча). Повторите позже.',
    );
  }
  if (res.status >= 500) {
    return new NtvError('upstream_unavailable', 'Сайт НТВ-ПЛЮС временно недоступен. Попробуйте позже.');
  }
  if (res.status < 200 || res.status >= 300) {
    return new NtvError(
      'upstream_unavailable',
      `Сайт НТВ-ПЛЮС вернул ошибку HTTP ${res.status}. Возможно, изменился интерфейс сайта.`,
    );
  }
  return null;
}

function networkFailure(error) {
  const name = error && error.name;
  if (name === 'TimeoutError' || name === 'AbortError') {
    return new NtvError('timeout', 'НТВ-ПЛЮС не ответил вовремя. Попробуйте ещё раз.');
  }
  return new NtvError(
    'network',
    'Не удалось связаться с service.ntvplus.ru. Проверьте доступ сервера в интернет и повторите попытку.',
    { cause: (error && error.cause && error.cause.code) || (error && error.code) || 'network' },
  );
}

function parseJsonResponse(res) {
  try {
    return JSON.parse(res.text);
  } catch {
    throw new NtvError(
      'upstream_unavailable',
      'НТВ-ПЛЮС вернул неожиданный ответ (не JSON). Возможно, сайт временно недоступен или изменил интерфейс.',
    );
  }
}

function isLoopbackHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
}

function createNtvClient(options = {}) {
  const baseUrl = options.baseUrl || process.env.NTVPLUS_BASE_URL || DEFAULT_BASE_URL;
  // Ответ НТВ-ПЛЮС может занимать 20+ секунд (главная + POST + страница результата).
  const timeoutMs = Math.max(1000, Number(options.timeoutMs) || 45000);
  const maxBytes = Math.max(64 * 1024, Number(options.maxBytes) || 1.5 * 1024 * 1024);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const humanPacing = !options.fetchImpl;
  const naturalDelay = (minMs, maxMs) => {
    if (!humanPacing) return Promise.resolve();
    const ms = minMs + Math.floor(Math.random() * Math.max(1, maxMs - minMs + 1));
    return new Promise((resolve) => setTimeout(resolve, ms));
  };
  if (typeof fetchImpl !== 'function') {
    throw new Error('Node.js 18+ with global fetch is required for the NTV+ portal');
  }

  let base;
  try {
    base = new URL(baseUrl);
  } catch {
    throw new Error('Invalid NTVPLUS_BASE_URL');
  }
  if (base.username || base.password) throw new Error('NTVPLUS_BASE_URL must not contain credentials');
  if (base.protocol !== 'https:' && !(base.protocol === 'http:' && isLoopbackHost(base.hostname))) {
    throw new Error('NTVPLUS_BASE_URL must use HTTPS (HTTP is allowed only for loopback tests)');
  }
  if (base.pathname && base.pathname !== '/') {
    throw new Error('NTVPLUS_BASE_URL must not contain a path');
  }

  const origin = base.origin;
  const homeUrl = `${origin}/`;

  function resolveUrl(input) {
    let url;
    try {
      url = new URL(String(input || ''), homeUrl);
    } catch {
      throw new NtvError('unsafe_url', 'НТВ-ПЛЮС вернул некорректную ссылку. Запрос остановлен.');
    }
    if (url.origin !== origin || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
      throw new NtvError('unsafe_url', 'НТВ-ПЛЮС вернул ссылку на посторонний сайт. Запрос остановлен.');
    }
    return url;
  }

  function makeSignal(externalSignal) {
    let timeoutSignal;
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      timeoutSignal = AbortSignal.timeout(timeoutMs);
    } else {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      if (timer.unref) timer.unref();
      timeoutSignal = controller.signal;
    }
    if (!externalSignal) return timeoutSignal;
    if (typeof AbortSignal.any === 'function') return AbortSignal.any([timeoutSignal, externalSignal]);
    const combined = new AbortController();
    const abort = () => { try { combined.abort(); } catch { /* ignore */ } };
    if (externalSignal.aborted || timeoutSignal.aborted) abort();
    else {
      externalSignal.addEventListener('abort', abort, { once: true });
      timeoutSignal.addEventListener('abort', abort, { once: true });
    }
    return combined.signal;
  }

  async function request(jar, input, { method = 'GET', form = null, headers = {}, referer = null, signal = null } = {}) {
    let url = resolveUrl(input);
    let currentMethod = method;
    let currentForm = form;
    const explicitReferer = referer || headers.Referer || headers.referer || null;
    const baseHeaders = {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
      ...CHROME_CLIENT_HINTS,
      ...headers,
    };

    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
      const h = { ...baseHeaders };
      if (jar.header()) h.Cookie = jar.header();

      let body;
      if (currentForm) {
        body = new URLSearchParams(currentForm).toString();
        if (!h.Accept) h.Accept = 'application/json, text/javascript, */*; q=0.01';
        h['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
        h['X-Requested-With'] = 'XMLHttpRequest';
        h.Origin = origin;
        h.Referer = explicitReferer || homeUrl;
        h['Sec-Fetch-Site'] = h['Sec-Fetch-Site'] || 'same-origin';
        h['Sec-Fetch-Mode'] = h['Sec-Fetch-Mode'] || 'cors';
        h['Sec-Fetch-Dest'] = h['Sec-Fetch-Dest'] || 'empty';
        h['Content-Length'] = String(Buffer.byteLength(body));
      } else if (currentMethod !== 'GET' && currentMethod !== 'HEAD') {
        body = '';
        h['Content-Length'] = '0';
        h.Origin = origin;
        h.Referer = explicitReferer || homeUrl;
        h['Sec-Fetch-Site'] = h['Sec-Fetch-Site'] || 'same-origin';
        h['Sec-Fetch-Mode'] = h['Sec-Fetch-Mode'] || 'cors';
        h['Sec-Fetch-Dest'] = h['Sec-Fetch-Dest'] || 'empty';
      } else {
        if (!h.Accept) h.Accept = NAV_ACCEPT;
        h['Sec-Fetch-Site'] = h['Sec-Fetch-Site'] || (explicitReferer ? 'same-origin' : 'none');
        h['Sec-Fetch-Mode'] = h['Sec-Fetch-Mode'] || 'navigate';
        h['Sec-Fetch-Dest'] = h['Sec-Fetch-Dest'] || 'document';
        h['Upgrade-Insecure-Requests'] = h['Upgrade-Insecure-Requests'] || '1';
        h['Cache-Control'] = h['Cache-Control'] || 'max-age=0';
        if (explicitReferer && !h.Referer) h.Referer = explicitReferer;
      }

      let res;
      try {
        const fetchOptions = {
          method: currentMethod,
          headers: h,
          body,
          redirect: 'manual',
          signal: makeSignal(signal),
        };
        res = await fetchImpl(url.href, fetchOptions);
      } catch (error) {
        if (signal && signal.aborted) throw new NtvError('cancelled', 'Проверка остановлена пользователем.');
        throw networkFailure(error);
      }

      jar.setFromHeaders(res.headers);

      const location = res.headers.get('location');
      if ([301, 302, 303, 307, 308].includes(res.status) && location) {
        if (redirects === MAX_REDIRECTS) {
          throw new NtvError('upstream_unavailable', 'НТВ-ПЛЮС вернул слишком много перенаправлений.');
        }
        const next = resolveUrl(new URL(location, url).href);
        if (res.status === 303 || ((res.status === 301 || res.status === 302) && currentMethod === 'POST')) {
          currentMethod = 'GET';
          currentForm = null;
        }
        url = next;
        continue;
      }

      let buffer;
      try {
        buffer = Buffer.from(await res.arrayBuffer());
      } catch (error) {
        throw networkFailure(error);
      }
      if (buffer.length > maxBytes) {
        throw new NtvError('upstream_unavailable', 'НТВ-ПЛЮС вернул слишком большой ответ. Запрос остановлен.');
      }

      return {
        status: res.status,
        headers: res.headers,
        url: url.href,
        text: buffer.toString('utf8'),
      };
    }

    throw new NtvError('upstream_unavailable', 'Не удалось получить ответ НТВ-ПЛЮС.');
  }

  function assertHttp(res) {
    const failure = httpFailure(res);
    if (failure) throw failure;
  }

  function isLoginUrl(urlString) {
    try {
      return /^\/login(?:\/|$)/.test(new URL(urlString).pathname);
    } catch {
      return true;
    }
  }

  function parseLanding(res, mode) {
    const parsed = parseAccountPageSafe(res.text, mode);
    if (!parsed.primary) {
      throw new NtvError(
        'parse',
        'НТВ-ПЛЮС вернул страницу, но баланс на ней не найден. Возможно, изменился интерфейс личного кабинета.',
      );
    }
    return {
      mode,
      fetchedAt: new Date().toISOString(),
      source: 'service.ntvplus.ru',
      ...parsed,
    };
  }

  function parseAccountPageSafe(html, mode) {
    // Ленивый require позволяет тестам подменять парсер при необходимости.
    return require('./parser').parseAccountPage(html, { mode });
  }

  async function status() {
    const checkedAt = new Date().toISOString();
    try {
      const res = await request(new CookieJar(), homeUrl, { headers: { Accept: 'text/html,*/*;q=0.8' } });
      const ok = res.status === 200;
      return {
        ok,
        status: res.status,
        checkedAt,
        baseUrl: origin,
        ...(ok ? {} : { error: res.status === 403 || res.status === 429 ? 'blocked' : 'http_error' }),
      };
    } catch (error) {
      return {
        ok: false,
        status: 0,
        checkedAt,
        baseUrl: origin,
        error: (error && error.code) || 'network',
      };
    }
  }

  async function quickCheck({ id, lastname, signal = null }) {
    const jar = new CookieJar();
    const home = await request(jar, homeUrl, { headers: { 'Sec-Fetch-Site': 'none', 'Sec-Fetch-User': '?1' }, signal });
    if (home.status === 403 || home.status === 429) throw httpFailure(home);

    await naturalDelay(120, 280);
    if (signal && signal.aborted) throw new NtvError('cancelled', 'Проверка остановлена пользователем.');
    const res = await request(jar, QUICK_BALANCE_PATH, {
      method: 'POST',
      form: { id, lastname },
      headers: {
        Accept: 'application/json, text/javascript, */*; q=0.01',
        Referer: homeUrl,
      },
      signal,
    });
    assertHttp(res);
    const json = parseJsonResponse(res);
    if (json.error) throw upstreamError(json.error);
    if (!json.load) {
      throw new NtvError(
        'parse',
        'НТВ-ПЛЮС не вернул ссылку на результат проверки. Возможно, изменился интерфейс сайта.',
      );
    }

    const loadUrl = resolveUrl(json.load);
    if (!/^\/account\//.test(loadUrl.pathname) || /^\/account\/action\//.test(loadUrl.pathname)) {
      throw new NtvError('unsafe_url', 'НТВ-ПЛЮС вернул неожиданную ссылку на результат. Запрос остановлен.');
    }
    await naturalDelay(160, 380);
    if (signal && signal.aborted) throw new NtvError('cancelled', 'Проверка остановлена пользователем.');
    const page = await request(jar, loadUrl.href, { headers: { Referer: homeUrl }, signal });
    assertHttp(page);
    if (isLoginUrl(page.url)) {
      throw new NtvError(
        'parse',
        'НТВ-ПЛЮС перенаправил быструю проверку на страницу входа. Попробуйте позже.',
      );
    }
    return parseLanding(page, 'quick');
  }

  async function close() { /* нет внешних ресурсов для закрытия */ }

  return {
    baseUrl: origin,
    status,
    quickCheck,
    close,
  };
}

module.exports = {
  DEFAULT_BASE_URL,
  QUICK_BALANCE_PATH,
  NtvError,
  CookieJar,
  createNtvClient,
  upstreamError,
};

#!/usr/bin/env node
'use strict';
/**
 * BalanceTVProvider — автономный продукт (by GSV).
 * Собственные вход, сессии, хранение, HTTPS и интерфейс.
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const LOG_DIR = path.join(__dirname, 'logs');
try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch { /* ignore */ }
function bootLog(msg) {
  try { fs.appendFileSync(path.join(LOG_DIR, 'service.log'), new Date().toISOString() + ' ' + msg + '\n', 'utf8'); } catch { /* ignore */ }
}
process.on('uncaughtException', (e) => { bootLog('uncaughtException: ' + (e && (e.stack || e.message || e))); });
process.on('unhandledRejection', (e) => { bootLog('unhandledRejection: ' + (e && (e.stack || e.message || e))); });
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const usersLib = require('./core/lib/users');
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || process.env.NTV_PORT || 3100) || 3100;
const HTTPS_PORT = Number(process.env.HTTPS_PORT || 3443) || 3443;
fs.mkdirSync(path.join(DATA, 'portals'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'logs'), { recursive: true });
function persistentSecret(name, bytes = 48) {
  const f = path.join(DATA, name);
  try { const v = fs.readFileSync(f, 'utf8').trim(); if (v) return v; } catch { /* create */ }
  const v = crypto.randomBytes(bytes).toString('hex');
  fs.writeFileSync(f, v, { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(f, 0o600); } catch { /* Windows */ }
  return v;
}
const SESSION_SECRET = process.env.SESSION_SECRET || persistentSecret('.session-secret');
let FALLBACK_PASSWORD = '';
function adminCredentials() {
  const user = String(process.env.NTV_ADMIN_USER || 'admin').trim() || 'admin';
  const hash = String(process.env.NTV_ADMIN_PASSWORD_HASH || '').trim();
  const plain = String(process.env.NTV_ADMIN_PASSWORD || '').trim();
  if (hash || plain) return { user, hash, plain };
  FALLBACK_PASSWORD = persistentSecret('initial-admin-password.txt', 10);
  return { user, hash: '', plain: FALLBACK_PASSWORD };
}
let CREDS = adminCredentials();
function verifyPassword(input) {
  const pass = String(input || '');
  if (CREDS.hash) { try { return bcrypt.compareSync(pass, CREDS.hash); } catch { return false; } }
  return Boolean(CREDS.plain) && crypto.timingSafeEqual(Buffer.from(crypto.createHash('sha256').update(pass).digest()), Buffer.from(crypto.createHash('sha256').update(CREDS.plain).digest()));
}
const app = express();
app.disable('x-powered-by');
app.set('etag', false);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(session({
  name: 'ntvplus.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 12 * 3600 * 1000, secure: String(process.env.HTTPS || '').toLowerCase() === 'true' },
}));
const certPath = process.env.HTTPS_CERT || path.join(DATA, 'tls', 'server', 'server.pem');
const keyPath = process.env.HTTPS_KEY || path.join(DATA, 'tls', 'server', 'server.key');
const caPath = process.env.HTTPS_CA || path.join(DATA, 'tls', 'server', 'ca.pem');
const hasCert = fs.existsSync(certPath) && fs.existsSync(keyPath);
const httpsActive = String(process.env.HTTPS || '').toLowerCase() === 'true' && hasCert;
app.get('/ca.pem', (req, res) => {
  if (!fs.existsSync(caPath)) return res.status(404).type('text/plain').send('CA certificate not configured');
  res.setHeader('Content-Type', 'application/x-x509-ca-cert');
  res.setHeader('Content-Disposition', 'inline; filename="ntvplus-portal-ca.pem"');
  return res.sendFile(caPath);
});
app.get('/favicon.ico', (req, res) => res.sendFile(path.join(ROOT, 'public', 'portal.ico')));
app.get('/portal-icon-192.png', (req, res) => res.sendFile(path.join(ROOT, 'public', 'portal-icon-192.png')));
// Статика портала и продукта — до проверки входа (CSS/JS/картинки).
app.use('/css', express.static(path.join(ROOT, 'public', 'css'), { maxAge: '5m' }));
app.use('/ntvplus', express.static(path.join(ROOT, 'portals', 'ntvplus', 'public'), { maxAge: '5m', redirect: false }));
app.get('/healthz', (req, res) => res.json({ ok: true, product: 'ntvplus-standalone', ts: new Date().toISOString() }));

function csrfFor(req) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  return req.session.csrf;
}
app.use((req, res, next) => {
  res.locals.csrf = csrfFor(req);
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});
function readAccentColor() {
  try {
    const st = JSON.parse(fs.readFileSync(path.join(DATA, 'portals', 'ntvplus.json'), 'utf8'));
    const c = st && st.settings && st.settings.accentColor;
    if (/^#[0-9a-fA-F]{6}$/.test(String(c || ''))) return String(c).toLowerCase();
  } catch { /* default */ }
  return '#d92d4b';
}
function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
function langOf(req) {
  return /(?:^|;\s*)ntvplus_lang=en(?:;|$)/.test(String((req && req.headers && req.headers.cookie) || '')) ? 'en' : 'ru';
}
function loginPage(csrf, error, lang) {
  const en = lang === 'en';
  const accent = readAccentColor();
  return `<!doctype html><html lang="${en ? 'en' : 'ru'}" data-theme="light"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${en ? 'Sign in · BalanceTVProvider' : 'Вход · BalanceTVProvider'}</title>
  <link rel="icon" href="/favicon.ico"/><link rel="stylesheet" href="/css/product.css?v=120"/>
  <style>:root{--accent:${accent};--accentSoft:${hexToRgba(accent, 0.12)}}body{background:linear-gradient(160deg,var(--bg) 0%,#e9eef3 100%)}
  .login-card{border-top:4px solid ${accent}}
  .login-card .btn.primary{background:${accent} !important;border-color:${accent} !important;color:#fff !important;font-weight:700 !important;font-size:14px !important;letter-spacing:.02em;height:42px !important;box-shadow:0 8px 18px ${hexToRgba(accent, 0.32)} !important}
  .login-card .btn.primary:hover{filter:brightness(.92);box-shadow:0 10px 22px ${hexToRgba(accent, 0.38)} !important}
  .login-card .btn.primary:active{transform:translateY(1px)}</style></head><body><div class="login-wrap"><div class="login-card">
  <div class="brand" style="margin-bottom:14px"><img class="brand-logo" src="/portal-icon-192.png" alt="${en ? 'BalanceTVProvider' : 'BalanceTVProvider'}"/><div><h1>${en ? 'BalanceTVProvider' : 'BalanceTVProvider'}</h1></div></div>
  ${error ? `<div class="login-err">${String(error).replace(/[<>&]/g, '')}</div>` : ''}
  <p>${en ? 'Enter your portal username and password.' : 'Введите логин и пароль пользователя портала.'}</p>
  <form method="POST" action="/login" autocomplete="off">
    <input type="hidden" name="csrf" value="${String(csrf || '').replace(/[^a-f0-9]/g, '')}"/>
    <label>${en ? 'Login' : 'Логин'}</label><input name="username" type="text" required autofocus autocomplete="username"/>
    <label>${en ? 'Password' : 'Пароль'}</label><input name="password" type="password" required autocomplete="current-password"/>
    <button class="btn primary" type="submit">${en ? 'Sign in →' : 'Войти →'}</button>
  </form>
  <footer class="site-footer" style="margin-top:18px;padding-top:12px"><span>${en ? 'BalanceTVProvider' : 'BalanceTVProvider'} · v1.3.2</span><span class="site-footer-sep">·</span><span>by GSV — <a href="https://github.com/grigor-sv" target="_blank" rel="noopener">github.com/grigor-sv</a></span></footer>
  </div></div></body></html>`;
}
// Примечание: токен CSRF для формы логина передаётся через сессию ниже отдельным обработчиком.
app.get('/login', (req, res) => {
  req.session.loginCsrf = crypto.randomBytes(24).toString('hex');
  const html = loginPage(req.session.loginCsrf, '', langOf(req));
  res.type('html').send(html);
});
app.post('/login', (req, res) => {
  const posted = String((req.body && req.body.csrf) || '');
  if (!req.session.loginCsrf || posted !== req.session.loginCsrf) return res.status(400).type('html').send(langOf(req) === 'en' ? 'Login session expired. <a href="/login">Refresh the page</a>.' : 'Сессия входа устарела. <a href="/login">Обновите страницу</a>.');
  const username = String((req.body && req.body.username) || '').trim();
  const password = String((req.body && req.body.password) || '');
  let loginUser = null;
  if (username === CREDS.user && verifyPassword(password)) {
    loginUser = { id: 'env-admin', login: username, name: 'Администратор', role: 'admin', objectScope: 'all', objectIds: [] };
  } else {
    const u = usersLib.findByLogin(username);
    if (u && u.enabled !== false && usersLib.verifyUserPassword(u, password)) {
      const pu = usersLib.publicUser(u);
      loginUser = { id: pu.id, login: pu.login, name: pu.name, role: pu.role, objectScope: pu.objectScope, objectIds: pu.objectIds };
    }
  }
  if (!loginUser) {
    req.session.loginCsrf = crypto.randomBytes(24).toString('hex');
    return res.status(401).type('html').send(loginPage(req.session.loginCsrf, langOf(req) === 'en' ? 'Invalid login or password.' : 'Неверный логин или пароль.', langOf(req)));
  }
  const nextUrl = String((req.query && req.query.next) || '').startsWith('/') ? String(req.query.next) : '/ntvplus/';
  req.session.regenerate((err) => {
    if (err) return res.status(500).type('text/plain').send('Ошибка сессии');
    req.session.user = { ...loginUser, username: loginUser.login };
    req.session.csrf = crypto.randomBytes(24).toString('hex');
    res.redirect(nextUrl);
  });
});
app.get('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));
app.post('/logout', (req, res) => req.session.destroy(() => res.redirect('/login')));
app.get('/lang/:code', (req, res) => {
  const code = req.params.code === 'en' ? 'en' : 'ru';
  res.setHeader('Set-Cookie', `ntvplus_lang=${code}; Path=/; Max-Age=31536000; SameSite=Lax`);
  let next = String(req.query.next || '/ntvplus/');
  if (!next.startsWith('/') || next.startsWith('//')) next = '/ntvplus/';
  res.redirect(next);
});

function httpsRedirect(req, res, next) {
  if (!httpsActive || req.secure) return next();
  if (req.path === '/healthz' || req.path === '/ca.pem' || String(req.path || '').startsWith('/api/')) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const rawHost = String(req.headers.host || '').split(',')[0].trim();
  const host = rawHost.replace(/:\d+$/, '') || '127.0.0.1';
  const hostPart = host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
  return res.redirect(308, `https://${hostPart}:${HTTPS_PORT}${req.originalUrl || req.url}`);
}
app.use(httpsRedirect);
// Аутентификация всех страниц и API портала
app.use((req, res, next) => {
  if (req.session && req.session.user) {
    const cur = req.session.user;
    if (cur.id && cur.id !== 'env-admin') {
      const fresh = usersLib.findById(cur.id);
      if (!fresh || fresh.enabled === false) {
        return req.session.destroy(() => {
          if (String(req.path || '').startsWith('/ntvplus/api/')) return res.status(401).json({ ok: false, error: 'Сессия завершена. Войдите снова.' });
          return res.redirect('/login');
        });
      }
      const pu = usersLib.publicUser(fresh);
      req.session.user = { id: pu.id, login: pu.login, username: pu.login, name: pu.name, role: pu.role, objectScope: pu.objectScope, objectIds: pu.objectIds };
    }
    return next();
  }
  if (String(req.path || '').startsWith('/ntvplus/api/')) return res.status(401).json({ ok: false, error: 'Требуется вход', login: '/login' });
  const nextUrl = encodeURIComponent(req.originalUrl || '/ntvplus/');
  return res.redirect('/login?next=' + nextUrl);
});
app.get('/', (req, res) => res.redirect('/ntvplus/'));

(async () => {
  try {
    await require('./core/lib/store').ensureDirs();
    const portal = require('./portals/ntvplus');
    const router = await portal({ portalId: 'ntvplus' });
    app.use('/ntvplus', router);
    app.use((err, req, res, _next) => {
      console.error('[ntvplus] error:', err && (err.stack || err.message || err));
      if (res.headersSent) return;
      if (req.path.startsWith('/ntvplus/api/')) return res.status(500).json({ ok: false, error: 'Внутренняя ошибка сервера' });
      res.status(500).type('text/plain').send('Внутренняя ошибка сервера');
    });
    const httpServer = http.createServer(app);
    httpServer.listen(PORT, '0.0.0.0', () => {
      bootLog('listening HTTP ' + PORT);
      console.log(`[ntvplus] автономный портал: http://0.0.0.0:${PORT}/ntvplus/`);
      if (!process.env.NTV_ADMIN_PASSWORD && !process.env.NTV_ADMIN_PASSWORD_HASH) console.log(`[ntvplus] логин: ${CREDS.user}; пароль первого входа: data/initial-admin-password.txt`);
    });
    if (hasCert) {
      const opts = { cert: fs.readFileSync(certPath), key: fs.readFileSync(keyPath), minVersion: 'TLSv1.2' };
      https.createServer(opts, app).listen(HTTPS_PORT, '0.0.0.0', () => console.log(`[ntvplus] HTTPS: https://0.0.0.0:${HTTPS_PORT}/ntvplus/`));
    }
  } catch (e) {
    bootLog('fatal: ' + (e && (e.stack || e.message || e)));
    console.error('[ntvplus] фатальная ошибка запуска:', e && (e.stack || e));
    process.exit(1);
  }
})();

'use strict';
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(ROOT, 'data');
const LOG_DIR = path.join(ROOT, 'logs');
async function ensureDirs() { await fsp.mkdir(path.join(DATA_DIR, 'portals'), { recursive: true }); await fsp.mkdir(LOG_DIR, { recursive: true }); }
async function readCore() { return { settings: { siteName: 'BalanceTVProvider' }, telegram: { enabled: Boolean(process.env.NTV_TG_BOT_TOKEN && process.env.NTV_TG_CHAT_ID), chatId: process.env.NTV_TG_CHAT_ID || '', botToken: process.env.NTV_TG_BOT_TOKEN || '' } }; }
async function logEvent(entry) {
  try {
    await fsp.mkdir(LOG_DIR, { recursive: true });
    await fsp.appendFile(path.join(LOG_DIR, 'events.jsonl'), JSON.stringify({ ts: new Date().toISOString(), ...(entry || {}) }) + '\n', 'utf8');
  } catch { /* не ломаем основную работу из-за журнала */ }
}
function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
const locks = new Map();
function withPortalLock(id, fn) {
  const key = String(id || 'default');
  const prev = locks.get(key) || Promise.resolve();
  const run = prev.then(() => fn(), () => fn());
  locks.set(key, run.catch(() => {}));
  return run;
}
function safeId(id) { const s = String(id || 'default').replace(/[^A-Za-z0-9_-]/g, '_'); return s || 'default'; }
function storeFile(id) { return path.join(DATA_DIR, 'portals', safeId(id) + '.json'); }
async function readPortalStore(id, template) {
  try {
    const raw = await fsp.readFile(storeFile(id), 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : clone(template);
  } catch { return clone(template); }
}
async function writePortalStore(id, data) {
  const file = storeFile(id);
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp-' + process.pid + '-' + Date.now();
  await fsp.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
  await fsp.rename(tmp, file);
}
function readCoreSync() { return { settings: { siteName: 'BalanceTVProvider' }, telegram: {} }; }
module.exports = { ensureDirs, readCore, logEvent, withPortalLock, readPortalStore, writePortalStore, readCoreSync, DATA_DIR, ROOT, LOG_DIR };

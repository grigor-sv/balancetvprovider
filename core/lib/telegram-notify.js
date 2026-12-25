'use strict';
/**
 * Уведомления Telegram для автономного портала.
 * Настройки хранятся в data/telegram.json (задаются на странице «Настройки → Telegram-уведомления»).
 * Поддерживается несколько получателей: массив recipients [{ name, chatId }].
 */
const fs = require('fs');
const path = require('path');
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'telegram.json');

function cleanRecipients(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const r = raw && typeof raw === 'object' ? raw : { chatId: raw };
    const chatId = String(r.chatId || r.id || '').trim().slice(0, 64);
    if (!chatId || seen.has(chatId)) continue;
    seen.add(chatId);
    out.push({ name: String(r.name || '').trim().slice(0, 60), chatId });
    if (out.length >= 50) break;
  }
  return out;
}

function readConfig() {
  let file = {};
  try { file = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch { /* нет файла */ }
  const src = file && typeof file === 'object' ? file : {};
  const botToken = String(src.botToken || process.env.NTV_TG_BOT_TOKEN || '').trim();
  let recipients = [];
  if (Array.isArray(src.recipients)) recipients = cleanRecipients(src.recipients);
  else if (Array.isArray(src.chatIds)) recipients = cleanRecipients(src.chatIds);
  else if (src.chatId) recipients = cleanRecipients([src.chatId]);
  if (!recipients.length && process.env.NTV_TG_CHAT_ID) recipients = cleanRecipients([process.env.NTV_TG_CHAT_ID]);
  const enabled = typeof src.enabled === 'boolean' ? src.enabled : Boolean(botToken && recipients.length);
  return {
    botToken,
    recipients,
    chatIds: recipients.map((r) => r.chatId),
    chatId: recipients.length ? recipients[0].chatId : '',
    enabled,
  };
}

function saveConfig(input) {
  const src = input && typeof input === 'object' ? input : {};
  let recipients = [];
  if (Array.isArray(src.recipients)) recipients = cleanRecipients(src.recipients);
  else if (Array.isArray(src.chatIds)) recipients = cleanRecipients(src.chatIds);
  else if (src.chatId) recipients = cleanRecipients([src.chatId]);
  const data = {
    botToken: String(src.botToken || '').trim(),
    recipients,
    enabled: src.enabled !== false,
    updatedAt: new Date().toISOString(),
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(CONFIG_FILE, 0o600); } catch { /* Windows */ }
  return data;
}

async function sendToChat(token, chatId, text) {
  try {
    const body = new URLSearchParams({ chat_id: chatId, text: String(text || ''), parse_mode: 'HTML' });
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = await res.json().catch(() => ({}));
    return data && data.ok ? { ok: true } : { ok: false, error: (data && data.description) || ('HTTP ' + res.status) };
  } catch (e) { return { ok: false, error: e.message || String(e) }; }
}

async function sendTelegram(text) {
  const cfg = readConfig();
  if (!cfg.enabled) return { ok: false, error: 'disabled', skipped: 'telegram disabled' };
  if (!cfg.botToken || !cfg.recipients.length) return { ok: false, error: 'no token', skipped: 'telegram not configured' };
  const results = [];
  for (const r of cfg.recipients) {
    const res = await sendToChat(cfg.botToken, r.chatId, text);
    results.push({ name: r.name, chatId: r.chatId, ok: Boolean(res.ok), error: res.ok ? null : (res.error || 'ошибка') });
  }
  const sent = results.filter((x) => x.ok).length;
  const failed = results.filter((x) => !x.ok);
  return {
    ok: sent > 0,
    sent,
    total: results.length,
    failed,
    results,
    error: sent ? null : ((failed[0] && failed[0].error) || 'send failed'),
  };
}

async function notifyPortal(opts = {}) { return sendTelegram(opts.text || opts.message || ''); }
async function testPortal(opts = {}) { return sendTelegram(opts.text || opts.message || 'BalanceTVProvider: тест'); }

module.exports = { notifyPortal, testPortal, readConfig, saveConfig };

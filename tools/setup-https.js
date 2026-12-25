#!/usr/bin/env node
'use strict';
/**
 * Создание внутреннего HTTPS-сертификата портала (свой CA + серверный сертификат).
 * Не требует openssl и внешних npm-зависимостей.
 *
 * Использование:
 *   node tools/setup-https.js [--force] [--enable] [--https-port 3443] [--out data/tls/server]
 *
 * --enable прописывает в .env: HTTPS=true, HTTPS_PORT, HTTPS_REDIRECT=true,
 *          PORTAL_URL=https://<host>:<HTTPS_PORT>.
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const hasFlag = (f) => args.includes(f);
const argValue = (f, def) => {
  const i = args.indexOf(f);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const FORCE = hasFlag('--force');
const ENABLE = hasFlag('--enable');
const HTTPS_PORT = Number(argValue('--https-port', process.env.HTTPS_PORT || '3443')) || 3443;
const OUT_DIR = path.resolve(ROOT, argValue('--out', path.join('data', 'tls', 'server')));
const caPath = path.join(OUT_DIR, 'ca.pem');
const serverCertPath = path.join(OUT_DIR, 'server.pem');
const serverKeyPath = path.join(OUT_DIR, 'server.key');
const caKeyPath = path.join(OUT_DIR, 'ca.key');

function derLen(n) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  let x = n;
  while (x > 0) { bytes.unshift(x & 0xff); x >>= 8; }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}
const tlv = (tag, content) => Buffer.concat([Buffer.from([tag]), derLen(content.length), content]);
const seq = (...items) => tlv(0x30, Buffer.concat(items));
const set = (...items) => tlv(0x31, Buffer.concat(items));
const oid = (str) => {
  const parts = str.split('.').map(Number);
  const out = [40 * parts[0] + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i];
    const tmp = [];
    do { tmp.unshift(v & 0x7f); v >>= 7; } while (v > 0);
    for (let j = 0; j < tmp.length - 1; j++) tmp[j] |= 0x80;
    out.push(...tmp);
  }
  return tlv(0x06, Buffer.from(out));
};
const int = (value) => {
  let buf;
  if (Buffer.isBuffer(value)) buf = value;
  else {
    let hex = value.toString(16);
    if (hex.length % 2) hex = '0' + hex;
    buf = Buffer.from(hex, 'hex');
  }
  while (buf.length > 1 && buf[0] === 0 && !(buf[1] & 0x80)) buf = buf.subarray(1);
  if (buf[0] & 0x80) buf = Buffer.concat([Buffer.from([0]), buf]);
  return tlv(0x02, buf);
};
const utf8 = (s) => tlv(0x0c, Buffer.from(String(s), 'utf8'));
const octets = (b) => tlv(0x04, b);
const bool = (v) => tlv(0x01, Buffer.from([v ? 0xff : 0x00]));
const bitString = (bytes, unused = 0) => tlv(0x03, Buffer.concat([Buffer.from([unused]), bytes]));
const utcTime = (date) => {
  const s = date.toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z';
  return tlv(0x17, Buffer.from(s, 'ascii'));
};
const name = (cn, o) => seq(set(seq(oid('2.5.4.3'), utf8(cn))), ...(o ? [set(seq(oid('2.5.4.10'), utf8(o)))] : []));
const sha256RsaAlg = seq(oid('1.2.840.113549.1.1.11'), tlv(0x05, Buffer.alloc(0)));
const ext = (id, critical, value) => seq(oid(id), ...(critical ? [bool(true)] : []), octets(value));
const randomSerial = () => {
  const b = crypto.randomBytes(12);
  b[0] &= 0x7f;
  b[0] |= 0x01;
  return int(b);
};
function signCert(tbs, privateKey) {
  const sig = crypto.sign('sha256', tbs, privateKey);
  return seq(tbs, sha256RsaAlg, bitString(sig)).toString('base64').replace(/.{64}/g, '$&\n').replace(/\n$/, '');
}

function buildCert({ subjectName, issuerName, subjectPublicKey, issuerPrivateKey, serial, notBefore, notAfter, extensions }) {
  const version = tlv(0xa0, int(2));
  const spki = subjectPublicKey.export({ type: 'spki', format: 'der' });
  const tbs = seq(
    version,
    serial,
    sha256RsaAlg,
    issuerName,
    seq(utcTime(notBefore), utcTime(notAfter)),
    subjectName,
    spki,
    ...(extensions && extensions.length ? [tlv(0xa3, seq(...extensions))] : [])
  );
  const b64 = signCert(tbs, issuerPrivateKey);
  return `-----BEGIN CERTIFICATE-----\n${b64}\n-----END CERTIFICATE-----\n`;
}

function collectSans() {
  const dns = new Set(['localhost', 'ntvplus-portal']);
  const ips = new Set(['127.0.0.1', '::1']);
  try { dns.add(os.hostname()); } catch { /* ignore */ }
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (!ni || !ni.address) continue;
      if (ni.family === 'IPv4' || ni.family === 4) {
        if (!ni.internal || ni.address === '127.0.0.1') ips.add(ni.address);
      }
    }
  }
  const extra = String(process.env.HTTPS_EXTRA_SANS || '').split(/[,\s]+/).filter(Boolean);
  for (const x of extra) {
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(x)) ips.add(x); else dns.add(x);
  }
  try {
    const envText = fs.existsSync(path.join(ROOT, '.env')) ? fs.readFileSync(path.join(ROOT, '.env'), 'utf8') : '';
    const m = envText.match(/^PORTAL_URL\s*=\s*https?:\/\/([^/:\s]+)/mi);
    if (m && m[1] && !/^\d/.test(m[1])) dns.add(m[1]);
  } catch { /* ignore */ }
  return { dns: [...dns], ips: [...ips] };
}

function makeSanExtension(dns, ips) {
  const items = [];
  for (const d of dns) items.push(tlv(0x82, Buffer.from(d, 'ascii')));
  for (const ip of ips) {
    let buf;
    if (ip.includes(':')) {
      // IPv6 -> 16 bytes
      const [a, b] = ip.split('::');
      const aParts = a ? a.split(':') : [];
      const bParts = b ? b.split(':') : [];
      const fill = 8 - aParts.length - bParts.length;
      const parts = [...aParts, ...Array(Math.max(0, fill)).fill('0'), ...bParts];
      buf = Buffer.alloc(16);
      parts.forEach((p, i) => { const v = parseInt(p || '0', 16) || 0; buf.writeUInt16BE(v, i * 2); });
    } else {
      buf = Buffer.from(ip.split('.').map((n) => Number(n) & 0xff));
    }
    items.push(tlv(0x87, buf));
  }
  return ext('2.5.29.17', false, seq(...items));
}

function updateEnvFile(httpsPort) {
  const envPath = path.join(ROOT, '.env');
  const example = path.join(ROOT, '.env.example');
  let text = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : (fs.existsSync(example) ? fs.readFileSync(example, 'utf8') : '');
  const setKey = (key, value) => {
    const re = new RegExp(`^${key}=.*$`, 'm');
    if (re.test(text)) text = text.replace(re, `${key}=${value}`);
    else text = text.replace(/\s*$/, `\n${key}=${value}\n`);
  };
  let host = '127.0.0.1';
  const urlMatch = text.match(/^PORTAL_URL\s*=\s*https?:\/\/([^/:\s]+)/mi);
  if (urlMatch && urlMatch[1]) host = urlMatch[1];
  setKey('HTTPS', 'true');
  setKey('HTTPS_PORT', String(httpsPort));
  setKey('HTTPS_REDIRECT', 'true');
  setKey('PORTAL_URL', `https://${host}:${httpsPort}`);
  fs.writeFileSync(envPath, text, 'utf8');
  return { envPath, host, url: `https://${host}:${httpsPort}` };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let reuse = false;
  if (!FORCE && fs.existsSync(serverCertPath) && fs.existsSync(serverKeyPath)) {
    try {
      const x = new crypto.X509Certificate(fs.readFileSync(serverCertPath));
      const expires = new Date(x.validTo).getTime();
      if (expires - Date.now() > 30 * 24 * 3600 * 1000) {
        crypto.createPrivateKey(fs.readFileSync(serverKeyPath));
        reuse = true;
        console.log(`[https] сертификат уже действителен до ${x.validTo}; переиспользую (--force для перевыпуска)`);
      }
    } catch { reuse = false; }
  }
  if (!reuse) {
    const { dns, ips } = collectSans();
    const caKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const srvKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const now = new Date();
    const notBefore = new Date(now.getTime() - 24 * 3600 * 1000);
    const caNotAfter = new Date(now); caNotAfter.setFullYear(now.getFullYear() + 10);
    const srvNotAfter = new Date(now.getTime() + 825 * 24 * 3600 * 1000);
    const caName = name('NTVPlus Portal Internal Root CA', 'Dept IT');
    const caCert = buildCert({
      subjectName: caName,
      issuerName: caName,
      subjectPublicKey: caKeys.publicKey,
      issuerPrivateKey: caKeys.privateKey,
      serial: randomSerial(),
      notBefore,
      notAfter: caNotAfter,
      extensions: [
        ext('2.5.29.19', true, seq(bool(true))),
        ext('2.5.29.15', true, bitString(Buffer.from([0x06]), 1)),
      ],
    });
    const srvName = name(String(process.env.HTTPS_CN || os.hostname() || 'ntvplus-portal'), 'Dept IT');
    const srvCert = buildCert({
      subjectName: srvName,
      issuerName: caName,
      subjectPublicKey: srvKeys.publicKey,
      issuerPrivateKey: caKeys.privateKey,
      serial: randomSerial(),
      notBefore,
      notAfter: srvNotAfter,
      extensions: [
        ext('2.5.29.19', true, seq(bool(false))),
        ext('2.5.29.15', true, bitString(Buffer.from([0xa0]), 5)),
        ext('2.5.29.37', false, seq(oid('1.3.6.1.5.5.7.3.1'))),
        makeSanExtension(dns, ips),
      ],
    });
    fs.writeFileSync(caPath, caCert, 'utf8');
    fs.writeFileSync(serverCertPath, srvCert, 'utf8');
    fs.writeFileSync(serverKeyPath, srvKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }), 'utf8');
    fs.writeFileSync(caKeyPath, caKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }), 'utf8');
    try { fs.chmodSync(serverKeyPath, 0o600); fs.chmodSync(caKeyPath, 0o600); } catch { /* Windows */ }
    const x = new crypto.X509Certificate(srvCert);
    crypto.createPrivateKey(fs.readFileSync(serverKeyPath));
    require('tls').createSecureContext({ cert: srvCert, key: fs.readFileSync(serverKeyPath) });
    console.log(`[https] создан сертификат: ${serverCertPath}`);
    console.log(`[https] CA: ${caPath}`);
    console.log(`[https] SAN: ${x.subjectAltName}`);
    console.log(`[https] действует до: ${x.validTo}`);
  }
  if (ENABLE) {
    const env = updateEnvFile(HTTPS_PORT);
    console.log(`[https] включено в .env: HTTPS=true, HTTPS_PORT=${HTTPS_PORT}, URL=${env.url}`);
    console.log('[https] после перезапуска службы откройте HTTPS-адрес; сертификат CA можно скачать по /ca.pem');
  }
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('[https] ошибка:', e.message || e); process.exit(1); }
}
module.exports = { main };

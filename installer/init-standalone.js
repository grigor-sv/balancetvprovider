#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const app = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const portArg = Number(process.argv[3]);
const portalPort = (Number.isInteger(portArg) && portArg >= 1 && portArg <= 65535) ? portArg : 3100;
const envPath = path.join(app, '.env');
const examplePath = path.join(app, '.env.example');
const credPath = path.join(app, 'ADMIN-CREDENTIALS.txt');
let text = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : (fs.existsSync(examplePath) ? fs.readFileSync(examplePath, 'utf8') : '');
const setKey = (key, val) => {
  const re = new RegExp('^' + key + '=.*$', 'm');
  if (re.test(text)) text = text.replace(re, key + '=' + val); else text = text.replace(/\s*$/, '\n' + key + '=' + val + '\n');
};
const hasPassword = /^NTV_ADMIN_PASSWORD=(?!change-me-now$).+/m.test(text);
const hasHash = /^NTV_ADMIN_PASSWORD_HASH=.+/m.test(text);
const hasSecret = /^SESSION_SECRET=(?!replace-with-random-long-string$).{16,}/m.test(text);
if (!hasPassword && !hasHash) {
  const pass = crypto.randomBytes(9).toString('base64').replace(/[+/=]/g, (c) => ({ '+': 'A', '/': 'B', '=': 'C' }[c]));
  setKey('NTV_ADMIN_PASSWORD', pass);
  setKey('NTV_ADMIN_USER', 'admin');
  const credText = [
    '\ufeffBalanceTVProvider v1.3.2 (by GSV) — учётные данные администратора',
    '============================================================',
    '',
    'Логин: admin',
    'Пароль: ' + pass,
    '',
    'Вход в портал: http://127.0.0.1:' + portalPort + '/ntvplus/',
    '',
    'ВАЖНО ДЛЯ БЕЗОПАСНОСТИ:',
    '1. Сохраните логин и пароль в надёжном месте.',
    '2. После первого входа УДАЛИТЕ этот файл (ADMIN-CREDENTIALS.txt) — он содержит пароль в открытом виде.',
    '   Удалить можно прямо из Блокнота: Файл → Удалить, либо из Проводника.',
    '',
    'КАК ПОМЕНЯТЬ ПАРОЛЬ:',
    '1. Откройте файл .env в каталоге установки (обычно C:\\Program Files\\BalanceTVProvider\\.env) текстовым редактором.',
    '2. Найдите строку NTV_ADMIN_PASSWORD=... и замените пароль на новый (без пробелов).',
    '   Альтернатива: вместо пароля можно задать NTV_ADMIN_PASSWORD_HASH=<bcrypt-хеш> (тогда строка с паролем не используется).',
    '3. Сохраните .env в кодировке UTF-8.',
    '4. Перезапустите службу Windows BalanceTVProvider. В командной строке администратора:',
    '     sc stop BalanceTVProvider && sc start BalanceTVProvider',
    '   либо через services.msc: служба «BalanceTVProvider» → Перезапустить.',
    '5. Войдите с новым паролем. После смены пароля этот файл можно удалить.',
    '',
    'Данные портала: data\\portals\\ntvplus.json; настройки Telegram: data\\telegram.json.',
    ''
  ].join('\r\n');
  fs.writeFileSync(credPath, credText, 'utf8');
  console.log('[ntvplus] администратор создан; пароль сохранён в ADMIN-CREDENTIALS.txt');
}
if (!hasSecret) setKey('SESSION_SECRET', crypto.randomBytes(32).toString('hex'));
setKey('PORT', String(portalPort));
// В дистрибутиве HTTPS не включаем: автономный портал работает по HTTP.
text = text.replace(/^\s*HTTPS(?:_PORT|_REDIRECT|_CERT|_KEY)?=.*(?:\r?\n|$)/gm, '');
setKey('HTTPS', 'false');
setKey('HTTPS_REDIRECT', 'false');
fs.writeFileSync(envPath, text, 'utf8');
console.log('[ntvplus] .env подготовлен');

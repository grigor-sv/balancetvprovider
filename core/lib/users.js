'use strict';
/**
 * Пользователи автономного портала (data/users.json).
 * Пароли хранятся только в виде bcrypt-хешей.
 * Права на объекты: objectScope = 'all' | 'selected' + objectIds (существующие объекты).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

function readUsers() {
  try {
    const raw = fs.readFileSync(USERS_FILE, 'utf8');
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function writeUsers(list) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(USERS_FILE, JSON.stringify(Array.isArray(list) ? list : [], null, 2), { encoding: 'utf8', mode: 0o600 });
  try { fs.chmodSync(USERS_FILE, 0o600); } catch { /* Windows */ }
}
function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    login: u.login,
    name: u.name || u.login,
    role: u.role === 'admin' ? 'admin' : 'user',
    enabled: u.enabled !== false,
    objectScope: u.objectScope === 'selected' ? 'selected' : 'all',
    objectIds: Array.isArray(u.objectIds) ? u.objectIds.map(String) : [],
    createdAt: u.createdAt || null,
    updatedAt: u.updatedAt || null,
  };
}
function normalizeObjectIds(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 2000) break;
  }
  return out;
}
function cleanLogin(login) {
  return String(login || '').trim().toLowerCase();
}
function findByLogin(login) {
  const l = cleanLogin(login);
  return readUsers().find((u) => cleanLogin(u.login) === l) || null;
}
function findById(id) {
  return readUsers().find((u) => String(u.id) === String(id)) || null;
}
function verifyUserPassword(user, password) {
  if (!user || !user.passwordHash) return false;
  try { return bcrypt.compareSync(String(password || ''), String(user.passwordHash)); } catch { return false; }
}
function hashPassword(password) {
  return bcrypt.hashSync(String(password), 10);
}
function validateUserInput(input, { existing = null, users = [] } = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const login = cleanLogin(src.login !== undefined ? src.login : (existing && existing.login));
  if (!/^[a-z0-9._-]{2,32}$/.test(login)) throw new Error('Логин: 2–32 символа, латиница, цифры, точка, дефис, подчёркивание.');
  const dup = users.find((u) => cleanLogin(u.login) === login && (!existing || u.id !== existing.id));
  if (dup) throw new Error('Пользователь с таким логином уже существует.');
  const name = String(src.name !== undefined ? src.name : (existing && existing.name) || login).trim().slice(0, 80) || login;
  const role = (src.role !== undefined ? src.role : (existing && existing.role)) === 'admin' ? 'admin' : 'user';
  const enabled = src.enabled !== undefined ? src.enabled !== false : (existing ? existing.enabled !== false : true);
  const objectScope = (src.objectScope !== undefined ? src.objectScope : (existing && existing.objectScope)) === 'selected' ? 'selected' : 'all';
  const objectIds = normalizeObjectIds(src.objectIds !== undefined ? src.objectIds : ((existing && existing.objectIds) || []));
  const password = src.password === undefined ? undefined : String(src.password || '');
  if (!existing) {
    if (password === undefined || password.length < 4) throw new Error('Пароль должен быть не короче 4 символов.');
  } else if (password !== undefined && password !== '' && password.length < 4) {
    throw new Error('Новый пароль должен быть не короче 4 символов (или оставьте поле пустым).');
  }
  return { login, name, role, enabled, objectScope, objectIds, password };
}
function createUser(input) {
  const users = readUsers();
  const v = validateUserInput(input, { users });
  const now = new Date().toISOString();
  const user = {
    id: 'u_' + crypto.randomBytes(5).toString('hex'),
    login: v.login,
    name: v.name,
    role: v.role,
    enabled: v.enabled,
    objectScope: v.objectScope,
    objectIds: v.objectIds,
    passwordHash: hashPassword(v.password),
    createdAt: now,
    updatedAt: now,
  };
  users.push(user);
  writeUsers(users);
  return publicUser(user);
}
function updateUser(id, input) {
  const users = readUsers();
  const idx = users.findIndex((u) => String(u.id) === String(id));
  if (idx < 0) throw new Error('Пользователь не найден.');
  const existing = users[idx];
  const v = validateUserInput(input, { existing, users });
  existing.login = v.login;
  existing.name = v.name;
  existing.role = v.role;
  existing.enabled = v.enabled;
  existing.objectScope = v.objectScope;
  existing.objectIds = v.objectIds;
  if (v.password) existing.passwordHash = hashPassword(v.password);
  existing.updatedAt = new Date().toISOString();
  users[idx] = existing;
  writeUsers(users);
  return publicUser(existing);
}
function deleteUser(id) {
  const users = readUsers();
  const next = users.filter((u) => String(u.id) !== String(id));
  if (next.length === users.length) throw new Error('Пользователь не найден.');
  writeUsers(next);
  return true;
}

module.exports = {
  USERS_FILE, readUsers, writeUsers, publicUser, findByLogin, findById,
  verifyUserPassword, hashPassword, createUser, updateUser, deleteUser,
  normalizeObjectIds,
};

import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const router = express.Router();
const usersFile = fileURLToPath(new URL('../data/users.json', import.meta.url));
const sessions = new Map();
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
const cookieName = 'neurosketch_session';
const dummySalt = Buffer.alloc(16);

function readUsers() {
  if (!existsSync(usersFile)) return [];
  return JSON.parse(readFileSync(usersFile, 'utf8'));
}

function writeUsers(users) {
  mkdirSync(dirname(usersFile), { recursive: true });
  const tempFile = `${usersFile}.${randomUUID()}.tmp`;
  writeFileSync(tempFile, JSON.stringify(users, null, 2), { mode: 0o600 });
  renameSync(tempFile, usersFile);
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

function getCookie(req) {
  const entry = (req.headers.cookie?.split(';') ?? [])
    .find((cookie) => cookie.trim().startsWith(`${cookieName}=`));
  return entry ? entry.trim().slice(cookieName.length + 1) : null;
}

function tokenKey(token) {
  return createHash('sha256').update(token).digest('hex');
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionLifetime / 1000}${secure}`,
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT${secure}`,
  );
}

function issueSession(user, res) {
  const now = Date.now();
  for (const [key, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(key);
  }
  const token = randomBytes(32).toString('base64url');
  sessions.set(tokenKey(token), { userId: user.id, expiresAt: now + sessionLifetime });
  setSessionCookie(res, token);
}

function sessionUser(req) {
  const token = getCookie(req);
  if (!token) return null;

  const key = tokenKey(token);
  const session = sessions.get(key);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(key);
    return null;
  }

  const user = readUsers().find((candidate) => candidate.id === session.userId);
  return user ? publicUser(user) : null;
}

export function requireAuth(req, res, next) {
  const user = sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Faça login para continuar.' });
  req.user = user;
  next();
}

router.post('/register', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 1 || name.length > 80) {
    return res.status(400).json({ error: 'Informe um nome com até 80 caracteres.' });
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Informe um e-mail válido.' });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ error: 'A senha deve ter entre 8 e 128 caracteres.' });
  }

  const users = readUsers();
  if (users.some((user) => user.email === email)) {
    return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });
  }

  const salt = randomBytes(16);
  const user = {
    id: randomUUID(),
    name,
    email,
    salt: salt.toString('hex'),
    passwordHash: scryptSync(password, salt, 64).toString('hex'),
  };
  users.push(user);
  writeUsers(users);
  issueSession(user, res);
  return res.status(201).json({ user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || password.length > 128) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  }

  const user = readUsers().find((candidate) => candidate.email === email);
  const salt = user ? Buffer.from(user.salt, 'hex') : dummySalt;
  const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
  const actual = scryptSync(password, salt, 64);
  if (!user || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  }

  issueSession(user, res);
  return res.json({ user: publicUser(user) });
});

router.get('/me', (req, res) => {
  const user = sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sessão não encontrada.' });
  return res.json({ user });
});

router.post('/logout', (req, res) => {
  const token = getCookie(req);
  if (token) sessions.delete(tokenKey(token));
  clearSessionCookie(res);
  return res.status(204).end();
});

export default router;

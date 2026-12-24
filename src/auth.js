'use strict';

const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COOKIE = 'cafe_token';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILS = 10;
const FAIL_WINDOW_MS = 15 * 60 * 1000;

function createAuth({ store, jwtSecret, bcryptRounds = 12, secureCookies = false }) {
  let secret = jwtSecret || process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET must be set in production');
    secret = crypto.randomBytes(32).toString('hex');
    console.warn('JWT_SECRET is not set: using a temporary secret, so logins reset when the server restarts.');
  }

  const dummyHash = bcrypt.hashSync('not-a-real-password', bcryptRounds);
  const fails = new Map();

  const data = () => store.read('users.json', { users: [] });
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  function tooManyFails(key) {
    const entry = fails.get(key);
    return Boolean(entry && entry.resetAt > Date.now() && entry.count >= MAX_FAILS);
  }
  function recordFail(key) {
    const entry = fails.get(key);
    if (!entry || entry.resetAt <= Date.now()) fails.set(key, { count: 1, resetAt: Date.now() + FAIL_WINDOW_MS });
    else entry.count += 1;
  }

  function issueCookie(res, user) {
    const token = jwt.sign({ sub: user.id }, secret, { algorithm: 'HS256', expiresIn: '7d' });
    res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: secureCookies, maxAge: WEEK_MS });
  }

  // Returns the logged-in user, or null. Always re-reads the user so deleted or demoted accounts lose access.
  function optionalUser(req) {
    const token = req.cookies && req.cookies[COOKIE];
    if (!token) return null;
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
      return data().users.find((u) => u.id === payload.sub) || null;
    } catch (_err) {
      return null;
    }
  }

  function requireAuth(req, res, next) {
    const user = optionalUser(req);
    if (!user) return res.status(401).json({ error: 'Please log in' });
    req.user = user;
    next();
  }

  function requireAdmin(req, res, next) {
    requireAuth(req, res, () => {
      if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
      next();
    });
  }

  function seedAdmin(email, password) {
    if (!email || !password) return;
    if (password.length < 12) {
      console.warn('ADMIN_PASSWORD must be at least 12 characters: admin account not created.');
      return;
    }
    const normalized = String(email).trim().toLowerCase();
    const db = data();
    if (db.users.some((u) => u.email === normalized)) return;
    db.users.push({
      id: crypto.randomUUID(),
      name: 'Administrator',
      email: normalized,
      passwordHash: bcrypt.hashSync(password, bcryptRounds),
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
    store.write('users.json', db);
    console.log(`Admin account created for ${normalized}`);
  }

  const router = express.Router();

  router.post('/register', async (req, res, next) => {
    try {
      const { name, email, password } = req.body || {};
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!cleanName || cleanName.length > 60) return res.status(400).json({ error: 'Name is required (max 60 characters)' });
      if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) return res.status(400).json({ error: 'Enter a valid email address' });
      if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
        return res.status(400).json({ error: 'Password must be 8 to 72 characters' });
      }
      const db = data();
      if (db.users.some((u) => u.email === cleanEmail)) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }
      const user = {
        id: crypto.randomUUID(),
        name: cleanName,
        email: cleanEmail,
        passwordHash: await bcrypt.hash(password, bcryptRounds),
        role: 'customer',
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      store.write('users.json', db);
      issueCookie(res, user);
      res.status(201).json({ user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ error: 'Email and password are required' });
      }
      const cleanEmail = email.trim().toLowerCase();
      const key = `${req.ip}:${cleanEmail}`;
      if (tooManyFails(key)) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
      const user = data().users.find((u) => u.email === cleanEmail);
      const ok = await bcrypt.compare(password, user ? user.passwordHash : dummyHash);
      if (!user || !ok) {
        recordFail(key);
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      fails.delete(key);
      issueCookie(res, user);
      res.json({ user: publicUser(user) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE);
    res.json({ ok: true });
  });

  // 200 with user: null for guests, so the browser console stays free of red 401 errors.
  router.get('/me', (req, res) => {
    const user = optionalUser(req);
    res.json({ user: user ? publicUser(user) : null });
  });

  return { router, requireAuth, requireAdmin, optionalUser, seedAdmin };
}

module.exports = { createAuth };

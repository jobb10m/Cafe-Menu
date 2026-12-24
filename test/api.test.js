'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('../server');

async function startServer() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cafe-test-'));
  fs.copyFileSync(path.join(__dirname, '..', 'data', 'menu.json'), path.join(dataDir, 'menu.json'));
  const app = createApp({
    dataDir,
    jwtSecret: 'test-secret',
    bcryptRounds: 4,
    adminEmail: 'admin@example.com',
    adminPassword: 'a-long-admin-password',
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  return { base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)) };
}

// A tiny client that remembers the session cookie.
function client(base) {
  let cookie = '';
  return async function call(method, url, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (cookie) headers.cookie = cookie;
    const res = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
}

const newItem = { name: 'Test Latte', category: 'breakfast', price: 120, description: 'Warm', image: 'img/menu-1.jpg' };

test('cafe menu API', async (t) => {
  const { base, close } = await startServer();
  t.after(close);

  await t.test('serves the public menu', async () => {
    const res = await client(base)('GET', '/api/menu');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.items.length > 0);
    assert.ok(res.body.items.every((item) => item.available !== false));
  });

  await t.test('does not serve source files or user data', async () => {
    for (const file of ['/server.js', '/package.json', '/data/users.json', '/src/auth.js']) {
      const res = await fetch(base + file);
      assert.strictEqual(res.status, 404, file);
    }
  });

  await t.test('guests are reported as logged out', async () => {
    const res = await client(base)('GET', '/api/auth/me');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.user, null);
  });

  await t.test('register, then /me returns the user without a password hash', async () => {
    const call = client(base);
    const reg = await call('POST', '/api/auth/register', { name: 'Sam', email: 'Sam@Example.com', password: 'password123' });
    assert.strictEqual(reg.status, 201);
    assert.strictEqual(reg.body.user.role, 'customer');
    const me = await call('GET', '/api/auth/me');
    assert.strictEqual(me.body.user.email, 'sam@example.com');
    assert.strictEqual(me.body.user.passwordHash, undefined);
  });

  await t.test('rejects duplicate emails and weak passwords', async () => {
    const call = client(base);
    const dup = await call('POST', '/api/auth/register', { name: 'Sam 2', email: 'sam@example.com', password: 'password123' });
    assert.strictEqual(dup.status, 409);
    const weak = await call('POST', '/api/auth/register', { name: 'Kim', email: 'kim@example.com', password: 'short' });
    assert.strictEqual(weak.status, 400);
  });

  await t.test('login fails with a wrong password and works with the right one', async () => {
    const bad = await client(base)('POST', '/api/auth/login', { email: 'sam@example.com', password: 'wrong-password' });
    assert.strictEqual(bad.status, 401);
    const good = await client(base)('POST', '/api/auth/login', { email: 'sam@example.com', password: 'password123' });
    assert.strictEqual(good.status, 200);
  });

  await t.test('logout ends the session', async () => {
    const call = client(base);
    await call('POST', '/api/auth/login', { email: 'sam@example.com', password: 'password123' });
    await call('POST', '/api/auth/logout');
    const me = await call('GET', '/api/auth/me');
    assert.strictEqual(me.body.user, null);
  });

  await t.test('customers and guests cannot change the menu', async () => {
    const guest = await client(base)('POST', '/api/menu', newItem);
    assert.strictEqual(guest.status, 401);
    const customer = client(base);
    await customer('POST', '/api/auth/login', { email: 'sam@example.com', password: 'password123' });
    const res = await customer('POST', '/api/menu', newItem);
    assert.strictEqual(res.status, 403);
  });

  await t.test('an admin can create, update, hide and delete items', async () => {
    const admin = client(base);
    const login = await admin('POST', '/api/auth/login', { email: 'admin@example.com', password: 'a-long-admin-password' });
    assert.strictEqual(login.body.user.role, 'admin');

    const created = await admin('POST', '/api/menu', newItem);
    assert.strictEqual(created.status, 201);
    const id = created.body.item.id;

    const updated = await admin('PUT', `/api/menu/${id}`, { ...newItem, price: 150, available: false });
    assert.strictEqual(updated.body.item.price, 150);

    const publicMenu = await client(base)('GET', '/api/menu');
    assert.ok(!publicMenu.body.items.some((item) => item.id === id), 'hidden items must not be public');
    const adminMenu = await admin('GET', '/api/menu/all');
    assert.ok(adminMenu.body.items.some((item) => item.id === id));

    const removed = await admin('DELETE', `/api/menu/${id}`);
    assert.strictEqual(removed.status, 204);
    const again = await admin('DELETE', `/api/menu/${id}`);
    assert.strictEqual(again.status, 404);
  });

  await t.test('invalid menu items are rejected', async () => {
    const admin = client(base);
    await admin('POST', '/api/auth/login', { email: 'admin@example.com', password: 'a-long-admin-password' });
    const badPrice = await admin('POST', '/api/menu', { ...newItem, price: -5 });
    assert.strictEqual(badPrice.status, 400);
    const badCategory = await admin('POST', '/api/menu', { ...newItem, category: 'brunch' });
    assert.strictEqual(badCategory.status, 400);
    const badImage = await admin('POST', '/api/menu', { ...newItem, image: '../server.js' });
    assert.strictEqual(badImage.status, 400);
  });
});

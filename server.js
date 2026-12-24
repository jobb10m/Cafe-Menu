'use strict';

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { createStore } = require('./src/store');
const { createMenuRouter } = require('./src/menu');
const { createAuth } = require('./src/auth');
// @@REQUIRES@@

const ROOT = __dirname;

function createApp(options = {}) {
  const dataDir = options.dataDir || process.env.DATA_DIR || path.join(ROOT, 'data');
  const store = createStore(dataDir);
  const app = express();

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  const auth = createAuth({
    store,
    jwtSecret: options.jwtSecret,
    bcryptRounds: options.bcryptRounds,
    secureCookies: process.env.NODE_ENV === 'production',
  });
  auth.seedAdmin(options.adminEmail || process.env.ADMIN_EMAIL, options.adminPassword || process.env.ADMIN_PASSWORD);
  app.use('/api/auth', auth.router);
  // @@AUTH@@
  app.use('/api/menu', createMenuRouter({ store, auth }));
  // The admin page is only sent to logged-in admins (the API enforces this too).
  app.get('/admin.html', (req, res) => {
    const user = auth.optionalUser(req);
    if (!user || user.role !== 'admin') return res.redirect('/login.html?next=/admin.html');
    res.sendFile(path.join(ROOT, 'admin.html'));
  });
  // @@ROUTES@@

  // Only these folders and pages are public. Source code and data/ are never served.
  for (const dir of ['css', 'js', 'img', 'lib']) {
    app.use('/' + dir, express.static(path.join(ROOT, dir)));
  }
  const pages = { '/': 'index.html', '/index.html': 'index.html', '/favicon.ico': 'favicon.ico' , '/login.html': 'login.html', '/register.html': 'register.html' /* @@PAGES@@ */ };
  for (const [route, file] of Object.entries(pages)) {
    app.get(route, (_req, res) => res.sendFile(path.join(ROOT, file)));
  }

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

if (require.main === module) {
  require('dotenv').config();
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log(`Fun Cafe Menu is running at http://localhost:${port}`));
}

module.exports = { createApp };

'use strict';

const express = require('express');

const CATEGORIES = ['breakfast', 'lunch', 'dinner'];

function readMenu(store) {
  return store.read('menu.json', { currency: 'ETB', items: [] });
}

function createMenuRouter({ store, auth }) {
  const router = express.Router();

  // Public: only items that are currently available.
  router.get('/', (_req, res) => {
    const menu = readMenu(store);
    res.json({ currency: menu.currency, items: menu.items.filter((item) => item.available !== false) });
  });

  // @@MENU_ROUTES@@

  return router;
}

module.exports = { createMenuRouter, CATEGORIES };

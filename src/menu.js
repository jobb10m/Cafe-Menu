'use strict';

const express = require('express');

const crypto = require('crypto');

const CATEGORIES = ['breakfast', 'lunch', 'dinner'];

const IMAGE_RE = /^img\/[\w.-]+\.(jpg|jpeg|png|webp)$/i;

function validateItem(body) {
  const b = body || {};
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name || name.length > 80) return { error: 'Name is required (max 80 characters)' };
  if (!CATEGORIES.includes(b.category)) return { error: 'Category must be breakfast, lunch or dinner' };
  const price = Number(b.price);
  if (b.price === '' || b.price === null || !Number.isFinite(price) || price < 0 || price > 1000000) {
    return { error: 'Price must be a number between 0 and 1,000,000' };
  }
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  if (description.length > 200) return { error: 'Description can be at most 200 characters' };
  const image = typeof b.image === 'string' ? b.image.trim() : '';
  if (image && !IMAGE_RE.test(image)) return { error: 'Image must look like img/menu-1.jpg' };
  return {
    value: {
      name,
      category: b.category,
      price: Math.round(price * 100) / 100,
      description,
      image,
      available: b.available !== false,
    },
  };
}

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

  // Admin: everything, including hidden items.
  router.get('/all', auth.requireAdmin, (_req, res) => {
    res.json(readMenu(store));
  });

  router.post('/', auth.requireAdmin, (req, res) => {
    const result = validateItem(req.body);
    if (result.error) return res.status(400).json({ error: result.error });
    const menu = readMenu(store);
    const item = { id: crypto.randomUUID(), ...result.value };
    menu.items.push(item);
    store.write('menu.json', menu);
    res.status(201).json({ item });
  });

  router.put('/:id', auth.requireAdmin, (req, res) => {
    const menu = readMenu(store);
    const index = menu.items.findIndex((item) => item.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Menu item not found' });
    const result = validateItem(req.body);
    if (result.error) return res.status(400).json({ error: result.error });
    menu.items[index] = { id: menu.items[index].id, ...result.value };
    store.write('menu.json', menu);
    res.json({ item: menu.items[index] });
  });

  router.delete('/:id', auth.requireAdmin, (req, res) => {
    const menu = readMenu(store);
    const next = menu.items.filter((item) => item.id !== req.params.id);
    if (next.length === menu.items.length) return res.status(404).json({ error: 'Menu item not found' });
    menu.items = next;
    store.write('menu.json', menu);
    res.status(204).end();
  });


  return router;
}

module.exports = { createMenuRouter, CATEGORIES };

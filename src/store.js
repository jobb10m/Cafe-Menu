'use strict';

const fs = require('fs');
const path = require('path');

// A tiny JSON-file store. Node is single-threaded and writes are synchronous,
// so concurrent requests cannot interleave a write. Files are replaced atomically.
function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const cache = new Map();

  function file(name) {
    return path.join(dir, name);
  }

  function read(name, fallback) {
    if (cache.has(name)) return cache.get(name);
    let data;
    try {
      data = JSON.parse(fs.readFileSync(file(name), 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      data = fallback;
    }
    cache.set(name, data);
    return data;
  }

  function write(name, data) {
    const tmp = file(name) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n');
    fs.renameSync(tmp, file(name));
    cache.set(name, data);
  }

  return { read, write };
}

module.exports = { createStore };

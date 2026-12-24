// Renders the menu from /api/menu. If the API is not reachable (for example when the
// page is opened straight from disk), the static menu already in index.html stays visible.
(function () {
  'use strict';

  var TABS = { breakfast: 'tab-1', lunch: 'tab-2', dinner: 'tab-3' };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatPrice(value, currency) {
    var number = Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
    return currency ? number + ' ' + currency : number;
  }

  function renderItem(item, currency) {
    var col = el('div', 'col-lg-6');
    var row = el('div', 'd-flex align-items-center');

    var img = el('img', 'flex-shrink-0 img-fluid rounded');
    img.setAttribute('src', item.image || 'img/menu-1.jpg');
    img.setAttribute('alt', item.name);
    img.setAttribute('loading', 'lazy');
    img.style.width = '80px';

    var info = el('div', 'w-100 d-flex flex-column text-start ps-4');
    var title = el('h5', 'd-flex justify-content-between border-bottom pb-2');
    title.appendChild(el('span', '', item.name));
    title.appendChild(el('span', 'text-primary', formatPrice(item.price, currency)));
    info.appendChild(title);
    if (item.description) info.appendChild(el('small', 'fst-italic', item.description));

    row.appendChild(img);
    row.appendChild(info);
    col.appendChild(row);
    return col;
  }

  function render(menu) {
    Object.keys(TABS).forEach(function (category) {
      var container = document.querySelector('#' + TABS[category] + ' .row');
      if (!container) return;
      container.textContent = '';
      var items = menu.items.filter(function (item) { return item.category === category; });
      if (!items.length) {
        container.appendChild(el('p', 'text-muted', 'No items in this category yet.'));
        return;
      }
      items.forEach(function (item) { container.appendChild(renderItem(item, menu.currency)); });
    });
  }

  fetch('/api/menu')
    .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('menu unavailable')); })
    .then(render)
    .catch(function () { /* keep the static menu */ });
})();

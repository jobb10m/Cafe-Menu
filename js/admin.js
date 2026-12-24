// Admin dashboard: list, add, edit and delete menu items.
(function () {
  'use strict';

  var form = document.getElementById('itemForm');
  var rows = document.getElementById('itemRows');
  var alertBox = document.getElementById('formAlert');
  var heading = document.getElementById('formHeading');
  var cancelButton = document.getElementById('cancelEdit');
  var items = [];
  var currency = '';
  var editingId = null;

  function show(message, type) {
    alertBox.className = 'alert alert-' + (type || 'danger');
    alertBox.textContent = message;
  }
  function hideAlert() { alertBox.className = 'alert d-none'; }

  function api(method, url, body) {
    var options = { method: method, credentials: 'same-origin', headers: {} };
    if (body) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    return fetch(url, options).then(function (res) {
      if (res.status === 401 || res.status === 403) {
        window.location.href = 'login.html?next=/admin.html';
        throw new Error('Please log in as an admin');
      }
      if (res.status === 204) return null;
      return res.json().then(function (json) {
        if (!res.ok) throw new Error(json.error || 'Request failed');
        return json;
      });
    });
  }

  function cell(text) {
    var td = document.createElement('td');
    td.textContent = text;
    return td;
  }

  function actionButton(label, className, handler) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-sm ' + className + ' me-1';
    b.textContent = label;
    b.addEventListener('click', handler);
    return b;
  }

  function renderRows() {
    rows.textContent = '';
    items.forEach(function (item) {
      var tr = document.createElement('tr');
      var imgCell = document.createElement('td');
      if (item.image) {
        var img = document.createElement('img');
        img.src = item.image;
        img.alt = item.name;
        img.width = 48;
        img.className = 'rounded';
        imgCell.appendChild(img);
      }
      tr.appendChild(imgCell);
      tr.appendChild(cell(item.name));
      tr.appendChild(cell(item.category));
      tr.appendChild(cell(item.price + ' ' + currency));
      tr.appendChild(cell(item.available === false ? 'Hidden' : 'Visible'));
      var actions = document.createElement('td');
      actions.className = 'text-nowrap';
      actions.appendChild(actionButton('Edit', 'btn-outline-primary', function () { startEdit(item); }));
      actions.appendChild(actionButton('Delete', 'btn-outline-danger', function () { remove(item); }));
      tr.appendChild(actions);
      rows.appendChild(tr);
    });
    if (!items.length) {
      var empty = document.createElement('tr');
      var td = cell('No menu items yet. Add the first one with the form.');
      td.colSpan = 6;
      empty.appendChild(td);
      rows.appendChild(empty);
    }
  }

  function load() {
    return api('GET', '/api/menu/all').then(function (data) {
      items = data.items;
      currency = data.currency;
      renderRows();
    }).catch(function (err) { show(err.message); });
  }

  function resetForm() {
    form.reset();
    editingId = null;
    heading.textContent = 'Add a menu item';
    cancelButton.classList.add('d-none');
  }

  function startEdit(item) {
    editingId = item.id;
    form.elements.name.value = item.name;
    form.elements.category.value = item.category;
    form.elements.price.value = item.price;
    form.elements.description.value = item.description || '';
    form.elements.image.value = item.image || '';
    form.elements.available.checked = item.available !== false;
    heading.textContent = 'Edit "' + item.name + '"';
    cancelButton.classList.remove('d-none');
    hideAlert();
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function remove(item) {
    if (!window.confirm('Delete "' + item.name + '" from the menu?')) return;
    api('DELETE', '/api/menu/' + item.id)
      .then(function () { show('Deleted "' + item.name + '".', 'success'); return load(); })
      .catch(function (err) { show(err.message); });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var body = {
      name: form.elements.name.value,
      category: form.elements.category.value,
      price: form.elements.price.value,
      description: form.elements.description.value,
      image: form.elements.image.value,
      available: form.elements.available.checked
    };
    var request = editingId
      ? api('PUT', '/api/menu/' + editingId, body)
      : api('POST', '/api/menu', body);
    request
      .then(function () {
        show(editingId ? 'Item updated.' : 'Item added.', 'success');
        resetForm();
        return load();
      })
      .catch(function (err) { show(err.message); });
  });

  cancelButton.addEventListener('click', function () { resetForm(); hideAlert(); });

  load();
})();

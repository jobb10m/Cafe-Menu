// Handles the login and register forms.
(function () {
  'use strict';

  var form = document.querySelector('form[data-auth]');
  if (!form) return;
  var alertBox = document.getElementById('formAlert');

  function show(message) {
    alertBox.textContent = message;
    alertBox.classList.remove('d-none');
  }

  // Only allow redirects to a path on this site.
  function nextUrl() {
    var next = new URLSearchParams(window.location.search).get('next');
    var ok = next && next.charAt(0) === '/' && next.charAt(1) !== '/' && next.charAt(1) !== '\\';
    return ok ? next : 'index.html';
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    alertBox.classList.add('d-none');

    var data = {};
    new FormData(form).forEach(function (value, key) { data[key] = value; });
    if (form.dataset.auth === 'register' && data.password !== data.confirm) {
      show('The two passwords do not match');
      return;
    }
    delete data.confirm;

    var button = form.querySelector('button[type="submit"]');
    button.disabled = true;

    fetch('/api/auth/' + form.dataset.auth, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(data)
    })
      .then(function (res) { return res.json().then(function (body) { return { ok: res.ok, body: body }; }); })
      .then(function (result) {
        if (!result.ok) throw new Error(result.body.error || 'Something went wrong');
        window.location.href = nextUrl();
      })
      .catch(function (err) {
        show(err.message);
        button.disabled = false;
      });
  });
})();

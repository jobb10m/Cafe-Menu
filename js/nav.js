// Shows Login / Register for guests, and the user's name, Admin and Logout when logged in.
(function () {
  'use strict';

  var nav = document.getElementById('authNav');
  if (!nav) return;

  function link(href, className, text) {
    var a = document.createElement('a');
    a.href = href;
    a.className = className;
    a.textContent = text;
    return a;
  }

  fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function (res) { return res.ok ? res.json() : { user: null }; })
    .then(function (data) {
      nav.textContent = '';
      if (!data.user) {
        nav.appendChild(link('login.html', 'btn btn-outline-primary py-2 px-4 me-2 mb-2 mb-lg-0', 'Login'));
        nav.appendChild(link('register.html', 'btn btn-primary py-2 px-4 mb-2 mb-lg-0', 'Register'));
        return;
      }
      var hello = document.createElement('span');
      hello.className = 'text-light me-3';
      hello.textContent = 'Hi, ' + data.user.name;
      nav.appendChild(hello);
      if (data.user.role === 'admin') nav.appendChild(link('admin.html', 'btn btn-outline-primary py-2 px-3 me-2', 'Admin'));
      var logout = document.createElement('button');
      logout.type = 'button';
      logout.className = 'btn btn-primary py-2 px-4';
      logout.textContent = 'Logout';
      logout.addEventListener('click', function () {
        fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).then(function () {
          window.location.href = 'index.html';
        });
      });
      nav.appendChild(logout);
    })
    .catch(function () { /* API not available: leave the navbar as it is */ });
})();

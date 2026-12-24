# Fun Cafe Menu

A responsive cafe menu website with breakfast, lunch and dinner tabs, customer accounts and an admin dashboard for editing the menu.

Built on the free [Restoran](https://htmlcodex.com/bootstrap-restaurant-template) Bootstrap template by HTML Codex.

## Features

- Menu page with breakfast, lunch and dinner tabs, loaded from the API
- Register, login and logout (passwords are hashed with bcrypt; the session is an HTTP-only cookie)
- Admin dashboard to add, edit, hide and delete menu items
- Works without the backend too: if you open `index.html` straight from disk, the built-in menu is shown

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer.

```
npm install
cp .env.example .env      # on Windows: copy .env.example .env
npm start
```

Open http://localhost:3000.

To get an admin account, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 12 characters) in `.env` before the first start. Then log in and open **Admin** in the navbar.

## Configuration

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `JWT_SECRET` | Secret used to sign login cookies. Required in production. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Creates the admin account on first start |
| `DATA_DIR` | Where `menu.json` and `users.json` live (default `data/`) |

## Pages

| Page | Who |
|---|---|
| `index.html` | everyone |
| `login.html`, `register.html` | everyone |
| `admin.html` | admins only (others are sent to the login page) |

## API

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/health` | public | health check |
| `GET /api/menu` | public | available menu items and currency |
| `GET /api/menu/all` | admin | all items, including hidden ones |
| `POST /api/menu` | admin | create an item |
| `PUT /api/menu/:id` | admin | update an item |
| `DELETE /api/menu/:id` | admin | delete an item |
| `POST /api/auth/register` | public | create a customer account |
| `POST /api/auth/login` | public | log in (limited to 10 failed attempts per 15 minutes) |
| `POST /api/auth/logout` | public | log out |
| `GET /api/auth/me` | public | the current user, or `null` |

A menu item looks like:

```json
{ "id": "m1", "category": "breakfast", "name": "Chicken Burger", "price": 700,
  "description": "", "image": "img/menu-1.jpg", "available": true }
```

## Data

Menu items are stored in `data/menu.json` (committed) and accounts in `data/users.json` (ignored by git). Editing the menu in the admin dashboard changes `data/menu.json`. The currency shown next to prices is the `currency` value at the top of that file.

## Tests

```
npm test
```

## Project structure

```
index.html, login.html, register.html, admin.html   pages
css/, js/, img/, lib/                                template styles, page scripts, images, libraries
server.js                                            Express app
src/                                                 store, auth and menu code
data/                                                menu and user data
test/                                                API tests
```

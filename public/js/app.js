/* ============================================================
   public/js/app.js
   Shared code used on every page: talking to the API, the navbar,
   the logged-in user, and the little toast messages.
   ============================================================ */

const TOKEN_KEY = 'travel_token';
const USER_KEY = 'travel_user';

/* ---------------- Session helpers ---------------- */

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch (e) {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function logout() {
  clearSession();
  // Ask the server who we are again (it will say "not logged in") then go home.
  location.href = '/index.html?loggedout=1';
}

/* ---------------- API helper ---------------- */

/**
 * api('POST', '/bookings', { passengers: 2 })
 * Returns { ok: true, data } or { ok: false, message, errors, status }.
 * It never throws, so pages can always show a message instead of dying.
 */
async function api(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers['Authorization'] = 'Bearer ' + token;

  let payload;
  if (body instanceof FormData) {
    payload = body; // browser sets the multipart headers itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  try {
    const res = await fetch('/api' + path, { method, headers, body: payload });
    let data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }

    if (res.status === 401) {
      // Token expired or missing -> send them to the login page.
      const here = location.pathname.split('/').pop();
      if (here !== 'login.html') {
        clearSession();
        if (path !== '/auth/login') {
          location.href = '/login.html?expired=1&next=' + encodeURIComponent(location.pathname);
          return { ok: false, message: data.message || 'Please log in', errors: {}, status: 401 };
        }
      }
    }

    return {
      ok: res.ok,
      status: res.status,
      data,
      message: data.message || (res.ok ? 'Done' : 'Something went wrong'),
      errors: data.errors || {},
    };
  } catch (err) {
    return { ok: false, status: 0, message: 'Cannot reach the server. Check your internet connection.', errors: {} };
  }
}

/* ---------------- Formatting helpers ---------------- */

function money(amount) {
  const n = Number(amount) || 0;
  return '₦' + n.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function prettyDate(value) {
  if (!value) return '—';
  const d = new Date(String(value).slice(0, 10) + 'T00:00:00');
  if (isNaN(d)) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function todayInput() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nightsOrDays(start, end) {
  const a = new Date(start);
  const b = new Date(end);
  return Math.round((b - a) / 86400000);
}

/* ---------------- Toasts (success / error messages) ---------------- */

function toast(message, type = 'success') {
  let box = document.getElementById('toastBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastBox';
    document.body.appendChild(box);
  }
  const colours = { success: 'text-bg-success', danger: 'text-bg-danger', info: 'text-bg-dark', warning: 'text-bg-warning' };
  const el = document.createElement('div');
  el.className = `toast align-items-center ${colours[type] || colours.info} border-0 mb-2 shadow`;
  el.setAttribute('role', 'alert');
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>`;
  box.appendChild(el);
  const t = new bootstrap.Toast(el, { delay: 4000 });
  t.show();
  el.addEventListener('hidden.bs.toast', () => el.remove());
}

/* ---------------- Form errors ---------------- */

// Paint server-side field errors under the matching inputs.
function showFieldErrors(form, errors = {}) {
  form.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
  form.querySelectorAll('.is-invalid-soft').forEach((el) => el.classList.remove('is-invalid-soft'));

  let firstBad = null;
  Object.entries(errors).forEach(([field, message]) => {
    const slot = form.querySelector(`[data-error="${field}"]`);
    const input = form.querySelector(`[name="${field}"]`);
    if (slot) slot.textContent = message;
    if (input) {
      input.classList.add('is-invalid-soft');
      if (!firstBad) firstBad = input;
    }
  });
  if (firstBad) firstBad.focus();
}

function clearFieldErrors(form) {
  showFieldErrors(form, {});
}

// Make a button say "Please wait..." while a request runs.
function busy(button, isBusy, labelWhenBusy = 'Please wait…') {
  if (!button) return;
  if (isBusy) {
    button.dataset.originalText = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${labelWhenBusy}`;
  } else {
    button.disabled = false;
    if (button.dataset.originalText) button.innerHTML = button.dataset.originalText;
  }
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------------- Navbar ---------------- */

/**
 * Builds the top navigation and shows the right links for the role.
 * role: 'guest' (not logged in) | 'user' (traveller) | 'admin'
 */
function renderNavbar(activePage, currentRole) {
  const user = getStoredUser();
  const role = currentRole || (user ? user.role : 'guest');
  const here = activePage || '';

  const link = (href, label, key, cls = '') =>
    `<li class="nav-item"><a class="nav-link ${here === key ? 'active' : ''} ${cls}" href="${href}">${label}</a></li>`;

  let links = link('/index.html', 'Home', 'home');
  links += link('/packages.html', 'Packages', 'packages');

  if (role === 'guest') {
    links += link('/login.html', 'Log in', 'login');
    links += link('/signup.html', 'Sign up', 'signup');
  }
  if (role === 'user') {
    links += link('/my-bookings.html', 'My Trips', 'my-bookings');
  }
  if (role === 'admin') {
    links += link('/admin.html', 'Dashboard', 'admin');
  }

  const account = role === 'guest'
    ? ''
    : `<li class="nav-item d-flex align-items-center ms-lg-2">
         <span class="text-white-50 small me-2">${escapeHtml(user ? user.full_name : '')}
           <span class="badge text-bg-light ms-1">${role === 'admin' ? 'Admin' : 'Traveller'}</span>
         </span>
         <button class="btn btn-sm btn-outline-light" onclick="logout()">Log out</button>
       </li>`;

  const nav = document.getElementById('mainNav');
  if (!nav) return;
  nav.innerHTML = `
    <nav class="navbar navbar-expand-lg navbar-travel shadow-sm">
      <div class="container">
        <a class="navbar-brand fw-bold" href="/index.html">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" class="me-1" aria-hidden="true">
            <path d="M2 21l21-9L2 3v7l15 2-15 2z"/>
          </svg>
          <span>TravelEase</span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navLinks">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="navLinks">
          <ul class="navbar-nav me-auto mb-2 mb-lg-0">${links}</ul>
          <ul class="navbar-nav">${account}</ul>
        </div>
      </div>
    </nav>`;
}

/**
 * Runs on every protected page:
 *  - stops when nobody is logged in
 *  - stops a traveller from opening an admin page
 * Returns the fresh user object, or null.
 */
async function guardPage(requiredRole) {
  const me = await api('GET', '/auth/me');
  if (!me.ok) {
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname);
    return null;
  }
  const user = me.data.user;
  saveSession(getToken(), user);

  if (requiredRole && user.role !== requiredRole) {
    document.body.innerHTML = `
      <div class="container py-5 text-center">
        <h1 class="h3 text-danger">403 — Not allowed</h1>
        <p class="text-muted">This page is for ${requiredRole === 'admin' ? 'the admin' : 'travellers'} only.</p>
        <a class="btn btn-brand" href="/index.html">Back to the home page</a>
      </div>`;
    return null;
  }
  return user;
}

/* ---------------- Footer year ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
});

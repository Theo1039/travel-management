// src/auth.js
// Sign up, log in, and the two "guards" that protect routes by role.

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('./db');
const v = require('./validate');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const TOKEN_LIFETIME = '7d';

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role, email: user.email }, JWT_SECRET, {
    expiresIn: TOKEN_LIFETIME,
  });
}

// ---------- POST /api/auth/signup ----------
router.post('/signup', async (req, res) => {
  const errors = {};
  const { full_name, email, password, role } = req.body || {};

  if (v.checkName(full_name)) errors.full_name = v.checkName(full_name);
  if (v.checkEmail(email)) errors.email = v.checkEmail(email);
  if (v.checkPassword(password)) errors.password = v.checkPassword(password);

  // The first rule of the scope: a person is either a traveller or the admin.
  const wantedRole = role || 'user';
  if (!['user', 'admin'].includes(wantedRole)) {
    errors.role = 'Role must be traveller or admin';
  }

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
  }

  try {
    const exists = await query('SELECT id FROM users WHERE lower(email) = lower($1)', [email.trim()]);
    if (exists.length) {
      return res.status(400).json({ message: 'That email is already registered', errors: { email: 'That email is already registered' } });
    }

    const hash = await bcrypt.hash(password, 10);
    const rows = await query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, full_name, email, role, created_at`,
      [full_name.trim(), email.trim().toLowerCase(), hash, wantedRole]
    );

    const user = rows[0];
    res.status(201).json({ message: 'Account created', token: signToken(user), user });
  } catch (err) {
    console.error('signup failed:', err.message);
    res.status(500).json({ message: 'Could not create the account. Please try again.' });
  }
});

// ---------- POST /api/auth/login ----------
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (v.checkEmail(email)) return res.status(400).json({ message: 'Enter a valid email address', errors: { email: 'Enter a valid email address' } });
  if (!password) return res.status(400).json({ message: 'Password is required', errors: { password: 'Password is required' } });

  try {
    const rows = await query('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()]);
    const user = rows[0];

    // Same message for "no such user" and "wrong password" - never tell an
    // attacker which emails exist.
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: 'Email or password is not correct' });
    }

    const safeUser = { id: user.id, full_name: user.full_name, email: user.email, role: user.role };
    res.json({ message: `Welcome back, ${user.full_name.split(' ')[0]}`, token: signToken(safeUser), user: safeUser });
  } catch (err) {
    console.error('login failed:', err.message);
    res.status(500).json({ message: 'Could not log you in. Please try again.' });
  }
});

// ---------- GET /api/auth/me ----------
// The frontend calls this on every page load to know who is logged in.
router.get('/me', requireAuth, async (req, res) => {
  const rows = await query('SELECT id, full_name, email, role, created_at FROM users WHERE id = $1', [req.user.id]);
  if (!rows.length) return res.status(401).json({ message: 'Session no longer valid, please log in again' });
  res.json({ user: rows[0] });
});

// ============================================================
// Guards
// ============================================================

// Reads the token from the "Authorization: Bearer <token>" header
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'You must be logged in to do that' });

  try {
    req.user = jwt.verify(token, JWT_SECRET); // throws if expired or tampered with
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Your session has expired, please log in again' });
  }
}

// Must be used AFTER requireAuth
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Only the admin can do that' });
  }
  next();
}

module.exports = { router, requireAuth, requireAdmin };

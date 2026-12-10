// src/server.js
// The Express server. Every request lands here first.

require('dotenv').config();

const path = require('path');
const express = require('express');
0
const { router: authRouter } = require('./auth');
const packagesRouter = require('./routes/packages');
const bookingsRouter = require('./routes/bookings');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Middleware ----------
app.use(express.json());                                   // read JSON request bodies
app.use(express.urlencoded({ extended: true }));           // read normal form posts
app.use(express.static(path.join(__dirname, '..', 'public'))); // the frontend

// ---------- API routes ----------
app.use('/api/auth', authRouter);
app.use('/api/packages', packagesRouter);
app.use('/api/bookings', bookingsRouter);

app.get('/api/health', (req, res) => {
  res.json({ ok: true, where: 'travel management api', time: new Date().toISOString() });
});

// Any /api/... route that did not match above
app.use('/api', (req, res) => {
  res.status(404).json({ message: `No such endpoint: ${req.method} ${req.originalUrl}` });
});

// ---------- Friendly error handler ----------
// Any error thrown inside a route ends up here as JSON, never as a stack trace
// in the browser.
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ message: 'Something went wrong on the server' });
});

// ---------- Start ----------
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Travel Management System running on http://localhost:${PORT}`);
});

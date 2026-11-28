// src/validate.js
// All the input checking lives here so the routes stay readable.
// Every function returns an error STRING, or null when the input is fine.

// Email - simple but correct enough: something@something.tld
function checkEmail(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Email is required';
  const email = value.trim();
  if (email.length > 120) return 'Email is too long';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return 'Enter a valid email address';
  return null;
}

function checkPassword(value) {
  if (typeof value !== 'string' || !value) return 'Password is required';
  if (value.length < 8) return 'Password must be at least 8 characters';
  if (value.length > 72) return 'Password is too long';
  return null;
}

function checkName(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Full name is required';
  const name = value.trim();
  if (name.length < 3) return 'Full name must be at least 3 characters';
  if (name.length > 80) return 'Full name must be 80 characters or less';
  if (!/^[A-Za-z][A-Za-z '\-.]+$/.test(name)) return 'Full name can only contain letters, spaces, apostrophes and hyphens';
  return null;
}

// ISO date string YYYY-MM-DD
function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));
}

function todayIso() {
  // Local "today" as YYYY-MM-DD (not UTC, so nobody gets an off-by-one day)
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function checkTravelDate(value) {
  if (!isIsoDate(value)) return 'Travel date must be a valid date (YYYY-MM-DD)';
  if (value < todayIso()) return 'Travel date cannot be in the past';
  const max = new Date();
  max.setFullYear(max.getFullYear() + 2);
  if (value > max.toISOString().slice(0, 10)) return 'Travel date cannot be more than 2 years away';
  return null;
}

function checkPassengers(value) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined) return 'Number of passengers is required';
  if (!Number.isInteger(n)) return 'Passengers must be a whole number';
  if (n < 1 || n > 10) return 'Passengers must be between 1 and 10';
  return null;
}

function parseId(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return null;
  return n;
}

function checkMoney(value, field = 'Price') {
  const n = Number(value);
  if (value === '' || value === null || value === undefined) return `${field} is required`;
  if (!Number.isFinite(n)) return `${field} must be a number`;
  if (n <= 0) return `${field} must be greater than 0`;
  if (n > 100000000) return `${field} is too large`;
  return null;
}

function checkDestination(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Destination is required';
  const v = value.trim();
  if (v.length < 3) return 'Destination must be at least 3 characters';
  if (v.length > 100) return 'Destination must be 100 characters or less';
  return null;
}

function checkDescription(value) {
  if (value === undefined || value === null || value === '') return null; // optional
  if (typeof value !== 'string') return 'Description must be text';
  if (value.trim().length > 1000) return 'Description must be 1000 characters or less';
  return null;
}

function checkDurationDays(value) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined) return 'Duration is required';
  if (!Number.isInteger(n)) return 'Duration must be a whole number of days';
  if (n < 1 || n > 60) return 'Duration must be between 1 and 60 days';
  return null;
}

module.exports = {
  checkEmail,
  checkPassword,
  checkName,
  checkTravelDate,
  checkPassengers,
  checkMoney,
  checkDestination,
  checkDescription,
  checkDurationDays,
  isIsoDate,
  todayIso,
  parseId,
};

// src/db.js
// One shared PostgreSQL connection pool for the whole app.

const { Pool, types } = require('pg');

// By default "pg" turns a DATE column into a JavaScript Date with a timezone,
// which makes dates jump by a day. We keep it exactly as the text "2026-05-04".
types.setTypeParser(1082, (value) => value); // DATE
// NUMERIC comes back as a string so we never lose cents - we call Number() in the code.

// Render gives us a DATABASE_URL that needs SSL.
// Locally (or on a plain Postgres) we do not want SSL, so we make it a setting.
const isLocal = !process.env.DATABASE_URL || /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
  max: 5,
});

// A tiny helper so routes can just do:  const rows = await query('SELECT ...', [x])
async function query(text, params) {
  const result = await pool.query(text, params);
  return result.rows;
}

module.exports = { pool, query };

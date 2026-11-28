// db/setup.js
// Creates the tables and loads the demo data.
// Run it with:  npm run db:setup
// You must have DATABASE_URL set (in .env locally, or in Render's environment).

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

async function run() {
  console.log('Reading schema.sql ...');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('✔ Tables created: users, packages, bookings');

  console.log('Loading demo packages ...');
  const seed = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
  await pool.query(seed);
  console.log('✔ 6 demo travel packages added');

  // Demo accounts. Passwords are hashed here, never stored as plain text.
  const adminHash = await bcrypt.hash('admin1234', 10);
  const userHash = await bcrypt.hash('demo1234', 10);

  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO NOTHING`,
    ['Admin User', 'admin@travel.test', adminHash]
  );
  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'user')
     ON CONFLICT (email) DO NOTHING`,
    ['Demo Traveller', 'traveller@travel.test', userHash]
  );
  console.log('✔ Demo accounts ready');
  console.log('    admin     -> admin@travel.test / admin1234');
  console.log('    traveller -> traveller@travel.test / demo1234');

  await pool.end();
  console.log('\nDone. Start the app with: npm start');
}

run().catch((err) => {
  console.error('\nSetup failed:', err.message);
  process.exit(1);
});

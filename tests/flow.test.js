// tests/flow.test.js
// The "Done when..." test from the scope, run against a live server.
//   Admin adds 3 packages -> a traveller books one for 2 people -> total is right
//   -> changes to 3 people and the total updates -> cancels it.
// Plus the security and validation rules that must also pass.
//
// Run with the server up:   node tests/flow.test.js
const BASE = process.env.BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

function check(name, condition, extra = '') {
  if (condition) {
    passed++;
    console.log(`  ✔ ${name}`);
  } else {
    failed++;
    console.log(`  ✖ ${name} ${extra}`);
  }
}

async function call(method, path, body, token) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + '/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  return { status: res.status, data };
}

function futureDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

(async function run() {
  console.log('\n== Health ==');
  const health = await call('GET', '/health');
  check('server is up', health.status === 200);

  console.log('\n== Login ==');
  const adminLogin = await call('POST', '/auth/login', { email: 'admin@travel.test', password: 'admin1234' });
  check('admin can log in', adminLogin.status === 200 && adminLogin.data.user.role === 'admin');
  const adminToken = adminLogin.data.token;

  // a fresh traveller so the test can be re-run any number of times
  const email = `test${Date.now()}@travel.test`;
  const signup = await call('POST', '/auth/signup', { full_name: 'Test Traveller', email, password: 'testpass123', role: 'user' });
  check('traveller can sign up', signup.status === 201 && signup.data.user.role === 'user');
  const userToken = signup.data.token;

  const badSignup = await call('POST', '/auth/signup', { full_name: 'A', email: 'nope', password: '123' });
  check('signup rejects bad input', badSignup.status === 400 && Object.keys(badSignup.data.errors).length >= 3);

  console.log('\n== Admin adds 3 packages ==');
  const created = [];
  for (const [dest, price, days] of [
    ['Test Island A', 100000, 4],
    ['Test Island B', 250000, 7],
    ['Test Island C', 60000, 3],
  ]) {
    const r = await call('POST', '/packages', { destination: dest, description: 'Created by the test', price_per_person: price, duration_days: days }, adminToken);
    check(`admin created "${dest}"`, r.status === 201);
    if (r.data.package) created.push(r.data.package);
  }

  const travellerTries = await call('POST', '/packages', { destination: 'Hack', price_per_person: 1, duration_days: 1 }, userToken);
  check('a traveller cannot create a package (403)', travellerTries.status === 403);

  const badPackage = await call('POST', '/packages', { destination: 'X', price_per_person: -5, duration_days: 0 }, adminToken);
  check('package validation rejects bad values', badPackage.status === 400 && !!badPackage.data.errors.price_per_person);

  console.log('\n== Search ==');
  const search = await call('GET', '/packages?search=Island B');
  check('search finds the right package', search.data.packages.length === 1 && search.data.packages[0].destination === 'Test Island B');

  console.log('\n== Traveller books for 2 people ==');
  const pkg = created[0];
  const booking = await call('POST', '/bookings', {
    package_id: pkg.id,
    travel_date: futureDate(30),
    passengers: 2,
    contact_email: email,
    total_price: 1, // <- deliberately wrong: the server must ignore it
  }, userToken);
  const b = booking.data.booking;
  check('booking created', booking.status === 201);
  check('server ignored the browser total', b && Number(b.total_price) === 200000, `got ${b && b.total_price}`);
  check('destination_name copied from the package', b && b.destination_name === 'Test Island A');

  const doubleBook = await call('POST', '/bookings', { package_id: pkg.id, travel_date: futureDate(30), passengers: 1, contact_email: email }, userToken);
  check('second booking on the same date is refused', doubleBook.status === 400);

  const pastDate = await call('POST', '/bookings', { package_id: pkg.id, travel_date: '2020-01-01', passengers: 1, contact_email: email }, userToken);
  check('past travel date is refused', pastDate.status === 400);

  const tooMany = await call('POST', '/bookings', { package_id: pkg.id, travel_date: futureDate(40), passengers: 11, contact_email: email }, userToken);
  check('11 passengers is refused', tooMany.status === 400);

  const badEmail = await call('POST', '/bookings', { package_id: pkg.id, travel_date: futureDate(40), passengers: 1, contact_email: 'not-an-email' }, userToken);
  check('bad contact email is refused', badEmail.status === 400);

  const missingPkg = await call('POST', '/bookings', { package_id: 999999, travel_date: futureDate(40), passengers: 1, contact_email: email }, userToken);
  check('a package that does not exist is refused', missingPkg.status === 400);

  console.log('\n== Traveller changes to 3 people ==');
  const updated = await call('PATCH', '/bookings/' + b.id, { passengers: 3 }, userToken);
  check('total recalculated to 300000', updated.status === 200 && Number(updated.data.booking.total_price) === 300000);

  console.log('\n== Privacy ==');
  const otherSignup = await call('POST', '/auth/signup', { full_name: 'Other Person', email: `other${Date.now()}@travel.test`, password: 'testpass123', role: 'user' });
  const otherToken = otherSignup.data.token;
  const othersList = await call('GET', '/bookings', null, otherToken);
  check("another traveller sees none of these bookings", othersList.data.bookings.length === 0);
  const peek = await call('GET', '/bookings/' + b.id, null, otherToken);
  check('another traveller cannot open the booking by id (403)', peek.status === 403);
  const noToken = await call('GET', '/bookings');
  check('no token means no data (401)', noToken.status === 401);

  const adminList = await call('GET', '/bookings', null, adminToken);
  check('the admin sees all bookings', adminList.data.bookings.length >= 1);

  const inUse = await call('DELETE', '/packages/' + pkg.id, null, adminToken);
  check('a package with a live booking cannot be deleted', inUse.status === 400);

  console.log('\n== Traveller cancels ==');
  const cancel = await call('DELETE', '/bookings/' + b.id, null, userToken);
  check('a traveller cannot hard-delete (admin only, 403)', cancel.status === 403);
  const confirmMine = await call('PATCH', '/bookings/' + b.id, { status: 'Confirmed' }, userToken);
  check('a traveller cannot confirm their own booking (403)', confirmMine.status === 403);
  const cancelMine = await call('PATCH', '/bookings/' + b.id, { status: 'Cancelled' }, userToken);
  check('but a traveller CAN cancel their own booking', cancelMine.status === 200 && cancelMine.data.booking.status === 'Cancelled');

  console.log('\n== Admin cleans up ==');
  const adminConfirm = await call('PATCH', '/bookings/' + b.id, { status: 'Confirmed' }, adminToken);
  check('admin can confirm a cancelled booking', adminConfirm.status === 200 && adminConfirm.data.booking.status === 'Confirmed');
  const delBooking = await call('DELETE', '/bookings/' + b.id, null, adminToken);
  check('admin can delete the booking', delBooking.status === 200);

  // remove any leftovers of this run
  for (const p of created) {
    await call('PATCH', '/packages/' + p.id, { is_active: false }, adminToken);
    await call('DELETE', '/packages/' + p.id, null, adminToken);
  }

  console.log(`\n===== ${passed} passed, ${failed} failed =====\n`);
  process.exit(failed ? 1 : 0);
})();

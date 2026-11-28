// tests/upload.test.js
// Checks the file upload rule: JPG or PNG only, maximum 2MB,
// and the database keeps only the link.
//   node tests/upload.test.js
const fs = require('fs');
const path = require('path');
const os = require('os');

const BASE = process.env.BASE_URL || 'http://localhost:3000';

async function login(email, password) {
  const res = await fetch(BASE + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return (await res.json()).token;
}

async function postPackage(token, fields, file) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (file) fd.append('image', file);
  const res = await fetch(BASE + '/api/packages', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
    body: fd,
  });
  return { status: res.status, data: await res.json() };
}

(async function run() {
  const token = await login('admin@travel.test', 'admin1234');
  let pass = 0, fail = 0;
  const check = (name, ok, extra = '') => {
    ok ? pass++ : fail++;
    console.log(`  ${ok ? '✔' : '✖'} ${name} ${ok ? '' : extra}`);
  };

  // A real 1x1 PNG
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wH+3wAAAABJRU5ErkJggg==',
    'base64'
  );

  console.log('\n== Valid PNG ==');
  const ok = await postPackage(token, { destination: 'Upload Test Island', price_per_person: '50000', duration_days: '3' },
    new Blob([png], { type: 'image/png' }));
  check('package with a PNG is created', ok.status === 201);
  check('database stores an image link', !!(ok.data.package && ok.data.package.image_url), JSON.stringify(ok.data));

  const url = ok.data.package && ok.data.package.image_url;
  if (url && url.startsWith('/uploads/')) {
    const filePath = path.join(__dirname, '..', 'public', url);
    check('the file really exists on disk', fs.existsSync(filePath));
  }

  console.log('\n== Wrong file type ==');
  const txt = await postPackage(token, { destination: 'Bad File Island', price_per_person: '1000', duration_days: '1' },
    new Blob(['hello'], { type: 'text/plain' }));
  check('a .txt file is refused (400)', txt.status === 400, JSON.stringify(txt.data));

  console.log('\n== File too big ==');
  const big = Buffer.alloc(3 * 1024 * 1024, 1); // 3MB
  const tooBig = await postPackage(token, { destination: 'Big File Island', price_per_person: '1000', duration_days: '1' },
    new Blob([big], { type: 'image/png' }));
  check('a 3MB image is refused (400)', tooBig.status === 400, JSON.stringify(tooBig.data));

  console.log('\n== Delete removes the image too ==');
  if (ok.data.package) {
    const del = await fetch(BASE + '/api/packages/' + ok.data.package.id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
    });
    check('the package is deleted', del.status === 200);
    if (url && url.startsWith('/uploads/')) {
      const filePath = path.join(__dirname, '..', 'public', url);
      check('the image file was deleted as well', !fs.existsSync(filePath));
    }
  }

  console.log(`\n===== ${pass} passed, ${fail} failed =====\n`);
  process.exit(fail ? 1 : 0);
})();

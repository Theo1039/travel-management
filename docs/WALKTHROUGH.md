# A beginner's walkthrough of the code

Read this with the project open in your editor. It follows one booking from the click to the database and
back, then points at every file and explains why it exists.

---

## Part 1 — Follow one booking

### 1. The traveller clicks "Book this trip"

`public/packages.html` renders a card:

```html
<a class="btn btn-brand btn-sm mt-auto" href="/booking.html?package=7">Book this trip</a>
```

The `?package=7` part of the URL is the **query string**. `booking.html` reads it:

```js
const params = new URLSearchParams(location.search);
const packageId = params.get('package');           // "7"
const res = await api('GET', '/packages/' + packageId);
```

`api()` is the one function in `public/js/app.js` that talks to the server. Every page uses it, so the
"add the token, parse the JSON, handle errors" code is written once.

### 2. The page gets the package

`GET /api/packages/7` lands in `src/routes/packages.js`:

```js
router.get('/:id', async (req, res) => {
  const id = v.parseId(req.params.id);                 // "7" -> 7, or null if it is junk
  if (!id) return res.status(400).json({ message: 'Invalid package id' });

  const rows = await query('SELECT * FROM packages WHERE id = $1', [id]);
  if (!rows.length) return res.status(404).json({ message: 'Package not found' });
  res.json({ package: rows[0] });
});
```

Two habits to copy from this:

- `$1` instead of pasting the value into the SQL string. This is a **parameterised query**; it is what
  stops SQL injection.
- Every early exit sends a small JSON message. The page always has something to show.

### 3. The traveller fills the form

`booking.html` shows a **live total** while typing:

```js
const total = Number(pkg.price_per_person) * n;
document.getElementById('liveTotal').textContent = money(total);
```

This is for *feel* only. The browser is not trusted — remember that in step 5.

The browser also checks the inputs before sending, so the person sees a message instantly:

```js
if (!passengers || !Number.isInteger(Number(passengers)) || Number(passengers) < 1 || Number(passengers) > 10)
  errors.passengers = 'Passengers must be a whole number between 1 and 10';
```

Those messages appear because `showFieldErrors()` looks for this empty slot in the HTML:

```html
<input id="passengers" name="passengers" type="number" ...>
<div class="field-error" data-error="passengers"></div>
```

The `data-error="passengers"` must match the field name the server uses. That is the whole trick behind
the red messages under the inputs.

### 4. The request goes out

```js
const res = await api('POST', '/bookings', {
  package_id: Number(packageId),
  travel_date, passengers: Number(passengers), contact_email,
});
```

`api()` turns that into:

```
POST /api/bookings
Content-Type: application/json
Authorization: Bearer eyJhbGciOi...
```

### 5. The server does the real checking

`src/server.js` sends `/api/bookings` to `src/routes/bookings.js`. First line of that file:

```js
router.use(requireAuth);      // no token -> 401, stop here
```

So by the time the route body runs, `req.user` is known (`{ id, role, email }` from the JWT).

Then the route validates:

```js
if (v.checkTravelDate(body.travel_date)) errors.travel_date = v.checkTravelDate(body.travel_date);
if (v.checkPassengers(body.passengers))  errors.passengers  = v.checkPassengers(body.passengers);
if (v.checkEmail(body.contact_email))    errors.contact_email = v.checkEmail(body.contact_email);

if (Object.keys(errors).length) {
  return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
}
```

`src/validate.js` is a plain file of small functions. Each returns an error **string** or `null`:

```js
function checkPassengers(value) {
  const n = Number(value);
  if (value === '' || value === null || value === undefined) return 'Number of passengers is required';
  if (!Number.isInteger(n)) return 'Passengers must be a whole number';
  if (n < 1 || n > 10) return 'Passengers must be between 1 and 10';
  return null;
}
```

Then it loads the package from the database — the browser's copy of the price is never used:

```js
const pkgs = await query('SELECT * FROM packages WHERE id = $1', [packageId]);
const pkg = pkgs[0];
if (!pkg.is_active) return res.status(400).json({ message: 'That package is no longer available', ... });

const total = calculateTotal(pkg.price_per_person, body.passengers);
```

`calculateTotal` is one line, and it is the most important line in the project:

```js
function calculateTotal(pricePerPerson, passengers) {
  const total = Number(pricePerPerson) * Number(passengers);
  return Math.round(total * 100) / 100;      // kill floating-point dust
}
```

Change `total_price` to `1` in the browser console before submitting — the booking still saves the true
price. `tests/flow.test.js` proves it.

### 6. It is saved

```js
const rows = await query(
  `INSERT INTO bookings
     (user_id, package_id, destination_name, travel_date, passengers, contact_email, total_price, status)
   VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending')
   RETURNING *`,
  [req.user.id, packageId, pkg.destination, body.travel_date, ...]
);
res.status(201).json({ message: 'Booking created', booking: rows[0] });
```

`RETURNING *` gives back the saved row (with its new `id` and the server's `total_price`) so the page can
show it without a second request.

### 7. The page reacts

Back in `booking.html`:

```js
if (!res.ok) {
  showFieldErrors(form, res.errors);                 // red text under the fields
  notice.innerHTML = `<div class="alert alert-danger">${escapeHtml(res.message)}</div>`;
  return;
}
toast('Booking created — total ' + money(res.data.booking.total_price));
location.href = '/my-bookings.html';
```

Notice `escapeHtml(...)`. Anything that came from the database or the user is escaped before it is put
into HTML, so a destination like `<script>alert(1)</script>` renders as text instead of running. Do this
everywhere you build HTML with a template string.

---

## Part 2 — Who is allowed to do what

Every menu of permissions in this project comes from two values: `req.user.role` and `req.user.id`.

| Action | Traveller | Admin | Where the rule lives |
|---|---|---|---|
| Read packages | ✅ | ✅ | public route |
| Create/edit/delete packages | ❌ 403 | ✅ | `requireAdmin` in `routes/packages.js` |
| Create a booking | ✅ own | ✅ own | `POST /api/bookings` uses `req.user.id` |
| List bookings | own only | all | `if (req.user.role !== 'admin') where.push('b.user_id = $1')` |
| Read one booking | own only | any | 403 check after loading |
| Change date / passengers | own, not past | any, not past | same check + `isPast` |
| Set status Confirmed | ❌ 403 | ✅ | `body.status` block in `PATCH` |
| Cancel | own ✅ | any ✅ | traveller allowed only `Cancelled` |
| Delete a row | ❌ 403 | ✅ | `DELETE` route is `requireAdmin` |

The frontend hides buttons it knows will fail, but that is only a courtesy — the **server** is what
actually says no. That is why typing `/admin.html` as a traveller shows *403 — Not allowed*:
`guardPage('admin')` asks `GET /api/auth/me` and checks the role before rendering.

---

## Part 3 — File map, and what to read first

| Read this | If you want to understand |
|---|---|
| `db/schema.sql` | the shape of the data — start here, it is the smallest complete picture |
| `src/server.js` (35 lines) | how a request is routed |
| `src/routes/packages.js` | the easiest full CRUD — copy it for any simple table |
| `src/routes/bookings.js` | the same CRUD plus ownership, totals and business rules |
| `src/auth.js` | signup/login, and the two guards everything else leans on |
| `src/validate.js` | the checking rules |
| `src/upload.js` | the one file upload, and how it swaps between local disk and Supabase |
| `public/js/app.js` | `api()`, the navbar, the session, toasts, field errors |
| `public/booking.html` | the full form pattern: load → validate → submit → react |
| `public/admin.html` | tables with modals, counters and a `FormData` upload |

---

## Part 4 — Repeat this pattern for the other 8 projects

Every HYPREP project is the same five moves. Once Project 6 makes sense, the rest are copy-paste and
rename:

1. **Two tables.** One main table with `user_id` (or an `owner_id`), one small lookup table. Write both in
   `db/schema.sql` with `CHECK` constraints that mirror your validation.
2. **Two route files.** Copy `packages.js` for the simple table, copy `bookings.js` for the main one.
   Keep the shape: `requireAuth` → validate → ownership check → `query()` → `res.json`.
3. **One validation file per project.** Pure functions returning a string or `null`. No Express inside.
4. **Five pages.** A list, a form, a "mine" page, an admin page, a login page. Reuse `app.js` unchanged —
   only the `api()` paths and the `renderNavbar()` links change.
5. **One test script.** Copy `tests/flow.test.js` and rewrite the checks to match your "Done when…"
   sentence. If it passes, the project is done.

The four things that break most beginner projects:

- **Trusting the browser.** Prices, totals, roles, `user_id` — all come from the server.
- **Forgetting `WHERE user_id = $1`.** One missing filter and everyone sees everyone's data.
- **No token check on the route.** Hiding the button is not security.
- **No `RETURNING *` or no `errors` object.** The page has nothing to show, so it looks broken.

You already have all four solved in this project. Keep them.

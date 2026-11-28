# Project 6 — Travel Management System · Scope checklist

Every row of the printed scope, ticked off against the code. Use this as the evidence page in your
submission: the *"Where"* column tells a marker exactly where to look.

**Roles:** Traveller, Admin · **Main table:** `bookings` (full CRUD) · **Second table:** `packages` (simple CRUD)
**File upload:** package image (admin) · **Search/filter:** by destination

---

## 1. Frontend — the 5 pages the scope asks for

| # | Scope feature | Done | Page / file | Notes |
|---|---|---|---|---|
| 1 | Package catalog — cards with destination, image, price per person, number of days; a search box finds destinations | ✅ | `public/packages.html` | Live search as you type + a Search button; unlisted (inactive) packages are hidden from travellers and shown greyed out on the admin screen |
| 2 | Booking form — destination filled in automatically, travel date, passenger count, contact email, **total price shown before submitting** | ✅ | `public/booking.html` | Destination is read-only and comes from `?package=<id>`; the total recalculates as you change passengers; `min` on the date input blocks past dates |
| 3 | My itinerary — destination, date, passengers, total, status, with Edit and Cancel buttons | ✅ | `public/my-bookings.html` | Edit opens a modal (dates / passengers / email) and the new total appears live; Cancel asks *"are you sure?"* first |
| 4 | Admin packages manager — a table where the admin adds, edits and deletes travel packages | ✅ | `public/admin.html` (Packages tab) | Add/Edit share one modal form; there is also an activate/deactivate switch |
| 5 | Login page and admin counters — sign up and login; the dashboard shows **total bookings** and **upcoming trips** | ✅ | `public/login.html`, `public/signup.html`, `public/admin.html` | Counters: total bookings, upcoming trips, pending, booking value. The signup page lets you choose Traveller or Admin |

Extras that make it feel finished: `index.html` (home page with three featured packages and the demo
accounts) and a responsive Bootstrap 5 layout that works on a 390px phone screen.

## 2. Backend

| Scope feature | Done | Where | Notes |
|---|---|---|---|
| Login and roles — travellers see only their own bookings; admin sees all and manages packages | ✅ | `src/auth.js`, `src/routes/bookings.js` | JWT in `Authorization: Bearer …`; `requireAuth` on every booking route; `requireAdmin` on every package write |
| Validation — destination must exist, travel date today or later, passengers 1–10, email valid | ✅ | `src/validate.js` | Server checks first; the browser repeats the same rules only for instant feedback. Field-level errors come back as `{ errors: { field: message } }` and are printed under the input |
| Package image upload — JPG or PNG up to 2MB, admin only, saved in Storage | ✅ | `src/upload.js` | mime type **and** size checked; the old image is deleted when a new one replaces it, and when the package is deleted. Uses Supabase Storage automatically if the keys are set (see README §8) |

## 3. Database

| Table | Columns | Done |
|---|---|---|
| `bookings` | `id, user_id, package_id, destination_name, travel_date, passengers, contact_email, total_price, status, created_at` | ✅ `db/schema.sql` |
| `packages` | `id, destination, description, price_per_person, duration_days, image_url, is_active` | ✅ `db/schema.sql` |
| `users` (needed because login is in this project) | `id, full_name, email, password_hash, role, created_at` | ✅ `db/schema.sql` |

`status` is limited by a `CHECK` to `Pending / Confirmed / Cancelled`; passengers to `1–10`; price `> 0`.
`destination_name` is copied onto each booking, so renaming a package later does not rewrite history.

## 4. CRUD

| Scope row | Done | Endpoint | What happens |
|---|---|---|---|
| **Create** — traveller books a trip; server works out `total = price × passengers`, never trusts the browser | ✅ | `POST /api/bookings` | The package is read from the database, the total is calculated there, and a duplicate booking for the same package + date is refused |
| **Read** — browse packages; view own trips (admin sees all) | ✅ | `GET /api/packages`, `GET /api/bookings` | `?search=` and `?status=` supported; a traveller's query is always filtered by `user_id` |
| **Update** — change travel date or passengers; total recalculated; past trips cannot be edited | ✅ | `PATCH /api/bookings/:id` | Recalculates, re-runs the double-booking check when the date changes, and returns 400 on a past trip |
| **Delete** — cancel an upcoming reservation | ✅ | `PATCH /api/bookings/:id {status:"Cancelled"}` (traveller) · `DELETE /api/bookings/:id` (admin) | The traveller's Cancel **keeps** the record as `Cancelled` so their history stays; only the admin can erase a row. Confirming is admin-only |
| **Packages (simple CRUD)** — admin creates, lists, edits, deletes | ✅ | `POST/GET/PATCH/DELETE /api/packages` | Deleting a package that still has a live booking is refused with a friendly message (deactivate instead) |

## 5. Rules that make all 9 projects equal

| Rule | Done | Notes |
|---|---|---|
| 2 database tables | ✅ | `bookings` (full CRUD) + `packages` (simple CRUD). `users` is the login table, as in every project |
| 5 frontend pages | ✅ | catalog, booking form, itinerary, admin, login (+ home and signup) |
| Login + roles | ✅ | Traveller / Admin, checked on the server for every request |
| Validation + clear error messages | ✅ | `src/validate.js`; message appears under the field in red, and again in a toast if it is a general error |
| One file upload, max 2MB | ✅ | Package image, JPG/PNG, 2MB |
| One search/filter on the main list | ✅ | Destination search on the catalog; destination/email search + status filter on bookings |
| Short test that must pass | ✅ | `npm test` → 29 checks, plus `npm run test:upload` → 7 checks |

## 6. The "Done when…" test, step by step

Automated (`npm test`), and by hand:

| Step | Action | Expected |
|---|---|---|
| 1 | Log in as **admin** → Dashboard → add 3 packages | Three rows in the Packages table, green "*Package added*" toast |
| 2 | Log out → log in as a **traveller** → Packages → pick one | Catalog shows the new packages; search finds them |
| 3 | Book for **2 people** | Total = price × 2 on the form, and the same total on *My Trips* |
| 4 | *My Trips* → **Change** → **3 people** | Total becomes price × 3 without a page reload |
| 5 | **Cancel** → confirm | Status pill changes to *Cancelled*, the trial stays in the list |
| 6 | Try the same booking twice | Red message: *"You already have a booking for this package on that date"* |
| 7 | Log in as the traveller and open `/admin.html` | **403 — Not allowed** |
| 8 | Admin → Packages → **Delete** a package with a live booking | Warning that it must be deactivated instead |

---

## 7. Honest notes / where this differs from the printed scope

These were judgement calls. They are all deliberate; explain them in your report.

1. **Traveller cancel is a status change, not a DELETE.** The scope says *"Delete — cancel an upcoming
   reservation: DELETE /api/bookings/:id"*, but also asks for a *Cancel* button and a booking history.
   If a DELETE removed the row the traveller would lose the record. So the traveller's Cancel sets
   `status = Cancelled` and the admin keeps a hard `DELETE`. Both exist and both are tested.
2. **A traveller may not set any other status.** Confirming a trip is the admin's job
   (`PATCH { status }` → 403 for a traveller, except `Cancelled` on their own booking).
3. **`Confirmed` was added** to the scope's `Pending / Cancelled` so the admin dashboard has something
   to *do* with a pending booking. It is a one-line change to remove if you want the strict two-value list.
4. **"No double booking"** is applied as *one traveller cannot book the same package twice on the same
   date*. The scope's project 5 (shortlets) is the one that means "two different guests cannot take the
   same room on the same night" — packages are not inventory-limited, so a per-traveller rule is the
   sensible reading here.
5. **Supabase** is used for the database shape and, optionally, for file storage. Login is a small
   bcrypt + JWT implementation in `src/auth.js` so the project runs on plain PostgreSQL (Render) without
   a paid Supabase project. README §8 shows the exact swap if your marker wants Supabase Auth specifically.

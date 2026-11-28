# TravelEase — Travel Management System

**HYPREP Fullstack Project 6** · Node.js + Express · PostgreSQL · HTML + CSS + Bootstrap 5 + plain JavaScript · deployed on **Render**

A beginner-friendly, finished version of Project 6. Travellers browse travel packages and manage their
own bookings; the admin manages packages and every booking. Every rule in the scope is implemented and
covered by a test script.

> New to this? Read **§2 How it works** and **§4 Run it on your own laptop** first. Deploying comes last (§6).

---

## 1. What is inside (mapped to the scope)

| Scope requirement | Where it lives |
|---|---|
| 5 frontend pages | `packages.html` (catalog), `booking.html` (booking form), `my-bookings.html` (itinerary), `admin.html` (packages manager + all bookings), `login.html` — plus `signup.html` and `index.html` |
| Main table, full CRUD | `bookings` — `src/routes/bookings.js` |
| Second table, simple CRUD | `packages` — `src/routes/packages.js` |
| Roles (Traveller / Admin) | `src/auth.js` — `requireAuth` and `requireAdmin` guards |
| Login | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` |
| Validation with clear messages | `src/validate.js` (server) + the same checks in the browser for instant feedback |
| File upload, max 2MB | `src/upload.js` — JPG/PNG only, one image per package |
| Search / filter | `GET /api/packages?search=` (catalog) and `GET /api/bookings?search=&status=` |
| Server calculates the total | `calculateTotal()` in `src/routes/bookings.js` — the browser total is ignored |
| The "Done when…" test | `tests/flow.test.js` (29 checks) and `tests/upload.test.js` (7 checks) |

A line-by-line mapping of every row in the scope document is in **[docs/SCOPE-CHECKLIST.md](docs/SCOPE-CHECKLIST.md)**.

---

## 2. How it works (the 60-second version)

```
 Browser (HTML/CSS/Bootstrap/JS)
    │  fetch('/api/...')  +  Authorization: Bearer <token>
    ▼
 Express API (src/server.js)
    │  1. validate the input        (src/validate.js)
    │  2. check the role            (src/auth.js)
    │  3. run SQL                   (src/routes/*.js)
    ▼
 PostgreSQL   ── users · packages · bookings
    │
    ▼
 JSON back to the page  →  green toast or red message under the field
```

**Two things worth understanding before you change anything:**

1. **The login token.** `POST /api/auth/login` checks the password with bcrypt and returns a JWT.
   The browser stores it in `localStorage` and `app.js` adds it to every request. The server trusts
   nothing else — no token, no data.
2. **Where the money is calculated.** The traveller's browser *shows* a total so the page feels alive,
   but `POST /api/bookings` recalculates `price_per_person × passengers` from the database. Change the
   number in the browser and the server still books the right price. Try it in the test script.

---

## 3. The files

```
travel-management/
├── src/
│   ├── server.js           the Express app: middleware, routes, error handler
│   ├── db.js               the PostgreSQL connection pool + one query() helper
│   ├── auth.js             signup, login, "must be logged in", "must be admin"
│   ├── validate.js         every input rule in one place
│   ├── upload.js           image upload (2MB, JPG/PNG)
│   └── routes/
│       ├── packages.js     second table: simple CRUD (admin writes, public reads)
│       └── bookings.js     main table: full CRUD + stats + search + filter
├── db/
│   ├── schema.sql          the two tables (+ users) with CHECK constraints
│   ├── seed.sql            6 demo packages
│   └── setup.js            "npm run db:setup" — builds the tables and demo logins
├── public/                 everything the browser downloads
│   ├── index.html          home
│   ├── packages.html       catalog + search          ← page 1
│   ├── booking.html        booking form + live total  ← page 2
│   ├── my-bookings.html    my trips + edit + cancel   ← page 3
│   ├── admin.html          packages + all bookings    ← page 4
│   ├── login.html          login                      ← page 5
│   ├── signup.html         create an account
│   ├── css/style.css       small layer on top of Bootstrap
│   ├── js/app.js           api(), navbar, session, toasts, field errors
│   └── vendor/             Bootstrap 5.3 (downloaded, no CDN needed)
├── tests/
│   ├── flow.test.js        the scope's "Done when…" + security + validation
│   └── upload.test.js      file type, size and delete-the-image checks
├── render.yaml             optional one-click Render setup
└── .env.example            copy to .env
```

---

## 4. Run it on your own laptop

You need **Node.js 18+** and **PostgreSQL** installed.

### Step 1 — install the packages

```bash
cd travel-management
npm install
```

### Step 2 — create an empty database

Open a terminal and run (on Windows use *SQL Shell (psql)*):

```bash
createdb travelease
```

No `createdb`? Open pgAdmin → right-click *Databases* → *Create* → name it `travelease`.

### Step 3 — make your `.env`

Copy `.env.example` to `.env` and edit it:

```ini
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/travelease
PORT=3000
JWT_SECRET=any-long-random-text-please-change-this
```

- On **Windows** the password is the one you chose when installing Postgres.
- On **Mac with Homebrew** it is usually `postgres://your-mac-username@localhost:5432/travelease` (no password).

### Step 4 — build the tables and demo data

```bash
npm run db:setup
```

You should see:

```
✔ Tables created: users, packages, bookings
✔ 6 demo travel packages added
✔ Demo accounts ready
    admin     -> admin@travel.test / admin1234
    traveller -> traveller@travel.test / demo1234
```

### Step 5 — start it

```bash
npm start
```

Open **http://localhost:3000**

> `npm run dev` restarts the server automatically every time you save a file. Use that while learning.

---

## 5. Log in and click around

| Account | Email | Password | Can do |
|---|---|---|---|
| Traveller | `traveller@travel.test` | `demo1234` | browse packages, book, edit, cancel own trips |
| Admin | `admin@travel.test` | `admin1234` | add / edit / delete packages, see and manage all bookings |

**The 2-minute tour**

1. Log in as the **traveller** → *Packages* → search `Zanz` → *Book this trip* → 2 passengers → the total appears before you submit → *Confirm booking*.
2. *My Trips* → *Change* → 3 passengers → the total jumps → *Cancel*.
3. Log out, log in as the **admin** → *Dashboard* → the counters, the packages table, *All bookings*.
4. While logged in as the traveller, type `/admin.html` in the address bar → you get **403 — Not allowed**.

---

## 6. Deploy on Render

### 6a. Put the code on GitHub

```bash
git init
git add .
git commit -m "Travel Management System"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/travel-management.git
git push -u origin main
```

`.gitignore` already keeps `node_modules` and your `.env` out of the repo. **Never commit `.env`.**

### 6b. Create the database on Render

1. Render dashboard → **New +** → **Postgres**
2. Name: `travelease-db` · Region: nearest to you · Plan: **Free** → **Create Database**
3. Wait for *Available*, then copy the **Internal Database URL** (starts with `postgres://…`).
   Use the *Internal* one — the web service and the database live in the same network.

### 6c. Create the web service

1. **New +** → **Web Service** → connect your GitHub repo
2. Settings:

| Field | Value |
|---|---|
| Name | `travelease` |
| Region | same region as the database |
| Runtime | **Node** |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Instance type | Free |

3. **Environment → Add Environment Variable**:

| Key | Value |
|---|---|
| `DATABASE_URL` | the Internal Database URL from step 6b |
| `JWT_SECRET` | any long random text (Render can generate one) |
| `NODE_VERSION` | `20.20.2` |

4. **Create Web Service** and wait for *Live*.

### 6d. Build the tables on Render (once)

The tables only exist after you run the setup script **inside Render**.

1. Open your `travelease` service → **Shell** tab
2. Run:

```bash
npm run db:setup
```

3. Visit `https://travelease.onrender.com` — the demo packages should be there.

> ⚠️ **Re-running `npm run db:setup` wipes the data** (it drops and recreates the tables). It is safe
> the first time and while you are still testing. Once real users exist, use `psql "$DATABASE_URL" -f db/schema.sql`
> on a *new* database instead, or keep the schema and skip the drop lines.

### 6e. Optional: one-click with `render.yaml`

Instead of 6b–6c, push the repo and choose **New + → Blueprint**, then pick the repo. Render reads
`render.yaml`, creates both the database and the web service, and wires `DATABASE_URL` automatically.
You still run `npm run db:setup` in the Shell.

### Free-plan facts you should know

- The free web service **sleeps after 15 minutes** of no visitors. The next visit takes ~30–60 seconds to wake.
- **Uploaded images live in `public/uploads`, which Render throws away on every deploy.** The links stay in
  the database but the files disappear. For a project this is usually fine (the page falls back to a
  placeholder). If you need the images to survive, see §8 — switch on Supabase Storage.
- The free Postgres expires after 30 days unless you upgrade.

---

## 7. The test — copy this into your report

Start the app, then in a second terminal:

```bash
npm test          # runs tests/flow.test.js
node tests/upload.test.js
```

`flow.test.js` is the scope's *"Done when…"* checklist in code:

- admin logs in and adds 3 packages ✔
- a traveller books one for **2 people** and the total is **price × 2** ✔
- the traveller changes it to **3 people** and the total updates ✔
- the traveller cancels it ✔
- a second booking on the same date is refused ✔
- a traveller cannot create a package, confirm a booking, or read another traveller's booking ✔
- no token → 401; traveller on an admin route → 403 ✔

Latest run: **29/29 passed**, upload test **7/7 passed**.

You can also click through by hand — the checklist for that is in `docs/SCOPE-CHECKLIST.md`.

---

## 8. About Supabase (read this — the scope mentions it)

The scope says *"Database, login and file storage: Supabase"*. Supabase is a hosted PostgreSQL database
with an auth service and a file bucket on top. This project uses the parts that matter and keeps the
same shape:

| Scope feature | Here | Why |
|---|---|---|
| Database | PostgreSQL (`DATABASE_URL`) | Supabase **is** PostgreSQL. The same SQL runs on both. **All of Supabase's database features transfer 1:1.** |
| Login | `users` table + bcrypt + JWT (`src/auth.js`) | Same idea, ~80 lines you can read and explain. With Supabase you would call `supabase.auth.signUp()` and verify `supabase.auth.getUser(token)` instead. |
| File storage | `src/upload.js` | Already written to use Supabase Storage when you set the keys below; otherwise it saves to `public/uploads`. |
| Roles | `users.role` column | Supabase keeps this in `user_metadata.role` — same check, `requireAdmin` stays as it is. |

**To switch images to Supabase Storage** (nothing else changes):

1. Supabase → **Storage** → *New bucket* → name `packages` → tick **Public**
2. Supabase → **Project Settings → API** → copy the *Project URL* and the *service_role* key
3. In Render add: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET=packages`
4. Redeploy. New uploads go to Supabase and the public link is saved in `image_url`.

> The `service_role` key bypasses Supabase's row-level security. It is safe only on the server
> (an environment variable). Never put it in `public/js/`.

**To use Supabase as the database instead of Render Postgres:** create a Supabase project, copy
*Settings → Database → Connection string (URI)* into `DATABASE_URL`, and run `npm run db:setup`.
The tables and queries are unchanged.

---

## 9. API reference

Everything is JSON. Protected routes need `Authorization: Bearer <token>`.

### Auth

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/api/auth/signup` | anyone | `{ full_name, email, password, role }` → `{ token, user }` |
| POST | `/api/auth/login` | anyone | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | logged in | the current user |

### Packages (second table — simple CRUD)

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/packages` | anyone | `?search=dubai` · `?include_inactive=1` (admin screen) |
| GET | `/api/packages/:id` | anyone | one package |
| POST | `/api/packages` | admin | `multipart/form-data`: `destination, description, price_per_person, duration_days, image?` |
| PATCH | `/api/packages/:id` | admin | any field, plus `is_active` |
| DELETE | `/api/packages/:id` | admin | refused (400) while active bookings use it — deactivate instead |

### Bookings (main table — full CRUD)

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/bookings` | logged in | travellers get only their own; admin gets all. `?search=&status=` |
| GET | `/api/bookings/stats` | logged in | counters: total, upcoming, pending, confirmed, cancelled, value |
| GET | `/api/bookings/:id` | owner or admin | 403 for anybody else |
| POST | `/api/bookings` | logged in | `{ package_id, travel_date, passengers, contact_email }` — total is calculated server-side |
| PATCH | `/api/bookings/:id` | owner or admin | date / passengers / email → total recalculated. Status: **admin only**, except a traveller may set `Cancelled`. Past trips cannot be edited |
| DELETE | `/api/bookings/:id` | admin | removes the record for good |

**Status codes:** `200` ok · `201` created · `400` validation or business rule · `401` not logged in ·
`403` wrong role or not yours · `404` not found · `500` server error.

### Error shape

Every failure looks the same, so the frontend can always show a message under the right field:

```json
{
  "message": "Please fix the highlighted fields",
  "errors": { "travel_date": "Travel date cannot be in the past",
              "passengers": "Passengers must be between 1 and 10" }
}
```

---

## 10. Validation rules implemented

**Signup** — full name 3–80 characters, letters/spaces/`'`/`-` only · valid email, not already used ·
password 8+ characters.

**Packages** — destination 3–100 characters · price > 0 · duration whole number 1–60 ·
description ≤ 1000 characters · image JPG or PNG, ≤ 2MB.

**Bookings** — package must exist and be active · travel date is a real date, not in the past, not more
than 2 years ahead · passengers whole number 1–10 · valid contact email · no second live booking for the
same package on the same date · total = price × passengers, always on the server.

The database enforces the same limits again with `CHECK` constraints (`db/schema.sql`), so bad data
cannot slip in even if a route is changed carelessly.

---

## 11. When something goes wrong

| What you see | Why | Fix |
|---|---|---|
| `ECONNREFUSED` / "could not connect" on start | Postgres not running, or wrong `DATABASE_URL` | start Postgres, check username/password/port in `.env` |
| `error: database "travelease" does not exist` | step 2 skipped | `createdb travelease`, then `npm run db:setup` |
| `relation "packages" does not exist` | setup never ran (common on Render) | run `npm run db:setup` in the Shell / terminal |
| `password authentication failed` | wrong password in `DATABASE_URL` | fix `.env` |
| Login says "Email or password is not correct" | demo data not loaded | run `npm run db:setup` |
| Everyone is logged out after a deploy | `JWT_SECRET` changed (Render generates a new one) | set a fixed `JWT_SECRET` |
| Package images are broken after a deploy | Render's disk is temporary | set the Supabase keys (§8) |
| "Only the admin can do that" | you are logged in as a traveller | log in with `admin@travel.test` |
| Render build fails | Node version | set `NODE_VERSION=20.20.2` |

Deploy logs are in the Render dashboard → your service → **Logs**.

---

## 12. Ideas for the next step (after it passes)

1. **Admin confirms a trip** — already supported by `PATCH /api/bookings/:id { status }`; add a note to the traveller.
2. **Email the traveller** — call a mail API inside `POST /api/bookings`.
3. **Pagination** — add `?page=` to `GET /api/bookings` the way Project 4 asks for students.
4. **Payments** — never calculate the amount on the browser; add Paystack on the server after the booking row is created.
5. **Refresh tokens** — shorten `TOKEN_LIFETIME` in `src/auth.js` and add a refresh route.

Keep this rule: **the browser is a display, the server is the truth.** Every project in the HYPREP set
becomes easy once that idea clicks.

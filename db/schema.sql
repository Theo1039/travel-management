-- ============================================================
--  HYPREP Project 6 - Travel Management System
--  Database schema (PostgreSQL)
--  Run this once against your database (npm run db:setup does it for you)
-- ============================================================

-- Drop in reverse order of dependency so we can re-run safely
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS packages;
DROP TABLE IF EXISTS users;

-- ------------------------------------------------------------
-- users  (this replaces Supabase Auth: we store the login here)
-- ------------------------------------------------------------
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(80)  NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(120) NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'))
);

-- ------------------------------------------------------------
-- packages  (second table - simple CRUD, admin only)
-- ------------------------------------------------------------
CREATE TABLE packages (
  id              SERIAL PRIMARY KEY,
  destination     VARCHAR(100)   NOT NULL,
  description     TEXT           NOT NULL DEFAULT '',
  price_per_person NUMERIC(12,2) NOT NULL,
  duration_days   INTEGER        NOT NULL,
  image_url       TEXT,
  is_active       BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  CONSTRAINT packages_price_check    CHECK (price_per_person > 0),
  CONSTRAINT packages_duration_check CHECK (duration_days BETWEEN 1 AND 60)
);

-- ------------------------------------------------------------
-- bookings  (main table - full CRUD)
-- ------------------------------------------------------------
CREATE TABLE bookings (
  id               SERIAL PRIMARY KEY,
  user_id          INTEGER        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  package_id       INTEGER        NOT NULL REFERENCES packages(id) ON DELETE RESTRICT,
  destination_name VARCHAR(100)   NOT NULL,   -- copied at booking time (history stays correct)
  travel_date      DATE           NOT NULL,
  passengers       INTEGER        NOT NULL,
  contact_email    VARCHAR(120)   NOT NULL,
  total_price      NUMERIC(12,2)  NOT NULL,   -- always calculated on the server
  status           VARCHAR(10)    NOT NULL DEFAULT 'Pending',
  created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  CONSTRAINT bookings_passengers_check CHECK (passengers BETWEEN 1 AND 10),
  CONSTRAINT bookings_status_check     CHECK (status IN ('Pending', 'Confirmed', 'Cancelled')),
  CONSTRAINT bookings_total_check      CHECK (total_price > 0)
);

-- Helpful indexes for the search / filter screens
CREATE INDEX bookings_user_idx    ON bookings (user_id);
CREATE INDEX bookings_status_idx  ON bookings (status);
CREATE INDEX packages_active_idx  ON packages (is_active);

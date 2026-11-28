// src/routes/bookings.js
// The MAIN table - full CRUD, plus the totals and the search/filter.
//
// Security rules from the scope:
//   - A traveller only ever sees and changes their own bookings.
//   - The admin sees everything and can cancel anything.
//   - The total price is ALWAYS calculated here on the server.

const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');
const v = require('../validate');

const router = express.Router();

// Every route below needs a login.
router.use(requireAuth);

// ------------------------------------------------------------
// Small helpers
// ------------------------------------------------------------

// total = price_per_person x passengers   (never trust a number from the browser)
function calculateTotal(pricePerPerson, passengers) {
  const total = Number(pricePerPerson) * Number(passengers);
  return Math.round(total * 100) / 100;
}

// GET /api/bookings/stats  -> the counters on the dashboards
// Must be declared before "/:id" or Express would treat "stats" as an id.
router.get('/stats', async (req, res) => {
  try {
    const mine = req.user.role === 'admin' ? '' : 'WHERE user_id = $1';
    const params = req.user.role === 'admin' ? [] : [req.user.id];

    const rows = await query(
      `SELECT
         COUNT(*)::int                                              AS total_bookings,
         COUNT(*) FILTER (WHERE status = 'Pending')::int            AS pending,
         COUNT(*) FILTER (WHERE status = 'Confirmed')::int          AS confirmed,
         COUNT(*) FILTER (WHERE status = 'Cancelled')::int          AS cancelled,
         COUNT(*) FILTER (WHERE travel_date >= CURRENT_DATE
                            AND status <> 'Cancelled')::int          AS upcoming_trips,
         COALESCE(SUM(total_price) FILTER (WHERE status <> 'Cancelled'), 0)::numeric AS total_value
       FROM bookings ${mine}`,
      params
    );
    res.json({ stats: rows[0] });
  } catch (err) {
    console.error('GET /bookings/stats:', err.message);
    res.status(500).json({ message: 'Could not load the counters' });
  }
});

// GET /api/bookings?search=cape&status=Pending
router.get('/', async (req, res) => {
  const search = (req.query.search || '').trim();
  const status = (req.query.status || '').trim();

  const params = [];
  const where = [];

  // This single line is what keeps travellers out of each other's data.
  if (req.user.role !== 'admin') {
    params.push(req.user.id);
    where.push(`b.user_id = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    where.push(`(b.destination_name ILIKE $${params.length} OR b.contact_email ILIKE $${params.length})`);
  }

  if (status) {
    if (!['Pending', 'Confirmed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Pending, Confirmed or Cancelled' });
    }
    params.push(status);
    where.push(`b.status = $${params.length}`);
  }

  try {
    const rows = await query(
      `SELECT b.*, p.image_url, p.duration_days,
              u.full_name AS traveller_name
       FROM bookings b
       JOIN packages p ON p.id = b.package_id
       JOIN users u    ON u.id = b.user_id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY b.travel_date DESC, b.id DESC`,
      params
    );
    res.json({ bookings: rows });
  } catch (err) {
    console.error('GET /bookings:', err.message);
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

// GET /api/bookings/:id
router.get('/:id', async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid booking id' });

  try {
    const rows = await query(
      `SELECT b.*, p.image_url, p.duration_days, u.full_name AS traveller_name
       FROM bookings b
       JOIN packages p ON p.id = b.package_id
       JOIN users u    ON u.id = b.user_id
       WHERE b.id = $1`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Booking not found' });

    const booking = rows[0];
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ message: 'That booking does not belong to you' });
    }
    res.json({ booking });
  } catch (err) {
    console.error('GET /bookings/:id:', err.message);
    res.status(500).json({ message: 'Could not load that booking' });
  }
});

// ---------- POST /api/bookings ----------
router.post('/', async (req, res) => {
  const body = req.body || {};
  const errors = {};

  const packageId = v.parseId(body.package_id);
  if (!packageId) errors.package_id = 'Choose a package';

  if (v.checkTravelDate(body.travel_date)) errors.travel_date = v.checkTravelDate(body.travel_date);
  if (v.checkPassengers(body.passengers)) errors.passengers = v.checkPassengers(body.passengers);
  if (v.checkEmail(body.contact_email)) errors.contact_email = v.checkEmail(body.contact_email);

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
  }

  try {
    // "Destination must exist." We look it up - the browser's package details
    // are never trusted, only the id it sent.
    const pkgs = await query('SELECT * FROM packages WHERE id = $1', [packageId]);
    if (!pkgs.length) {
      return res.status(400).json({ message: 'That package no longer exists', errors: { package_id: 'That package no longer exists' } });
    }
    const pkg = pkgs[0];

    if (!pkg.is_active) {
      return res.status(400).json({ message: 'That package is no longer available', errors: { package_id: 'That package is not available for booking' } });
    }

    // "No double booking": one traveller cannot book the same package twice on
    // the same travel date while a booking for it is still alive.
    const clash = await query(
      `SELECT id FROM bookings
       WHERE user_id = $1 AND package_id = $2 AND travel_date = $3
         AND status <> 'Cancelled'`,
      [req.user.id, packageId, body.travel_date]
    );
    if (clash.length) {
      return res.status(400).json({
        message: 'You already have a booking for this package on that date',
        errors: { travel_date: 'You already booked this trip for that date' },
      });
    }

    const total = calculateTotal(pkg.price_per_person, body.passengers);

    const rows = await query(
      `INSERT INTO bookings
         (user_id, package_id, destination_name, travel_date, passengers, contact_email, total_price, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pending')
       RETURNING *`,
      [
        req.user.id,
        packageId,
        pkg.destination,
        body.travel_date,
        Number(body.passengers),
        body.contact_email.trim().toLowerCase(),
        total,
      ]
    );

    res.status(201).json({ message: 'Booking created', booking: rows[0] });
  } catch (err) {
    console.error('POST /bookings:', err.message);
    res.status(500).json({ message: 'Could not create the booking. Please try again.' });
  }
});

// ---------- PATCH /api/bookings/:id ----------
// The traveller changes the date or the number of passengers -> total is
// recalculated. Past trips cannot be edited. The admin may also change status.
router.patch('/:id', async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid booking id' });

  const body = req.body || {};
  const errors = {};

  if (body.travel_date !== undefined && v.checkTravelDate(body.travel_date)) errors.travel_date = v.checkTravelDate(body.travel_date);
  if (body.passengers !== undefined && v.checkPassengers(body.passengers)) errors.passengers = v.checkPassengers(body.passengers);
  if (body.contact_email !== undefined && v.checkEmail(body.contact_email)) errors.contact_email = v.checkEmail(body.contact_email);

  let newStatus;
  if (body.status !== undefined) {
    if (!['Pending', 'Confirmed', 'Cancelled'].includes(body.status)) {
      errors.status = 'Status must be Pending, Confirmed or Cancelled';
    } else if (req.user.role !== 'admin' && body.status !== 'Cancelled') {
      // Confirming a trip is the admin's job. A traveller may only CANCEL
      // their own booking - that is their "Cancel" button.
      return res.status(403).json({ message: 'Only the admin can confirm a booking. You can only cancel your own.' });
    } else {
      newStatus = body.status;
    }
  }

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
  }

  try {
    const found = await query(
      `SELECT b.*, p.price_per_person
       FROM bookings b JOIN packages p ON p.id = b.package_id
       WHERE b.id = $1`,
      [id]
    );
    if (!found.length) return res.status(404).json({ message: 'Booking not found' });

    const booking = found[0];
    if (req.user.role !== 'admin' && booking.user_id !== req.user.id) {
      return res.status(403).json({ message: 'That booking does not belong to you' });
    }

    // Past trips are read-only (the admin can still fix a status).
    const isPast = String(booking.travel_date).slice(0, 10) < v.todayIso();
    const changingTrip = body.travel_date !== undefined || body.passengers !== undefined || body.contact_email !== undefined;
    if (isPast && changingTrip) {
      return res.status(400).json({ message: 'Past trips cannot be edited' });
    }
    if (booking.status === 'Cancelled' && changingTrip && req.user.role !== 'admin') {
      return res.status(400).json({ message: 'This booking is cancelled and cannot be edited' });
    }

    const travelDate = body.travel_date !== undefined ? body.travel_date : booking.travel_date;
    const passengers = body.passengers !== undefined ? Number(body.passengers) : booking.passengers;
    const contactEmail = body.contact_email !== undefined ? body.contact_email.trim().toLowerCase() : booking.contact_email;
    const total = calculateTotal(booking.price_per_person, passengers);
    const status = newStatus || booking.status;

    // If the dates changed, run the double-booking check again.
    if (body.travel_date !== undefined && status !== 'Cancelled') {
      const clash = await query(
        `SELECT id FROM bookings
         WHERE user_id = $1 AND package_id = $2 AND travel_date = $3
           AND status <> 'Cancelled' AND id <> $4`,
        [booking.user_id, booking.package_id, travelDate, id]
      );
      if (clash.length) {
        return res.status(400).json({
          message: 'You already have another booking for this package on that date',
          errors: { travel_date: 'You already booked this trip for that date' },
        });
      }
    }

    const rows = await query(
      `UPDATE bookings SET
         travel_date   = $1,
         passengers    = $2,
         contact_email = $3,
         total_price   = $4,
         status        = $5
       WHERE id = $6
       RETURNING *`,
      [String(travelDate).slice(0, 10), passengers, contactEmail, total, status, id]
    );

    res.json({ message: 'Booking updated', booking: rows[0] });
  } catch (err) {
    console.error('PATCH /bookings/:id:', err.message);
    res.status(500).json({ message: 'Could not update the booking' });
  }
});

// ---------- DELETE /api/bookings/:id ----------
// Travellers cancel their own upcoming trip; the admin can remove any record.
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  // This route is admin-only on purpose: a traveller CANCELS (status Change),
  // the admin is the only one who can erase a record for good.
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid booking id' });

  try {
    const rows = await query('DELETE FROM bookings WHERE id = $1 RETURNING id', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Booking not found' });
    res.json({ message: 'Booking deleted' });
  } catch (err) {
    console.error('DELETE /bookings/:id:', err.message);
    res.status(500).json({ message: 'Could not delete the booking' });
  }
});

module.exports = router;

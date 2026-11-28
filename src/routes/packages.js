// src/routes/packages.js
// The SECOND table - simple CRUD.
// Reading is public (everybody can browse the catalog).
// Creating, editing and deleting is admin only.

const express = require('express');
const { query } = require('../db');
const { requireAuth, requireAdmin } = require('../auth');
const { handleImage, saveImage, deleteImage } = require('../upload');
const v = require('../validate');

const router = express.Router();

// ---------- GET /api/packages?search=dubai&include_inactive=1 ----------
router.get('/', async (req, res) => {
  const search = (req.query.search || '').trim();
  const includeInactive = req.query.include_inactive === '1';

  const params = [];
  const where = [];

  if (!includeInactive) where.push('is_active = TRUE');
  if (search) {
    params.push(`%${search}%`);
    where.push(`(destination ILIKE $${params.length} OR description ILIKE $${params.length})`);
  }

  try {
    const rows = await query(
      `SELECT * FROM packages
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY destination ASC`,
      params
    );
    res.json({ packages: rows });
  } catch (err) {
    console.error('GET /packages:', err.message);
    res.status(500).json({ message: 'Could not load packages' });
  }
});

// ---------- GET /api/packages/:id ----------
router.get('/:id', async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid package id' });

  try {
    const rows = await query('SELECT * FROM packages WHERE id = $1', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Package not found' });
    res.json({ package: rows[0] });
  } catch (err) {
    console.error('GET /packages/:id:', err.message);
    res.status(500).json({ message: 'Could not load that package' });
  }
});

// ---------- POST /api/packages   (admin) ----------
router.post('/', requireAuth, requireAdmin, handleImage, async (req, res) => {
  const body = req.body || {};
  const errors = {};

  if (v.checkDestination(body.destination)) errors.destination = v.checkDestination(body.destination);
  if (v.checkMoney(body.price_per_person, 'Price per person')) errors.price_per_person = v.checkMoney(body.price_per_person, 'Price per person');
  if (v.checkDurationDays(body.duration_days)) errors.duration_days = v.checkDurationDays(body.duration_days);
  if (v.checkDescription(body.description)) errors.description = v.checkDescription(body.description);

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
  }

  try {
    const imageUrl = await saveImage(req);
    const rows = await query(
      `INSERT INTO packages (destination, description, price_per_person, duration_days, image_url, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING *`,
      [
        body.destination.trim(),
        (body.description || '').trim(),
        Number(body.price_per_person),
        Number(body.duration_days),
        imageUrl,
      ]
    );
    res.status(201).json({ message: 'Package added', package: rows[0] });
  } catch (err) {
    console.error('POST /packages:', err.message);
    res.status(500).json({ message: 'Could not save the package. Please try again.' });
  }
});

// ---------- PATCH /api/packages/:id   (admin) ----------
// Any of the fields may be sent. We only update what is present.
router.patch('/:id', requireAuth, requireAdmin, handleImage, async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid package id' });

  const body = req.body || {};
  const errors = {};

  if (body.destination !== undefined && v.checkDestination(body.destination)) errors.destination = v.checkDestination(body.destination);
  if (body.price_per_person !== undefined && v.checkMoney(body.price_per_person, 'Price per person')) errors.price_per_person = v.checkMoney(body.price_per_person, 'Price per person');
  if (body.duration_days !== undefined && v.checkDurationDays(body.duration_days)) errors.duration_days = v.checkDurationDays(body.duration_days);
  if (body.description !== undefined && v.checkDescription(body.description)) errors.description = v.checkDescription(body.description);

  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Please fix the highlighted fields', errors });
  }

  try {
    const found = await query('SELECT * FROM packages WHERE id = $1', [id]);
    if (!found.length) return res.status(404).json({ message: 'Package not found' });
    const current = found[0];

    const newImage = await saveImage(req);

    let isActive = current.is_active;
    if (body.is_active !== undefined) {
      if (!['true', 'false', true, false].includes(body.is_active)) {
        return res.status(400).json({ message: 'is_active must be true or false' });
      }
      isActive = body.is_active === true || body.is_active === 'true';
    }

    const rows = await query(
      `UPDATE packages SET
         destination      = $1,
         description      = $2,
         price_per_person = $3,
         duration_days    = $4,
         image_url        = $5,
         is_active        = $6
       WHERE id = $7
       RETURNING *`,
      [
        body.destination !== undefined ? body.destination.trim() : current.destination,
        body.description !== undefined ? (body.description || '').trim() : current.description,
        body.price_per_person !== undefined ? Number(body.price_per_person) : current.price_per_person,
        body.duration_days !== undefined ? Number(body.duration_days) : current.duration_days,
        newImage || current.image_url,
        isActive,
        id,
      ]
    );

    if (newImage && current.image_url) await deleteImage(current.image_url);

    res.json({ message: 'Package updated', package: rows[0] });
  } catch (err) {
    console.error('PATCH /packages/:id:', err.message);
    res.status(500).json({ message: 'Could not update the package' });
  }
});

// ---------- DELETE /api/packages/:id   (admin) ----------
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = v.parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Invalid package id' });

  try {
    const used = await query(
      `SELECT COUNT(*)::int AS n FROM bookings WHERE package_id = $1 AND status <> 'Cancelled'`,
      [id]
    );
    if (used[0].n > 0) {
      return res.status(400).json({
        message: 'This package still has active bookings. Deactivate it instead of deleting it.',
      });
    }

    const rows = await query('DELETE FROM packages WHERE id = $1 RETURNING *', [id]);
    if (!rows.length) return res.status(404).json({ message: 'Package not found' });

    await deleteImage(rows[0].image_url);
    res.json({ message: 'Package deleted' });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(400).json({ message: 'This package has bookings and cannot be deleted. Deactivate it instead.' });
    }
    console.error('DELETE /packages/:id:', err.message);
    res.status(500).json({ message: 'Could not delete the package' });
  }
});

module.exports = router;

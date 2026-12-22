const router = require('express').Router();
const { all } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { BOOKING_OPEN, BOOKING_CLOSE } = require('../config');

function minutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

router.get('/occupancy', requireAuth, requireRole('admin'), async (req, res, next) => {
  const { month = new Date().toISOString().slice(0, 7) } = req.query;
  if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ error: 'Mois attendu au format AAAA-MM' });
  }
  const [year, number] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  try {
    const rows = await all(
      `SELECT r.id, r.name, b.date, b.status, b.heure_debut, b.heure_fin
       FROM rooms r LEFT JOIN bookings b ON b.room_id = r.id
         AND b.date BETWEEN ? AND ?
       WHERE r.is_active = 1`, [month + '-01', month + '-' + days]
    );
    const rooms = new Map();
    const daily = Array(days).fill(0);
    let booked = 0;
    let approved = 0;
    for (const row of rows) {
      if (!rooms.has(row.id)) rooms.set(row.id, { id: row.id, name: row.name, requests: 0 });
      if (!row.date) continue;
      rooms.get(row.id).requests++;
      daily[Number(row.date.slice(-2)) - 1]++;
      if (row.status === 'approved') {
        approved++;
        booked += minutes(row.heure_fin) - minutes(row.heure_debut);
      }
    }
    const available = rooms.size * days * (minutes(BOOKING_CLOSE) - minutes(BOOKING_OPEN));
    res.json({
      month, daily, approved, booked, available,
      occupancy: available > 0 ? 100 * booked / available : 0,
      rooms: [...rooms.values()].filter(r => r.requests)
        .sort((a, b) => b.requests - a.requests || a.id - b.id),
    });
  } catch (err) { next(err); }
});

module.exports = router;

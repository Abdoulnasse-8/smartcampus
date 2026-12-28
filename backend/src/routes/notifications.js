const router = require('express').Router();
const { all } = require('../db');
const { requireAuth } = require('../middleware/auth');

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await all(
      'SELECT n.id, n.booking_id, n.event, n.delivery_status, n.created_at, ' +
        'b.date, b.heure_debut, b.heure_fin, r.name AS room_name ' +
        'FROM booking_notifications n LEFT JOIN bookings b ON b.id = n.booking_id ' +
        'LEFT JOIN rooms r ON r.id = b.room_id WHERE n.user_id = ? ' +
        'ORDER BY n.created_at DESC, n.id DESC LIMIT 100',
      [req.user.id]
    );
    return res.json(rows);
  } catch (err) { return next(err); }
});

module.exports = router;

const express = require('express');
const { all } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// Salles sans réservation sur le créneau demandé (SC-11)
// Déclaré avant les routes à paramètre pour ne pas être capturé par /:id
router.get('/available', requireAuth, async (req, res, next) => {
  try {
    const { date, heure_debut, heure_fin, capacity, building } = req.query;

    if (!date || !heure_debut || !heure_fin) {
      return res.status(400).json({ error: 'date, heure_debut et heure_fin sont requis' });
    }
    if (!DATE_RE.test(date) || !TIME_RE.test(heure_debut) || !TIME_RE.test(heure_fin)) {
      return res.status(400).json({ error: 'Format invalide (AAAA-MM-JJ et HH:MM attendus)' });
    }
    if (heure_fin <= heure_debut) {
      return res.status(400).json({ error: 'heure_fin doit être postérieure à heure_debut' });
    }

    const minCapacity = capacity === undefined ? 0 : Number(capacity);
    if (!Number.isInteger(minCapacity) || minCapacity < 0) {
      return res.status(400).json({ error: 'capacity doit être un entier positif' });
    }

    const params = [minCapacity, date, heure_fin, heure_debut];
    let buildingClause = '';
    if (building) {
      buildingClause = ' AND r.building = ?';
      params.push(building);
    }

    const rooms = await all(
      `SELECT r.id, r.name, r.capacity, r.building
       FROM rooms r
       WHERE r.capacity >= ?
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.room_id = r.id AND b.date = ?
             AND b.heure_debut < ? AND b.heure_fin > ?
         )${buildingClause}
       ORDER BY r.name`,
      params
    );
    return res.status(200).json(rooms);
  } catch (err) {
    return next(err);
  }
});

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rooms = await all('SELECT id, name, capacity, building FROM rooms ORDER BY name');
    return res.status(200).json(rooms);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

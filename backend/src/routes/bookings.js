const express = require('express');
const crypto = require('node:crypto');
const config = require('../config');
const { notifyBooking } = require('../services/bookingMail');
const { partsAt } = require('../services/noShows');
const { all, get, run } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

function csvCell(value) {
  let text = String(value ?? '');
  // Empêcher le tableur d'interpréter une saisie comme une formule.
  if (/^\s*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

router.get('/export.csv', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const rows = await all(
      `SELECT b.id, u.email, r.name AS room, b.date, b.heure_debut, b.heure_fin, b.status, b.purpose
       FROM bookings b JOIN users u ON u.id = b.user_id JOIN rooms r ON r.id = b.room_id
       ORDER BY b.date, b.heure_debut, b.id`
    );
    const lines = ['ID;E-mail;Salle;Date;Début;Fin;Statut;Motif'];
    for (const b of rows) {
      lines.push([b.id, b.email, b.room, b.date, b.heure_debut, b.heure_fin, b.status, b.purpose]
        .map(csvCell).join(';'));
    }
    res.set('Cache-Control', 'no-store').attachment('reservations.csv')
      .type('text/csv').send('\uFEFF' + lines.join('\r\n') + '\r\n');
  } catch (err) { next(err); }
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const STATUSES = ['pending', 'approved', 'rejected', 'cancelled'];
const CHECK_IN_GRACE_MINUTES = 15;
// Une réservation « active » occupe le créneau (SC-24 : les annulées/refusées le libèrent)
const ACTIVE = "('pending', 'approved')";

const SELECT_BOOKING = `
  SELECT b.id, b.user_id, b.room_id, b.date, b.heure_debut, b.heure_fin, b.purpose, b.status, b.recurrence_id, b.checked_in_at,
         b.created_at, r.name AS room_name, r.capacity, r.building
  FROM bookings b JOIN rooms r ON r.id = b.room_id`;

class RuleError extends Error {
  constructor(status, message) {
    super(message);
    this.statusCode = status;
  }
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Format et cohérence d'un créneau (400)
function validateSlot({ date, heure_debut, heure_fin }) {
  if (!DATE_RE.test(date) || !TIME_RE.test(heure_debut) || !TIME_RE.test(heure_fin)) {
    throw new RuleError(400, 'Format invalide (AAAA-MM-JJ et HH:MM attendus)');
  }
  if (heure_fin <= heure_debut) {
    throw new RuleError(400, 'heure_fin doit être postérieure à heure_debut');
  }
  const parsed = new Date(date + 'T00:00:00.000Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new RuleError(400, 'Date invalide');
  }
}

// SC-27 : horaires d'ouverture et durée maximale (422)
function checkBusinessRules({ heure_debut, heure_fin }) {
  if (heure_debut < config.BOOKING_OPEN || heure_fin > config.BOOKING_CLOSE) {
    throw new RuleError(
      422,
      `Réservation possible uniquement entre ${config.BOOKING_OPEN} et ${config.BOOKING_CLOSE}`
    );
  }
  const minutes = toMinutes(heure_fin) - toMinutes(heure_debut);
  if (minutes > config.BOOKING_MAX_HOURS * 60) {
    throw new RuleError(422, `Durée maximale d'une réservation : ${config.BOOKING_MAX_HOURS} h`);
  }
}

// SC-27 : quota de réservations actives à venir (étudiants uniquement)
async function checkQuota(user, excludeId = null) {
  if (user.role !== 'student') return;
  const today = new Date().toISOString().slice(0, 10);
  const row = await get(
    `SELECT COUNT(*) AS c FROM bookings
     WHERE user_id = ? AND status IN ${ACTIVE} AND date >= ? AND id <> ?`,
    [user.id, today, excludeId ?? -1]
  );
  if (Number(row.c) >= config.BOOKING_MAX_ACTIVE) {
    throw new RuleError(
      422,
      `Limite atteinte : ${config.BOOKING_MAX_ACTIVE} réservations actives maximum`
    );
  }
}

async function checkConflict(roomId, { date, heure_debut, heure_fin }, excludeId = null) {
  const conflict = await get(
    `SELECT id FROM bookings
     WHERE room_id = ? AND date = ? AND status IN ${ACTIVE} AND id <> ?
       AND heure_debut < ? AND heure_fin > ?`,
    [roomId, date, excludeId ?? -1, heure_fin, heure_debut]
  );
  if (conflict) throw new RuleError(409, 'Créneau déjà réservé pour cette salle');
}

function sendError(err, res, next) {
  if (err instanceof RuleError) return res.status(err.statusCode).json({ error: err.message });
  return next(err);
}

function parseId(req) {
  const id = Number(req.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// SC-23 : historique paginé et filtrable (status, from, to). Total dans X-Total-Count.
// Admin : ?all=1 liste les réservations de tous les utilisateurs.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { status, from, to } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

    const where = [];
    const params = [];
    if (req.query.all === '1') {
      if (req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Accès refusé : droits insuffisants' });
      }
    } else {
      where.push('b.user_id = ?');
      params.push(req.user.id);
    }
    if (status) {
      if (!STATUSES.includes(status)) return res.status(400).json({ error: 'status invalide' });
      where.push('b.status = ?');
      params.push(status);
    }
    if (from) {
      if (!DATE_RE.test(from)) return res.status(400).json({ error: 'from invalide (AAAA-MM-JJ)' });
      where.push('b.date >= ?');
      params.push(from);
    }
    if (to) {
      if (!DATE_RE.test(to)) return res.status(400).json({ error: 'to invalide (AAAA-MM-JJ)' });
      where.push('b.date <= ?');
      params.push(to);
    }
    const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const total = await get(`SELECT COUNT(*) AS c FROM bookings b ${clause}`, params);
    const bookings = await all(
      `SELECT b.id, b.user_id, b.room_id, b.date, b.heure_debut, b.heure_fin, b.purpose, b.status, b.checked_in_at,
              b.created_at, r.name AS room_name, r.capacity, r.building, u.email AS user_email, u.role AS user_role
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN users u ON u.id = b.user_id
       ${clause}
       ORDER BY CASE WHEN ? = '1' AND b.status = 'pending' AND u.role = 'staff' THEN 0 ELSE 1 END,
                b.date DESC, b.heure_debut DESC, b.id DESC
       LIMIT ? OFFSET ?`,
      [...params, req.query.all === '1' ? '1' : '0', limit, (page - 1) * limit]
    );
    res.set('X-Total-Count', String(Number(total.c)));
    res.set('X-Page', String(page));
    return res.status(200).json(bookings);
  } catch (err) {
    return next(err);
  }
});

router.post('/recurring', requireAuth, async (req, res, next) => {
  if (!['staff', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Les réservations hebdomadaires sont réservées au personnel' });
  }
  const { room_id, date, heure_debut, heure_fin, purpose = '', occurrences } = req.body || {};
  if (!Number.isSafeInteger(Number(room_id)) || !Number.isInteger(occurrences) ||
      occurrences < 2 || occurrences > 12 || typeof purpose !== 'string') {
    return res.status(400).json({ error: 'room_id, motif et 2 à 12 occurrences hebdomadaires sont requis' });
  }
  try { validateSlot({ date, heure_debut, heure_fin }); }
  catch (err) { return sendError(err, res, next); }
  let room;
  try { room = await get('SELECT id, is_active, requires_approval FROM rooms WHERE id = ?', [Number(room_id)]); }
  catch (err) { return next(err); }
  if (!room || Number(room.is_active) === 0) return res.status(404).json({ error: 'Salle inexistante' });
  const seriesId = crypto.randomUUID();
  const slots = Array.from({ length: occurrences }, (_, index) => {
    const d = new Date(date + 'T00:00:00.000Z');
    if (Number.isNaN(d.getTime())) throw new RuleError(400, 'Date invalide');
    d.setUTCDate(d.getUTCDate() + index * 7);
    return { date: d.toISOString().slice(0, 10), heure_debut, heure_fin };
  });
  const inserted = [];
  try {
    for (const slot of slots) {
      validateSlot(slot);
      checkBusinessRules(slot);
      await checkConflict(room.id, slot);
    }
    for (const slot of slots) {
      const result = await run(
        'INSERT INTO bookings (user_id, room_id, date, heure_debut, heure_fin, purpose, status, recurrence_id) ' +
          'VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id',
        [req.user.id, room.id, slot.date, heure_debut, heure_fin, purpose.trim().slice(0, 200),
          Number(room.requires_approval) === 1 ? 'pending' : 'approved', seriesId]
      );
      inserted.push(result.lastInsertRowid);
    }
    const bookings = await Promise.all(inserted.map(id =>
      get(SELECT_BOOKING + ' WHERE b.id = ?', [id])));
    for (const id of inserted) {
      await notifyBooking(id, Number(room.requires_approval) === 1 ? 'pending' : 'confirmed');
    }
    return res.status(201).json({ recurrence_id: seriesId, bookings });
  } catch (err) {
    if (inserted.length) {
      try { await run('DELETE FROM bookings WHERE recurrence_id = ?', [seriesId]); }
      catch (rollbackError) { return next(rollbackError); }
    }
    return sendError(err, res, next);
  }
});

// SC-25 : planning (semaine / mois) — toutes les réservations actives de la période.
// Les détails (motif, e-mail) ne sont visibles que pour ses propres réservations.
router.get('/calendar', requireAuth, async (req, res, next) => {
  try {
    const { from, to, room_id: roomId } = req.query;
    if (!from || !to || !DATE_RE.test(from) || !DATE_RE.test(to)) {
      return res.status(400).json({ error: 'from et to (AAAA-MM-JJ) sont requis' });
    }
    if (to < from) return res.status(400).json({ error: 'to doit être postérieur à from' });

    const params = [from, to];
    let roomClause = '';
    if (roomId !== undefined) {
      const rid = Number(roomId);
      if (!Number.isInteger(rid) || rid <= 0) return res.status(400).json({ error: 'room_id invalide' });
      roomClause = ' AND b.room_id = ?';
      params.push(rid);
    }
    const rows = await all(
      `SELECT b.id, b.user_id, b.room_id, b.date, b.heure_debut, b.heure_fin, b.purpose, b.status,
              r.name AS room_name
       FROM bookings b JOIN rooms r ON r.id = b.room_id
       WHERE b.date >= ? AND b.date <= ? AND b.status IN ${ACTIVE}${roomClause}
       ORDER BY b.date, b.heure_debut`,
      params
    );
    const events = rows.map(({ user_id: owner, purpose, ...e }) => ({
      ...e,
      mine: owner === req.user.id,
      ...(owner === req.user.id ? { purpose } : {}),
    }));
    return res.status(200).json(events);
  } catch (err) {
    return next(err);
  }
});

// SC-34 : le propriétaire émet un QR à usage unique; un membre du personnel le valide.
router.post('/:id/check-in-code', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req);
    const booking = id ? await get('SELECT id, user_id, date, heure_debut, status, checked_in_at FROM bookings WHERE id = ?', [id]) : null;
    if (!booking) return res.status(404).json({ error: 'Réservation inexistante' });
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Seul le propriétaire peut afficher le QR de cette réservation' });
    }
    if (booking.status !== 'approved' || booking.checked_in_at) {
      return res.status(409).json({ error: 'Cette réservation ne peut pas être enregistrée à l’arrivée' });
    }
    const now = new Date();
    const today = partsAt(now);
    const [startHour, startMinute] = booking.heure_debut.split(':').map(Number);
    const start = startHour * 60 + startMinute;
    const current = Number(today.time.slice(0, 2)) * 60 + Number(today.time.slice(3, 5));
    if (booking.date !== today.date || current < start - CHECK_IN_GRACE_MINUTES || current > start + CHECK_IN_GRACE_MINUTES) {
      return res.status(409).json({ error: 'Le QR est disponible 15 minutes avant le début et jusqu’à 15 minutes après' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(now.getTime() + Math.max(1, start + CHECK_IN_GRACE_MINUTES - current) * 60_000).toISOString();
    const updated = await get(
      `UPDATE bookings SET check_in_token_hash = ?, check_in_token_expires_at = ?
       WHERE id = ? AND status = 'approved' AND checked_in_at IS NULL RETURNING id`,
      [tokenHash, expiresAt, id]
    );
    if (!updated) return res.status(409).json({ error: 'Cette réservation ne peut plus être enregistrée à l’arrivée' });
    const check_in_url = `${config.FRONTEND_URL.replace(/\/$/, '')}/check-in?token=${encodeURIComponent(token)}`;
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ check_in_url, expires_at: expiresAt });
  } catch (err) { return next(err); }
});

router.post('/check-in', requireAuth, requireRole('staff', 'admin'), async (req, res, next) => {
  try {
    const { token } = req.body || {};
    if (typeof token !== 'string' || token.length < 40 || token.length > 100) {
      return res.status(400).json({ error: 'QR invalide' });
    }
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = new Date();
    const checkedIn = await get(
      `UPDATE bookings SET checked_in_at = ?, check_in_token_hash = NULL, check_in_token_expires_at = NULL
       WHERE check_in_token_hash = ? AND check_in_token_expires_at > ?
         AND status = 'approved' AND checked_in_at IS NULL
       RETURNING id`,
      [now.toISOString(), tokenHash, now.toISOString()]
    );
    if (!checkedIn) return res.status(400).json({ error: 'QR déjà utilisé, expiré ou invalide' });
    res.set('Cache-Control', 'no-store');
    return res.status(200).json({ message: 'Arrivée enregistrée', booking_id: checkedIn.id });
  } catch (err) { return next(err); }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { room_id, date, heure_debut, heure_fin } = req.body;
    const purpose = typeof req.body.purpose === 'string' ? req.body.purpose.trim().slice(0, 200) : '';

    if (!room_id || !date || !heure_debut || !heure_fin) {
      return res.status(400).json({ error: 'room_id, date, heure_debut et heure_fin sont requis' });
    }
    validateSlot({ date, heure_debut, heure_fin });

    const room = await get('SELECT id, name, is_active, requires_approval FROM rooms WHERE id = ?', [room_id]);
    if (!room || Number(room.is_active) === 0) {
      return res.status(404).json({ error: 'Salle inexistante' });
    }

    checkBusinessRules({ heure_debut, heure_fin });
    await checkQuota(req.user);
    await checkConflict(room.id, { date, heure_debut, heure_fin });

    // SC-24 : salle sensible -> en attente de validation (sauf si c'est un admin)
    const status = Number(room.requires_approval) === 1 && req.user.role !== 'admin' ? 'pending' : 'approved';
    const result = await run(
      `INSERT INTO bookings (user_id, room_id, date, heure_debut, heure_fin, purpose, status)
       VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      [req.user.id, room.id, date, heure_debut, heure_fin, purpose, status]
    );
    const booking = await get(`${SELECT_BOOKING} WHERE b.id = ?`, [result.lastInsertRowid]);
    await notifyBooking(booking.id, status === 'pending' ? 'pending' : 'confirmed');
    return res.status(201).json(booking);
  } catch (err) {
    return sendError(err, res, next);
  }
});

// SC-22 : modification (date, horaires, motif) avec re-vérification des conflits
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req);
    const booking = id ? await get('SELECT * FROM bookings WHERE id = ?', [id]) : null;
    if (!booking) return res.status(404).json({ error: 'Réservation inexistante' });
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Vous ne pouvez modifier que vos propres réservations' });
    }
    if (!['pending', 'approved'].includes(booking.status)) {
      return res.status(409).json({ error: `Réservation ${booking.status} : modification impossible` });
    }

    const { date, heure_debut, heure_fin, purpose } = req.body;
    if ([date, heure_debut, heure_fin, purpose].every((v) => v === undefined)) {
      return res.status(400).json({ error: 'Aucun champ à modifier' });
    }
    const next_ = {
      date: date ?? booking.date,
      heure_debut: heure_debut ?? booking.heure_debut,
      heure_fin: heure_fin ?? booking.heure_fin,
      purpose: typeof purpose === 'string' ? purpose.trim().slice(0, 200) : booking.purpose,
    };
    validateSlot(next_);
    checkBusinessRules(next_);
    await checkConflict(booking.room_id, next_, id);

    // Salle sensible : une modification par un non-admin repasse en validation
    const room = await get('SELECT requires_approval FROM rooms WHERE id = ?', [booking.room_id]);
    const status =
      Number(room.requires_approval) === 1 && req.user.role !== 'admin' ? 'pending' : booking.status;

    await run(
      `UPDATE bookings SET date = ?, heure_debut = ?, heure_fin = ?, purpose = ?, status = ? WHERE id = ?`,
      [next_.date, next_.heure_debut, next_.heure_fin, next_.purpose, status, id]
    );
    return res.status(200).json(await get(`${SELECT_BOOKING} WHERE b.id = ?`, [id]));
  } catch (err) {
    return sendError(err, res, next);
  }
});

// SC-24 : validation ou refus par l'admin
router.patch('/:id/status', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = parseId(req);
    const booking = id ? await get('SELECT id, status FROM bookings WHERE id = ?', [id]) : null;
    if (!booking) return res.status(404).json({ error: 'Réservation inexistante' });

    const { status } = req.body;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: "status doit être 'approved' ou 'rejected'" });
    }
    if (!['pending', 'approved'].includes(booking.status)) {
      return res.status(409).json({ error: `Réservation ${booking.status} : statut non modifiable` });
    }
    await run('UPDATE bookings SET status = ? WHERE id = ?', [status, id]);
    if (booking.status !== status) await notifyBooking(id, status);
    return res.status(200).json(await get(`${SELECT_BOOKING} WHERE b.id = ?`, [id]));
  } catch (err) {
    return next(err);
  }
});

// SC-21 : annulation (propriétaire ou admin). La réservation est conservée avec le
// statut « cancelled » (historique, SC-23) et le créneau est libéré immédiatement.
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = parseId(req);
    const booking = id ? await get('SELECT id, user_id, status FROM bookings WHERE id = ?', [id]) : null;
    if (!booking) return res.status(404).json({ error: 'Réservation inexistante' });
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Vous ne pouvez annuler que vos propres réservations' });
    }
    if (booking.status === 'cancelled') {
      return res.status(409).json({ error: 'Réservation déjà annulée' });
    }
    await run("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [id]);
    await notifyBooking(id, 'cancelled');
    return res.status(200).json({ message: 'Réservation annulée', id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

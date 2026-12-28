const express = require('express');
const { all, get, run } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

// Propose le premier créneau libre proche, sans réserver automatiquement.
router.get('/next-available', requireAuth, async (req, res, next) => {
  try {
    const rooms = await all('SELECT id, name, capacity, building FROM rooms WHERE is_active = 1 ORDER BY name');
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    const startHour = Math.max(8, Math.min(16, now.getHours() + (now.getMinutes() ? 1 : 0)));
    for (let day = 0; day < 7; day += 1) {
      const date = new Date(`${today}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + day);
      const iso = date.toISOString().slice(0, 10);
      for (let hour = day === 0 ? startHour : 8; hour < 17; hour += 1) {
        const from = `${String(hour).padStart(2, '0')}:00`;
        const to = `${String(hour + 1).padStart(2, '0')}:00`;
        const free = await all(
          `SELECT r.id, r.name, r.capacity, r.building FROM rooms r
           WHERE r.is_active = 1 AND NOT EXISTS (
             SELECT 1 FROM bookings b WHERE b.room_id = r.id AND b.date = ?
             AND b.status IN ('pending', 'approved') AND b.heure_debut < ? AND b.heure_fin > ?
           ) ORDER BY r.capacity, r.name LIMIT 1`, [iso, to, from]
        );
        if (free.length) return res.json({ ...free[0], date: iso, heure_debut: from, heure_fin: to });
      }
    }
    return res.json(null);
  } catch (err) { return next(err); }
});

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
       WHERE r.capacity >= ? AND r.is_active = 1
         AND NOT EXISTS (
           SELECT 1 FROM bookings b
           WHERE b.room_id = r.id AND b.date = ?
             AND b.status IN ('pending', 'approved')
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

async function equipmentsOf(roomId) {
  return all(
    `SELECT e.id, e.name FROM equipments e
     JOIN room_equipments re ON re.equipment_id = e.id
     WHERE re.room_id = ? ORDER BY e.name`,
    [roomId]
  );
}

async function setEquipments(roomId, ids) {
  await run('DELETE FROM room_equipments WHERE room_id = ?', [roomId]);
  for (const eid of ids) {
    await run('INSERT INTO room_equipments (room_id, equipment_id) VALUES (?, ?)', [roomId, eid]);
  }
}

// Valide le corps d'une salle ; renvoie { error } ou { value }
async function parseRoom(body, partial) {
  const out = {};
  if (!partial || body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) return { error: 'name est requis' };
    out.name = body.name.trim();
  }
  if (!partial || body.capacity !== undefined) {
    const c = Number(body.capacity);
    if (!Number.isInteger(c) || c <= 0) return { error: 'capacity doit être un entier positif' };
    out.capacity = c;
  }
  if (body.building !== undefined) out.building = String(body.building).trim() || 'Principal';
  if (body.floor !== undefined && body.floor !== null) {
    const f = Number(body.floor);
    if (!Number.isInteger(f)) return { error: 'floor doit être un entier' };
    out.floor = f;
  }
  if (body.description !== undefined) out.description = String(body.description);
  if (body.is_active !== undefined) out.is_active = body.is_active ? 1 : 0;
  if (body.requires_approval !== undefined) out.requires_approval = body.requires_approval ? 1 : 0;
  if (body.equipment_ids !== undefined) {
    if (!Array.isArray(body.equipment_ids) || !body.equipment_ids.every(Number.isInteger)) {
      return { error: 'equipment_ids doit être un tableau d\'entiers' };
    }
    const found = body.equipment_ids.length
      ? await all(
          `SELECT id FROM equipments WHERE id IN (${body.equipment_ids.map(() => '?').join(',')})`,
          body.equipment_ids
        )
      : [];
    if (found.length !== new Set(body.equipment_ids).size) return { error: 'Équipement inexistant' };
    out.equipment_ids = [...new Set(body.equipment_ids)];
  }
  return { value: out };
}

// Liste : salles actives (l'admin voit aussi les désactivées avec ?all=1)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const includeInactive = req.query.all === '1' && req.user.role === 'admin';
    const rooms = await all(
      `SELECT id, name, capacity, building, floor, is_active FROM rooms
       ${includeInactive ? '' : 'WHERE is_active = 1'} ORDER BY name`
    );
    return res.status(200).json(rooms);
  } catch (err) {
    return next(err);
  }
});

// SC-12 : fiche détaillée (équipements + planning d'une date, aujourd'hui par défaut)
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const room = Number.isInteger(id)
      ? await get('SELECT id, name, capacity, building, floor, description, is_active, requires_approval FROM rooms WHERE id = ?', [id])
      : null;
    if (!room || (room.is_active === 0 && req.user.role !== 'admin')) {
      return res.status(404).json({ error: 'Salle inexistante' });
    }
    const date = req.query.date || new Date().toISOString().slice(0, 10);
    if (!DATE_RE.test(date)) {
      return res.status(400).json({ error: 'Format de date invalide (AAAA-MM-JJ)' });
    }
    const planning = await all(
      `SELECT id, heure_debut, heure_fin, status FROM bookings
       WHERE room_id = ? AND date = ? AND status IN ('pending', 'approved') ORDER BY heure_debut`,
      [id, date]
    );
    return res.status(200).json({ ...room, equipments: await equipmentsOf(id), date, planning });
  } catch (err) {
    return next(err);
  }
});

// SC-13 : administration (admin)
router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const { error, value } = await parseRoom(req.body, false);
    if (error) return res.status(400).json({ error });
    if (await get('SELECT id FROM rooms WHERE name = ?', [value.name])) {
      return res.status(409).json({ error: 'Une salle porte déjà ce nom' });
    }
    const r = await run(
      `INSERT INTO rooms (name, capacity, building, floor, description, requires_approval)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
      [
        value.name,
        value.capacity,
        value.building ?? 'Principal',
        value.floor ?? null,
        value.description ?? '',
        value.requires_approval ?? 0,
      ]
    );
    if (value.equipment_ids) await setEquipments(r.lastInsertRowid, value.equipment_ids);
    const room = await get('SELECT * FROM rooms WHERE id = ?', [r.lastInsertRowid]);
    return res.status(201).json({ ...room, equipments: await equipmentsOf(room.id) });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = Number.isInteger(id) ? await get('SELECT id FROM rooms WHERE id = ?', [id]) : null;
    if (!existing) return res.status(404).json({ error: 'Salle inexistante' });

    const { error, value } = await parseRoom(req.body, true);
    if (error) return res.status(400).json({ error });
    if (value.name) {
      const dup = await get('SELECT id FROM rooms WHERE name = ? AND id <> ?', [value.name, id]);
      if (dup) return res.status(409).json({ error: 'Une salle porte déjà ce nom' });
    }

    const { equipment_ids: equipmentIds, ...columns } = value;
    for (const [col, val] of Object.entries(columns)) {
      await run(`UPDATE rooms SET ${col} = ? WHERE id = ?`, [val, id]); // col vient de parseRoom (liste fermée)
    }
    if (equipmentIds) await setEquipments(id, equipmentIds);

    const room = await get('SELECT * FROM rooms WHERE id = ?', [id]);
    return res.status(200).json({ ...room, equipments: await equipmentsOf(id) });
  } catch (err) {
    return next(err);
  }
});

// Suppression refusée s'il reste des réservations : désactiver la salle à la place
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = Number.isInteger(id) ? await get('SELECT id FROM rooms WHERE id = ?', [id]) : null;
    if (!existing) return res.status(404).json({ error: 'Salle inexistante' });

    const used = await get('SELECT COUNT(*) AS c FROM bookings WHERE room_id = ?', [id]);
    if (Number(used.c) > 0) {
      return res.status(409).json({ error: 'Salle réservée : désactivez-la (is_active=false) plutôt que de la supprimer' });
    }
    await run('DELETE FROM rooms WHERE id = ?', [id]);
    return res.status(200).json({ message: 'Salle supprimée', id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

const express = require('express');
const { all, get, run } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    return res.status(200).json(await all('SELECT id, name FROM equipments ORDER BY name'));
  } catch (err) {
    return next(err);
  }
});

router.post('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) return res.status(400).json({ error: 'name est requis' });
    if (await get('SELECT id FROM equipments WHERE name = ?', [name])) {
      return res.status(409).json({ error: 'Équipement déjà existant' });
    }
    const r = await run('INSERT INTO equipments (name) VALUES (?) RETURNING id', [name]);
    return res.status(201).json({ id: r.lastInsertRowid, name });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!(await get('SELECT id FROM equipments WHERE id = ?', [id]))) {
      return res.status(404).json({ error: 'Équipement inexistant' });
    }
    await run('DELETE FROM equipments WHERE id = ?', [id]);
    return res.status(200).json({ message: 'Équipement supprimé', id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;

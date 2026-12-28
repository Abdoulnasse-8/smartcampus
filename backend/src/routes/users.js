const express = require('express');
const bcrypt = require('bcryptjs');
const { get, run, all } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateProfile } = require('../services/authService');

const router = express.Router();

const PUBLIC_FIELDS = 'id, email, name, role, is_active, created_at';

// SC-03 : consulter son profil
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [req.user.id]);
    if (!user) return res.status(404).json({ error: 'Utilisateur inexistant' });
    return res.status(200).json(user);
  } catch (err) {
    return next(err);
  }
});

// SC-03 : modifier nom, e-mail, mot de passe (jamais le rôle)
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (name === undefined && email === undefined && password === undefined) {
      return res.status(400).json({ error: 'Aucun champ à modifier' });
    }
    validateProfile({ name, email, password }, { requireAll: false });

    if (email !== undefined) {
      const normalized = email.trim().toLowerCase();
      const taken = await get('SELECT id FROM users WHERE email = ? AND id <> ?', [normalized, req.user.id]);
      if (taken) return res.status(409).json({ error: 'Cet e-mail est déjà utilisé' });
      await run('UPDATE users SET email = ? WHERE id = ?', [normalized, req.user.id]);
    }
    if (name !== undefined) {
      await run('UPDATE users SET name = ? WHERE id = ?', [name.trim(), req.user.id]);
    }
    if (password !== undefined) {
      await run('UPDATE users SET password = ? WHERE id = ?', [bcrypt.hashSync(password, 10), req.user.id]);
    }

    const user = await get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [req.user.id]);
    return res.status(200).json(user);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    return next(err);
  }
});

router.get('/', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    res.json(await all(`SELECT ${PUBLIC_FIELDS} FROM users ORDER BY email`));
  } catch (err) { next(err); }
});

router.patch('/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  const id = Number(req.params.id);
  const { role, is_active } = req.body || {};
  if (!Number.isSafeInteger(id) || id < 1 || (role === undefined && is_active === undefined)
      || (role !== undefined && !['student', 'staff', 'admin'].includes(role))
      || (is_active !== undefined && ![0, 1].includes(is_active))) {
    return res.status(400).json({ error: 'Identifiant, rôle ou état invalide' });
  }
  if (id === req.user.id) {
    return res.status(403).json({ error: 'Impossible de modifier vos propres droits' });
  }
  try {
    await run('UPDATE users SET role = COALESCE(?, role), is_active = COALESCE(?, is_active) WHERE id = ?',
      [role ?? null, is_active ?? null, id]);
    const user = await get(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`, [id]);
    if (!user) return res.status(404).json({ error: 'Utilisateur inexistant' });
    res.json(user);
  } catch (err) { next(err); }
});

module.exports = router;

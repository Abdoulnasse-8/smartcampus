const jwt = require('jsonwebtoken');
const config = require('../config');

const { get } = require('../db');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Token manquant' });
  }

  try {
    req.user = jwt.verify(token, config.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Token invalide ou expiré' });
  }
  try {
    const account = await get('SELECT role, is_active FROM users WHERE id = ?', [req.user.id]);
    if (!account || !account.is_active || account.role !== req.user.role) {
      return res.status(401).json({ error: 'Session expirée' });
    }
    return next();
  } catch (err) { return next(err); }
}

// RBAC (SC-04) : à placer après requireAuth. Ex. : requireRole('admin')
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Accès refusé : droits insuffisants' });
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };

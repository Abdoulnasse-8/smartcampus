const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const config = require('../config');
const { get, run } = require('../db');
const { sendEmail } = require('./emailService');
const { validateProfile } = require('./authService');

const TOKEN_TTL_MS = 60 * 60 * 1000;

async function requestReset(email) {
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;
  const user = await get('SELECT id, email FROM users WHERE email = ?', [email.trim().toLowerCase()]);
  if (!user) return;
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
  await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);
  await run('INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    [tokenHash, user.id, expiresAt]);
  try {
    const sent = await sendEmail({
      to: user.email,
      subject: 'SmartCampus · Réinitialisation du mot de passe',
      text: 'Pour choisir un nouveau mot de passe, ouvrez ce lien avant son expiration:\n' +
        config.FRONTEND_URL + '/reset-password?token=' + encodeURIComponent(token) +
        '\n\nSi vous n’avez pas demandé cette modification, ignorez ce message.',
    });
    if (!sent) await run('DELETE FROM password_reset_tokens WHERE token_hash = ?', [tokenHash]);
  } catch (err) {
    await run('DELETE FROM password_reset_tokens WHERE token_hash = ?', [tokenHash]);
    console.warn('E-mail de réinitialisation non envoyé');
  }
}

async function resetPassword(token, password) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 200) {
    const err = new Error('Lien invalide ou expiré');
    err.statusCode = 400;
    throw err;
  }
  validateProfile({ password }, { requireAll: false });
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const now = new Date().toISOString();
  const consumed = await get(
    'DELETE FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ? RETURNING user_id',
    [tokenHash, now]
  );
  if (!consumed) {
    const err = new Error('Lien invalide ou expiré');
    err.statusCode = 400;
    throw err;
  }
  await run('UPDATE users SET password = ? WHERE id = ?', [bcrypt.hashSync(password, 12), consumed.user_id]);
  return true;
}

module.exports = { requestReset, resetPassword, TOKEN_TTL_MS };

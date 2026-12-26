const express = require('express');
const authService = require('../services/authService');
const { authRateLimit } = require('../middleware/security');

const router = express.Router();

router.post('/login', authRateLimit, async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(email, password);
    return res.status(200).json(result);
  } catch (err) {
    // 401 métier : réponse directe ; erreur technique : gestionnaire central + log
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next(err);
  }
});

router.post('/register', authRateLimit, async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const user = await authService.register({ name, email, password });
    return res.status(201).json(user);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next(err);
  }
});

router.post('/forgot-password', authRateLimit, async (req, res, next) => {
  try {
    await require('../services/passwordReset').requestReset(req.body?.email);
    return res.status(202).json({
      message: 'Si un compte correspond à cette adresse, un lien de réinitialisation sera envoyé.',
    });
  } catch (err) { return next(err); }
});

router.post('/reset-password', authRateLimit, async (req, res, next) => {
  try {
    await require('../services/passwordReset').resetPassword(req.body?.token, req.body?.password);
    return res.status(200).json({ message: 'Mot de passe réinitialisé. Vous pouvez vous connecter.' });
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    return next(err);
  }
});

module.exports = router;

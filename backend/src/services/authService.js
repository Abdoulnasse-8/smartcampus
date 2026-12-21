const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { get } = require('../db');

class InvalidCredentialsError extends Error {
  constructor() {
    super('Email ou mot de passe invalide');
    this.name = 'InvalidCredentialsError';
    this.statusCode = 401;
  }
}

async function login(email, password) {
  if (!email || !password) {
    throw new InvalidCredentialsError();
  }

  const user = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) {
    throw new InvalidCredentialsError();
  }

  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) {
    throw new InvalidCredentialsError();
  }
  if (Number(user.is_active) === 0) {
    const err = new Error('Compte désactivé');
    err.statusCode = 403;
    throw err;
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );

  return {
    token,
    user: { id: user.id, email: user.email, role: user.role, name: user.name },
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class ValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

function validateProfile({ name, email, password }, { requireAll }) {
  if (requireAll && (!name || !email || !password)) {
    throw new ValidationError('name, email et password sont requis');
  }
  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2)) {
    throw new ValidationError('Le nom doit contenir au moins 2 caractères');
  }
  if (email !== undefined && (typeof email !== 'string' || !EMAIL_RE.test(email))) {
    throw new ValidationError('E-mail invalide');
  }
  if (password !== undefined && (typeof password !== 'string' || password.length < 8)) {
    throw new ValidationError('Le mot de passe doit contenir au moins 8 caractères');
  }
}

// SC-02 : le rôle est toujours « student » à l'inscription (jamais fourni par le client)
async function register({ name, email, password }) {
  validateProfile({ name, email, password }, { requireAll: true });
  const normalized = email.trim().toLowerCase();
  if (await get('SELECT id FROM users WHERE email = ?', [normalized])) {
    throw new ValidationError('Cet e-mail est déjà utilisé', 409);
  }
  const { run } = require('../db');
  const result = await run(
    'INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?) RETURNING id',
    [normalized, bcrypt.hashSync(password, 10), 'student', name.trim()]
  );
  return { id: result.lastInsertRowid, email: normalized, name: name.trim(), role: 'student' };
}

module.exports = { login, register, validateProfile, ValidationError, InvalidCredentialsError };

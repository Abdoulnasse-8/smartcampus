process.env.DB_PATH = ':memory:';
process.env.DB_DRIVER = 'sqlite';
process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';

const express = require('express');
const request = require('supertest');
const { init, close, get } = require('../src/db');
const app = require('../src/app');
const config = require('../src/config');
const { requestReset } = require('../src/services/passwordReset');
const { rateLimit, clearRateLimits } = require('../src/middleware/security');

let admin;
let student;
const auth = token => ({ Authorization: 'Bearer ' + token });

async function login(email, password = 'password123') {
  return (await request(app).post('/api/auth/login').send({ email, password })).body.token;
}

beforeAll(async () => {
  await init();
  admin = await login('admin@smartcampus.com');
  student = await login('etudiant@smartcampus.com');
});

afterAll(async () => { await close(); });

describe('SC-39 · en-têtes et CORS', () => {
  test('les réponses incluent les en-têtes de sécurité sans exposer Express', async () => {
    const res = await request(app).get('/api/health')
      .set('Origin', 'http://localhost:3000').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  test('une origine étrangère ne reçoit pas l’autorisation CORS', async () => {
    const res = await request(app).get('/api/health')
      .set('Origin', 'https://example.invalid').expect(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('la limite renvoie 429 et Retry-After après le quota', async () => {
    clearRateLimits();
    const testApp = express();
    testApp.use(rateLimit({ limit: 2, windowMs: 60000, message: 'Limite de test' }));
    testApp.get('/', (req, res) => res.sendStatus(204));
    await request(testApp).get('/').expect(204);
    await request(testApp).get('/').expect(204);
    const blocked = await request(testApp).get('/').expect(429);
    expect(blocked.headers['retry-after']).toBeDefined();
  });
});

describe('SC-06 · réinitialisation à usage unique', () => {
  test('l’e-mail masque l’existence du compte et le lien ne fonctionne qu’une fois', async () => {
    const original = { key: config.RESEND_API_KEY, from: config.MAIL_FROM, url: config.FRONTEND_URL };
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
    try {
      Object.assign(config, {
        RESEND_API_KEY: 'test-key', MAIL_FROM: 'Campus <test@example.org>',
        FRONTEND_URL: 'http://localhost:3000',
      });
      const known = await request(app).post('/api/auth/forgot-password')
        .send({ email: 'etudiant@smartcampus.com' }).expect(202);
      const sentBody = JSON.parse(fetch.mock.calls[0][1].body);
      const token = new URL(sentBody.text.match(/http[^\s]+/)[0]).searchParams.get('token');
      expect(sentBody.to).toEqual(['etudiant@smartcampus.com']);
      expect(sentBody.text).toContain('reset-password?token=');
      const row = await get('SELECT token_hash, expires_at FROM password_reset_tokens');
      expect(row.token_hash).not.toBe(token);
      expect(new Date(row.expires_at).getTime()).toBeGreaterThan(Date.now());

      const unknown = await request(app).post('/api/auth/forgot-password')
        .send({ email: 'absent@campus.com' }).expect(202);
      expect(unknown.body).toEqual(known.body);
      expect(fetch).toHaveBeenCalledTimes(1);

      const resetResult = await request(app).post('/api/auth/reset-password')
        .send({ token, password: 'new-password-2026' });
      expect(resetResult.status).toBe(200);
      expect(await login('etudiant@smartcampus.com', 'new-password-2026')).toBeTruthy();
      expect(await login('etudiant@smartcampus.com')).toBeUndefined();
      await request(app).post('/api/auth/reset-password')
        .send({ token, password: 'other-password-2026' }).expect(400);
    } finally {
      Object.assign(config, {
        RESEND_API_KEY: original.key, MAIL_FROM: original.from, FRONTEND_URL: original.url,
      });
      fetch.mockRestore();
    }
  });
});

describe('SC-30 · centre de notifications privé', () => {
  test('les événements sont persistés avec leur état d’envoi et isolés par propriétaire', async () => {
    const creation = await request(app).post('/api/bookings').set(auth(student)).send({
      room_id: 2, date: '2038-04-05', heure_debut: '10:00', heure_fin: '11:00',
      purpose: 'Centre de notifications',
    }).expect(201);
    const own = await request(app).get('/api/notifications').set(auth(student)).expect(200);
    expect(own.body[0]).toMatchObject({
      booking_id: creation.body.id, event: 'confirmed', delivery_status: 'disabled',
      room_name: 'B101',
    });
    const other = await request(app).get('/api/notifications').set(auth(admin)).expect(200);
    expect(other.body.some(item => item.booking_id === creation.body.id)).toBe(false);
  });
});

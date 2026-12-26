process.env.DB_PATH = ':memory:';
process.env.DB_DRIVER = 'sqlite';
process.env.JWT_SECRET = 'check-in-test-secret';
process.env.NODE_ENV = 'test';

const crypto = require('node:crypto');
const request = require('supertest');
const { init, close, get, run } = require('../src/db');
const { expireNoShows } = require('../src/services/noShows');
const app = require('../src/app');

let admin;
let student;
const auth = token => ({ Authorization: 'Bearer ' + token });

async function login(email) {
  return (await request(app).post('/api/auth/login').send({ email, password: 'password123' })).body.token;
}

async function createBooking({ date = '2049-01-01', heure_debut = '10:00', status = 'approved' } = {}) {
  const row = await run(
    `INSERT INTO bookings (user_id, room_id, date, heure_debut, heure_fin, status)
     VALUES (2, 1, ?, ?, '11:00', ?) RETURNING id`,
    [date, heure_debut, status]
  );
  return row.lastInsertRowid;
}

beforeAll(async () => {
  await init();
  admin = await login('admin@smartcampus.com');
  student = await login('etudiant@smartcampus.com');
});
afterAll(async () => { await close(); });

test('SC-34 : le QR est à usage unique et seul le personnel peut le valider', async () => {
  const id = await createBooking();
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await run(
    'UPDATE bookings SET check_in_token_hash = ?, check_in_token_expires_at = ? WHERE id = ?',
    [tokenHash, new Date(Date.now() + 60_000).toISOString(), id]
  );

  await request(app).post('/api/bookings/check-in').set(auth(student)).send({ token }).expect(403);
  await request(app).post('/api/bookings/check-in').set(auth(admin)).send({ token }).expect(200);
  await request(app).post('/api/bookings/check-in').set(auth(admin)).send({ token }).expect(400);

  const booking = await get('SELECT checked_in_at, check_in_token_hash FROM bookings WHERE id = ?', [id]);
  expect(booking.checked_in_at).toBeTruthy();
  expect(booking.check_in_token_hash).toBeNull();
});

test('SC-34 : les réservations non pointées sont libérées après 15 minutes', async () => {
  const id = await createBooking({ date: '2040-01-01', heure_debut: '09:00' });
  const count = await expireNoShows(new Date('2041-01-01T12:00:00.000Z'));
  expect(count).toBe(1);
  expect((await get('SELECT status FROM bookings WHERE id = ?', [id])).status).toBe('cancelled');
});

test('SC-34 : un QR ne peut pas être demandé pour une réservation hors fenêtre', async () => {
  const id = await createBooking({ date: '2049-01-01' });
  await request(app).post(`/api/bookings/${id}/check-in-code`).set(auth(student)).expect(409);
});

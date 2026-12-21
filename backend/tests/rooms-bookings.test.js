process.env.DB_PATH = ':memory:';
process.env.DB_DRIVER = 'sqlite';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const { init, close } = require('../src/db');
const app = require('../src/app');

let admin;
let student;

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return res.body.token;
}
const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  await init();
  admin = await login('admin@smartcampus.com');
  student = await login('etudiant@smartcampus.com');
});
afterAll(async () => {
  await close();
});

describe('GET /api/rooms/available', () => {
  const q = '/api/rooms/available?date=2030-01-10&heure_debut=10:00&heure_fin=12:00';

  test('401 sans token', async () => {
    expect((await request(app).get(q)).status).toBe(401);
  });

  test('400 si paramètres manquants', async () => {
    const res = await request(app).get('/api/rooms/available').set(auth(student));
    expect(res.status).toBe(400);
  });

  test('400 si fin avant début', async () => {
    const res = await request(app)
      .get('/api/rooms/available?date=2030-01-10&heure_debut=12:00&heure_fin=10:00')
      .set(auth(student));
    expect(res.status).toBe(400);
  });

  test('filtre par capacité minimale', async () => {
    const res = await request(app).get(`${q}&capacity=100`).set(auth(student));
    expect(res.status).toBe(200);
    expect(res.body.map((r) => r.name)).toEqual(['Amphi A']);
  });

  test('filtre par bâtiment', async () => {
    const res = await request(app).get(`${q}&building=Bâtiment B`).set(auth(student));
    expect(res.body.map((r) => r.name)).toEqual(['B101', 'B102']);
  });

  test('exclut une salle réservée sur le créneau, puis la libère après annulation', async () => {
    const rooms = (await request(app).get('/api/rooms').set(auth(student))).body;
    const b101 = rooms.find((r) => r.name === 'B101');

    const created = await request(app)
      .post('/api/bookings')
      .set(auth(student))
      .send({ room_id: b101.id, date: '2030-01-10', heure_debut: '11:00', heure_fin: '13:00' });
    expect(created.status).toBe(201);

    let res = await request(app).get(q).set(auth(student));
    expect(res.body.map((r) => r.name)).not.toContain('B101');

    // créneau adjacent : toujours disponible
    res = await request(app)
      .get('/api/rooms/available?date=2030-01-10&heure_debut=13:00&heure_fin=14:00')
      .set(auth(student));
    expect(res.body.map((r) => r.name)).toContain('B101');

    const del = await request(app).delete(`/api/bookings/${created.body.id}`).set(auth(student));
    expect(del.status).toBe(200);

    res = await request(app).get(q).set(auth(student));
    expect(res.body.map((r) => r.name)).toContain('B101');
  });
});

describe('DELETE /api/bookings/:id', () => {
  async function book(token, roomName, date) {
    const rooms = (await request(app).get('/api/rooms').set(auth(token))).body;
    const room = rooms.find((r) => r.name === roomName);
    const res = await request(app)
      .post('/api/bookings')
      .set(auth(token))
      .send({ room_id: room.id, date, heure_debut: '08:00', heure_fin: '09:00' });
    return res.body.id;
  }

  test('401 sans token', async () => {
    expect((await request(app).delete('/api/bookings/1')).status).toBe(401);
  });

  test('404 si inexistante', async () => {
    const res = await request(app).delete('/api/bookings/99999').set(auth(student));
    expect(res.status).toBe(404);
  });

  test("403 si ce n'est pas la réservation de l'utilisateur", async () => {
    const id = await book(admin, 'B102', '2030-02-01');
    const res = await request(app).delete(`/api/bookings/${id}`).set(auth(student));
    expect(res.status).toBe(403);
  });

  test('200 pour le propriétaire', async () => {
    const id = await book(student, 'B102', '2030-02-02');
    const res = await request(app).delete(`/api/bookings/${id}`).set(auth(student));
    expect(res.status).toBe(200);
  });

  test("200 pour l'admin sur la réservation d'un autre", async () => {
    const id = await book(student, 'B102', '2030-02-03');
    const res = await request(app).delete(`/api/bookings/${id}`).set(auth(admin));
    expect(res.status).toBe(200);
  });
});

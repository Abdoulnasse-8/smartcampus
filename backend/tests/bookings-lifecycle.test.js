process.env.DB_PATH = ':memory:';
process.env.DB_DRIVER = 'sqlite';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const { init, close, run } = require('../src/db');
const app = require('../src/app');

let admin;
let student;
let other;
let fresh1;
let fresh2;
const auth = (t) => ({ Authorization: `Bearer ${t}` });

async function login(email, password = 'password123') {
  return (await request(app).post('/api/auth/login').send({ email, password })).body.token;
}
const book = (token, body) => request(app).post('/api/bookings').set(auth(token)).send(body);
const slot = (room_id, date, d = '09:00', f = '10:00', extra = {}) => ({
  room_id, date, heure_debut: d, heure_fin: f, ...extra,
});

beforeAll(async () => {
  await init();
  await request(app)
    .post('/api/auth/register')
    .send({ name: 'Autre Etudiant', email: 'autre@campus.com', password: 'motdepasse1' });
  for (const n of [1, 2]) {
    await request(app)
      .post('/api/auth/register')
      .send({ name: `Frais ${n}`, email: `frais${n}@campus.com`, password: 'motdepasse1' });
  }
  admin = await login('admin@smartcampus.com');
  fresh1 = await login('frais1@campus.com', 'motdepasse1');
  fresh2 = await login('frais2@campus.com', 'motdepasse1');
  student = await login('etudiant@smartcampus.com');
  other = await login('autre@campus.com', 'motdepasse1');
});
afterAll(async () => {
  await close();
});

test('SC-30 : notifications au propriétaire, sans envoi externe', async () => {
  const email = 'notifications@campus.com';
  await request(app).post('/api/auth/register').send({ name: 'Notifications', email, password: 'password123' }).expect(201);
  const owner = await login(email);
  const config = require('../src/config');
  const original = { RESEND_API_KEY: config.RESEND_API_KEY, MAIL_FROM: config.MAIL_FROM };
  const send = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
  const warning = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    Object.assign(config, { RESEND_API_KEY: 'fake', MAIL_FROM: 'test@example.org' });
    const { body: first } = await book(owner, slot(2, '2038-01-05')).expect(201);
    await request(app).delete('/api/bookings/' + first.id).set(auth(admin)).expect(200);
    const { body: room } = await request(app).post('/api/rooms').set(auth(admin))
      .send({ name: 'Salle mail', capacity: 10, requires_approval: true }).expect(201);
    const { body: second } = await book(owner, slot(room.id, '2038-01-06')).expect(201);
    for (const status of ['approved', 'rejected']) {
      await request(app).patch('/api/bookings/' + second.id + '/status').set(auth(admin)).send({ status }).expect(200);
    }
    const messages = send.mock.calls.map(([, options]) => JSON.parse(options.body));
    expect(messages.every(m => m.to[0] === email)).toBe(true);
    expect(messages.map(m => m.subject)).toEqual([/confirmée/, /annulée/, /attente/, /validée/, /refusée/]
      .map(pattern => expect.stringMatching(pattern)));
    send.mockResolvedValueOnce({ ok: false });
    const { body: third } = await book(owner, slot(2, '2038-01-07')).expect(201);
    expect(warning).toHaveBeenCalledTimes(1);
    await request(app).delete('/api/bookings/' + third.id).set(auth(admin)).expect(200);
  } finally {
    Object.assign(config, original);
    send.mockRestore();
    warning.mockRestore();
  }
});

test('SC-31 : accès, mois bissextile, demandes et durée validée', async () => {
  const path = '/api/stats/occupancy?month=2036-02';
  await request(app).get(path).set(auth(student)).expect(403);
  await request(app).get('/api/stats/occupancy?month=2036-13').set(auth(admin)).expect(400);
  const { body } = await book(admin, slot(2, '2036-02-29')).expect(201);
  await run("UPDATE bookings SET status = 'approved' WHERE id = ?", [body.id]);
  await book(admin, slot(2, '2036-02-28')).expect(201);
  await run("UPDATE bookings SET status = 'cancelled' WHERE date = ?", ['2036-02-28']);
  const { body: stats } = await request(app).get(path).set(auth(admin)).expect(200);
  expect(stats.daily).toHaveLength(29);
  expect(stats.daily.slice(-2)).toEqual([1, 1]);
  expect(stats.rooms[0]).toMatchObject({ id: 2, requests: 2 });
  expect(stats.booked).toBe(60);
  expect(stats.occupancy).toBeCloseTo(6000 / stats.available);
});

test('SC-26 : une série hebdomadaire réservée au personnel est créée intégralement', async () => {
  const email = 'personnel-serie@campus.com';
  await request(app).post('/api/auth/register')
    .send({ name: 'Personnel Série', email, password: 'password123' }).expect(201);
  const accounts = await request(app).get('/api/users').set(auth(admin)).expect(200);
  const user = accounts.body.find(u => u.email === email);
  await request(app).patch('/api/users/' + user.id).set(auth(admin)).send({ role: 'staff' }).expect(200);
  const staff = await login(email);

  await request(app).post('/api/bookings/recurring').set(auth(student))
    .send({ room_id: 2, date: '2040-05-07', heure_debut: '10:00',
      heure_fin: '11:00', occurrences: 3 }).expect(403);
  const created = await request(app).post('/api/bookings/recurring').set(auth(staff))
    .send({ room_id: 2, date: '2040-05-07', heure_debut: '10:00',
      heure_fin: '11:00', purpose: 'Cours récurrent', occurrences: 3 }).expect(201);
  expect(created.body.bookings.map(b => b.date)).toEqual([
    '2040-05-07', '2040-05-14', '2040-05-21',
  ]);
  expect(new Set(created.body.bookings.map(b => b.recurrence_id))).toEqual(new Set([created.body.recurrence_id]));
});

test('SC-26 : un conflit annule toute la série sans réserver ses autres semaines', async () => {
  await book(admin, slot(2, '2041-06-10')).expect(201);
  const existing = await request(app).get('/api/bookings?all=1&from=2041-06-10&to=2041-06-10').set(auth(admin));
  const email = 'personnel-conflit@campus.com';
  await request(app).post('/api/auth/register')
    .send({ name: 'Personnel Conflit', email, password: 'password123' }).expect(201);
  const accounts = await request(app).get('/api/users').set(auth(admin)).expect(200);
  const user = accounts.body.find(u => u.email === email);
  await request(app).patch('/api/users/' + user.id).set(auth(admin)).send({ role: 'staff' }).expect(200);
  const staff = await login(email);
  await request(app).post('/api/bookings/recurring').set(auth(staff))
    .send({ room_id: 2, date: '2041-06-03', heure_debut: '09:30',
      heure_fin: '10:30', occurrences: 2 }).expect(409);
  const rows = await request(app).get('/api/bookings?from=2041-06-03&to=2041-06-10')
    .set(auth(staff)).expect(200);
  expect(rows.body).toHaveLength(0);
});

test('SC-33 : export CSV réservé aux administrateurs', async () => {
  const path = '/api/bookings/export.csv';
  await request(app).get(path).expect(401);
  await request(app).get(path).set(auth(student)).expect(403);
  await book(admin, slot(2, '2035-04-03', '09:00', '10:00', { purpose: '=1;"équipe"' })).expect(201);
  const res = await request(app).get(path).set(auth(admin)).expect(200).expect('Content-Type', /text\/csv/);
  expect(res.text).toContain(`"'=1;""équipe"""`);
  expect(res.headers['content-disposition']).toContain('reservations.csv');
});

describe('Règles métier (SC-27)', () => {
  test('refuse hors horaires d\'ouverture (422)', async () => {
    expect((await book(student, slot(2, '2032-01-05', '06:00', '07:00'))).status).toBe(422);
    expect((await book(student, slot(2, '2032-01-05', '19:00', '21:00'))).status).toBe(422);
  });

  test('refuse au-delà de la durée maximale (422)', async () => {
    const res = await book(student, slot(2, '2032-01-05', '08:00', '13:00'));
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/Durée maximale/);
  });

  test('accepte exactement la durée maximale et les bornes d\'ouverture', async () => {
    expect((await book(student, slot(3, '2032-01-06', '08:00', '12:00'))).status).toBe(201);
    expect((await book(student, slot(3, '2032-01-06', '16:00', '20:00'))).status).toBe(201);
  });

  test('quota : 5 réservations actives maximum pour un étudiant (admin exempté)', async () => {
    // other : 5 réservations puis la 6e refusée
    for (let i = 1; i <= 5; i++) {
      expect((await book(other, slot(1, `2032-02-0${i}`))).status).toBe(201);
    }
    const sixth = await book(other, slot(1, '2032-02-09'));
    expect(sixth.status).toBe(422);
    expect(sixth.body.error).toMatch(/Limite atteinte/);

    // annuler libère une place dans le quota
    const list = await request(app).get('/api/bookings').set(auth(other));
    await request(app).delete(`/api/bookings/${list.body[0].id}`).set(auth(other));
    expect((await book(other, slot(1, '2032-02-09'))).status).toBe(201);

    // l'admin n'a pas de quota
    for (let i = 1; i <= 6; i++) {
      expect((await book(admin, slot(4, `2032-03-0${i}`))).status).toBe(201);
    }
  });
});

describe('Modification (SC-22)', () => {
  let id;
  beforeAll(async () => {
    id = (await book(student, slot(2, '2033-01-10', '09:00', '10:00', { purpose: 'TP réseau' }))).body.id;
  });

  test('401 sans token, 404 inexistante', async () => {
    expect((await request(app).put(`/api/bookings/${id}`).send({ purpose: 'x' })).status).toBe(401);
    expect((await request(app).put('/api/bookings/99999').set(auth(student)).send({ purpose: 'x' })).status).toBe(404);
  });

  test('403 si ce n\'est pas la réservation de l\'utilisateur', async () => {
    const res = await request(app).put(`/api/bookings/${id}`).set(auth(other)).send({ purpose: 'vol' });
    expect(res.status).toBe(403);
  });

  test('400 si rien à modifier ou créneau invalide', async () => {
    expect((await request(app).put(`/api/bookings/${id}`).set(auth(student)).send({})).status).toBe(400);
    const bad = await request(app).put(`/api/bookings/${id}`).set(auth(student)).send({ heure_fin: '08:00' });
    expect(bad.status).toBe(400);
  });

  test('modifie horaire et motif', async () => {
    const res = await request(app)
      .put(`/api/bookings/${id}`)
      .set(auth(student))
      .send({ heure_debut: '10:00', heure_fin: '11:30', purpose: 'TP réseau (suite)' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ heure_debut: '10:00', heure_fin: '11:30', purpose: 'TP réseau (suite)' });
  });

  test('re-vérifie les conflits, mais pas contre elle-même', async () => {
    await book(admin, slot(2, '2033-01-10', '14:00', '15:00'));
    const clash = await request(app).put(`/api/bookings/${id}`).set(auth(student)).send({ heure_debut: '14:30', heure_fin: '15:30' });
    expect(clash.status).toBe(409);
    // se chevaucher soi-même (déplacer de 30 min) est autorisé
    const self = await request(app).put(`/api/bookings/${id}`).set(auth(student)).send({ heure_debut: '10:30', heure_fin: '12:00' });
    expect(self.status).toBe(200);
  });

  test('409 sur une réservation annulée', async () => {
    await request(app).delete(`/api/bookings/${id}`).set(auth(student));
    const res = await request(app).put(`/api/bookings/${id}`).set(auth(student)).send({ purpose: 'trop tard' });
    expect(res.status).toBe(409);
  });
});

describe('Statuts et validation admin (SC-24)', () => {
  let roomId;
  beforeAll(async () => {
    const r = await request(app)
      .post('/api/rooms')
      .set(auth(admin))
      .send({ name: 'Salle sensible', capacity: 12, requires_approval: true });
    roomId = r.body.id;
    expect(r.body.requires_approval).toBe(1);
  });

  test('un étudiant réserve une salle sensible : statut pending, créneau déjà bloqué', async () => {
    const res = await book(student, slot(roomId, '2034-01-10'));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect((await book(admin, slot(roomId, '2034-01-10'))).status).toBe(409);
  });

  test('un admin réserve directement en approved', async () => {
    expect((await book(admin, slot(roomId, '2034-01-11'))).body.status).toBe('approved');
  });

  test('PATCH status : 403 étudiant, 400 valeur invalide, 200 admin', async () => {
    const id = (await book(student, slot(roomId, '2034-01-12'))).body.id;
    const url = `/api/bookings/${id}/status`;
    expect((await request(app).patch(url).set(auth(student)).send({ status: 'approved' })).status).toBe(403);
    expect((await request(app).patch(url).set(auth(admin)).send({ status: 'nimporte' })).status).toBe(400);
    const ok = await request(app).patch(url).set(auth(admin)).send({ status: 'approved' });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('approved');
  });

  test('refus : libère le créneau, et le statut devient définitif', async () => {
    const id = (await book(student, slot(roomId, '2034-01-13'))).body.id;
    const url = `/api/bookings/${id}/status`;
    expect((await request(app).patch(url).set(auth(admin)).send({ status: 'rejected' })).status).toBe(200);
    expect((await book(admin, slot(roomId, '2034-01-13'))).status).toBe(201);
    expect((await request(app).patch(url).set(auth(admin)).send({ status: 'approved' })).status).toBe(409);
  });

  test('modifier une réservation d\'une salle sensible la repasse en pending', async () => {
    const id = (await book(admin, slot(roomId, '2034-01-14'))).body.id;
    // l'admin est propriétaire : reste approved
    const byAdmin = await request(app).put(`/api/bookings/${id}`).set(auth(admin)).send({ heure_fin: '11:00' });
    expect(byAdmin.body.status).toBe('approved');
    const mine = (await book(student, slot(roomId, '2034-01-15'))).body.id;
    await request(app).patch(`/api/bookings/${mine}/status`).set(auth(admin)).send({ status: 'approved' });
    const edited = await request(app).put(`/api/bookings/${mine}`).set(auth(student)).send({ heure_fin: '10:30' });
    expect(edited.body.status).toBe('pending');
  });
});

describe('Annulation conservée dans l\'historique (SC-21 / SC-23)', () => {
  test('DELETE passe en cancelled, libère le créneau, 409 la 2e fois', async () => {
    const id = (await book(fresh1, slot(3, '2035-01-10'))).body.id;
    expect((await request(app).delete(`/api/bookings/${id}`).set(auth(fresh1))).status).toBe(200);
    expect((await request(app).delete(`/api/bookings/${id}`).set(auth(fresh1))).status).toBe(409);
    expect((await book(admin, slot(3, '2035-01-10'))).status).toBe(201);
    const cancelled = await request(app).get('/api/bookings?status=cancelled').set(auth(fresh1));
    expect(cancelled.body.map((b) => b.id)).toContain(id);
  });
});

describe('Historique paginé (SC-23)', () => {
  beforeAll(async () => {
    await run('DELETE FROM bookings WHERE user_id = (SELECT id FROM users WHERE email = ?)', ['admin@smartcampus.com']);
    for (let i = 1; i <= 7; i++) {
      await book(admin, slot(4, `2036-04-0${i}`));
    }
  });

  test('pagine avec X-Total-Count', async () => {
    const p1 = await request(app).get('/api/bookings?page=1&limit=3').set(auth(admin));
    expect(p1.status).toBe(200);
    expect(p1.body).toHaveLength(3);
    expect(p1.headers['x-total-count']).toBe('7');
    const p3 = await request(app).get('/api/bookings?page=3&limit=3').set(auth(admin));
    expect(p3.body).toHaveLength(1);
    expect(p3.body[0].date).toBe('2036-04-01'); // tri : plus récent d'abord
  });

  test('filtre par période et par statut', async () => {
    const res = await request(app).get('/api/bookings?from=2036-04-03&to=2036-04-05').set(auth(admin));
    expect(res.body.map((b) => b.date).sort()).toEqual(['2036-04-03', '2036-04-04', '2036-04-05']);
    expect((await request(app).get('/api/bookings?status=pending').set(auth(admin))).body).toEqual([]);
  });

  test('400 sur filtre invalide', async () => {
    expect((await request(app).get('/api/bookings?status=zzz').set(auth(admin))).status).toBe(400);
    expect((await request(app).get('/api/bookings?from=hier').set(auth(admin))).status).toBe(400);
  });

  test('all=1 : réservé à l\'admin', async () => {
    expect((await request(app).get('/api/bookings?all=1').set(auth(student))).status).toBe(403);
    const res = await request(app).get('/api/bookings?all=1&limit=100').set(auth(admin));
    expect(new Set(res.body.map((b) => b.user_id)).size).toBeGreaterThan(1);
  });
});

describe('Calendrier (SC-25)', () => {
  test('400 sans période', async () => {
    expect((await request(app).get('/api/bookings/calendar').set(auth(fresh2))).status).toBe(400);
    expect((await request(app).get('/api/bookings/calendar?from=2036-05-10&to=2036-05-01').set(auth(fresh2))).status).toBe(400);
  });

  test('liste les réservations actives de tous ; motif visible seulement pour les siennes', async () => {
    await book(fresh2, slot(3, '2037-06-02', '09:00', '10:00', { purpose: 'secret étudiant' }));
    await book(admin, slot(3, '2037-06-02', '11:00', '12:00', { purpose: 'secret admin' }));
    const res = await request(app).get('/api/bookings/calendar?from=2037-06-01&to=2037-06-07').set(auth(fresh2));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const mine = res.body.find((e) => e.mine);
    const theirs = res.body.find((e) => !e.mine);
    expect(mine.purpose).toBe('secret étudiant');
    expect(theirs).not.toHaveProperty('purpose');
    expect(theirs).not.toHaveProperty('user_id');
  });

  test('n\'affiche pas les annulées ; filtre par salle', async () => {
    const list = await request(app).get('/api/bookings?from=2037-06-02&to=2037-06-02').set(auth(fresh2));
    await request(app).delete(`/api/bookings/${list.body[0].id}`).set(auth(fresh2));
    const cal = await request(app).get('/api/bookings/calendar?from=2037-06-01&to=2037-06-07&room_id=3').set(auth(fresh2));
    expect(cal.body).toHaveLength(1);
    const other4 = await request(app).get('/api/bookings/calendar?from=2037-06-01&to=2037-06-07&room_id=4').set(auth(fresh2));
    expect(other4.body).toHaveLength(0);
  });
});

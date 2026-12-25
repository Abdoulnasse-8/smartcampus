process.env.DB_PATH = ':memory:';
process.env.DB_DRIVER = 'sqlite';
process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const { init, close } = require('../src/db');
const app = require('../src/app');

let admin;
let student;
const auth = (t) => ({ Authorization: `Bearer ${t}` });

async function login(email, password = 'password123') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

beforeAll(async () => {
  await init();
  admin = await login('admin@smartcampus.com');
  student = await login('etudiant@smartcampus.com');
});
afterAll(async () => {
  await close();
});

describe('POST /api/auth/register (SC-02)', () => {
  const valid = { name: 'Alice Martin', email: 'Alice@Campus.com', password: 'motdepasse1' };

  test('crée un étudiant, e-mail normalisé, sans fuite du hash', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: 'alice@campus.com', role: 'student' });
    expect(res.body).not.toHaveProperty('password');
    expect(await login('alice@campus.com', 'motdepasse1')).toBeTruthy();
  });

  test('ignore un rôle fourni par le client (pas d\'élévation de privilège)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve Admin', email: 'eve@campus.com', password: 'motdepasse1', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('student');
  });

  test('409 si e-mail déjà utilisé', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(409);
  });

  test.each([
    [{ email: 'a@b.co', password: 'motdepasse1' }, 'nom manquant'],
    [{ name: 'Bob', email: 'pas-un-mail', password: 'motdepasse1' }, 'e-mail invalide'],
    [{ name: 'Bob', email: 'bob@campus.com', password: 'court' }, 'mot de passe trop court'],
  ])('400 : %j (%s)', async (body) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
  });
});

describe('GET / PUT /api/users/me (SC-03)', () => {
  test('401 sans token', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
  });

  test('consulte son profil sans le hash du mot de passe', async () => {
    const res = await request(app).get('/api/users/me').set(auth(student));
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('etudiant@smartcampus.com');
    expect(res.body).not.toHaveProperty('password');
  });

  test('modifie son nom et ne peut pas changer son rôle', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set(auth(student))
      .send({ name: 'Nouveau Nom', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Nouveau Nom');
    expect(res.body.role).toBe('student');
  });

  test('409 si le nouvel e-mail appartient à un autre', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set(auth(student))
      .send({ email: 'admin@smartcampus.com' });
    expect(res.status).toBe(409);
  });

  test('change le mot de passe', async () => {
    const t = await login('alice@campus.com', 'motdepasse1');
    const res = await request(app).put('/api/users/me').set(auth(t)).send({ password: 'nouveaumdp99' });
    expect(res.status).toBe(200);
    expect(await login('alice@campus.com', 'nouveaumdp99')).toBeTruthy();
  });

  test('400 si aucun champ', async () => {
    expect((await request(app).put('/api/users/me').set(auth(student)).send({})).status).toBe(400);
  });
});

describe('RBAC et CRUD des salles (SC-04, SC-12, SC-13)', () => {
  test("403 pour un étudiant sur POST / PUT / DELETE /api/rooms", async () => {
    const body = { name: 'Salle X', capacity: 10 };
    expect((await request(app).post('/api/rooms').set(auth(student)).send(body)).status).toBe(403);
    expect((await request(app).put('/api/rooms/1').set(auth(student)).send(body)).status).toBe(403);
    expect((await request(app).delete('/api/rooms/1').set(auth(student))).status).toBe(403);
  });

  test("l'admin crée une salle avec équipements, puis la fiche les affiche", async () => {
    const created = await request(app)
      .post('/api/rooms')
      .set(auth(admin))
      .send({ name: 'C201', capacity: 40, building: 'Bâtiment C', floor: 2, equipment_ids: [1, 3] });
    expect(created.status).toBe(201);
    expect(created.body.equipments.map((e) => e.name)).toEqual(['Prises électriques', 'Projecteur']);

    const fiche = await request(app).get(`/api/rooms/${created.body.id}`).set(auth(student));
    expect(fiche.status).toBe(200);
    expect(fiche.body).toMatchObject({ name: 'C201', building: 'Bâtiment C', floor: 2 });
    expect(fiche.body.planning).toEqual([]);
  });

  test('400 (capacité) et 409 (nom en double)', async () => {
    expect((await request(app).post('/api/rooms').set(auth(admin)).send({ name: 'Z', capacity: 0 })).status).toBe(400);
    expect((await request(app).post('/api/rooms').set(auth(admin)).send({ name: 'B101', capacity: 5 })).status).toBe(409);
  });

  test('400 si équipement inexistant', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .set(auth(admin))
      .send({ name: 'D1', capacity: 5, equipment_ids: [999] });
    expect(res.status).toBe(400);
  });

  test('la fiche affiche le planning de la date demandée', async () => {
    const book = await request(app)
      .post('/api/bookings')
      .set(auth(student))
      .send({ room_id: 2, date: '2031-05-05', heure_debut: '09:00', heure_fin: '10:00' });
    expect(book.status).toBe(201);
    const res = await request(app).get('/api/rooms/2?date=2031-05-05').set(auth(student));
    expect(res.body.planning).toHaveLength(1);
    expect(res.body.planning[0]).toMatchObject({ heure_debut: '09:00', heure_fin: '10:00' });
  });

  test('désactiver une salle : cachée aux étudiants, non réservable, hors disponibilités', async () => {
    const created = await request(app).post('/api/rooms').set(auth(admin)).send({ name: 'E1', capacity: 99 });
    const id = created.body.id;

    const put = await request(app).put(`/api/rooms/${id}`).set(auth(admin)).send({ is_active: false });
    expect(put.status).toBe(200);

    const list = await request(app).get('/api/rooms').set(auth(student));
    expect(list.body.map((r) => r.name)).not.toContain('E1');
    const listAdmin = await request(app).get('/api/rooms?all=1').set(auth(admin));
    expect(listAdmin.body.map((r) => r.name)).toContain('E1');

    expect((await request(app).get(`/api/rooms/${id}`).set(auth(student))).status).toBe(404);
    const book = await request(app)
      .post('/api/bookings')
      .set(auth(student))
      .send({ room_id: id, date: '2031-06-01', heure_debut: '09:00', heure_fin: '10:00' });
    expect(book.status).toBe(404);
    const avail = await request(app)
      .get('/api/rooms/available?date=2031-06-01&heure_debut=09:00&heure_fin=10:00&capacity=99')
      .set(auth(student));
    expect(avail.body.map((r) => r.name)).not.toContain('E1');
  });

  test('suppression : 409 si réservée, 200 sinon, 404 si inexistante', async () => {
    expect((await request(app).delete('/api/rooms/2').set(auth(admin))).status).toBe(409);
    const created = await request(app).post('/api/rooms').set(auth(admin)).send({ name: 'F1', capacity: 8 });
    expect((await request(app).delete(`/api/rooms/${created.body.id}`).set(auth(admin))).status).toBe(200);
    expect((await request(app).delete('/api/rooms/99999').set(auth(admin))).status).toBe(404);
  });
});

describe('Équipements (SC-14)', () => {
  test('liste pour tous, création réservée à l\'admin', async () => {
    expect((await request(app).get('/api/equipments').set(auth(student))).body.length).toBeGreaterThan(0);
    expect((await request(app).post('/api/equipments').set(auth(student)).send({ name: 'Micro' })).status).toBe(403);
    const ok = await request(app).post('/api/equipments').set(auth(admin)).send({ name: 'Micro' });
    expect(ok.status).toBe(201);
    expect((await request(app).post('/api/equipments').set(auth(admin)).send({ name: 'Micro' })).status).toBe(409);
    expect((await request(app).delete(`/api/equipments/${ok.body.id}`).set(auth(admin))).status).toBe(200);
  });
});

describe('Compte désactivé', () => {
  test('le login est refusé (403)', async () => {
    const { run } = require('../src/db');
    await run('UPDATE users SET is_active = 0 WHERE email = ?', ['eve@campus.com']);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'eve@campus.com', password: 'motdepasse1' });
    expect(res.status).toBe(403);
  });
});

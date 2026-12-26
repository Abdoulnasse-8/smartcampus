const bcrypt = require('bcryptjs');
const config = require('./config');

const isPostgres = config.DB_DRIVER === 'postgres';

let pool = null;
let sqlite = null;

const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  capacity INTEGER NOT NULL,
  building TEXT NOT NULL DEFAULT 'Principal'
);

CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  room_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  heure_debut TEXT NOT NULL,
  heure_fin TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS equipments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS room_equipments (
  room_id INTEGER NOT NULL,
  equipment_id INTEGER NOT NULL,
  PRIMARY KEY (room_id, equipment_id),
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  FOREIGN KEY (equipment_id) REFERENCES equipments(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  delivery_status TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
`;

const POSTGRES_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  capacity INTEGER NOT NULL,
  building TEXT NOT NULL DEFAULT 'Principal'
);

CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  heure_debut TEXT NOT NULL,
  heure_fin TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipments (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS room_equipments (
  room_id INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  equipment_id INTEGER NOT NULL REFERENCES equipments(id) ON DELETE CASCADE,
  PRIMARY KEY (room_id, equipment_id)
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_notifications (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  delivery_status TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

// Colonnes ajoutées après le Sprint 1 (bases existantes migrées au démarrage)
const MIGRATIONS = [
  ['rooms', 'building', "TEXT NOT NULL DEFAULT 'Principal'"],
  ['rooms', 'floor', 'INTEGER'],
  ['rooms', 'description', "TEXT NOT NULL DEFAULT ''"],
  ['rooms', 'is_active', 'INTEGER NOT NULL DEFAULT 1'],
  ['users', 'name', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'is_active', 'INTEGER NOT NULL DEFAULT 1'],
  ['rooms', 'requires_approval', 'INTEGER NOT NULL DEFAULT 0'],
  ['bookings', 'purpose', "TEXT NOT NULL DEFAULT ''"],
  ['bookings', 'status', "TEXT NOT NULL DEFAULT 'approved'"],
  ['bookings', 'recurrence_id', 'TEXT'],
  ['bookings', 'check_in_token_hash', 'TEXT'],
  ['bookings', 'check_in_token_expires_at', 'TEXT'],
  ['bookings', 'checked_in_at', 'TEXT'],
];

// PostgreSQL utilise $1, $2... ; SQLite et notre code restent sur '?'
function toPlaceholders(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

async function init() {
  if (isPostgres) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: config.DATABASE_URL });
    // Sans ce handler, une connexion inactive coupée (redémarrage de PG) fait
    // planter tout le process Node avec « Unhandled 'error' event ».
    pool.on('error', (err) => {
      console.error('[DB] connexion PostgreSQL inactive perdue :', err.message);
    });
    await pool.query('SELECT 1');
    await pool.query(POSTGRES_SCHEMA);
    for (const [table, column, ddl] of MIGRATIONS) {
      await pool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} ${ddl}`);
    }
  } else {
    const Database = require('better-sqlite3');
    sqlite = new Database(config.DB_PATH);
    sqlite.pragma('journal_mode = ' + (config.DB_PATH === ':memory:' ? 'memory' : 'wal'));
    sqlite.pragma('foreign_keys = ON');
    sqlite.exec(SQLITE_SCHEMA);
    for (const [table, column, ddl] of MIGRATIONS) {
      const cols = sqlite.prepare(`PRAGMA table_info(${table})`).all();
      if (!cols.some((c) => c.name === column)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
      }
    }
  }
  await seed();
}

async function get(sql, params = []) {
  if (isPostgres) {
    const res = await pool.query(toPlaceholders(sql), params);
    return res.rows[0] || null;
  }
  return sqlite.prepare(sql).get(...params) || null;
}

async function all(sql, params = []) {
  if (isPostgres) {
    const res = await pool.query(toPlaceholders(sql), params);
    return res.rows;
  }
  return sqlite.prepare(sql).all(...params);
}

async function run(sql, params = []) {
  if (isPostgres) {
    const res = await pool.query(toPlaceholders(sql), params);
    const row = res.rows[0] || {};
    return { lastInsertRowid: row.id ?? null, changes: res.rowCount };
  }
  const info = sqlite.prepare(sql).run(...params);
  return { lastInsertRowid: info.lastInsertRowid, changes: info.changes };
}

async function seed() {
  const userCount = Number((await get('SELECT COUNT(*) AS c FROM users')).c);
  if (userCount === 0) {
    const hash = bcrypt.hashSync('password123', 10);
    await run('INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)', [
      'admin@smartcampus.com',
      hash,
      'admin',
      'Administrateur',
    ]);
    await run('INSERT INTO users (email, password, role, name) VALUES (?, ?, ?, ?)', [
      'etudiant@smartcampus.com',
      bcrypt.hashSync('password123', 10),
      'student',
      'Étudiant Démo',
    ]);
  }

  const roomCount = Number((await get('SELECT COUNT(*) AS c FROM rooms')).c);
  if (roomCount === 0) {
    const rooms = [
      ['Amphi A', 120, 'Bâtiment A'],
      ['B101', 30, 'Bâtiment B'],
      ['B102', 30, 'Bâtiment B'],
      ['Labo Info', 24, 'Bâtiment C'],
    ];
    for (const [name, capacity, building] of rooms) {
      await run('INSERT INTO rooms (name, capacity, building) VALUES (?, ?, ?)', [name, capacity, building]);
    }
  }

  const eqCount = Number((await get('SELECT COUNT(*) AS c FROM equipments')).c);
  if (eqCount === 0) {
    for (const name of ['Projecteur', 'Tableau interactif', 'Prises électriques', 'Visioconférence']) {
      await run('INSERT INTO equipments (name) VALUES (?)', [name]);
    }
  }
}

async function close() {
  if (isPostgres) {
    if (pool) await pool.end();
    pool = null;
  } else if (sqlite) {
    sqlite.close();
    sqlite = null;
  }
}

module.exports = { init, get, all, run, close, driver: config.DB_DRIVER };

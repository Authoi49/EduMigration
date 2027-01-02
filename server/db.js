const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.join(__dirname, '..', 'data', 'edumigration.sqlite');

const MYSQL_HOST = (process.env.MYSQL_HOST || '').trim();
const MYSQL_DATABASE = (process.env.MYSQL_DATABASE || '').trim();
const hasMysqlConfig = Boolean(MYSQL_HOST);

let sqliteInstance = null;
let mysqlPool = null;

function isMysqlMode() {
  return hasMysqlConfig;
}

function nowUtcString() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function saveDb() {
  if (!sqliteInstance) return;
  ensureDir(DB_PATH);
  const data = sqliteInstance.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, DB_PATH);
}

function initSqliteSchema(db) {
  db.run(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      institution TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      is_active INTEGER NOT NULL DEFAULT 1,
      token_version INTEGER NOT NULL DEFAULT 1,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      target_country TEXT DEFAULT '',
      target_degree TEXT DEFAULT '',
      target_band TEXT DEFAULT '7.0',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      note TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mentors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      specialty TEXT DEFAULT '',
      experience TEXT DEFAULT '',
      bio TEXT NOT NULL,
      initials TEXT NOT NULL,
      avatar_color TEXT DEFAULT '#128BFF',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      level TEXT NOT NULL,
      duration TEXT NOT NULL,
      schedule TEXT NOT NULL,
      price_label TEXT NOT NULL,
      fee_bdt INTEGER NOT NULL DEFAULT 0,
      short_desc TEXT NOT NULL,
      overview TEXT NOT NULL,
      benefits_json TEXT NOT NULL DEFAULT '[]',
      mentor_id INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (mentor_id) REFERENCES mentors(id)
    );

    CREATE TABLE IF NOT EXISTS course_modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS course_lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      lesson_type TEXT NOT NULL DEFAULT 'video',
      duration_min INTEGER NOT NULL DEFAULT 30,
      resource_url TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (module_id) REFERENCES course_modules(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS course_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      module_id INTEGER,
      title TEXT NOT NULL,
      instructions TEXT NOT NULL,
      due_label TEXT DEFAULT 'Self-paced',
      max_score INTEGER NOT NULL DEFAULT 100,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (module_id) REFERENCES course_modules(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, course_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 1,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (lesson_id) REFERENCES course_lessons(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS assignment_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      assignment_id INTEGER NOT NULL,
      submission_text TEXT NOT NULL,
      resource_link TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      score INTEGER,
      feedback TEXT DEFAULT 'Received by mentor queue for review.',
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, assignment_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      FOREIGN KEY (assignment_id) REFERENCES course_assignments(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS countries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      iso TEXT NOT NULL,
      flag TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ielts_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      initials TEXT NOT NULL,
      name TEXT NOT NULL UNIQUE,
      band TEXT NOT NULL,
      track TEXT NOT NULL,
      course TEXT NOT NULL,
      badge TEXT NOT NULL,
      quote TEXT NOT NULL,
      img_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS visa_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      initials TEXT NOT NULL,
      name TEXT NOT NULL UNIQUE,
      country TEXT NOT NULL,
      uni TEXT NOT NULL,
      degree TEXT NOT NULL,
      year TEXT NOT NULL,
      badge TEXT NOT NULL,
      quote TEXT NOT NULL,
      img_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS student_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      "desc" TEXT NOT NULL,
      url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS universities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      country TEXT NOT NULL,
      city TEXT NOT NULL,
      degrees_json TEXT NOT NULL,
      video_url TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mock_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      test_type TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      instructions_json TEXT NOT NULL DEFAULT '[]',
      context_title TEXT DEFAULT '',
      context_text TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mock_test_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mock_test_id INTEGER NOT NULL,
      section_label TEXT NOT NULL,
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation TEXT DEFAULT '',
      skill_tag TEXT DEFAULT 'General',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mock_test_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      mock_test_id INTEGER NOT NULL,
      test_type TEXT NOT NULL,
      answers_json TEXT NOT NULL DEFAULT '{}',
      writing_response TEXT DEFAULT '',
      raw_score REAL NOT NULL DEFAULT 0,
      max_score REAL NOT NULL DEFAULT 0,
      percentage REAL NOT NULL DEFAULT 0,
      estimated_band REAL NOT NULL DEFAULT 0,
      performance_json TEXT NOT NULL DEFAULT '{}',
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (mock_test_id) REFERENCES mock_tests(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      preferred_uni TEXT DEFAULT 'Not specified',
      course_or_service TEXT DEFAULT 'General Consultation',
      preferred_time TEXT DEFAULT 'Anytime (3:00 PM – 9:00 PM)',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS site_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slot TEXT NOT NULL DEFAULT 'banner',
      title TEXT NOT NULL DEFAULT '',
      title_bn TEXT NOT NULL DEFAULT '',
      subtitle TEXT NOT NULL DEFAULT '',
      subtitle_bn TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      link_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_visible INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      setting_key TEXT NOT NULL PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

async function initMysqlSchema(pool) {
  const schemaPath = path.join(__dirname, '..', 'schema.mysql.sql');
  const rawSql = fs.readFileSync(schemaPath, 'utf8');
  const statements = rawSql
    .split(/;\s*\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('--'));

  for (const stmt of statements) {
    await pool.query(stmt);
  }

  // Safe migrations for existing MySQL tables (never delete data)
  const mysqlMigrations = [
    ['users', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER `role`'],
    ['users', 'token_version', 'INT NOT NULL DEFAULT 1 AFTER `is_active`'],
    ['users', 'must_change_password', "TINYINT(1) NOT NULL DEFAULT 0 AFTER `role`"],
    ['mentors', 'image_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['mentors', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['countries', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['ielts_stories', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['visa_stories', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['student_reviews', 'image_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['student_reviews', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['universities', 'image_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['universities', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['courses', 'image_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['courses', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['courses', 'title_bn', "VARCHAR(191) NOT NULL DEFAULT ''"],
    ['courses', 'short_desc_bn', 'TEXT'],
    ['courses', 'total_classes', "VARCHAR(64) NOT NULL DEFAULT ''"],
    ['courses', 'assessments_info', "VARCHAR(128) NOT NULL DEFAULT ''"],
    ['courses', 'workshops_info', "VARCHAR(128) NOT NULL DEFAULT ''"],
    ['courses', 'mock_tests_info', "VARCHAR(128) NOT NULL DEFAULT ''"],
    ['courses', 'extra_features_json', 'LONGTEXT'],
    ['courses', 'online_enrollment', 'TINYINT(1) NOT NULL DEFAULT 0'],
    ['ielts_stories', 'video_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['visa_stories', 'video_url', "VARCHAR(512) NOT NULL DEFAULT ''"],
    ['mock_tests', 'is_visible', 'TINYINT(1) NOT NULL DEFAULT 1'],
  ];
  for (const [tbl, col, def] of mysqlMigrations) {
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [tbl, col]
    );
    if (Array.isArray(cols) && cols.length === 0) {
      await pool.query(`ALTER TABLE \`${tbl}\` ADD COLUMN \`${col}\` ${def}`);
    }
  }
}

async function getMysqlPool() {
  if (mysqlPool) return mysqlPool;

  const user = (process.env.MYSQL_USER || '').trim();
  const password = process.env.MYSQL_PASSWORD ?? '';
  const port = Number(process.env.MYSQL_PORT || 3306);

  if (!MYSQL_DATABASE || !user) {
    throw new Error(
      `MYSQL_HOST is set (${MYSQL_HOST}), but MYSQL_DATABASE or MYSQL_USER is missing. Refusing to fall back to SQLite.`
    );
  }

  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: MYSQL_HOST,
    port,
    user,
    password,
    database: MYSQL_DATABASE,
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 15000,
  });

  try {
    await pool.query('SELECT 1 AS ok');
    await initMysqlSchema(pool);
  } catch (err) {
    await pool.end().catch(() => {});
    throw new Error(
      `MySQL/MariaDB connection or schema setup failed (host=${MYSQL_HOST}, db=${MYSQL_DATABASE}, user=${user}): ${err.message}`,
      { cause: err }
    );
  }

  mysqlPool = pool;
  return mysqlPool;
}

async function getDb() {
  if (hasMysqlConfig) {
    const pool = await getMysqlPool();
    return { kind: 'mysql', pool };
  }

  if (sqliteInstance) return { kind: 'sqlite', sqlite: sqliteInstance };
  ensureDir(DB_PATH);
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    sqliteInstance = new SQL.Database(fileBuffer);
  } else {
    sqliteInstance = new SQL.Database();
  }
  initSqliteSchema(sqliteInstance);
  // Safe migrations for existing SQLite tables (never delete data)
  const sqliteMigrations = [
    ['users', 'is_active', 'INTEGER NOT NULL DEFAULT 1'],
    ['users', 'token_version', 'INTEGER NOT NULL DEFAULT 1'],
    ['users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0'],
    ['mentors', 'image_url', "TEXT NOT NULL DEFAULT ''"],
    ['mentors', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['countries', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['ielts_stories', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['visa_stories', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['student_reviews', 'image_url', "TEXT NOT NULL DEFAULT ''"],
    ['student_reviews', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['universities', 'image_url', "TEXT NOT NULL DEFAULT ''"],
    ['universities', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['courses', 'image_url', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
    ['courses', 'title_bn', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'short_desc_bn', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'total_classes', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'assessments_info', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'workshops_info', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'mock_tests_info', "TEXT NOT NULL DEFAULT ''"],
    ['courses', 'extra_features_json', "TEXT NOT NULL DEFAULT '[]'"],
    ['courses', 'online_enrollment', 'INTEGER NOT NULL DEFAULT 0'],
    ['ielts_stories', 'video_url', "TEXT NOT NULL DEFAULT ''"],
    ['visa_stories', 'video_url', "TEXT NOT NULL DEFAULT ''"],
    ['mock_tests', 'is_visible', 'INTEGER NOT NULL DEFAULT 1'],
  ];
  for (const [tbl, col, def] of sqliteMigrations) {
    const colRes = sqliteInstance.exec(`PRAGMA table_info('${tbl}')`);
    const colNames = (colRes[0]?.values || []).map((r) => String(r[1]));
    if (!colNames.includes(col)) {
      sqliteInstance.run(`ALTER TABLE ${tbl} ADD COLUMN ${col} ${def}`);
    }
  }
  saveDb();
  return { kind: 'sqlite', sqlite: sqliteInstance };
}

async function queryAll(db, sql, params = []) {
  if (db && db.kind === 'mysql') {
    const conn = db.conn || db.pool;
    const [rows] = await conn.query(sql, params);
    return Array.isArray(rows) ? rows : [];
  }

  const sqlite = db && db.sqlite ? db.sqlite : db;
  const stmt = sqlite.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

async function queryOne(db, sql, params = []) {
  const rows = await queryAll(db, sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function run(db, sql, params = [], persist = true) {
  if (db && db.kind === 'mysql') {
    const conn = db.conn || db.pool;
    const [result] = await conn.query(sql, params);
    return {
      lastInsertRowid: result && result.insertId ? Number(result.insertId) : 0,
      changes: result && typeof result.affectedRows === 'number' ? Number(result.affectedRows) : 0,
    };
  }

  const sqlite = db && db.sqlite ? db.sqlite : db;
  const stmt = sqlite.prepare(sql);
  try {
    stmt.run(params);
  } finally {
    stmt.free();
  }
  const lastIdStmt = sqlite.prepare('SELECT last_insert_rowid() AS id');
  let lastInsertRowid = 0;
  try {
    if (lastIdStmt.step()) lastInsertRowid = Number(lastIdStmt.getAsObject().id || 0);
  } finally {
    lastIdStmt.free();
  }
  const changesStmt = sqlite.prepare('SELECT changes() AS changes');
  let changes = 0;
  try {
    if (changesStmt.step()) changes = Number(changesStmt.getAsObject().changes || 0);
  } finally {
    changesStmt.free();
  }
  if (persist) saveDb();
  return { lastInsertRowid, changes };
}

async function withTransaction(fn) {
  const db = await getDb();
  if (db.kind === 'mysql') {
    const conn = await db.pool.getConnection();
    try {
      await conn.beginTransaction();
      const txDb = { kind: 'mysql', pool: db.pool, conn };
      const res = await fn(txDb);
      await conn.commit();
      return res;
    } catch (err) {
      await conn.rollback().catch(() => {});
      throw err;
    } finally {
      conn.release();
    }
  }

  const sqlite = db.sqlite;
  sqlite.run('BEGIN TRANSACTION');
  try {
    const res = await fn(db);
    sqlite.run('COMMIT');
    saveDb();
    return res;
  } catch (err) {
    try { sqlite.run('ROLLBACK'); } catch (_e) {}
    throw err;
  }
}

module.exports = {
  DB_PATH,
  isMysqlMode,
  nowUtcString,
  getDb,
  saveDb,
  queryAll,
  queryOne,
  run,
  withTransaction,
};

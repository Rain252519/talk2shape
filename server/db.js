// 数据层：Node 内置 SQLite（node:sqlite），零外部依赖
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
// 支持通过环境变量指定数据目录（便于测试隔离、校园内网挂载独立数据盘）
export const DATA_DIR = process.env.DTZ_DATA_DIR ? path.resolve(process.env.DTZ_DATA_DIR) : path.join(ROOT, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'dangtangzao.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS teachers (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, role TEXT, pin TEXT, avatar_color TEXT, tagline TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, grade TEXT, subject TEXT, teacher_id INTEGER, code TEXT UNIQUE, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER, name TEXT, seat_no INTEGER, code TEXT, avatar_color TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS task_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT, teacher_id INTEGER, title TEXT, raw_objective TEXT, grade TEXT, subject TEXT, duration_min INTEGER,
  data TEXT, sample_spec TEXT, fallback_spec TEXT, status TEXT DEFAULT 'saved', source TEXT, created_at INTEGER, updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER, task_card_id INTEGER, teacher_id INTEGER, mode TEXT DEFAULT 'live',
  status TEXT DEFAULT 'ready', phase INTEGER DEFAULT 0, phase_durations TEXT, phase_ends_at INTEGER, paused INTEGER DEFAULT 0,
  paused_remaining INTEGER DEFAULT 0, push_sample INTEGER DEFAULT 0, started_at INTEGER, ended_at INTEGER, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS works (
  id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER, class_id INTEGER, student_id INTEGER,
  title TEXT, prompt TEXT, spec TEXT, explanation TEXT, step INTEGER DEFAULT 1, status TEXT DEFAULT 'draft', revision INTEGER DEFAULT 1,
  thumbnail TEXT, thumb_path TEXT, pre_review TEXT, moderation TEXT, review_reason TEXT,
  teacher_scores TEXT, teacher_comment TEXT, suggested TEXT, is_featured INTEGER DEFAULT 0, gallery_level TEXT,
  submitted_at INTEGER, reviewed_at INTEGER, created_at INTEGER, updated_at INTEGER,
  UNIQUE(assignment_id, student_id)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER, student_id INTEGER, type TEXT, payload TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS moderation_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, target_type TEXT, target_id INTEGER, student_id INTEGER, layer TEXT, result TEXT, reason TEXT, detail TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY, name TEXT, kind TEXT, priority INTEGER, enabled INTEGER, status TEXT, model TEXT, base_url TEXT, api_key TEXT,
  cost_per_call REAL, avg_ms INTEGER, note TEXT, stats TEXT, updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS provider_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, provider_id TEXT, detail TEXT, created_at INTEGER
);
CREATE TABLE IF NOT EXISTS share_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE, scope TEXT, class_id INTEGER, assignment_id INTEGER, student_id INTEGER,
  title TEXT, created_at INTEGER, revoked INTEGER DEFAULT 0, expires_at INTEGER, views INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS nudges (
  id INTEGER PRIMARY KEY AUTOINCREMENT, assignment_id INTEGER, student_id INTEGER, message TEXT, created_at INTEGER
);
`);

const cache = new Map();
function stmt(sql) {
  if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
  return cache.get(sql);
}
// 轻量迁移：为已有数据库补列（不重建、不丢数据）
function ensureColumn(table, column, ddl) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}
ensureColumn('students', 'gallery_token', 'gallery_token TEXT');
ensureColumn('students', 'gallery_open', 'gallery_open INTEGER DEFAULT 0');
ensureColumn('students', 'gallery_opened_at', 'gallery_opened_at INTEGER');

// 常用查询索引（看板事件流、画廊/展厅、个人展厅 token 反查）
db.exec(`
CREATE INDEX IF NOT EXISTS idx_events_assignment_student ON events(assignment_id, student_id, id);
CREATE INDEX IF NOT EXISTS idx_works_student_status ON works(student_id, status);
CREATE INDEX IF NOT EXISTS idx_works_assignment_status ON works(assignment_id, status);
CREATE INDEX IF NOT EXISTS idx_works_class_status ON works(class_id, status);
CREATE INDEX IF NOT EXISTS idx_students_gallery_token ON students(gallery_token);
CREATE INDEX IF NOT EXISTS idx_moderation_created ON moderation_logs(created_at);
`);

export function all(sql, ...params) { return stmt(sql).all(...params); }
export function get(sql, ...params) { return stmt(sql).get(...params); }
export function run(sql, ...params) {
  const r = stmt(sql).run(...params);
  return { changes: r.changes, lastInsertRowid: Number(r.lastInsertRowid) };
}
export function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function getMeta(k, d = null) {
  const row = get('SELECT v FROM meta WHERE k = ?', k);
  if (!row) return d;
  try { return JSON.parse(row.v); } catch { return row.v; }
}
export function setMeta(k, v) {
  run('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, typeof v === 'string' ? v : JSON.stringify(v));
}

export function parseJSON(str, fallback = null) {
  if (str === null || str === undefined) return fallback;
  if (typeof str === 'object') return str;
  try { return JSON.parse(str); } catch { return fallback; }
}
export function now() { return Date.now(); }

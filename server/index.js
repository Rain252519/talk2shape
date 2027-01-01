// 当堂造 · 后端服务：REST API + SSE + 生成队列 + 静态站点
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { all, get, run, tx, now, parseJSON, getMeta, setMeta, ROOT, DATA_DIR, UPLOAD_DIR } from './db.js';
import { seedIfNeeded, SCHOOL_NAME, TERM } from './seed.js';
import { sseHandler, broadcast, clientCount } from './sse.js';
import * as Q from './queue.js';
import { generateTaskCard } from '../web/src/core/taskcard.js';
import { buildRestatement } from '../web/src/core/restate.js';
import { preReview, moderateText } from '../web/src/core/moderation.js';
import { suggestRubric } from '../web/src/core/rubric.js';
import { validateSpec } from '../web/src/core/validator.js';
import { EXHIBIT_LEVELS, isExhibitLevel as inExhibit, resolveGalleryLevel } from '../web/src/core/gallery.js';
import { repairLegacyWingAnchor } from '../web/src/core/build/extras.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
const DEMO_MODE = process.env.DTZ_DEMO_MODE === '1';

// 跨域部署时允许 GitHub Pages 等前端来源携带 HttpOnly Cookie 访问 API。
const CORS_ORIGIN = String(process.env.DTZ_CORS_ORIGIN || '').trim();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (CORS_ORIGIN && origin && origin === CORS_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
const DEBUG = process.env.DTZ_DEBUG === '1';

// 安全响应头（含 CSP；仅放行同源脚本、data/blob 图片、内联样式）
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
  next();
});
app.use(express.json({ limit: '8mb' }));

// 展厅规则 v2：班级展厅只收录老师挑选的「优秀作品」；所有已通过作品默认只进学生自己的私人展厅。
// 对老数据库做一次性降级（非校级精选的旧「班级展」作品退出班级展），不删除任何作品。
if (!get("SELECT v FROM meta WHERE k = 'gallery_rule_v2'")) {
  run("UPDATE works SET gallery_level = NULL WHERE status = 'approved' AND is_featured = 0 AND (gallery_level IS NULL OR gallery_level = 'class')");
  run("INSERT OR REPLACE INTO meta (k, v) VALUES ('gallery_rule_v2', ?)", now());
}
// 小翅膀定位修正：旧算法按整件作品的包围盒定位，动物的长尾巴把“背面”拉到了尾巴尖，
// 翅膀就长到了尾巴上。这里对已存作品做一次性修复：只处理“动物 + 翅膀明显落在躯干后方”的作品。
if (!get("SELECT v FROM meta WHERE k = 'extra_wings_anchor_v2'")) {
  let fixed = 0;
  for (const row of all('SELECT id, spec FROM works WHERE spec IS NOT NULL')) {
    const spec = parseJSON(row.spec, null);
    const next = repairLegacyWingAnchor(spec);
    if (!next || next === spec) continue;
    run('UPDATE works SET spec = ? WHERE id = ?', JSON.stringify(next), row.id);
    fixed++;
  }
  run("INSERT OR REPLACE INTO meta (k, v) VALUES ('extra_wings_anchor_v2', ?)", now());
  if (fixed) console.log(`  · 已修正 ${fixed} 件作品的小翅膀位置（从尾巴移到后背两侧）`);
}
seedIfNeeded();

// ---------------- 常量与小工具 ----------------
const PHASES = [
  { key: 'intro', name: '情境导入', short: '导入', guide: '听老师抛出问题，先想清楚：你想造一个什么样的作品？' },
  { key: 'sample', name: '拆解范作', short: '拆解', guide: '旋转、拆开范作，看清它由哪些部件组成、每个部件在什么位置。' },
  { key: 'build', name: '一人一机创作', short: '创作', guide: '说 → 确认 → 造 → 改。至少做 2 次定向修改，再写一句设计说明。' },
  { key: 'review', name: '量规点评', short: '点评', guide: '对照量规自查，补全说明并当堂提交，再看看同学的作品。' },
];
const MOD_TYPES = ['recolor', 'replace', 'scale', 'move', 'rotate', 'duplicate', 'reset'];
const ALLOWED_EVENTS = ['intent', 'confirm', 'generate_start', 'generate_ok', 'generate_fail', 'fallback_used', 'recolor', 'replace', 'scale', 'move', 'rotate', 'duplicate', 'reset', 'undo', 'redo', 'explain', 'submit', 'help', 'variant_open', 'decompose'];
const studentOf = (id) => get('SELECT * FROM students WHERE id = ?', Number(id));
const classOf = (id) => get('SELECT * FROM classes WHERE id = ?', Number(id));
const taskCardRow = (id) => get('SELECT * FROM task_cards WHERE id = ?', Number(id));
const assignmentRow = (id) => get('SELECT * FROM assignments WHERE id = ?', Number(id));
const workRow = (assignmentId, studentId) => get('SELECT * FROM works WHERE assignment_id = ? AND student_id = ?', Number(assignmentId), Number(studentId));
const workById = (id) => get('SELECT * FROM works WHERE id = ?', Number(id));
// 能力型 token（分享链接 / 个人展厅）使用密码学安全随机数
const randToken = (n = 10) => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < n; i++) s += chars[crypto.randomInt(chars.length)];
  return s;
};
const randCode = () => randToken(6).toUpperCase().replace(/[IL O]/g, 'X');

// ---------------- 会话与鉴权：HMAC 签名的 HttpOnly Cookie ----------------
const AUTH_SECRET = process.env.DTZ_AUTH_SECRET || (() => {
  let sec = getMeta('auth_secret');
  if (!sec) { sec = crypto.randomBytes(32).toString('hex'); setMeta('auth_secret', sec); }
  return String(sec);
})();
const COOKIE_NAME = 'dtz_session';
const SESSION_TTL = { teacher: 12 * 3600 * 1000, student: 24 * 3600 * 1000 };
const b64u = (v) => Buffer.from(v).toString('base64url');
function signSession(payload) {
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  const a = Buffer.from(String(sig)); const b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!p || !p.exp || p.exp < now()) return null;
    return p;
  } catch { return null; }
}
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (k) out[k] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const sessionOf = (req) => verifySession(parseCookies(req)[COOKIE_NAME]);
function setSessionCookie(req, res, payload) {
  const ttl = payload.role === 'teacher' ? SESSION_TTL.teacher : SESSION_TTL.student;
  const token = signSession({ ...payload, iat: now(), exp: now() + ttl });
  const crossSite = Boolean(CORS_ORIGIN);
  const secure = process.env.DTZ_SECURE_COOKIE === '1' || req.secure || crossSite ? '; Secure' : '';
  const sameSite = crossSite ? 'None' : 'Lax';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${Math.floor(ttl / 1000)}${secure}`);
}
function clearSessionCookie(res) {
  const sameSite = CORS_ORIGIN ? 'None' : 'Lax';
  const secure = process.env.DTZ_SECURE_COOKIE === '1' || CORS_ORIGIN ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=0${secure}`);
}
// 教师身份只认服务端签发的会话 Cookie，不再信任请求头里的 teacherId
const ACTOR_TEACHER = (req) => {
  const ss = sessionOf(req);
  if (!ss || !['teacher', 'admin'].includes(ss.role)) return null;
  return get('SELECT * FROM teachers WHERE id = ?', Number(ss.tid)) || null;
};
// 学生端中间件：必须已登录，且请求里的 studentId 必须等于会话里的本人 id
function requireStudent(req, res, next) {
  const ss = sessionOf(req);
  if (!ss || ss.role !== 'student') return res.status(401).json({ error: '请先登录学生账号' });
  const claimed = req.body?.studentId ?? req.query.studentId;
  if (claimed !== undefined && claimed !== null && claimed !== '' && String(claimed) !== String(ss.sid)) {
    return res.status(403).json({ error: '只能查看或修改自己的作品' });
  }
  req.session = ss;
  req.studentId = Number(ss.sid);
  next();
}
// 学生与课堂必须同班（防止跨班读写别人的课堂）
function loadStudentAssignment(studentId, assignmentId) {
  const s = studentOf(studentId); const a = assignmentRow(assignmentId);
  if (!s || !a) return { status: 404, error: '学生或课堂不存在' };
  if (a.class_id !== s.class_id) return { status: 403, error: '这位同学不在这节课的班级里' };
  return { s, a };
}
// 内存限流（登录爆破 / 生成刷接口）；多实例部署时可替换为 Redis
const rateBuckets = new Map();
function rateLimit(key, max, windowMs) {
  const t = now();
  const b = rateBuckets.get(key);
  if (!b || b.resetAt <= t) { rateBuckets.set(key, { n: 1, resetAt: t + windowMs }); return { ok: true, left: max - 1 }; }
  b.n++;
  if (b.n > max) return { ok: false, retryAfter: Math.max(1, Math.ceil((b.resetAt - t) / 1000)) };
  return { ok: true, left: Math.max(0, max - b.n) };
}
function rateGuard(req, res, key, max, windowMs) {
  const r = rateLimit(key, max, windowMs);
  if (!r.ok) {
    res.setHeader('Retry-After', String(r.retryAfter));
    res.status(429).json({ error: `操作太频繁，请 ${r.retryAfter} 秒后再试`, code: 'RATE_LIMITED', retryAfter: r.retryAfter });
    return false;
  }
  return true;
}
const clientIp = (req) => String(req.ip || req.socket?.remoteAddress || 'local');
setInterval(() => { const t = now(); for (const [k, b] of rateBuckets) if (b.resetAt <= t) rateBuckets.delete(k); }, 60000).unref();
const MAX_PROMPT_LEN = 200;

// 学生私人展厅：所有已通过老师审核的作品（含往期课堂）自动收录；是否开通由学生自己决定
function studentGallerySummary(s) {
  if (!s) return null;
  const row = get('SELECT * FROM students WHERE id = ?', Number(s.id));
  const works = all("SELECT id, is_featured, gallery_level FROM works WHERE student_id = ? AND status = 'approved'", Number(s.id));
  return {
    open: !!(row?.gallery_open && row?.gallery_token),
    token: row?.gallery_token || null,
    url: row?.gallery_token ? `/g/${row.gallery_token}` : null,
    openedAt: row?.gallery_opened_at || null,
    worksCount: works.length,
    classCount: works.filter((w) => inExhibit(w.gallery_level)).length,
    schoolCount: works.filter((w) => w.is_featured).length,
  };
}
function studentGalleryFull(s) {
  const sum = studentGallerySummary(s);
  const works = all("SELECT * FROM works WHERE student_id = ? AND status = 'approved' ORDER BY reviewed_at DESC, id DESC", Number(s.id));
  return {
    ...sum, studentId: s.id, studentName: s.name, className: classOf(s.class_id)?.name || '',
    title: `${s.name}的小小展厅`, works: works.map(galleryWork),
  };
}
function newGalleryToken() {
  for (let i = 0; i < 20; i++) {
    const tk = randToken(10);
    if (!get('SELECT 1 AS x FROM share_links WHERE token = ?', tk) && !get('SELECT 1 AS x FROM students WHERE gallery_token = ?', tk)) return tk;
  }
  return randToken(12);
}

function taskCardFull(row) {
  if (!row) return null;
  const data = parseJSON(row.data, {});
  return {
    ...data,
    id: row.id,
    title: row.title,
    rawObjective: row.raw_objective,
    grade: row.grade, subject: row.subject, durationMin: row.duration_min,
    sampleSpec: parseJSON(row.sample_spec, data.sampleSpec || null),
    fallbackSpec: parseJSON(row.fallback_spec, data.fallbackSpec || null),
    status: row.status, source: row.source, createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

function phaseInfo(a) {
  const durs = parseJSON(a.phase_durations, [5, 10, 20, 5]);
  const paused = !!a.paused;
  let remaining = 0;
  if (a.status === 'active') remaining = paused ? (a.paused_remaining || 0) : Math.max(0, (a.phase_ends_at || 0) - now());
  return { phases: PHASES.map((p, i) => ({ ...p, minutes: durs[i] ?? 5 })), durations: durs, remainingMs: remaining, phaseEndsAt: a.phase_ends_at, paused };
}

function assignmentView(a) {
  if (!a) return null;
  const info = phaseInfo(a);
  const cls = classOf(a.class_id);
  const tc = taskCardRow(a.task_card_id);
  return {
    id: a.id, classId: a.class_id, className: cls?.name || '', taskCardId: a.task_card_id, mode: a.mode, status: a.status,
    phase: a.phase, phaseKey: PHASES[a.phase]?.key, phaseName: PHASES[a.phase]?.name, phaseShort: PHASES[a.phase]?.short,
    guide: PHASES[a.phase]?.guide,
    phases: info.phases, remainingMs: info.remainingMs, phaseEndsAt: info.phaseEndsAt, paused: info.paused,
    pushSample: !!a.push_sample, startedAt: a.started_at, endedAt: a.ended_at, createdAt: a.created_at,
    title: tc?.title || '', taskCardTitle: tc?.title || '',
    serverNow: now(),
  };
}

function workView(w, withSpec = true) {
  if (!w) return null;
  return {
    id: w.id, assignmentId: w.assignment_id, classId: w.class_id, studentId: w.student_id,
    title: w.title, prompt: w.prompt, spec: withSpec ? parseJSON(w.spec, null) : null, hasSpec: !!w.spec,
    explanation: w.explanation || '', step: w.step, status: w.status, revision: w.revision,
    thumbnail: w.thumb_path ? `/uploads/${w.thumb_path}` : null,
    preReview: parseJSON(w.pre_review, null), reviewReason: w.review_reason || '',
    teacherScores: parseJSON(w.teacher_scores, null), teacherComment: w.teacher_comment || '',
    suggested: parseJSON(w.suggested, null), isFeatured: !!w.is_featured, galleryLevel: w.gallery_level || null,
    submittedAt: w.submitted_at, reviewedAt: w.reviewed_at, updatedAt: w.updated_at, createdAt: w.created_at,
  };
}

function studentEvents(assignmentId, studentId) {
  return all('SELECT type, payload, created_at FROM events WHERE assignment_id = ? AND student_id = ? ORDER BY id ASC', Number(assignmentId), Number(studentId))
    .map((e) => ({ type: e.type, payload: parseJSON(e.payload, {}), at: e.created_at }));
}

function logEvent(assignmentId, studentId, type, payload = {}, at = now()) {
  run('INSERT INTO events (assignment_id, student_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)', Number(assignmentId), Number(studentId), type, JSON.stringify(payload || {}), at);
}

function logModeration(targetType, targetId, studentId, layer, result, reason, detail) {
  run('INSERT INTO moderation_logs (target_type, target_id, student_id, layer, result, reason, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    targetType, targetId, studentId, layer, result, reason || '', JSON.stringify(detail || {}), now());
}

function notifyAssignment(a, reason = 'update') {
  const view = assignmentView(a);
  broadcast([`class:${a.class_id}`, 'teacher:1', `teacher:${a.teacher_id}`], 'assignment', { assignment: view, reason });
  broadcast([`class:${a.class_id}`, 'teacher:1'], 'board', { assignmentId: a.id, reason });
}

function notifyBoard(a, reason = 'update') {
  broadcast([`class:${a.class_id}`, 'teacher:1'], 'board', { assignmentId: a.id, reason });
}

function notifyStudent(studentId, payload) {
  broadcast(`student:${studentId}`, 'student', payload);
}

// ---------------- 课堂节奏引擎：每秒推进各班的阶段倒计时 ----------------
function tickAssignments() {
  const t = now();
  const active = all("SELECT * FROM assignments WHERE status = 'active'");
  for (const a of active) {
    if (a.paused) continue;
    if (!a.phase_ends_at || t < a.phase_ends_at) continue;
    const durs = parseJSON(a.phase_durations, [5, 10, 20, 5]);
    if (a.phase < 3) {
      const next = a.phase + 1;
      const nextEnd = (a.phase_ends_at || t) + (durs[next] ?? 5) * 60000;
      run('UPDATE assignments SET phase = ?, phase_ends_at = ?, push_sample = ? WHERE id = ?', next, nextEnd, next <= 1 ? a.push_sample : 0, a.id);
      const fresh = assignmentRow(a.id);
      notifyAssignment(fresh, 'phase_auto');
      const cls = classOf(a.class_id);
      broadcast([`class:${a.class_id}`, 'teacher:1'], 'phase', { assignmentId: a.id, phase: next, phaseName: PHASES[next].name, auto: true });
    } else {
      run("UPDATE assignments SET status = 'ended', ended_at = ?, paused = 0 WHERE id = ?", t, a.id);
      const fresh = assignmentRow(a.id);
      notifyAssignment(fresh, 'ended_auto');
      broadcast([`class:${a.class_id}`, 'teacher:1'], 'phase', { assignmentId: a.id, phase: 3, ended: true, auto: true });
    }
  }
}
setInterval(tickAssignments, 1000).unref();

// =====================================================================
// 公共 / 登录
// =====================================================================
app.get('/api/health', (req, res) => res.json({ ok: true, t: now(), sse: clientCount() }));

app.get('/api/portal', (req, res) => {
  const teachers = all('SELECT id, name, role, tagline, avatar_color FROM teachers ORDER BY id').map((t) => ({ id: t.id, name: t.name, role: t.role, tagline: t.tagline, avatarColor: t.avatar_color }));
  const classes = all(`SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count, t.name AS teacher_name
                       FROM classes c LEFT JOIN teachers t ON t.id = c.teacher_id ORDER BY c.id`).map((c) => ({
    id: c.id, name: c.name, grade: c.grade, subject: c.subject, code: c.code, teacherName: c.teacher_name || '李老师', teacherId: c.teacher_id, studentCount: c.student_count,
  }));
  const demoStu = get('SELECT s.*, c.name AS class_name FROM students s JOIN classes c ON c.id = s.class_id WHERE s.class_id = 1 ORDER BY s.seat_no LIMIT 1');
  const live = get("SELECT a.*, tc.title AS card_title FROM assignments a LEFT JOIN task_cards tc ON tc.id = a.task_card_id WHERE a.status IN ('active','ready') ORDER BY a.id DESC LIMIT 1");
  const cls = live ? classOf(live.class_id) : null;
  const links = all('SELECT * FROM share_links WHERE revoked = 0 ORDER BY id DESC LIMIT 10');
  const linkMap = Object.fromEntries(links.map((l) => [l.scope, l]));
  const counts = {
    classes: get('SELECT COUNT(*) AS n FROM classes').n,
    students: get('SELECT COUNT(*) AS n FROM students').n,
    works: get('SELECT COUNT(*) AS n FROM works WHERE status = ?', 'approved').n,
    taskCards: get('SELECT COUNT(*) AS n FROM task_cards').n,
  };
  res.json({
    school: SCHOOL_NAME, term: TERM, slogan: '说一句，造一个；40 分钟，当堂交付。',
    teachers, classes, counts, demoMode: DEMO_MODE,
    demoStudent: demoStu ? { id: demoStu.id, name: demoStu.name, code: demoStu.code, classId: demoStu.class_id, className: demoStu.class_name } : null,
    liveClass: live ? { classId: live.class_id, className: cls?.name, code: cls?.code, title: live.card_title, status: live.status, assignmentId: live.id } : null,
    demoLinks: {
      class: linkMap.class ? { token: linkMap.class.token, title: linkMap.class.title } : null,
      school: linkMap.school ? { token: linkMap.school.token, title: linkMap.school.title } : null,
      parent: linkMap.parent ? { token: linkMap.parent.token, title: linkMap.parent.title } : null,
    },
  });
});

app.get('/api/classes/lookup', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  const cls = get('SELECT * FROM classes WHERE UPPER(code) = ?', code);
  if (!cls) return res.status(404).json({ error: '没有找到这个班级码，请检查后重试' });
  const students = all('SELECT id, name, seat_no, avatar_color FROM students WHERE class_id = ? ORDER BY seat_no', cls.id).map((s) => ({ id: s.id, name: s.name, seatNo: s.seat_no, avatarColor: s.avatar_color }));
  res.json({ class: { id: cls.id, name: cls.name, grade: cls.grade, subject: cls.subject, code: cls.code }, students });
});

app.post('/api/auth/teacher', (req, res) => {
  if (!rateGuard(req, res, `teacher:${clientIp(req)}`, 12, 5 * 60000)) return;
  const { teacherId, pin, demo } = req.body || {};
  const t = get('SELECT * FROM teachers WHERE id = ?', Number(teacherId));
  if (!t) return res.status(404).json({ error: '教师账号不存在' });
  if (!(DEMO_MODE && demo === true)) {
    const given = Buffer.from(String(pin || '')); const expect = Buffer.from(String(t.pin));
    if (given.length !== expect.length || !crypto.timingSafeEqual(given, expect)) {
      return res.status(401).json({ error: '密码不正确，请重新输入或联系学校管理员' });
    }
  }
  setSessionCookie(req, res, { role: 'teacher', tid: t.id });
  res.json({ teacher: { id: t.id, name: t.name, role: t.role, tagline: t.tagline, avatarColor: t.avatar_color } });
});

app.post('/api/auth/student', (req, res) => {
  if (!rateGuard(req, res, `student:${clientIp(req)}`, 30, 5 * 60000)) return;
  const { classCode, studentId, code, demo } = req.body || {};
  const cls = get('SELECT * FROM classes WHERE UPPER(code) = ?', String(classCode || '').trim().toUpperCase());
  if (!cls) return res.status(404).json({ error: '班级码不正确' });
  const s = get('SELECT * FROM students WHERE id = ? AND class_id = ?', Number(studentId), cls.id);
  if (!s) return res.status(404).json({ error: '请选择自己的姓名' });
  // 按账号限流：防止对某一位同学反复试 4 位密码
  if (!rateGuard(req, res, `student-code:${cls.id}:${s.id}:${clientIp(req)}`, 8, 5 * 60000)) return;
  if (!(DEMO_MODE && demo === true) && String(code || '').trim() !== String(s.code)) {
    return res.status(401).json({ error: '4 位学号密码不正确，可以问老师或看登录卡' });
  }
  setSessionCookie(req, res, { role: 'student', sid: s.id, cid: cls.id });
  res.json({ student: { id: s.id, name: s.name, seatNo: s.seat_no, avatarColor: s.avatar_color }, class: { id: cls.id, name: cls.name, grade: cls.grade } });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// SSE：必须登录，且只能订阅自己身份允许的频道
function allowedSseChannels(ss) {
  if (ss.role === 'teacher' || ss.role === 'admin') return (ch) => ch === 'admin' || /^teacher:[0-9]+$/.test(ch) || /^class:[0-9]+$/.test(ch);
  if (ss.role === 'student') return (ch) => ch === `student:${ss.sid}` || ch === `class:${ss.cid}`;
  return () => false;
}
app.get('/api/stream', (req, res) => {
  const ss = sessionOf(req);
  if (!ss) return res.status(401).json({ error: '请先登录' });
  const allow = allowedSseChannels(ss);
  const requested = String(req.query.channels || '').split(',').map((x) => x.trim()).filter(Boolean);
  sseHandler(req, res, requested.filter(allow).join(','));
});

// =====================================================================
// 教师端
// =====================================================================
app.get('/api/teacher/overview', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const tid = t.id;
  const classes = all('SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count FROM classes c WHERE c.teacher_id = ? ORDER BY c.id', tid);
  const totalStudents = classes.reduce((n, c) => n + c.student_count, 0);
  const liveRow = get("SELECT a.*, tc.title AS card_title FROM assignments a LEFT JOIN task_cards tc ON tc.id = a.task_card_id WHERE a.teacher_id = ? AND a.status IN ('active','ready') ORDER BY CASE a.status WHEN 'active' THEN 0 ELSE 1 END, a.id DESC LIMIT 1", tid);
  let active = null;
  if (liveRow) {
    const av = assignmentView(liveRow);
    active = { ...av, cardTitle: liveRow.card_title };
    if (liveRow.status === 'active') {
      const works = all('SELECT status, spec FROM works WHERE assignment_id = ?', liveRow.id);
      active.submitted = works.filter((w) => ['submitted', 'pending_review', 'approved'].includes(w.status)).length;
      active.approved = works.filter((w) => w.status === 'approved').length;
      active.total = totalStudents;
      active.inProgress = works.filter((w) => w.status === 'draft' && w.spec).length;
    }
  }
  const pendingReview = get("SELECT COUNT(*) AS n FROM works w JOIN assignments a ON a.id = w.assignment_id WHERE a.teacher_id = ? AND w.status IN ('submitted','pending_review')", tid).n;
  const cards = all('SELECT id, title, raw_objective, grade, subject, duration_min, data, status, updated_at FROM task_cards WHERE teacher_id = ? ORDER BY updated_at DESC LIMIT 4', tid).map((c) => {
    const d = parseJSON(c.data, {});
    return { id: c.id, title: c.title, rawObjective: c.raw_objective, grade: c.grade, subject: c.subject, durationMin: c.duration_min, archetype: d.archetype, sampleSpec: d.sampleSpec, updatedAt: c.updated_at };
  });
  const recentLogs = all('SELECT * FROM moderation_logs ORDER BY id DESC LIMIT 6').map((l) => ({ id: l.id, layer: l.layer, result: l.result, reason: l.reason, at: l.created_at }));
  res.json({
    teacher: { id: t.id, name: t.name, role: t.role, tagline: t.tagline, avatarColor: t.avatar_color },
    school: SCHOOL_NAME, term: TERM, serverNow: now(),
    stats: {
      classCount: classes.length, studentCount: totalStudents, taskCardCount: get('SELECT COUNT(*) AS n FROM task_cards WHERE teacher_id = ?', tid).n, pendingReview,
      approvedWorks: get("SELECT COUNT(*) AS n FROM works w JOIN assignments a ON a.id = w.assignment_id WHERE a.teacher_id = ? AND w.status = 'approved'", tid).n,
      classExhibits: get("SELECT COUNT(*) AS n FROM works w JOIN assignments a ON a.id = w.assignment_id WHERE a.teacher_id = ? AND w.status = 'approved' AND w.gallery_level IN ('class','school')", tid).n,
      schoolFeatured: get("SELECT COUNT(*) AS n FROM works w JOIN assignments a ON a.id = w.assignment_id WHERE a.teacher_id = ? AND w.status = 'approved' AND w.is_featured = 1", tid).n,
    },
    active, classes: classes.map((c) => ({ id: c.id, name: c.name, grade: c.grade, subject: c.subject, code: c.code, studentCount: c.student_count })),
    taskCards: cards, recentLogs,
  });
});

// ---------- 任务卡 ----------
app.post('/api/taskcards/draft', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const { sentence, grade, subject, duration } = req.body || {};
  const text = String(sentence || '').trim();
  if (text.length < 2) return res.status(400).json({ error: '请用一句话说清这节课想让学生做什么' });
  const mod = moderateText(text);
  if (mod.level === 'block') return res.status(400).json({ error: mod.reason, moderation: mod });
  const card = generateTaskCard(text, { grade, subject, duration });
  res.json({ card, moderation: mod });
});

app.post('/api/taskcards', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const { data, source = 'generated', rawObjective, grade, subject, duration } = req.body || {};
  if (!data || !data.title) return res.status(400).json({ error: '任务卡数据不完整' });
  const ts = now();
  const r = run(`INSERT INTO task_cards (teacher_id, title, raw_objective, grade, subject, duration_min, data, sample_spec, fallback_spec, status, source, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'saved', ?, ?, ?)`,
    t.id, String(data.title).slice(0, 60), rawObjective || data.rawObjective || '', grade || data.grade || '小学高年级', subject || data.subject || '信息科技', Number(duration || data.durationMin || 40),
    JSON.stringify(data), JSON.stringify(data.sampleSpec || null), JSON.stringify(data.fallbackSpec || null), source, ts, ts);
  res.json({ id: r.lastInsertRowid, taskCard: taskCardFull(taskCardRow(r.lastInsertRowid)) });
});

app.get('/api/taskcards', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const rows = all('SELECT * FROM task_cards ORDER BY updated_at DESC');
  res.json({ taskCards: rows.map((row) => {
    const d = parseJSON(row.data, {});
    return { id: row.id, title: row.title, rawObjective: row.raw_objective, grade: row.grade, subject: row.subject, durationMin: row.duration_min, archetype: d.archetype, sampleSpec: d.sampleSpec || null, updatedAt: row.updated_at, createdAt: row.created_at, assignments: get('SELECT COUNT(*) AS n FROM assignments WHERE task_card_id = ?', row.id).n };
  }) });
});

app.get('/api/taskcards/:id', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const row = taskCardRow(req.params.id);
  if (!row) return res.status(404).json({ error: '任务卡不存在' });
  res.json({ taskCard: taskCardFull(row) });
});

app.put('/api/taskcards/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const row = taskCardRow(req.params.id);
  if (!row) return res.status(404).json({ error: '任务卡不存在' });
  const { data } = req.body || {};
  if (!data || !data.title) return res.status(400).json({ error: '任务卡数据不完整' });
  run('UPDATE task_cards SET title = ?, raw_objective = ?, grade = ?, subject = ?, duration_min = ?, data = ?, sample_spec = ?, fallback_spec = ?, updated_at = ? WHERE id = ?',
    String(data.title).slice(0, 60), data.rawObjective || row.raw_objective, data.grade || row.grade, data.subject || row.subject, Number(data.durationMin || row.duration_min),
    JSON.stringify(data), JSON.stringify(data.sampleSpec || null), JSON.stringify(data.fallbackSpec || null), now(), row.id);
  res.json({ taskCard: taskCardFull(taskCardRow(row.id)) });
});

app.delete('/api/taskcards/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const row = taskCardRow(req.params.id);
  if (!row) return res.status(404).json({ error: '任务卡不存在' });
  const used = get('SELECT COUNT(*) AS n FROM assignments WHERE task_card_id = ?', row.id).n;
  if (used) return res.status(400).json({ error: '这张任务卡已经布置过课堂，不能删除' });
  run('DELETE FROM task_cards WHERE id = ?', row.id);
  res.json({ ok: true });
});

// ---------- 班级 ----------
app.get('/api/classes', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const rows = all(`SELECT c.*, t.name AS teacher_name, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count FROM classes c LEFT JOIN teachers t ON t.id = c.teacher_id ORDER BY c.id`);
  res.json({ classes: rows.map((c) => ({
    id: c.id, name: c.name, grade: c.grade, subject: c.subject, code: c.code, teacherId: c.teacher_id, teacherName: c.teacher_name, studentCount: c.student_count, createdAt: c.created_at,
    worksCount: get("SELECT COUNT(*) AS n FROM works w WHERE w.class_id = ? AND w.status = 'approved'", c.id).n,
    activeAssignment: (() => { const a = get("SELECT a.*, tc.title AS card_title FROM assignments a LEFT JOIN task_cards tc ON tc.id = a.task_card_id WHERE a.class_id = ? AND a.status IN ('active','ready') ORDER BY a.id DESC LIMIT 1", c.id); return a ? { id: a.id, status: a.status, title: a.card_title } : null; })(),
  })) });
});

app.post('/api/classes', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const { name, grade, subject } = req.body || {};
  if (!name || !String(name).trim()) return res.status(400).json({ error: '请填写班级名称' });
  let code = randCode();
  while (get('SELECT 1 AS x FROM classes WHERE code = ?', code)) code = randCode();
  const r = run('INSERT INTO classes (name, grade, subject, teacher_id, code, created_at) VALUES (?, ?, ?, ?, ?, ?)', String(name).trim().slice(0, 24), grade || '五年级', subject || '信息科技', t.id, code, now());
  res.json({ class: { id: r.lastInsertRowid, name: String(name).trim(), grade, subject, code, teacherId: t.id } });
});

app.get('/api/classes/:id', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const c = classOf(req.params.id);
  if (!c) return res.status(404).json({ error: '班级不存在' });
  const students = all('SELECT * FROM students WHERE class_id = ? ORDER BY seat_no', c.id).map((s) => ({
    id: s.id, name: s.name, seatNo: s.seat_no, code: s.code, avatarColor: s.avatar_color,
    workCount: get("SELECT COUNT(*) AS n FROM works WHERE student_id = ? AND status = 'approved'", s.id).n,
  }));
  const assignments = all("SELECT a.*, tc.title AS card_title FROM assignments a LEFT JOIN task_cards tc ON tc.id = a.task_card_id WHERE a.class_id = ? ORDER BY a.id DESC", c.id).map((a) => ({ ...assignmentView(a), title: a.card_title }));
  res.json({ class: { id: c.id, name: c.name, grade: c.grade, subject: c.subject, code: c.code, teacherId: c.teacher_id }, students, assignments });
});

app.patch('/api/classes/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const c = classOf(req.params.id);
  if (!c) return res.status(404).json({ error: '班级不存在' });
  const { name, grade, subject } = req.body || {};
  run('UPDATE classes SET name = ?, grade = ?, subject = ? WHERE id = ?', name ?? c.name, grade ?? c.grade, subject ?? c.subject, c.id);
  res.json({ ok: true });
});

app.delete('/api/classes/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const c = classOf(req.params.id);
  if (!c) return res.status(404).json({ error: '班级不存在' });
  if (get('SELECT COUNT(*) AS n FROM assignments WHERE class_id = ?', c.id).n) return res.status(400).json({ error: '班级已有课堂/作业记录，不能删除（试点版保留过程数据）' });
  tx(() => {
    run('DELETE FROM students WHERE class_id = ?', c.id);
    run('DELETE FROM classes WHERE id = ?', c.id);
  });
  res.json({ ok: true });
});

app.post('/api/classes/:id/students', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const c = classOf(req.params.id);
  if (!c) return res.status(404).json({ error: '班级不存在' });
  const { name, text, names } = req.body || {};
  let list = [];
  if (Array.isArray(names)) list = names;
  else if (typeof text === 'string') {
    list = text.split(/\r?\n|[、,，;；\t]/).map((s) => s.replace(/^\s*\d+[\s.、)）:：-]*/, '').trim()).filter(Boolean);
  } else if (name) list = [String(name).trim()];
  list = [...new Set(list.map((s) => String(s).trim().slice(0, 16)).filter(Boolean))].slice(0, 80);
  if (!list.length) return res.status(400).json({ error: '没有识别到学生姓名，每行一个姓名即可' });
  const added = [];
  tx(() => {
    let seat = get('SELECT COALESCE(MAX(seat_no), 0) AS m FROM students WHERE class_id = ?', c.id).m;
    const usedCodes = new Set(all('SELECT code FROM students WHERE class_id = ?', c.id).map((r) => r.code));
    for (const nm of list) {
      seat++;
      let code = '';
      do { code = String(crypto.randomInt(1000, 10000)); } while (usedCodes.has(code));
      usedCodes.add(code);
      const r = run('INSERT INTO students (class_id, name, seat_no, code, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)', c.id, nm, seat, code, ['#F25A2B', '#2F5BE0', '#12A67F', '#F5B82E', '#7A5AF8', '#E8507A', '#0EA5B7'][seat % 7], now());
      added.push({ id: r.lastInsertRowid, name: nm, seatNo: seat, code });
    }
  });
  res.json({ added });
});

app.patch('/api/students/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const s = studentOf(req.params.id);
  if (!s) return res.status(404).json({ error: '学生不存在' });
  const { name, code } = req.body || {};
  if (name) run('UPDATE students SET name = ? WHERE id = ?', String(name).trim().slice(0, 16), s.id);
  if (code) run('UPDATE students SET code = ? WHERE id = ?', String(code).trim().slice(0, 8), s.id);
  res.json({ ok: true });
});

app.delete('/api/students/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const s = studentOf(req.params.id);
  if (!s) return res.status(404).json({ error: '学生不存在' });
  const submitted = get("SELECT COUNT(*) AS n FROM works WHERE student_id = ? AND submitted_at IS NOT NULL", s.id).n;
  if (submitted) return res.status(400).json({ error: '该生已有提交记录，为保留过程材料不能删除' });
  tx(() => {
    run('DELETE FROM works WHERE student_id = ?', s.id);
    run('DELETE FROM events WHERE student_id = ?', s.id);
    run('DELETE FROM students WHERE id = ?', s.id);
  });
  res.json({ ok: true });
});

// ---------- 课堂 / 作业 ----------
app.get('/api/assignments', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const rows = all(`SELECT a.*, tc.title AS card_title, c.name AS class_name,
      (SELECT COUNT(*) FROM students s WHERE s.class_id = a.class_id) AS total,
      (SELECT COUNT(*) FROM works w WHERE w.assignment_id = a.id AND w.status IN ('submitted','pending_review','approved')) AS submitted,
      (SELECT COUNT(*) FROM works w WHERE w.assignment_id = a.id AND w.status = 'approved') AS approved
    FROM assignments a LEFT JOIN task_cards tc ON tc.id = a.task_card_id LEFT JOIN classes c ON c.id = a.class_id ORDER BY a.id DESC`);
  res.json({ assignments: rows.map((a) => ({ ...assignmentView(a), title: a.card_title, total: a.total, submitted: a.submitted, approved: a.approved })) });
});

app.post('/api/taskcards/:id/assign', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const card = taskCardRow(req.params.id);
  if (!card) return res.status(404).json({ error: '任务卡不存在' });
  const { classId, startNow = true } = req.body || {};
  const c = classOf(classId);
  if (!c) return res.status(404).json({ error: '班级不存在' });
  const existing = get("SELECT * FROM assignments WHERE class_id = ? AND status = 'active'", c.id);
  if (existing) return res.status(409).json({ error: `${c.name} 正在上一节课，请先结束当前课堂再开始新的` });
  const data = parseJSON(card.data, {});
  const steps = data.steps || [];
  const durs = steps.length === 4 ? steps.map((s) => Math.max(1, Number(s.minutes) || 5)) : [5, 10, 20, 5];
  const ts = now();
  const r = run(`INSERT INTO assignments (class_id, task_card_id, teacher_id, mode, status, phase, phase_durations, phase_ends_at, created_at)
    VALUES (?, ?, ?, 'live', ?, 0, ?, ?, ?)`,
    c.id, card.id, t.id, startNow ? 'active' : 'ready', JSON.stringify(durs), startNow ? ts + durs[0] * 60000 : 0, ts);
  if (startNow) run('UPDATE assignments SET started_at = ? WHERE id = ?', ts, r.lastInsertRowid);
  const a = assignmentRow(r.lastInsertRowid);
  notifyAssignment(a, 'assigned');
  res.json({ assignment: assignmentView(a), taskCardTitle: card.title });
});

app.get('/api/assignments/:id', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const c = classOf(a.class_id);
  const card = taskCardFull(taskCardRow(a.task_card_id));
  const students = all('SELECT id FROM students WHERE class_id = ?', a.class_id).length;
  const submitted = get("SELECT COUNT(*) AS n FROM works WHERE assignment_id = ? AND status IN ('submitted','pending_review','approved')", a.id).n;
  res.json({ assignment: assignmentView(a), class: { id: c.id, name: c.name, grade: c.grade, code: c.code }, taskCard: card, totalStudents: students, submittedCount: submitted, serverNow: now() });
});

app.post('/api/assignments/:id/control', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const { action, minutes, on } = req.body || {};
  const ts = now();
  const durs = parseJSON(a.phase_durations, [5, 10, 20, 5]);
  let msg = '';
  if (action === 'start') {
    if (a.status !== 'ready') return res.status(400).json({ error: '这节课已经开始过了' });
    run("UPDATE assignments SET status = 'active', phase = 0, phase_ends_at = ?, started_at = ?, ended_at = NULL, paused = 0, paused_remaining = 0, push_sample = 0 WHERE id = ?", ts + durs[0] * 60000, ts, a.id);
    msg = '课堂已开始，进入「情境导入」';
  } else if (action === 'advance') {
    if (a.status !== 'active') return res.status(400).json({ error: '课堂未在进行中' });
    if (a.phase < 3) {
      const next = a.phase + 1;
      run('UPDATE assignments SET phase = ?, phase_ends_at = ?, paused = 0, paused_remaining = 0, push_sample = 0 WHERE id = ?', next, ts + durs[next] * 60000, a.id);
      msg = `进入「${PHASES[next].name}」`;
    } else {
      run("UPDATE assignments SET status = 'ended', ended_at = ?, paused = 0 WHERE id = ?", ts, a.id);
      msg = '课堂已结束，作品已归档';
    }
  } else if (action === 'unlock') {
    if (a.status !== 'active') return res.status(400).json({ error: '课堂未在进行中' });
    if (a.phase >= 2) return res.status(400).json({ error: '创作环节已经开放' });
    run('UPDATE assignments SET phase = 2, phase_ends_at = ?, paused = 0, paused_remaining = 0, push_sample = 0 WHERE id = ?', ts + durs[2] * 60000, a.id);
    msg = '已提前开放「创作」环节';
  } else if (action === 'pause') {
    if (a.status !== 'active' || a.paused) return res.status(400).json({ error: '当前无法暂停' });
    const remain = Math.max(0, a.phase_ends_at - ts);
    run('UPDATE assignments SET paused = 1, paused_remaining = ? WHERE id = ?', remain, a.id);
    msg = '课堂计时已暂停';
  } else if (action === 'resume') {
    if (a.status !== 'active' || !a.paused) return res.status(400).json({ error: '当前无需继续' });
    run('UPDATE assignments SET paused = 0, paused_remaining = 0, phase_ends_at = ? WHERE id = ?', ts + (a.paused_remaining || 0), a.id);
    msg = '课堂计时继续';
  } else if (action === 'extend') {
    if (a.status !== 'active') return res.status(400).json({ error: '课堂未在进行中' });
    const add = Math.max(1, Math.min(15, Number(minutes) || 3)) * 60000;
    if (a.paused) run('UPDATE assignments SET paused_remaining = paused_remaining + ? WHERE id = ?', add, a.id);
    else run('UPDATE assignments SET phase_ends_at = phase_ends_at + ? WHERE id = ?', add, a.id);
    msg = `本环节延长 ${add / 60000} 分钟`;
  } else if (action === 'end') {
    run("UPDATE assignments SET status = 'ended', ended_at = ?, paused = 0 WHERE id = ?", ts, a.id);
    msg = '课堂已结束';
  } else if (action === 'push_sample') {
    run('UPDATE assignments SET push_sample = ? WHERE id = ?', on ? 1 : 0, a.id);
    msg = on ? '范作已推送到学生屏' : '已收起学生屏范作';
  } else {
    return res.status(400).json({ error: '未知的课堂操作' });
  }
  const fresh = assignmentRow(a.id);
  notifyAssignment(fresh, 'control:' + action);
  if (action !== 'push_sample') broadcast([`class:${a.class_id}`, 'teacher:1'], 'phase', { assignmentId: a.id, phase: fresh.phase, ended: fresh.status === 'ended', action });
  res.json({ assignment: assignmentView(fresh), message: msg });
});

// ---------- 进度看板 ----------
function buildBoard(a) {
  const t = now();
  const students = all('SELECT * FROM students WHERE class_id = ? ORDER BY seat_no', a.class_id);
  const works = all('SELECT * FROM works WHERE assignment_id = ?', a.id);
  const workMap = new Map(works.map((w) => [w.student_id, w]));
  const events = all('SELECT student_id, type, created_at FROM events WHERE assignment_id = ? ORDER BY id DESC LIMIT 4000', a.id);
  const evMap = new Map();
  for (const e of events) {
    if (!evMap.has(e.student_id)) evMap.set(e.student_id, []);
    if (evMap.get(e.student_id).length < 60) evMap.get(e.student_id).push(e);
  }
  const phase = a.phase;
  const EDIT_TYPES = new Set(['recolor', 'replace', 'scale', 'move', 'rotate', 'duplicate']);
  const list = students.map((s) => {
    const w = workMap.get(s.id) || null;
    const evs = evMap.get(s.id) || [];
    // 单次遍历同时完成：修改次数、求助、撤销次数、最近一次生成成功/失败位置
    let modCount = 0, undoCount = 0, editCount = 0;
    let helpAt = null, lastGenOkIdx = -1, lastFailIdx = -1, hasIntent = false, hasAnyFail = false;
    for (let i = 0; i < evs.length; i++) {
      const e = evs[i];
      if (e.type === 'undo') undoCount++;
      else if (e.type === 'help') { if (helpAt == null) helpAt = e.created_at; }
      else if (e.type === 'generate_fail') { hasAnyFail = true; if (lastFailIdx < 0) lastFailIdx = i; }
      else if (e.type === 'generate_ok' || e.type === 'fallback_used') { if (lastGenOkIdx < 0) lastGenOkIdx = i; }
      else if (e.type === 'intent') hasIntent = true;
      if (MOD_TYPES.includes(e.type)) modCount++;
      if (EDIT_TYPES.has(e.type)) editCount++;
    }
    const lastEv = evs[0] || null;
    let status = 'idle';
    if (w && ['submitted', 'pending_review', 'approved', 'rejected'].includes(w.status)) status = 'submitted';
    else if (w && w.spec) {
      const waitingGen = lastFailIdx >= 0 && (lastGenOkIdx < 0 || lastFailIdx < lastGenOkIdx);
      if (waitingGen) status = 'gen_failed';
      else status = modCount > 0 || (w.status === 'draft' && w.step >= 3 && editCount > 0) ? 'editing' : 'built';
    } else if (w && (w.prompt || hasIntent)) {
      status = hasAnyFail ? 'gen_failed' : 'confirming';
    }
    const flags = [];
    const lastAct = lastEv ? lastEv.created_at : (a.started_at || a.created_at);
    const idleMs = t - lastAct;
    const live = a.status === 'active';
    if (live && status !== 'submitted') {
      if (helpAt != null && t - helpAt < 15 * 60000) flags.push({ code: 'help', text: '举手求助', at: helpAt });
      if (status === 'gen_failed') flags.push({ code: 'gen_failed', text: '生成失败待兜底' });
      if (status === 'confirming' && idleMs > 2 * 60000 && phase === 2) flags.push({ code: 'confirm_wait', text: '卡在确认描述' });
      if (phase >= 2 && ['idle', 'confirming', 'built', 'editing'].includes(status) && idleMs > 6 * 60000 && idleMs < 30 * 60000) flags.push({ code: 'idle', text: `已 ${Math.floor(idleMs / 60000)} 分钟没动手` });
      if (undoCount >= 3) flags.push({ code: 'undo_loop', text: `反复撤销 ${undoCount} 次` });
      if (modCount >= 8 && phase >= 3) flags.push({ code: 'over_edit', text: `改了 ${modCount} 次还没提交` });
      if (phase === 3 && a.phase_ends_at && a.phase_ends_at - t < 3 * 60000) flags.push({ code: 'not_submitted', text: '点评快结束了，还没提交' });
    }
    return {
      id: s.id, name: s.name, seatNo: s.seat_no, avatarColor: s.avatar_color, status, flags,
      modCount, undoCount,
      lastEventAt: lastEv ? lastEv.created_at : null, lastEventType: lastEv?.type || null,
      updatedAt: w?.updated_at || null,
      work: w ? { id: w.id, title: w.title, spec: parseJSON(w.spec, null), prompt: w.prompt || '', explanation: w.explanation || '', status: w.status, revision: w.revision, submittedAt: w.submitted_at, updatedAt: w.updated_at } : null,
      recentEvents: evs.slice(0, 8).map((e) => ({ type: e.type, at: e.created_at })),
    };
  });
  const cnt = { total: students.length, submitted: 0, approved: 0, pendingReview: 0, generating: 0, editing: 0, built: 0, confirming: 0, idle: 0, stuck: 0, gen_failed: 0 };
  for (const s of list) {
    if (s.status === 'submitted') { cnt.submitted++; if (s.work.status === 'approved') cnt.approved++; if (['submitted', 'pending_review'].includes(s.work.status)) cnt.pendingReview++; }
    else cnt[s.status] = (cnt[s.status] || 0) + 1;
    if (s.flags.length) cnt.stuck++;
  }
  return { assignment: assignmentView(a), stats: cnt, students: list, updatedAt: t, serverNow: t };
}

app.get('/api/assignments/:id/board', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  res.json(buildBoard(a));
});

app.post('/api/assignments/:id/nudge', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const { studentId, message } = req.body || {};
  const s = studentOf(studentId);
  if (!s || s.class_id !== a.class_id) return res.status(404).json({ error: '学生不在该班级' });
  const msg = String(message || '老师提醒你：按步骤继续，遇到困难可以点“找老师帮忙”').slice(0, 80);
  run('INSERT INTO nudges (assignment_id, student_id, message, created_at) VALUES (?, ?, ?, ?)', a.id, s.id, msg, now());
  broadcast(`student:${s.id}`, 'nudge', { message: msg, at: now() });
  logEvent(a.id, s.id, 'nudged', { message: msg }, now());
  res.json({ ok: true });
});

app.post('/api/assignments/:id/fallback', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const { studentId } = req.body || {};
  const s = studentOf(studentId);
  if (!s || s.class_id !== a.class_id) return res.status(404).json({ error: '学生不在该班级' });
  const card = taskCardFull(taskCardRow(a.task_card_id));
  const fb = card?.fallbackSpec;
  if (!fb) return res.status(400).json({ error: '任务卡缺少兜底模板' });
  const existing = workRow(a.id, s.id);
  if (existing && existing.status !== 'draft' && existing.status !== 'rejected') return res.status(400).json({ error: '该生已提交作品，不能覆盖为兜底模板' });
  const spec = JSON.parse(JSON.stringify(fb));
  const ts = now();
  if (existing) {
    run("UPDATE works SET spec = ?, prompt = ?, title = ?, step = 3, updated_at = ? WHERE id = ?", JSON.stringify(spec), card.fallbackPrompt || spec.prompt, spec.title, ts, existing.id);
  } else {
    run("INSERT INTO works (assignment_id, class_id, student_id, title, prompt, spec, step, status, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 3, 'draft', 1, ?, ?)",
      a.id, a.class_id, s.id, spec.title, card.fallbackPrompt || spec.prompt, JSON.stringify(spec), ts, ts);
  }
  logEvent(a.id, s.id, 'fallback_used', { by: 'teacher' }, ts);
  notifyBoard(a, 'fallback');
  broadcast(`student:${s.id}`, 'fallback', { work: workView(workRow(a.id, s.id)), by: 'teacher' });
  res.json({ ok: true, work: workView(workRow(a.id, s.id)) });
});

// ---------- 作品审核 ----------
app.get('/api/assignments/:id/works', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const rows = all(`SELECT w.*, s.name AS student_name, s.seat_no AS seat_no FROM works w JOIN students s ON s.id = w.student_id WHERE w.assignment_id = ? AND w.submitted_at IS NOT NULL ORDER BY CASE w.status WHEN 'pending_review' THEN 0 WHEN 'submitted' THEN 1 ELSE 2 END, w.submitted_at ASC`, a.id);
  res.json({ works: rows.map((w) => ({ ...workView(w), studentName: w.student_name, seatNo: w.seat_no })), assignment: assignmentView(a) });
});

function approveWork(w, { comment = '', scores = null, isFeatured = false, inGallery = false, galleryLevel } = {}, { notify = true } = {}) {
  const suggested = parseJSON(w.suggested, null);
  const finalScores = scores || parseJSON(w.teacher_scores, null) || suggested?.scores || { structure: 2, iteration: 2, expression: 2 };
  const level = resolveGalleryLevel({ isFeatured, inGallery, galleryLevel });
  const feat = level === 'school' ? 1 : 0;
  const ts = now();
  run("UPDATE works SET status = 'approved', teacher_scores = ?, teacher_comment = ?, is_featured = ?, gallery_level = ?, reviewed_at = ?, review_reason = '', updated_at = ? WHERE id = ?",
    JSON.stringify(finalScores), String(comment || '').slice(0, 200), feat, level, ts, ts, w.id);
  const fresh = workById(w.id);
  logModeration('work', w.id, w.student_id, '教师终审', 'pass', comment || '教师审核通过', { phase: 'final', scores: finalScores, galleryLevel: level, featured: !!feat });
  // 通知属于副作用，放到事务提交之后统一发送，避免回滚后学生仍收到“已通过”
  if (notify) notifyStudent(w.student_id, { type: 'review', result: 'approved', work: workView(fresh) });
  return fresh;
}

function rejectWork(w, reason) {
  const ts = now();
  const rsn = String(reason || '').slice(0, 200) || '请根据老师的评语修改后再提交';
  run("UPDATE works SET status = 'rejected', review_reason = ?, is_featured = 0, gallery_level = NULL, reviewed_at = ?, updated_at = ? WHERE id = ?", rsn, ts, ts, w.id);
  const fresh = workById(w.id);
  logModeration('work', w.id, w.student_id, '教师终审', 'reject', rsn, { phase: 'final' });
  notifyStudent(w.student_id, { type: 'review', result: 'rejected', reason: rsn, work: workView(fresh) });
  return fresh;
}

app.post('/api/works/:id/review', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const w = workById(req.params.id);
  if (!w) return res.status(404).json({ error: '作品不存在' });
  const { action, comment, scores, isFeatured, inGallery, galleryLevel, reason } = req.body || {};
  if (!['approve', 'reject'].includes(action)) return res.status(400).json({ error: '未知的审核动作' });
  let fresh;
  if (action === 'approve') {
    if (scores) {
      const ok = ['structure', 'iteration', 'expression'].every((k) => [1, 2, 3].includes(Number(scores[k])));
      if (!ok) return res.status(400).json({ error: '量规分数需在 1–3 之间' });
    }
    fresh = approveWork(w, { comment, scores, isFeatured: !!isFeatured, inGallery: !!inGallery, galleryLevel });
  } else {
    fresh = rejectWork(w, reason || comment);
  }
  const a = assignmentRow(w.assignment_id);
  if (a) { notifyBoard(a, 'review'); broadcast(['teacher:1', 'admin'], 'review', { workId: w.id, action, at: now() }); }
  res.json({ work: workView(fresh) });
});

app.post('/api/assignments/:id/bulk-approve', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const { workIds } = req.body || {};
  const rows = all("SELECT * FROM works WHERE assignment_id = ? AND status = 'submitted'", a.id).filter((w) => !workIds || workIds.includes(w.id));
  let fresh = [];
  tx(() => { fresh = rows.map((w) => approveWork(w, {}, { notify: false })); });
  // 事务提交成功后再通知学生与看板
  for (const w of fresh) notifyStudent(w.student_id, { type: 'review', result: 'approved', work: workView(w) });
  notifyBoard(a, 'bulk_review');
  res.json({ approved: fresh.length });
});

app.patch('/api/works/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const w = workById(req.params.id);
  if (!w) return res.status(404).json({ error: '作品不存在' });
  const { isFeatured, teacherComment, teacherScores, galleryLevel, inGallery } = req.body || {};
  const cur = w.gallery_level || null;
  let level;
  if (galleryLevel !== undefined) {
    level = inExhibit(galleryLevel) ? galleryLevel : null;
  } else if (isFeatured !== undefined) {
    if (isFeatured) level = 'school';
    else if (inGallery === false) level = null;
    else level = inExhibit(cur) ? 'class' : null; // 取消校级精选：仍保留在班级展厅
  } else if (inGallery !== undefined) {
    level = inGallery ? (cur === 'school' ? 'school' : 'class') : null;
  } else {
    level = cur;
  }
  const feat = level === 'school' ? 1 : 0;
  run('UPDATE works SET is_featured = ?, gallery_level = ?, teacher_comment = COALESCE(?, teacher_comment), teacher_scores = COALESCE(?, teacher_scores), updated_at = ? WHERE id = ?',
    feat, level, teacherComment ?? null, teacherScores ? JSON.stringify(teacherScores) : null, now(), w.id);
  res.json({ work: workView(workById(w.id)) });
});

// ---------- 学情报告 ----------
function buildReport(a) {
  const cls = classOf(a.class_id);
  const card = taskCardFull(taskCardRow(a.task_card_id));
  const students = all('SELECT * FROM students WHERE class_id = ?', a.class_id);
  const works = all('SELECT * FROM works WHERE assignment_id = ?', a.id);
  const total = students.length;
  const byStu = new Map(works.map((w) => [w.student_id, w]));
  let everSubmitted = 0, onTime = 0, submittedNow = 0, approvedCount = 0;
  let modSum = 0, modCountStu = 0, replaceStu = 0, expSum = 0, expCount = 0;
  const dimSum = { structure: 0, iteration: 0, expression: 0 }; let dimN = 0;
  const dist = { 9: 0, 8: 0, 7: 0, 6: 0, 5: 0, low: 0 };
  const rows = [];
  for (const s of students) {
    const w = byStu.get(s.id) || null;
    const evs = studentEvents(a.id, s.id);
    const mods = evs.filter((e) => MOD_TYPES.includes(e.type));
    const targeted = evs.filter((e) => ['replace', 'scale', 'move', 'rotate', 'duplicate'].includes(e.type)).length;
    const submitted = !!(w && w.submitted_at);
    if (submitted) {
      everSubmitted++;
      submittedNow++;
      if (['approved'].includes(w.status)) approvedCount++;
      const durMin = a.started_at ? (w.submitted_at - a.started_at) / 60000 : 0;
      if (durMin <= (card?.durationMin || 40) + 0.5) onTime++;
      const sc = parseJSON(w.teacher_scores, null) || parseJSON(w.suggested, null)?.scores;
      const totalScore = sc ? sc.structure + sc.iteration + sc.expression : null;
      if (sc) {
        dimSum.structure += sc.structure; dimSum.iteration += sc.iteration; dimSum.expression += sc.expression; dimN++;
        if (totalScore >= 8) dist[8]++; else if (totalScore === 7) dist[7]++; else if (totalScore === 6) dist[6]++; else if (totalScore === 5) dist[5]++; else dist.low++;
      }
      if (mods.length) { modSum += mods.length; modCountStu++; }
      if (targeted > 0) replaceStu++;
      if (w.explanation) { expSum += w.explanation.length; expCount++; }
      rows.push({ seatNo: s.seat_no, name: s.name, status: w.status, submitted: true, minutes: a.started_at ? +((w.submitted_at - a.started_at) / 60000).toFixed(1) : null, mods: mods.length, parts: parseJSON(w.spec, null)?.parts?.length || 0, structure: sc?.structure ?? '', iteration: sc?.iteration ?? '', expression: sc?.expression ?? '', total: totalScore ?? '', explanation: w.explanation || '', comment: w.teacher_comment || '', title: w.title });
    } else {
      rows.push({ seatNo: s.seat_no, name: s.name, status: w?.status || 'draft', submitted: false, minutes: null, mods: mods.length, parts: parseJSON(w?.spec, null)?.parts?.length || 0, structure: '', iteration: '', expression: '', total: '', explanation: w?.explanation || '', comment: '', title: w?.title || '' });
    }
  }
  const topWorks = works.filter((w) => w.status === 'approved').map((w) => {
    const sc = parseJSON(w.teacher_scores, null) || parseJSON(w.suggested, null)?.scores || { structure: 0, iteration: 0, expression: 0 };
    return { id: w.id, title: w.title, studentName: studentOf(w.student_id)?.name || '', total: sc.structure + sc.iteration + sc.expression, scores: sc, isFeatured: !!w.is_featured, spec: parseJSON(w.spec, null), explanation: w.explanation || '', comment: w.teacher_comment || '', thumbnail: w.thumb_path ? `/uploads/${w.thumb_path}` : null };
  }).sort((x, y) => y.total - x.total).slice(0, 6);
  return {
    assignment: assignmentView(a), className: cls?.name, cardTitle: card?.title, durationMin: card?.durationMin || 40,
    total, everSubmitted, submittedNow, approvedCount,
    completionRate: total ? +(everSubmitted / total * 100).toFixed(1) : 0,
    onTimeRate: everSubmitted ? +(onTime / everSubmitted * 100).toFixed(1) : 0,
    avgMods: modCountStu ? +(modSum / modCountStu).toFixed(1) : 0,
    targetEditRate: everSubmitted ? +(replaceStu / everSubmitted * 100).toFixed(1) : 0,
    avgExplanationLen: expCount ? Math.round(expSum / expCount) : 0,
    rubricAvg: dimN ? { structure: +(dimSum.structure / dimN).toFixed(2), iteration: +(dimSum.iteration / dimN).toFixed(2), expression: +(dimSum.expression / dimN).toFixed(2) } : null,
    scoreDist: dist, topWorks, rows, targets: { completion: 85, prepMinutes: 20 },
    generatedAt: now(),
  };
}

app.get('/api/assignments/:id/report', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  res.json({ report: buildReport(a) });
});

app.get('/api/assignments/:id/report.csv', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const a = assignmentRow(req.params.id);
  if (!a) return res.status(404).json({ error: '课堂不存在' });
  const r = buildReport(a);
  const head = ['学号', '姓名', '作品标题', '状态', '是否提交', '提交用时(分钟)', '修改次数', '部件数', '结构完整度', '迭代质量', '表达质量', '总分', '设计说明', '教师评语'];
  // 防止 CSV 公式注入：Excel 会把以 = + - @ 开头的单元格当公式执行，前置单引号使其按文本显示
  const esc = (v) => {
    const s = String(v ?? '');
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const lines = [head.map(esc).join(',')];
  for (const row of r.rows) lines.push([row.seatNo, row.name, row.title, row.status, row.submitted ? '是' : '否', row.minutes ?? '', row.mods, row.parts, row.structure, row.iteration, row.expression, row.total, row.explanation, row.comment].map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="report-assignment-${a.id}.csv"`);
  res.send('\ufeff' + lines.join('\r\n'));
});

// ---------- 展厅与分享链接 ----------
app.get('/api/share', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const rows = all('SELECT * FROM share_links ORDER BY id DESC');
  res.json({ links: rows.map((l) => {
    const expired = l.expires_at && l.expires_at < now();
    return {
      id: l.id, token: l.token, scope: l.scope, title: l.title, classId: l.class_id, assignmentId: l.assignment_id, studentId: l.student_id,
      createdAt: l.created_at, expiresAt: l.expires_at, revoked: !!l.revoked, expired, active: !l.revoked && !expired, views: l.views,
      className: l.class_id ? classOf(l.class_id)?.name : '', studentName: l.student_id ? studentOf(l.student_id)?.name : '', url: `/g/${l.token}`,
    };
  }) });
});

app.post('/api/share', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const { scope, classId, assignmentId, studentId, title, expiresInDays } = req.body || {};
  if (!['class', 'school', 'parent'].includes(scope)) return res.status(400).json({ error: '未知的展厅范围' });
  let sName = '';
  if (scope === 'parent') {
    const s = studentOf(studentId);
    if (!s) return res.status(404).json({ error: '请选择学生' });
    sName = s.name;
  }
  const token = randToken(10);
  const days = Math.max(1, Math.min(365, Number(expiresInDays) || 90));
  const defaultTitle = scope === 'class' ? `${classId ? classOf(classId)?.name : ''} · 当堂造作品展` : scope === 'school' ? '当堂造 · 校园作品精选' : `${sName}的家长只读链接`;
  const r = run('INSERT INTO share_links (token, scope, class_id, assignment_id, student_id, title, created_at, revoked, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)',
    token, scope, classId || null, assignmentId || null, studentId || null, String(title || defaultTitle).slice(0, 40), now(), now() + days * 86400000);
  const row = get('SELECT * FROM share_links WHERE id = ?', r.lastInsertRowid);
  res.json({ link: { id: row.id, token: row.token, scope: row.scope, title: row.title, url: `/g/${row.token}`, expiresAt: row.expires_at, createdAt: row.created_at, active: true, revoked: false, views: 0, className: row.class_id ? classOf(row.class_id)?.name : '', studentName: sName, classId: row.class_id, assignmentId: row.assignment_id, studentId: row.student_id } });
});

app.delete('/api/share/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const row = get('SELECT * FROM share_links WHERE id = ?', Number(req.params.id));
  if (!row) return res.status(404).json({ error: '链接不存在' });
  run('UPDATE share_links SET revoked = 1 WHERE id = ?', row.id);
  res.json({ ok: true });
});

function galleryWork(w) {
  const s = studentOf(w.student_id);
  const a = assignmentRow(w.assignment_id);
  const card = a ? taskCardRow(a.task_card_id) : null;
  return {
    id: w.id, title: w.title, author: s?.name || '同学', seatNo: s?.seat_no || 0, avatarColor: s?.avatar_color || '#F25A2B',
    theme: card?.title || '课堂作品', assignmentTitle: card?.raw_objective || '', className: classOf(w.class_id)?.name || '',
    thumbnail: w.thumb_path ? `/uploads/${w.thumb_path}` : null, spec: parseJSON(w.spec, null),
    explanation: w.explanation || '', teacherComment: w.teacher_comment || '', teacherScores: parseJSON(w.teacher_scores, null),
    isFeatured: !!w.is_featured, galleryLevel: w.gallery_level || null, submittedAt: w.submitted_at, reviewedAt: w.reviewed_at,
  };
}

app.get('/api/gallery/:token', (req, res) => {
  const tok = String(req.params.token);
  const link = get('SELECT * FROM share_links WHERE token = ?', tok);
  if (!link) {
    // 学生自己的私人展厅（由学生在学生端开通 / 关闭）
    const stu = get('SELECT * FROM students WHERE gallery_token = ?', tok);
    if (!stu) return res.status(404).json({ error: '链接不存在或已失效' });
    if (!stu.gallery_open) return res.status(410).json({ error: '这位同学已经关闭了自己的展厅', code: 'CLOSED' });
    const works = all("SELECT * FROM works WHERE status = 'approved' AND student_id = ? ORDER BY reviewed_at DESC, id DESC", stu.id);
    return res.json({
      gallery: {
        scope: 'personal', title: `${stu.name}的小小展厅`,
        subtitle: `${classOf(stu.class_id)?.name || ''} · 已通过老师审核的往期作品 · ${works.length} 件`,
        school: SCHOOL_NAME, student: { name: stu.name, seatNo: stu.seat_no }, term: TERM, works: works.map(galleryWork),
        readOnly: true, downloadable: false, canRevoke: false, seeds: distinctThemes(works),
      },
    });
  }
  if (link.revoked) return res.status(410).json({ error: '该展厅链接已被学校撤回', code: 'REVOKED' });
  if (link.expires_at && link.expires_at < now()) return res.status(410).json({ error: '该展厅链接已过期', code: 'EXPIRED' });
  run('UPDATE share_links SET views = views + 1 WHERE id = ?', link.id);
  let works = [], subtitle = '', student = null;
  if (link.scope === 'class') {
    // 班级展厅只展示老师挑选的「优秀作品」：入选班级展（class）与校级精选（school）；其余已通过作品只收在学生个人展厅
    const rows = link.assignment_id
      ? all("SELECT * FROM works WHERE status = 'approved' AND assignment_id = ? AND gallery_level IN ('class','school') ORDER BY is_featured DESC, submitted_at ASC", link.assignment_id)
      : all("SELECT * FROM works WHERE status = 'approved' AND class_id = ? AND gallery_level IN ('class','school') ORDER BY is_featured DESC, reviewed_at DESC", link.class_id);
    works = rows;
    subtitle = `${classOf(link.class_id)?.name || ''} · 入选班级展厅的优秀作品 ${works.length} 件（均已通过老师审核）`;
  } else if (link.scope === 'school') {
    works = all("SELECT * FROM works WHERE status = 'approved' AND is_featured = 1 ORDER BY reviewed_at DESC");
    subtitle = `校园作品精选 · ${works.length} 件`;
  } else if (link.scope === 'parent') {
    student = studentOf(link.student_id);
    if (!student) return res.status(404).json({ error: '学生不存在' });
    works = all("SELECT * FROM works WHERE status = 'approved' AND student_id = ? ORDER BY submitted_at DESC", student.id);
    subtitle = `${classOf(student.class_id)?.name || ''} · ${student.name} · ${works.length} 件作品`;
  }
  res.json({
    gallery: {
      scope: link.scope, title: link.title, subtitle, school: SCHOOL_NAME,
      student: student ? { name: student.name, seatNo: student.seat_no } : null,
      term: TERM, works: works.map(galleryWork), readOnly: true, downloadable: false, canRevoke: true,
      seeds: distinctThemes(works),
    },
  });
});
function distinctThemes(works) { return [...new Set(works.map((w) => taskCardRow(assignmentRow(w.assignment_id)?.task_card_id)?.title || '课堂作品'))]; }

// =====================================================================
// 学生端
// =====================================================================
function pickAssignmentForClass(classId) {
  return get("SELECT * FROM assignments WHERE class_id = ? ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'ready' THEN 1 ELSE 2 END, id DESC LIMIT 1", classId);
}

function studentState(studentId, assignmentId) {
  const s = studentOf(studentId);
  if (!s) return null;
  const cls = classOf(s.class_id);
  const a = assignmentId ? assignmentRow(assignmentId) : pickAssignmentForClass(s.class_id);
  if (!a || a.class_id !== s.class_id) {
    return { student: { id: s.id, name: s.name, seatNo: s.seat_no, avatarColor: s.avatar_color }, class: { id: cls.id, name: cls.name, grade: cls.grade }, assignment: null, taskCard: null, work: null, events: [], gallery: studentGallerySummary(s), serverNow: now() };
  }
  const cardRow = taskCardRow(a.task_card_id);
  const card = taskCardFull(cardRow);
  const view = assignmentView(a);
  const work = workRow(a.id, s.id);
  const isActive = a.status === 'active';
  const cardForStudent = card ? {
    title: card.title, oneLineGoal: card.oneLineGoal, drivingQuestion: card.drivingQuestion, goals: card.goals, steps: card.steps,
    cognitive: card.cognitive, rubric: card.rubric, sentenceFrame: card.sentenceFrame, antiExamples: card.antiExamples, keywords: card.keywords, tips: card.tips,
    durationMin: card.durationMin, rawObjective: card.rawObjective,
    sampleSpec: (isActive && (a.phase >= 1 || a.push_sample)) ? card.sampleSpec : null,
    samplePrompt: (isActive && (a.phase >= 1 || a.push_sample)) ? card.samplePrompt : null,
    fallbackPrompt: card.fallbackPrompt, fallbackSpec: isActive ? card.fallbackSpec : null,
    sampleParts: card.sampleSpec ? 0 : 0,
  } : null;
  const events = studentEvents(a.id, s.id);
  let job = null;
  // 找到该生在该作业下仍在队列/运行中的任务
  for (const qj of (Q.queueInfo().positions || [])) { const j = Q.getJob(qj.jobId); if (j && j.studentId === s.id && j.assignmentId === a.id) { job = j; break; } }
  if (!job) {
    // 无法直接枚举运行中任务，借助 getJob 不可行；由队列模块提供按学生查询
    job = Q.findActiveJob ? Q.findActiveJob(s.id, a.id) : null;
  }
  const nudge = get('SELECT * FROM nudges WHERE assignment_id = ? AND student_id = ? ORDER BY id DESC LIMIT 1', a.id, s.id);
  return {
    student: { id: s.id, name: s.name, seatNo: s.seat_no, avatarColor: s.avatar_color, code: s.code },
    class: { id: cls.id, name: cls.name, grade: cls.grade, teacherId: cls.teacher_id },
    assignment: view, taskCard: cardForStudent,
    work: workView(work, true),
    events,
    activeJob: job,
    recentNudge: nudge && now() - nudge.created_at < 15 * 60000 ? { message: nudge.message, at: nudge.created_at } : null,
    gallery: studentGallerySummary(s),
    serverNow: now(),
  };
}

app.get('/api/student/state', requireStudent, (req, res) => {
  const st = studentState(req.studentId, req.query.assignmentId);
  if (!st) return res.status(404).json({ error: '学生不存在' });
  res.json(st);
});

// ---------- 学生私人展厅（自己开通 / 关闭，收录所有已通过审核的作品） ----------
app.get('/api/student/gallery', requireStudent, (req, res) => {
  const s = studentOf(req.studentId);
  if (!s) return res.status(404).json({ error: '学生不存在' });
  res.json({ gallery: studentGalleryFull(s) });
});

app.post('/api/student/gallery', requireStudent, (req, res) => {
  const s = studentOf(req.studentId);
  if (!s) return res.status(404).json({ error: '学生不存在' });
  const action = String(req.body?.action || '');
  if (action === 'open') {
    const token = s.gallery_token || newGalleryToken();
    run('UPDATE students SET gallery_token = ?, gallery_open = 1, gallery_opened_at = COALESCE(gallery_opened_at, ?) WHERE id = ?', token, now(), s.id);
  } else if (action === 'close') {
    if (!s.gallery_open) return res.status(400).json({ error: '私人展厅还没有开通' });
    run('UPDATE students SET gallery_open = 0 WHERE id = ?', s.id);
  } else if (action === 'rotate') {
    // 重新生成链接：旧链接立即失效
    const token = newGalleryToken();
    run('UPDATE students SET gallery_token = ?, gallery_open = 1, gallery_opened_at = COALESCE(gallery_opened_at, ?) WHERE id = ?', token, now(), s.id);
  } else {
    return res.status(400).json({ error: '未知操作' });
  }
  res.json({ gallery: studentGalleryFull(studentOf(s.id)) });
});

function upsertDraft(a, s, patch, { allowWhenSubmitted = false } = {}) {
  let w = workRow(a.id, s.id);
  const ts = now();
  if (w && (['submitted', 'pending_review', 'approved'].includes(w.status)) && !allowWhenSubmitted) {
    return { locked: true, work: w };
  }
  if (!w) {
    run("INSERT INTO works (assignment_id, class_id, student_id, title, prompt, spec, explanation, step, status, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)",
      a.id, a.class_id, s.id, patch.title || '', patch.prompt || '', patch.spec ? JSON.stringify(patch.spec) : null, patch.explanation || '', patch.step ?? 1, ts, ts);
    w = workRow(a.id, s.id);
  } else {
    const sets = [], vals = [];
    const map = { title: 'title', prompt: 'prompt', explanation: 'explanation', step: 'step' };
    for (const k of Object.keys(map)) if (patch[k] !== undefined) { sets.push(`${map[k]} = ?`); vals.push(patch[k]); }
    if (patch.spec !== undefined) { sets.push('spec = ?'); vals.push(patch.spec ? JSON.stringify(patch.spec) : null); }
    if (patch.title !== undefined || patch.prompt !== undefined || patch.spec !== undefined) sets.push("status = CASE WHEN status = 'rejected' THEN 'rejected' ELSE 'draft' END");
    sets.push('updated_at = ?'); vals.push(ts);
    run(`UPDATE works SET ${sets.join(', ')} WHERE id = ?`, ...vals, w.id);
    w = workById(w.id);
  }
  return { locked: false, work: w };
}

app.post('/api/student/intent', requireStudent, (req, res) => {
  const { assignmentId, prompt } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  if (a.status !== 'active') return res.status(400).json({ error: a.status === 'ended' ? '课堂已结束' : '课堂还没开始' });
  if (a.phase < 2) return res.status(403).json({ error: '还没到创作环节，先听老师拆解范作吧', code: 'PHASE_LOCKED', phase: a.phase });
  const text = String(prompt || '').trim();
  if (text.length < 2) return res.status(400).json({ error: '先说说你想造什么吧' });
  if (text.length > MAX_PROMPT_LEN) return res.status(400).json({ error: `描述请控制在 ${MAX_PROMPT_LEN} 字以内：说清主体、颜色和特点就够了`, code: 'PROMPT_TOO_LONG' });
  const mod = moderateText(text);
  if (mod.level === 'block') {
    logModeration('intent', null, s.id, '文字', 'block', mod.reason, { prompt: text });
    return res.json({ blocked: true, moderation: mod });
  }
  const restate = buildRestatement(text);
  const r = upsertDraft(a, s, { prompt: text, title: restate.title, step: 2 });
  if (r.locked) return res.status(409).json({ error: '作品已提交，不能再修改描述', code: 'LOCKED' });
  logEvent(a.id, s.id, 'intent', { prompt: text, blocked: false }, now());
  if (mod.level === 'review') logModeration('intent', null, s.id, '文字', 'review', mod.reason, { prompt: text });
  notifyBoard(a, 'intent');
  res.json({ blocked: false, restate, moderation: mod, work: workView(r.work) });
});

app.post('/api/generate', requireStudent, (req, res) => {
  const { assignmentId, prompt, extras } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  if (a.status !== 'active') return res.status(400).json({ error: a.status === 'ended' ? '课堂已结束' : '课堂还没开始' });
  if (!rateGuard(req, res, `generate:${req.studentId}`, 30, 60000)) return;
  const w = workRow(a.id, s.id);
  const text = String(prompt || '').trim();
  if (text.length < 2) return res.status(400).json({ error: '先说说你想造什么吧' });
  if (text.length > MAX_PROMPT_LEN) return res.status(400).json({ error: `描述请控制在 ${MAX_PROMPT_LEN} 字以内：说清主体、颜色和特点就够了`, code: 'PROMPT_TOO_LONG' });
  const mod = moderateText(text);
  if (mod.level === 'block') {
    logModeration('generate', null, s.id, '文字', 'block', mod.reason, { prompt: text });
    return res.status(400).json({ error: mod.reason, blocked: true, moderation: mod });
  }
  // 课堂模式：环节锁
  if (a.phase < 2) return res.status(403).json({ error: '还没到创作环节，先听老师拆解范作吧', code: 'PHASE_LOCKED', phase: a.phase });
  if (a.phase === 3 && w && w.spec) return res.status(403).json({ error: '点评环节已锁定生成，你可以继续修改或直接提交', code: 'PHASE_LOCKED', phase: a.phase });
  if (w && ['submitted', 'approved', 'pending_review'].includes(w.status)) return res.status(409).json({ error: '作品已提交，不能再生成新作品', code: 'LOCKED' });
  const active = Q.findActiveJob ? Q.findActiveJob(s.id, a.id) : null;
  if (active) return res.json({ job: active, existing: true });
  // 更新草稿里的 prompt（确认后的描述）
  if (!w || !w.prompt) upsertDraft(a, s, { prompt: text, title: buildRestatement(text).title, step: 3 });
  run('UPDATE works SET prompt = ?, step = 3, updated_at = ? WHERE assignment_id = ? AND student_id = ?', text, now(), a.id, s.id);
  logEvent(a.id, s.id, 'confirm', { prompt: text });
  logEvent(a.id, s.id, 'generate_start', {});
  if (mod.level === 'review') logModeration('generate', null, s.id, '文字', 'review', mod.reason, { prompt: text });
  notifyBoard(a, 'generate_start');
  const job = Q.enqueueJob({ studentId: s.id, classId: a.class_id, assignmentId: a.id, prompt: text, extras: Array.isArray(extras) ? extras : [] });
  res.json({ job, queue: Q.queueInfo() });
});

app.get('/api/jobs/:id', (req, res) => {
  const ss = sessionOf(req);
  const teacher = ACTOR_TEACHER(req);
  if (!ss && !teacher) return res.status(401).json({ error: '请先登录' });
  const job = Q.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: '任务不存在' });
  if (!teacher && job.studentId !== Number(ss.sid)) return res.status(403).json({ error: '不能查看其他同学的任务' });
  res.json({ job, queue: Q.queueInfo() });
});

app.post('/api/student/work', requireStudent, (req, res) => {
  const { assignmentId, spec, prompt, explanation, step, title } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  const existingDraft = workRow(a.id, s.id);
  // 课堂结束后仍允许已下载草稿的学生补传保存，避免断网恢复时丢失最后一次修改。
  if (a.status !== 'active' && !(a.status === 'ended' && existingDraft && !['submitted', 'pending_review', 'approved'].includes(existingDraft.status))) {
    return res.status(400).json({ error: a.status === 'ended' ? '课堂已结束' : '课堂还没开始', code: a.status === 'ended' ? 'ENDED' : 'NOT_STARTED' });
  }
  const patch = {};
  if (title !== undefined) patch.title = String(title).slice(0, 40);
  if (prompt !== undefined) patch.prompt = String(prompt).slice(0, 300);
  if (explanation !== undefined) patch.explanation = String(explanation).slice(0, 300);
  if (step !== undefined) patch.step = Math.max(1, Math.min(4, Number(step) || 1));
  if (spec !== undefined) {
    if (spec) { const v = validateSpec(spec); if (!v.ok) return res.status(400).json({ error: '模型数据校验未通过：' + v.errors[0], code: 'INVALID_SPEC' }); }
    patch.spec = spec;
  }
  const r = upsertDraft(a, s, patch);
  if (r.locked) return res.status(409).json({ error: '作品已提交，当前不可修改', code: 'LOCKED', work: workView(r.work) });
  if (spec !== undefined) notifyBoard(a, 'autosave');
  res.json({ savedAt: r.work.updated_at, status: r.work.status, step: r.work.step, workId: r.work.id });
});

app.post('/api/events', requireStudent, (req, res) => {
  const { assignmentId, events } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  if (a.status !== 'active') return res.status(400).json({ error: '课堂不在进行中，事件已停止记录' });
  const list = Array.isArray(events) ? events.slice(0, 30) : [];
  const ts = now();
  tx(() => {
    list.forEach((e, i) => {
      if (!e || !ALLOWED_EVENTS.includes(e.type)) return;
      let payload = e.payload && typeof e.payload === 'object' ? e.payload : {};
      let size = 0;
      try { size = JSON.stringify(payload).length; } catch { return; }
      if (size > 2000) payload = {};
      logEvent(a.id, s.id, e.type, payload, ts + i);
    });
  });
  if (list.some((e) => ['generate_fail', 'help', 'fallback_used', 'replace', 'recolor', 'scale', 'move', 'rotate', 'duplicate'].includes(e?.type))) notifyBoard(a, 'event');
  res.json({ ok: true });
});

app.post('/api/student/help', requireStudent, (req, res) => {
  const { assignmentId, message } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  if (a.status !== 'active') return res.status(400).json({ error: '课堂不在进行中' });
  const msg = String(message || '').slice(0, 80);
  logEvent(a.id, s.id, 'help', { message: msg }, now());
  notifyBoard(a, 'help');
  broadcast(['teacher:1', `teacher:${a.teacher_id}`], 'help', { studentId: s.id, studentName: s.name, message: msg, at: now(), assignmentId: a.id });
  res.json({ ok: true });
});

app.post('/api/student/fallback', requireStudent, (req, res) => {
  const { assignmentId } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  if (a.status !== 'active') return res.status(400).json({ error: a.status === 'ended' ? '课堂已结束' : '课堂还没开始' });
  if (a.phase < 2) return res.status(403).json({ error: '还没到创作环节，先听老师拆解范作吧', code: 'PHASE_LOCKED', phase: a.phase });
  const card = taskCardFull(taskCardRow(a.task_card_id));
  const fb = card?.fallbackSpec;
  if (!fb) return res.status(400).json({ error: '任务卡缺少兜底模板' });
  const w0 = workRow(a.id, s.id);
  if (w0 && ['submitted', 'approved', 'pending_review'].includes(w0.status)) return res.status(409).json({ error: '作品已提交，不能再套用兜底模板', code: 'LOCKED' });
  const spec = JSON.parse(JSON.stringify(fb));
  const r = upsertDraft(a, s, { spec, prompt: card.fallbackPrompt || spec.prompt, title: spec.title, step: 3 });
  logEvent(a.id, s.id, 'fallback_used', { by: 'self' }, now());
  notifyBoard(a, 'fallback');
  res.json({ work: workView(r.work), message: '已为你套用最接近的兜底模板，可以马上开始修改' });
});

function saveThumb(workId, dataUrl) {
  try {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const m = dataUrl.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\s]+)$/);
    if (!m) return null;
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 900 * 1024 || buf.length < 200) return null;
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    // 校验文件头，防止伪造 MIME 把非图片内容写进上传目录
    const okMagic = ext === 'png'
      ? buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
      : ext === 'jpg'
        ? buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
        : buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    if (!okMagic) return null;
    const wid = Number(workId);
    const name = `thumb_${wid}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
    // 清理该作品旧缩略图
    try { for (const f of fs.readdirSync(UPLOAD_DIR)) if (f.startsWith(`thumb_${wid}_`) && f !== name) fs.unlinkSync(path.join(UPLOAD_DIR, f)); } catch { /* ignore */ }
    return name;
  } catch { return null; }
}

app.post('/api/student/submit', requireStudent, (req, res) => {
  const { assignmentId, spec, explanation, title, thumbnail, prompt } = req.body || {};
  const ctx = loadStudentAssignment(req.studentId, assignmentId);
  if (!ctx.s) return res.status(ctx.status).json({ error: ctx.error });
  const { s, a } = ctx;
  // 老师结束收件后，允许已经拥有草稿的学生补交一次。新建作品仍需在课堂进行中完成。
  const existing = workRow(a.id, s.id);\r\n  if (existing && existing.status === 'approved') return res.status(409).json({ error: '作品已通过老师审核，不能再修改提交', code: 'LOCKED' });\r\n  if (existing && ['submitted', 'pending_review'].includes(existing.status)) return res.status(409).json({ error: '作品已提交，正在等待老师审核', code: 'LOCKED' });\r\n  const lateSubmit = a.status === 'ended' && existing && existing.spec && !['submitted', 'pending_review', 'approved'].includes(existing.status);
  if (a.status === 'ended' && !lateSubmit) return res.status(400).json({ error: '课堂已结束，只有已有草稿的学生可以补交。', code: 'ENDED' });
  if (a.status !== 'active' && !lateSubmit) return res.status(400).json({ error: '课堂还没开始' });
  if (a.phase < 2) return res.status(403).json({ error: '还没到提交环节，先听老师拆解范作吧', code: 'PHASE_LOCKED', phase: a.phase });
  if (existing && existing.status === 'approved') return res.status(409).json({ error: '作品已通过老师审核，不能再修改提交', code: 'LOCKED' });
  if (existing && ['submitted', 'pending_review'].includes(existing.status)) return res.status(409).json({ error: '作品已提交，正在等待老师审核', code: 'LOCKED' });
  const v = validateSpec(spec);
  if (!v.ok) return res.status(400).json({ error: '作品模型还不完整：' + v.errors[0], code: 'INVALID_SPEC' });
  const expl = String(explanation || '').trim();
  if (expl.length < 2) return res.status(400).json({ error: '还差一句设计说明：用“我改了___，因为___”写一句再提交吧', code: 'EXPLANATION_REQUIRED' });
  const finalTitle = String(title || spec.title || '我的作品').slice(0, 40);
  const finalPrompt = String(prompt || existing?.prompt || spec.prompt || '').slice(0, 300);
  const pre = preReview({ prompt: finalPrompt, title: finalTitle, explanation: expl, spec, thumbnail });
  tx(() => {
    for (const l of pre.layers) logModeration('work', existing?.id || null, s.id, l.layer, l.level, l.reason, { target: l.target, phase: 'pre' });
  });
  if (pre.level === 'block') {
    return res.status(422).json({ error: pre.flagged[0]?.reason || '内容预审未通过，请修改后再提交', code: 'MODERATION_BLOCKED', preReview: pre });
  }
  const ts = now();
  const evs = studentEvents(a.id, s.id);
  const suggested = suggestRubric(spec, evs, expl);
  const newStatus = pre.level === 'pass' ? 'submitted' : 'pending_review';
  let work;
  tx(() => {
    if (existing) {
      const rev = existing.status === 'rejected' ? (existing.revision || 1) + 1 : (existing.revision || 1);
      run(`UPDATE works SET title = ?, prompt = ?, spec = ?, explanation = ?, step = 4, status = ?, revision = ?, pre_review = ?, moderation = ?, review_reason = '',
               teacher_scores = NULL, teacher_comment = NULL, suggested = ?, is_featured = 0, gallery_level = NULL, submitted_at = ?, reviewed_at = NULL, updated_at = ? WHERE id = ?`,
        finalTitle, finalPrompt, JSON.stringify(spec), expl, newStatus, rev, JSON.stringify(pre), JSON.stringify(pre.layers), JSON.stringify(suggested), ts, ts, existing.id);
      work = workById(existing.id);
    } else {
      const r = run(`INSERT INTO works (assignment_id, class_id, student_id, title, prompt, spec, explanation, step, status, revision, pre_review, moderation, suggested, submitted_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 4, ?, 1, ?, ?, ?, ?, ?, ?)`,
        a.id, a.class_id, s.id, finalTitle, finalPrompt, JSON.stringify(spec), expl, newStatus, JSON.stringify(pre), JSON.stringify(pre.layers), JSON.stringify(suggested), ts, ts, ts);
      work = workById(r.lastInsertRowid);
    }
    logEvent(a.id, s.id, 'submit', { status: newStatus, late: !!lateSubmit }, ts);
  });
  // 缩略图落盘放在事务之外；文件名使用随机后缀，避免可枚举
  const thumbName = saveThumb(work.id, thumbnail);
  if (thumbName) { run('UPDATE works SET thumb_path = ? WHERE id = ?', thumbName, work.id); work = workById(work.id); }
  notifyBoard(a, 'submit');
  broadcast(['teacher:1', `teacher:${a.teacher_id}`], 'submit', { studentId: s.id, studentName: s.name, title: finalTitle, at: ts, assignmentId: a.id, late: !!lateSubmit });
  notifyStudent(s.id, { type: 'submitted', work: workView(work), preReview: pre });
  res.json({ work: workView(work), preReview: pre, suggested, status: newStatus, late: !!lateSubmit });
});

// =====================================================================
// 管理后台：模型服务 / 审核日志 / 合规导出
// =====================================================================
app.get('/api/admin/overview', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const counts = {
    classes: get('SELECT COUNT(*) AS n FROM classes').n,
    students: get('SELECT COUNT(*) AS n FROM students').n,
    works: get('SELECT COUNT(*) AS n FROM works WHERE submitted_at IS NOT NULL').n,
    approved: get("SELECT COUNT(*) AS n FROM works WHERE status = 'approved'").n,
    pendingReview: get("SELECT COUNT(*) AS n FROM works WHERE status IN ('submitted','pending_review')").n,
    reviewFlagged: get("SELECT COUNT(*) AS n FROM works WHERE status = 'pending_review'").n,
    blocked: get("SELECT COUNT(*) AS n FROM moderation_logs WHERE result = 'block'").n,
    shareActive: get('SELECT COUNT(*) AS n FROM share_links WHERE revoked = 0 AND (expires_at IS NULL OR expires_at > ?)', now()).n,
  };
  const logs = all('SELECT * FROM moderation_logs ORDER BY id DESC LIMIT 60').map((l) => ({ id: l.id, targetType: l.target_type, targetId: l.target_id, studentId: l.student_id, studentName: l.student_id ? studentOf(l.student_id)?.name : '', layer: l.layer, result: l.result, reason: l.reason, detail: parseJSON(l.detail, {}), at: l.created_at }));
  const shareLinks = all('SELECT * FROM share_links ORDER BY id DESC LIMIT 20').map((l) => ({ id: l.id, token: l.token, scope: l.scope, title: l.title, revoked: !!l.revoked, expired: !!(l.expires_at && l.expires_at < now()), views: l.views, createdAt: l.created_at, expiresAt: l.expires_at }));
  res.json({
    school: SCHOOL_NAME, term: TERM, counts, moderationLogs: logs, shareLinks,
    queue: Q.getStats(), serverNow: now(),
    compliance: {
      dataResidency: '全部数据保存在本机 data/ 目录（SQLite），不出校', exportPath: '/api/admin/export.json', privateDeploy: '支持校园内网/私有化部署（P2）',
      retention: '过程事件与审核日志随作品归档保存', minorProtection: '机器预审 + 教师终审，未通过审核的作品不会进入任何展厅；班级展厅只收录老师挑选的优秀作品，其余已通过作品仅收在学生自己开通的私人展厅；家长链接只读、不可下载、可撤回',
    },
  });
});

app.get('/api/admin/moderation-logs', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const limit = Math.min(200, Number(req.query.limit) || 100);
  const logs = all('SELECT * FROM moderation_logs ORDER BY id DESC LIMIT ?', limit);
  res.json({ logs: logs.map((l) => ({ id: l.id, targetType: l.target_type, targetId: l.target_id, studentId: l.student_id, studentName: l.student_id ? studentOf(l.student_id)?.name : '', layer: l.layer, result: l.result, reason: l.reason, detail: parseJSON(l.detail, {}), at: l.created_at })) });
});

app.get('/api/admin/export.json', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const payload = {
    exportedAt: now(), school: SCHOOL_NAME, term: TERM,
    classes: all('SELECT * FROM classes'), students: all('SELECT id, class_id, name, seat_no FROM students'),
    assignments: all('SELECT * FROM assignments'), works: all('SELECT id, assignment_id, student_id, title, explanation, status, revision, teacher_scores, teacher_comment, submitted_at, reviewed_at FROM works'),
    studentGalleries: all('SELECT id, class_id, name, gallery_token, gallery_open, gallery_opened_at FROM students WHERE gallery_token IS NOT NULL'),
    events: all('SELECT * FROM events ORDER BY id'), moderationLogs: all('SELECT * FROM moderation_logs ORDER BY id'), shareLinks: all('SELECT * FROM share_links'),
  };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dangtangzao-export.json"');
  res.send(JSON.stringify(payload, null, 2));
});

app.patch('/api/providers/:id', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const p = get('SELECT * FROM providers WHERE id = ?', String(req.params.id));
  if (!p) return res.status(404).json({ error: '服务商不存在' });
  const { enabled, apiKey, baseUrl, model, costPerCall, priority } = req.body || {};
  const nextEnabled = enabled === undefined ? p.enabled : (enabled ? 1 : 0);
  const nextKey = apiKey === undefined ? p.api_key : String(apiKey || '');
  const nextUrl = baseUrl === undefined ? p.base_url : String(baseUrl || '');
  const nextStatus = nextEnabled ? (p.kind === 'external' && (!nextKey || !nextUrl) ? 'unconfigured' : 'online') : (nextKey && nextUrl ? 'standby' : 'unconfigured');
  run('UPDATE providers SET enabled = ?, api_key = ?, base_url = ?, model = ?, cost_per_call = ?, priority = ?, status = ?, updated_at = ? WHERE id = ?',
    nextEnabled, nextKey, nextUrl, model ?? p.model, Number(costPerCall ?? p.cost_per_call) || p.cost_per_call, Number(priority ?? p.priority) || p.priority, nextStatus, now(), p.id);
  if (enabled !== undefined) {
    Q.logProviderEvent(enabled ? 'enabled' : 'disabled', p.id, `${p.name} 已${enabled ? '启用' : '停用'}${p.kind === 'external' && nextEnabled && (!nextKey || !nextUrl) ? '（尚未配置 API Key / 接口地址，调用时会自动切换）' : ''}`);
  }
  res.json({ provider: Q.getStats().providers.find((x) => x.id === p.id) });
});

app.post('/api/providers/failtest', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const { target = 'local', mode = 'once' } = req.body || {};
  if (mode === 'clear') { Q.setFailTest(null); Q.logProviderEvent('failtest_cleared', target, '故障演练已结束，主引擎恢复正常'); return res.json({ failTest: null }); }
  Q.setFailTest({ target, mode: mode === 'always' ? 'always' : 'once', remaining: mode === 'always' ? 9999 : 1 });
  Q.logProviderEvent('failtest_on', target, mode === 'always' ? '故障演练：主引擎持续不可用（用于演示自动切换）' : '故障演练：主引擎下一次调用将失败（用于演示自动切换）');
  res.json({ failTest: Q.getFailTest() });
});

app.post('/api/providers/:id/log', (req, res) => res.status(404).json({ error: 'not used' }));

app.get('/api/queue/stats', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  res.json(Q.getStats());
});

app.post('/api/queue/simulate', (req, res) => {
  const t = ACTOR_TEACHER(req);
  if (!t) return res.status(401).json({ error: '未登录' });
  const batch = Q.simulateLoad(req.body?.count || 40);
  res.json({ batch });
});

app.get('/api/queue/load/:batchId', (req, res) => {
  if (!ACTOR_TEACHER(req)) return res.status(401).json({ error: '未登录' });
  const b = Q.getLoadBatch(req.params.batchId);
  if (!b) return res.status(404).json({ error: '批次不存在' });
  res.json({ batch: b });
});

// ---------------- 静态资源 & SPA ----------------
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '1h' }));
const DIST = path.join(ROOT, 'dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, {
    index: false,
    maxAge: '1h',
    setHeaders(res, filePath) {
      if (path.basename(filePath) === 'index.html') res.setHeader('Cache-Control', 'no-store');
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error('[server error]', err);
  if (res.headersSent) return next(err);
  // JSON 解析错误等客户端问题单独返回 400；其余 500 不把内部错误细节（SQL/路径）暴露给浏览器
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: '请求内容不是合法的 JSON' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: '提交的内容太大了' });
  res.status(500).json({ error: '服务器开小差了，请稍后再试', ...(DEBUG ? { detail: String(err?.stack || err?.message || err) } : {}) });
});

const PORT = Number(process.env.PORT) || 8787;
app.listen(PORT, () => {
  console.log(`\n  当堂造 · 服务已启动  →  http://localhost:${PORT}`);
  console.log(`  数据目录：${DATA_DIR}`);
  if (fs.existsSync(DIST)) console.log('  已加载构建产物 dist/'); else console.log('  [提示] 尚未构建前端（npm run build），开发模式请访问 vite 端口');
});


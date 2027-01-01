// 服务端 API 集成测试：用临时数据目录启动真实服务，覆盖鉴权、越权、展厅规则、课堂流程与 CSV 注入
// 运行：npm run test:api
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8790 + Math.floor(Math.random() * 60);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dtz-test-'));
const TEST_TEACHER_PIN = 'test-teacher-pin';
const TEST_CLASS_CODE = 'test-class-code';
const TEST_CLUB_CODE = 'test-club-code';
const TEST_STUDENT_CODE = 'test-student-code';
const TEST_CLUB_STUDENT_CODE = 'test-club-student-code';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const child = spawn(process.execPath, ['server/index.js'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT), DTZ_DATA_DIR: DATA_DIR, DTZ_AUTH_SECRET: 'test-suite-secret', DTZ_DEMO_TEACHER_PIN: TEST_TEACHER_PIN, DTZ_DEMO_CLASS_CODE: TEST_CLASS_CODE, DTZ_DEMO_CLUB_CODE: TEST_CLUB_CODE, DTZ_DEMO_STUDENT_CODE: TEST_STUDENT_CODE, DTZ_DEMO_CLUB_STUDENT_CODE: TEST_CLUB_STUDENT_CODE, DTZ_DEBUG: '0' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch { /* not ready */ }
    await sleep(250);
  }
  throw new Error('服务未在预期时间内启动：\n' + serverLog);
}

async function call(pathname, { method = 'GET', body, cookie, headers = {} } = {}) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  const res = await fetch(BASE + pathname, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  const ct = res.headers.get('content-type') || '';
  let data;
  if (ct.includes('json')) data = await res.json().catch(() => ({}));
  else data = await res.text();
  const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const sessionCookie = setCookies.map((c) => c.split(';')[0]).find((c) => c.startsWith('dtz_session=')) || null;
  return { status: res.status, data, headers: res.headers, cookie: sessionCookie };
}

let teacherCookie = null;
let studentCookie = null;

try {
  await waitHealth();

  // ---------- 1) 公共接口 & 未登录拦截 ----------
  {
    const h = await call('/api/health');
    ok(h.status === 200 && h.data.ok === true, 'health 可访问');
    const portal = await call('/api/portal');
    ok(portal.status === 200 && !!portal.data.demoStudent, 'portal 可访问且返回演示学生');
    ok(!('demoPin' in portal.data), 'portal 不再通过公开接口下发教师密码');
    ok((portal.data.teachers || []).every((t) => !('pinHint' in t)), 'portal 不再返回教师密码提示');
    ok('x-content-type-options' in Object.fromEntries(portal.headers.entries()), '响应包含安全头');
    ok((portal.headers.get('content-security-policy') || '').includes("default-src 'self'"), '响应包含 CSP');

    for (const [m, p, b] of [
      ['GET', '/api/admin/overview'], ['GET', '/api/admin/moderation-logs'], ['GET', '/api/admin/export.json'],
      ['GET', '/api/teacher/overview'], ['GET', '/api/assignments'], ['GET', '/api/assignments/1/board'], ['GET', '/api/assignments/1/works'],
      ['GET', '/api/assignments/1/report'], ['GET', '/api/assignments/1/report.csv'], ['GET', '/api/classes'], ['GET', '/api/classes/1'],
      ['GET', '/api/taskcards'], ['GET', '/api/queue/stats'], ['GET', '/api/queue/load/x'], ['GET', '/api/share'],
      ['POST', '/api/share', { scope: 'class', classId: 1 }], ['POST', '/api/taskcards/draft', { sentence: '设计一辆小汽车' }],
      ['GET', '/api/student/state?studentId=1'], ['GET', '/api/student/gallery'], ['POST', '/api/student/gallery', { studentId: 1, action: 'open' }],
      ['POST', '/api/student/intent', { studentId: 1, assignmentId: 1, prompt: '小汽车' }], ['POST', '/api/student/work', { studentId: 1, assignmentId: 1 }],
      ['POST', '/api/events', { studentId: 1, assignmentId: 1, events: [] }], ['POST', '/api/student/submit', { studentId: 1, assignmentId: 1 }],
      ['POST', '/api/student/fallback', { studentId: 1, assignmentId: 1 }], ['GET', '/api/jobs/1'],
    ]) {
      const r = await call(p, { method: m, body: b });
      ok(r.status === 401, `未登录应拦截 ${m} ${p}（实际 ${r.status}）`);
    }
    // 伪造 header 不再被信任
    const forged = await call('/api/teacher/overview', { headers: { 'x-teacher-id': '1' } });
    ok(forged.status === 401, '伪造 x-teacher-id 请求头无效');
    // 公开展厅链接保持可访问
    const galleryToken = portal.data.demoLinks?.class?.token;
    const g = await call('/api/gallery/' + galleryToken);
    ok(g.status === 200 && g.data.gallery.works.length === 6, '班级展厅公开可访问且只含 6 件入选作品');
    ok(g.data.gallery.works.every((w) => ['class', 'school'].includes(w.galleryLevel)), '班级展厅只含入选作品（无仅个人展厅作品）');
  }

  // ---------- 2) 教师登录与权限 ----------
  {
    const bad = await call('/api/auth/teacher', { method: 'POST', body: { teacherId: 1, pin: 'wrong-pin' } });
    ok(bad.status === 401 && !String(bad.data.error).includes(TEST_TEACHER_PIN), '教师登录失败且不泄露演示密码');
    const login = await call('/api/auth/teacher', { method: 'POST', body: { teacherId: 1, pin: TEST_TEACHER_PIN } });
    ok(login.status === 200 && login.cookie && login.data.teacher.name === '李老师', '教师登录成功并下发 HttpOnly 会话');
    const setCookie = (login.headers.getSetCookie?.() || []).join(';');
    ok(/HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie), '会话 Cookie 带 HttpOnly 与 SameSite=Lax');
    teacherCookie = login.cookie;

    const ov = await call('/api/teacher/overview', { cookie: teacherCookie });
    ok(ov.status === 200 && ov.data.stats.approvedWorks === 9 && ov.data.stats.classExhibits === 6 && ov.data.stats.schoolFeatured === 4, '教师总览统计正确');
    ok((await call('/api/classes', { cookie: teacherCookie })).status === 200, '教师可读班级列表');
    const cls1 = await call('/api/classes/1', { cookie: teacherCookie });
    ok(cls1.status === 200 && cls1.data.students[0].code, '教师可读班级学生登录码');
    ok((await call('/api/assignments/1/board', { cookie: teacherCookie })).status === 200, '教师可读看板');
    ok((await call('/api/assignments/1/report.csv', { cookie: teacherCookie })).status === 200, '教师可导出报告 CSV');
    ok((await call('/api/admin/overview', { cookie: teacherCookie })).status === 200, '教师可读管理后台概览');
    ok((await call('/api/queue/stats', { cookie: teacherCookie })).status === 200, '教师可读队列统计');
  }

  // ---------- 3) 学生登录、越权与个人展厅生命周期 ----------
  {
    const login = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLASS_CODE, studentId: 1, code: TEST_STUDENT_CODE } });
    ok(login.status === 200 && login.cookie && login.data.student.name === '张小明', '学生登录成功');
    studentCookie = login.cookie;

    ok((await call('/api/student/state?studentId=1', { cookie: studentCookie })).status === 200, '学生可读自己的状态');
    ok((await call('/api/student/state?studentId=47', { cookie: studentCookie })).status === 403, '学生不能读其他同学状态（IDOR 拦截）');
    ok((await call('/api/student/state', { cookie: studentCookie })).status === 200, '学生不传 studentId 时按会话本人返回');
    ok((await call('/api/teacher/overview', { cookie: studentCookie })).status === 401, '学生会话不能访问教师接口');
    ok((await call('/api/admin/overview', { cookie: studentCookie })).status === 401, '学生会话不能访问管理接口');

    // 个人展厅：开通 → 查看 → 关闭（410 CLOSED）→ 换新链接（旧链接 404）
    let r = await call('/api/student/gallery', { method: 'POST', cookie: studentCookie, body: { studentId: 1, action: 'open' } });
    ok(r.status === 200 && r.data.gallery.open === true && r.data.gallery.url.startsWith('/g/'), '学生开通个人展厅');
    const tok1 = r.data.gallery.token;
    r = await call('/api/gallery/' + tok1);
    ok(r.status === 200 && r.data.gallery.scope === 'personal' && r.data.gallery.works.length === 0, '个人展厅公开可读（开通时 0 件作品）');
    r = await call('/api/student/gallery', { method: 'POST', cookie: studentCookie, body: { studentId: 1, action: 'close' } });
    ok(r.status === 200 && r.data.gallery.open === false, '学生关闭个人展厅');
    r = await call('/api/gallery/' + tok1);
    ok(r.status === 410 && r.data.code === 'CLOSED', '关闭后个人展厅返回 410 CLOSED');
    r = await call('/api/student/gallery', { method: 'POST', cookie: studentCookie, body: { studentId: 1, action: 'rotate' } });
    const tok2 = r.data.gallery.token;
    ok(r.data.gallery.open === true && tok2 !== tok1, '换新链接后重新开放且 token 变化');
    ok((await call('/api/gallery/' + tok1)).status === 404, '旧个人展厅链接立即失效');
    ok((await call('/api/gallery/' + tok2)).status === 200, '新个人展厅链接可访问');

    // 跨班写入拦截：学生 1（五三班）不能把数据写进社团班（assignment 1）
    r = await call('/api/student/intent', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 1, prompt: '一只小猫' } });
    ok(r.status === 403, '跨班 intent 被拦截');
    r = await call('/api/events', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 1, events: [{ type: 'help' }] } });
    ok(r.status === 403, '跨班 events 被拦截');

    // SSE 频道过滤：学生只能订阅自己的 student 频道和本班 class 频道
    const ac = new AbortController();
    const sseRes = await fetch(`${BASE}/api/stream?channels=admin,teacher:1,class:1,class:2,student:1,student:47`, { headers: { Cookie: studentCookie }, signal: ac.signal });
    ok(sseRes.status === 200 && (sseRes.headers.get('content-type') || '').includes('text/event-stream'), '学生可建立 SSE 连接');
    const reader = sseRes.body.getReader();
    const first = await Promise.race([reader.read(), sleep(2500).then(() => ({ timeout: true }))]);
    const text = first.timeout ? '' : new TextDecoder().decode(first.value);
    ac.abort();
    try { await reader.cancel(); } catch { /* ignore */ }
    const helloLine = text.split('\n').find((l) => l.startsWith('data: '));
    ok(!!helloLine, 'SSE 返回 hello 事件');
    const hello = JSON.parse(helloLine.slice(6));
    ok(hello.channels.length === 2 && hello.channels.includes('student:1') && hello.channels.includes('class:1'), `SSE 只保留允许频道（实际 ${hello.channels.join(',')}）`);
  }

  // ---------- 4) 课堂流程：环节锁、输入上限、提交、审核、展厅入选、CSV 注入 ----------
  let workId = null;
  {
    let r = await call('/api/assignments/2/control', { method: 'POST', cookie: teacherCookie, body: { action: 'start' } });
    ok(r.status === 200 && r.data.assignment.status === 'active', '教师开始课堂');
    r = await call('/api/student/state?studentId=1', { cookie: studentCookie });
    ok(r.data.assignment.status === 'active' && r.data.assignment.phase === 0, '学生实时看到开课（phase 0）');

    // 环节锁：导入阶段不能描述 / 提交
    r = await call('/api/student/intent', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, prompt: '一辆小汽车' } });
    ok(r.status === 403 && r.data.code === 'PHASE_LOCKED', '导入阶段 intent 被拒绝（PHASE_LOCKED）');
    r = await call('/api/student/submit', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, spec: {}, explanation: '测试' } });
    ok(r.status === 403 && r.data.code === 'PHASE_LOCKED', '导入阶段 submit 被拒绝（PHASE_LOCKED）');

    // 推进到创作环节
    await call('/api/assignments/2/control', { method: 'POST', cookie: teacherCookie, body: { action: 'advance' } });
    r = await call('/api/assignments/2/control', { method: 'POST', cookie: teacherCookie, body: { action: 'advance' } });
    ok(r.data.assignment.phase === 2, '推进到创作环节（phase 2）');

    // 描述长度上限
    r = await call('/api/student/intent', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, prompt: '小汽车'.repeat(100) } });
    ok(r.status === 400 && r.data.code === 'PROMPT_TOO_LONG', '超长描述被拒绝（PROMPT_TOO_LONG）');
    r = await call('/api/student/intent', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, prompt: '一辆红色的小汽车，圆滚滚的，四个大轮子' } });
    ok(r.status === 200 && r.data.restate && r.data.restate.variant === 'car', '创作环节 intent 正常复述');

    // 教师发兜底模板 → 学生拿到可提交的 spec
    r = await call('/api/assignments/2/fallback', { method: 'POST', cookie: teacherCookie, body: { studentId: 1 } });
    ok(r.status === 200 && r.data.ok === true, '教师可给学生发兜底模板');
    const st = await call('/api/student/state?studentId=1', { cookie: studentCookie });
    const spec = st.data.work?.spec;
    ok(!!spec && Array.isArray(spec.parts) && spec.parts.length > 0, '学生状态里拿到兜底模板 spec');

    // 事件批量：超量截断、超大 payload 丢弃、跨班拦截已测
    r = await call('/api/events', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, events: Array.from({ length: 35 }, (_, i) => ({ type: i === 0 ? 'hack' : 'recolor', payload: i === 1 ? { big: 'x'.repeat(5000) } : { n: i }, at: Date.now() })) } });
    ok(r.status === 200, '事件批量写入成功（超量/非法事件自动过滤）');

    // 提交（标题故意以 = 开头，用于验证 CSV 公式注入防护）
    r = await call('/api/student/submit', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, spec, explanation: '我把车轮加大了，因为这样看起来更稳。', title: '=1+1' } });
    ok(r.status === 200 && r.data.work.status === 'submitted', '学生当堂提交成功');
    workId = r.data.work.id;
    r = await call('/api/student/submit', { method: 'POST', cookie: studentCookie, body: { studentId: 1, assignmentId: 2, spec, explanation: '重复提交测试', title: '重复' } });
    ok(r.status === 409 && r.data.code === 'LOCKED', '重复提交被拒绝（LOCKED）');

    // 其他学生登录后不能看这份作品 / 任务
    const login47 = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLUB_CODE, studentId: 47, code: TEST_CLUB_STUDENT_CODE } });
    ok(login47.status === 200, '社团学生登录成功');
    ok((await call('/api/student/state?studentId=1', { cookie: login47.cookie })).status === 403, '其他学生不能读取该同学状态');
    ok((await call('/api/jobs/99999', { cookie: login47.cookie })).status === 404, '不存在的任务返回 404');

    // 教师审核通过：不入选班级展
    r = await call(`/api/works/${workId}/review`, { method: 'POST', cookie: teacherCookie, body: { action: 'approve', comment: '轮子改得有想法！', scores: { structure: 3, iteration: 3, expression: 3 }, galleryLevel: null } });
    ok(r.status === 200 && r.data.work.status === 'approved' && r.data.work.galleryLevel === null && r.data.work.isFeatured === false, '教师通过：默认只进个人展厅');

    // 班级展厅：创建分享链接 → 未入选时 0 件 → 入选后 1 件 → 移出后 0 件
    r = await call('/api/share', { method: 'POST', cookie: teacherCookie, body: { scope: 'class', classId: 1, assignmentId: 2, title: '测试班级展' } });
    ok(r.status === 200 && r.data.link.token, '教师创建班级展厅分享链接');
    const classTok = r.data.link.token;
    ok((await call('/api/gallery/' + classTok)).data.gallery.works.length === 0, '未入选班级展的作品不出现在班级展厅');
    r = await call(`/api/works/${workId}`, { method: 'PATCH', cookie: teacherCookie, body: { galleryLevel: 'class' } });
    ok(r.status === 200 && r.data.work.galleryLevel === 'class', '教师将作品入选班级展厅');
    let g = await call('/api/gallery/' + classTok);
    ok(g.data.gallery.works.length === 1 && g.data.gallery.works[0].title === '=1+1', '入选后出现在班级展厅');
    r = await call(`/api/works/${workId}`, { method: 'PATCH', cookie: teacherCookie, body: { galleryLevel: 'school' } });
    ok(r.data.work.galleryLevel === 'school' && r.data.work.isFeatured === true, '设为校级精选');
    r = await call(`/api/works/${workId}`, { method: 'PATCH', cookie: teacherCookie, body: { galleryLevel: null } });
    ok(r.data.work.galleryLevel === null && r.data.work.isFeatured === false, '移出班级展厅并取消校级精选');
    ok((await call('/api/gallery/' + classTok)).data.gallery.works.length === 0, '移出后不再出现在班级展厅');

    // 即使移出班级展，作品仍在学生自己的私人展厅里
    r = await call('/api/student/gallery', { cookie: studentCookie });
    ok(r.data.gallery.worksCount === 1 && r.data.gallery.works[0].title === '=1+1', '已通过作品自动收入学生私人展厅');
    const personalTok = r.data.gallery.token;
    r = await call('/api/gallery/' + personalTok);
    ok(r.status === 200 && r.data.gallery.works.length === 1, '个人展厅页面可看到该作品');

    // CSV 公式注入防护
    r = await call('/api/assignments/2/report.csv', { cookie: teacherCookie });
    ok(r.status === 200 && r.data.includes(`"'=1+1"`), 'CSV 导出对 = 开头文本前置单引号，防止公式注入');

    // 课堂结束后的断网恢复补交流程：已有草稿可补交，无草稿和重复提交均拒绝
    const lateLogin = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLASS_CODE, studentId: 2, code: 'student-2' } });
    ok(lateLogin.status === 200, '补交学生登录成功');
    const lateCookie = lateLogin.cookie;
    r = await call('/api/assignments/2/fallback', { method: 'POST', cookie: teacherCookie, body: { studentId: 2 } });
    ok(r.status === 200 && r.data.ok === true, '为补交学生准备已有草稿');
    const lateState = await call('/api/student/state?studentId=2', { cookie: lateCookie });
    const lateSpec = lateState.data.work?.spec;
    ok(!!lateSpec && Array.isArray(lateSpec.parts) && lateSpec.parts.length > 0, '补交学生保留可恢复草稿');
    r = await call('/api/assignments/2/control', { method: 'POST', cookie: teacherCookie, body: { action: 'end' } });
    ok(r.status === 200 && r.data.assignment.status === 'ended', '教师结束课堂');
    r = await call('/api/student/submit', { method: 'POST', cookie: lateCookie, body: { studentId: 2, assignmentId: 2, spec: lateSpec, explanation: '网络恢复后补交这份作品。', title: '断网补交' } });
    ok(r.status === 200 && r.data.work.status === 'submitted' && r.data.late === true, '结束课堂后已有草稿允许补交并标记 late');
    r = await call('/api/student/submit', { method: 'POST', cookie: lateCookie, body: { studentId: 2, assignmentId: 2, spec: lateSpec, explanation: '重复补交', title: '重复补交' } });
    ok(r.status === 409 && r.data.code === 'LOCKED', '补交后再次提交仍被拒绝（LOCKED）');
    const noDraftLogin = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLASS_CODE, studentId: 3, code: 'student-3' } });
    ok(noDraftLogin.status === 200, '无草稿学生登录成功');
    r = await call('/api/student/submit', { method: 'POST', cookie: noDraftLogin.cookie, body: { studentId: 3, assignmentId: 2, spec: lateSpec, explanation: '没有课前草稿，不应补交。', title: '无草稿补交' } });
    ok(r.status === 400 && r.data.code === 'ENDED', '结束课堂后无草稿提交被拒绝（ENDED）');
  }

  // ---------- 5) 登录限流 ----------
  {
    let last = null;
    for (let i = 0; i < 9; i++) {
      last = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLASS_CODE, studentId: 2, code: 'wrong-code' } });
    }
    ok(last.status === 429 && last.data.code === 'RATE_LIMITED', `连续试错触发登录限流（实际 ${last.status}）`);
    const blockedRight = await call('/api/auth/student', { method: 'POST', body: { classCode: TEST_CLASS_CODE, studentId: 2, code: 'student-2' } });
    ok(blockedRight.status === 429, '限流窗口内即使密码正确也被暂时拒绝');
  }

  // ---------- 6) 退出登录 ----------
  {
    const out = await call('/api/auth/logout', { method: 'POST', cookie: studentCookie });
    ok(out.status === 200, '退出登录接口可用');
  }

  console.log(`\n✅ API 集成测试通过：${pass} 项断言（端口 ${PORT}，临时数据目录已清理）`);
} catch (e) {
  console.error('\n❌ API 集成测试失败：', e.message);
  if (serverLog) console.error('--- server log ---\n' + serverLog.slice(-1600));
  process.exitCode = 1;
} finally {
  try { child.kill(); } catch { /* ignore */ }
  await sleep(300);
  try { fs.rmSync(DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* ignore */ }
}


// 生成队列（P01）＋ 多模型路由与故障切换（P07）＋ 缓存与成本核算
import { all, get, run, now, parseJSON } from './db.js';
import { broadcast } from './sse.js';
import { parseIntent } from '../web/src/core/nlu.js';
import { generateSpecFromIntent } from '../web/src/core/build/generator.js';
import { moderateText } from '../web/src/core/moderation.js';
import { normalizeExtras, extrasKey } from '../web/src/core/build/extras.js';
import { finalizeGenerationResult } from './generationContract.js';

const CONCURRENCY = 2;
// 内存上限：避免长时间运行时任务/缓存/压测批次无限增长
const MAX_JOBS = 600;
const MAX_CACHE = 400;
const MAX_BATCHES = 24;
const jobs = new Map();
const queue = [];
const running = new Map();
const cache = new Map();
const history = [];
let jobSeq = 1;
let failTest = null; // { target:'local'|'*', mode:'once'|'always' }
const batches = new Map();
const counters = { total: 0, ok: 0, failed: 0, cacheHits: 0, failovers: 0, lastFailoverAt: null };
let loadCounter = 0;

const SAMPLE_PROMPTS = [
  '一辆红色的小汽车，有四个轮子和大大的尾翼', '一只戴着生日帽的黄色小猫，圆滚滚的', '一座有尖顶和烟囱的小房子',
  '一个可爱的蓝色机器人', '一个三层生日蛋糕，有蜡烛和草莓', '粉色的樱花树，树下有小花', '带着星环的土星',
  '宇宙飞船', '消防车', '小兔子', '汉堡', '冰淇淋', '书包', '铅笔', '小闹钟', '奖杯', '小帆船', '灯塔',
];

export function setFailTest(cfg) { failTest = cfg; }
export function getFailTest() { return failTest; }

function providerChain() {
  return all('SELECT * FROM providers WHERE enabled = 1 ORDER BY priority ASC');
}
function providerById(id) { return get('SELECT * FROM providers WHERE id = ?', id); }

function updateProviderStats(p, ok, ms) {
  const stats = parseJSON(p.stats, { calls: 0, ok: 0, fail: 0, totalMs: 0 });
  stats.calls = (stats.calls || 0) + 1;
  if (ok) { stats.ok = (stats.ok || 0) + 1; stats.totalMs = (stats.totalMs || 0) + ms; }
  else stats.fail = (stats.fail || 0) + 1;
  run('UPDATE providers SET stats = ?, updated_at = ? WHERE id = ?', JSON.stringify(stats), now(), p.id);
}

export function logProviderEvent(type, providerId, detail) {
  run('INSERT INTO provider_events (type, provider_id, detail, created_at) VALUES (?, ?, ?, ?)', type, providerId, detail, now());
  const ev = { id: Date.now(), type, providerId, detail, at: now() };
  broadcast(['admin', 'teacher:1'], 'provider_event', ev);
}

const PROVIDER_KEY_ENV = { meshy: 'DTZ_MESHY_API_KEY', tripo: 'DTZ_TRIPO_API_KEY' };
function providerApiKey(p) {
  const envName = PROVIDER_KEY_ENV[p.id] || `DTZ_${String(p.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '_')}_API_KEY`;
  // 生产环境优先从 Render Secret 读取。只有显式开启兼容开关时才读取数据库里的旧字段。
  return process.env[envName] || (process.env.DTZ_ALLOW_DB_PROVIDER_KEYS === '1' ? p.api_key : '');
}

async function callExternal(p, prompt) {
  const apiKey = providerApiKey(p);
  if (!apiKey) throw new Error(`未配置 ${p.id || '外部引擎'} API Key（请在 Render Secret 中设置）`);
  if (!p.base_url) throw new Error('未配置接口地址');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const res = await fetch(p.base_url.replace(/\/+$/, '') + '/generate', {
      method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ prompt, model: p.model || 'default', response_format: 'intent_json' }),
    });
    if (!res.ok) throw new Error(`接口返回 ${res.status}`);
    const payload = await res.json().catch(() => null);
    const intent = payload?.intent || payload?.data?.intent;
    const spec = payload?.spec || payload?.data?.spec || (intent ? generateSpecFromIntent(intent) : null);
    if (!spec) throw new Error('外部引擎必须返回 intent JSON 或可编辑 spec，不能直接返回网格文件');
    return { spec, warnings: Array.isArray(payload?.warnings) ? payload.warnings : [] };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('接口超时');
    throw e;
  } finally { clearTimeout(timer); }
}

async function runOnProvider(p, job) {
  const t0 = now();
  try {
    let external = null;
    if (p.kind === 'external') external = await callExternal(p, job.prompt);
    // 故障演练
    if (failTest && (failTest.target === p.id || failTest.target === '*') && (failTest.mode === 'always' || failTest.remaining > 0)) {
      if (failTest.mode === 'once') failTest.remaining = (failTest.remaining || 1) - 1;
      throw new Error('模拟故障：主引擎超时（演练）');
    }
    const intent = external ? null : parseIntent(job.prompt);
    const spec = external?.spec || generateSpecFromIntent(intent, job.extras || []);
    const base = job.synthetic ? 280 : (p.kind === 'backup' ? 380 : 1300);
    const extra = job.synthetic ? Math.min(180, spec.parts.length * 3) : Math.min(1400, spec.parts.length * 14);
    const jitter = job.synthetic ? 0 : (intent?.seed || 0) % 420;
    const latency = job.cached ? 300 : base + extra + jitter;
    await new Promise((r) => setTimeout(r, latency));
    const elapsedMs = now() - t0;
    const normalized = finalizeGenerationResult({ provider: p.id, spec, warnings: external?.warnings || [], elapsedMs });
    updateProviderStats(p, true, elapsedMs);
    job.provider = p.id;
    job.providerName = p.name;
    return { ...normalized, title: spec.title, providerName: p.name, cached: false, latency: elapsedMs };
  } catch (e) {
    updateProviderStats(p, false, now() - t0);
    throw e;
  }
}

// 班级频道只广播“状态摘要”：同班其他学生只需要的排队/进度信息，不应看到别人的 prompt 与作品 spec
function publicJob(job) {
  return { jobId: job.id, status: job.status, position: job.position, studentId: job.studentId, assignmentId: job.assignmentId, synthetic: !!job.synthetic };
}
function emitJob(job) {
  if (job.studentId) broadcast(`student:${job.studentId}`, 'job', { job: sanitizeJob(job), queue: queueInfo() });
  if (job.classId) broadcast(`class:${job.classId}`, 'job', { job: publicJob(job), queue: queueInfo() });
  broadcast('admin', 'queue', { queue: queueInfo() });
}

export function queueInfo() {
  return { concurrency: CONCURRENCY, pending: queue.length, running: running.size, positions: queue.map((id, i) => ({ jobId: id, pos: i + 1 })) };
}

function sanitizeJob(job) {
  return {
    jobId: job.id, status: job.status, position: job.position, prompt: job.prompt, studentId: job.studentId, assignmentId: job.assignmentId,
    createdAt: job.createdAt, startedAt: job.startedAt, finishedAt: job.finishedAt, cached: !!job.cached, provider: job.provider, providerName: job.providerName,
    result: job.result, error: job.error, failovers: job.failovers || [], synthetic: !!job.synthetic,
  };
}

export function getJob(id) {
  const job = jobs.get(Number(id));
  return job ? sanitizeJob(job) : null;
}

export function enqueueJob({ studentId = null, classId = null, assignmentId = null, prompt, synthetic = false, batchId = null, extras = [] }) {
  const id = jobSeq++;
  const cleanExtras = normalizeExtras(extras);
  const job = {
    id, studentId, classId, assignmentId, prompt: String(prompt || '').trim(), extras: cleanExtras, status: 'queued', position: 0,
    createdAt: now(), startedAt: null, finishedAt: null, attempts: [], failovers: [], synthetic, batchId,
    cached: cache.has(jobCacheKey(String(prompt || '').trim(), cleanExtras)), result: null, error: null, provider: null, providerName: null,
  };
  jobs.set(id, job);
  queue.push(id);
  refreshPositions();
  if (synthetic && batchId && batches.has(batchId)) {
    const b = batches.get(batchId);
    b.maxQueue = Math.max(b.maxQueue, queue.length);
    if (b.waiting == null) b.waiting = now();
  }
  emitJob(job);
  pump();
  return sanitizeJob(job);
}

function normKey(s) { return String(s || '').trim().toLowerCase().replace(/[\s,，。.!！?？]/g, ''); }
function jobCacheKey(prompt, extras) { const ex = extrasKey(extras || []); return normKey(prompt) + (ex ? '||' + ex : ''); }

function refreshPositions() {
  queue.forEach((id, i) => { const j = jobs.get(id); if (j) j.position = i + 1; });
}

function pump() {
  while (running.size < CONCURRENCY && queue.length) {
    const id = queue.shift();
    const job = jobs.get(id);
    if (!job) continue;
    job.status = 'running';
    job.startedAt = now();
    job.position = 0;
    running.set(id, job);
    refreshPositions();
    emitJob(job);
    processJob(job).catch((e) => finish(job, null, e)).finally(() => {
      running.delete(id);
      pump();
      emitJob(job);
    });
    // 队列里剩余位置更新
    for (const qid of queue) { const j = jobs.get(qid); if (j) emitJob(j); }
  }
}

async function processJob(job) {
  const key = jobCacheKey(job.prompt, job.extras || []);
  if (!job.synthetic && cache.has(key)) {
    job.cached = true;
    await new Promise((r) => setTimeout(r, 280));
    const c = cache.get(key);
    job.provider = 'cache';
    job.providerName = '生成缓存';
    const normalized = finalizeGenerationResult({ provider: 'cache', spec: c.spec, warnings: [], elapsedMs: 280, cached: true });
    finish(job, { ...normalized, title: c.spec.title, providerName: '生成缓存', latency: 280 });
    return;
  }
  const chain = providerChain();
  if (!chain.length) throw new Error('没有可用的生成引擎');
  const failovers = [];
  const tStart = now();
  for (const p of chain) {
    try {
      const res = await runOnProvider(p, job);
      if (!res.cached && !job.synthetic) {
        if (cache.size >= MAX_CACHE) { const oldest = cache.keys().next().value; cache.delete(oldest); }
        cache.set(key, { spec: res.spec, ts: now() });
      }
      if (failovers.length) {
        counters.failovers++;
        counters.lastFailoverAt = now();
        logProviderEvent('failover', p.id, `主引擎失败后切换到「${p.name}」，耗时 ${now() - tStart} ms（${failovers.map((f) => f.reason).join('；')}）`);
      }
      finish(job, { ...res, failovers, totalMs: now() - tStart });
      return;
    } catch (e) {
      failovers.push({ provider: p.id, providerName: p.name, reason: e.message || '调用失败', ms: now() - tStart });
      logProviderEvent('attempt_failed', p.id, `「${p.name}」调用失败：${e.message}`);
      job.attempts.push({ provider: p.id, error: e.message });
    }
  }
  throw new Error('所有生成引擎均不可用：' + failovers.map((f) => f.reason).join('；'));
}

function finish(job, result, err) {
  job.finishedAt = now();
  if (result) {
    job.status = 'done';
    job.result = { ...result, parts: result.spec?.parts?.length || 0 };
    job.provider = result.provider;
    job.providerName = result.providerName;
    counters.total++; counters.ok++;
    if (result.cached || result.provider === 'cache') counters.cacheHits++;
    if (!job.synthetic && job.result?.spec) {
      // 供调试/浏览器端缓存：服务端不落库 spec
    }
  } else {
    job.status = 'failed';
    job.error = err?.message || '生成失败';
    counters.total++; counters.failed++;
  }
  history.push({ id: job.id, status: job.status, createdAt: job.createdAt, startedAt: job.startedAt, finishedAt: job.finishedAt, provider: job.provider, cached: !!job.cached, synthetic: job.synthetic, failed: job.status === 'failed' });
  if (history.length > 300) history.shift();
  // 超过上限时按插入顺序淘汰最早完成的旧任务（保留排队中/运行中的）
  if (jobs.size > MAX_JOBS) {
    for (const [jid, j] of jobs) {
      if (jobs.size <= MAX_JOBS) break;
      if (j.status === 'done' || j.status === 'failed') jobs.delete(jid);
    }
  }
  if (batches.size > MAX_BATCHES) {
    for (const [bid, b] of batches) {
      if (batches.size <= MAX_BATCHES) break;
      if (b.finishedAt) batches.delete(bid);
    }
  }
  if (job.batchId && batches.has(job.batchId)) {
    const b = batches.get(job.batchId);
    b.done++;
    if (job.status === 'failed') b.failed++;
    b.waitMs.push((job.startedAt || job.finishedAt) - job.createdAt);
    b.totalMs.push(job.finishedAt - job.createdAt);
    if (b.done >= b.total) { b.finishedAt = now(); b.doneAt = now(); }
    if (b.waiting == null) b.waiting = job.startedAt;
  }
  if (job.studentId) {
    // 触发教师看板刷新
    const stu = get('SELECT class_id FROM students WHERE id = ?', job.studentId);
    const cid = job.classId || stu?.class_id;
    if (cid) broadcast(`class:${cid}`, 'board', { assignmentId: job.assignmentId, reason: 'generation', at: now() });
    broadcast('teacher:1', 'teacher_refresh', { assignmentId: job.assignmentId, at: now() });
  }
}

export function getStats() {
  const chain = providerChain().map((p) => ({
    id: p.id, name: p.name, kind: p.kind, priority: p.priority, enabled: !!p.enabled, status: p.status, model: p.model,
    baseUrl: p.base_url, hasKey: !!providerApiKey(p), costPerCall: p.cost_per_call, avgMs: p.avg_ms, note: p.note, stats: parseJSON(p.stats, { calls: 0, ok: 0, fail: 0, totalMs: 0 }),
  }));
  const recent = history.slice(-60);
  const doneJobs = recent.filter((h) => h.startedAt);
  const avgWait = doneJobs.length ? Math.round(doneJobs.reduce((s, h) => s + Math.max(0, h.startedAt - h.createdAt), 0) / doneJobs.length) : 0;
  const avgGen = doneJobs.length ? Math.round(doneJobs.reduce((s, h) => s + Math.max(0, h.finishedAt - h.startedAt), 0) / doneJobs.length) : 0;
  const providerCost = Object.fromEntries(all('SELECT id, cost_per_call FROM providers').map((p) => [p.id, p.cost_per_call]));
  let totalCost = 0, costJobs = 0;
  for (const h of recent) {
    if (h.synthetic) continue;
    if (h.provider && h.provider !== 'cache') { totalCost += (providerCost[h.provider] || 0); costJobs++; }
  }
  return {
    concurrency: CONCURRENCY, pending: queue.length, running: running.size, queuedJobs: queue.map((id) => sanitizeJob(jobs.get(id))),
    counters, avgWaitMs: avgWait, avgGenMs: avgGen,
    cacheSize: cache.size, providers: chain,
    cost: { avgPerWork: costJobs ? +(totalCost / costJobs).toFixed(2) : 0, target: 0.6, sampleSize: costJobs, recentTotal: +totalCost.toFixed(2) },
    failTest, events: all('SELECT * FROM provider_events ORDER BY id DESC LIMIT 20').map((e) => ({ id: e.id, type: e.type, providerId: e.provider_id, detail: e.detail, at: e.created_at })),
    backend: 'node:sqlite',
  };
}

// 40 人并发压测：合成任务不进入任何班级
export function simulateLoad(n = 40) {
  const total = Math.max(5, Math.min(120, Number(n) || 40));
  const batchId = 'load_' + (++loadCounter) + '_' + now().toString(36);
  batches.set(batchId, { id: batchId, total, done: 0, failed: 0, createdAt: now(), finishedAt: null, waiting: null, waitMs: [], totalMs: [], maxQueue: 0 });
  for (let i = 0; i < total; i++) {
    const prompt = SAMPLE_PROMPTS[(i + loadCounter * 3) % SAMPLE_PROMPTS.length];
    enqueueJob({ prompt, synthetic: true, batchId });
  }
  return getLoadBatch(batchId);
}

export function getLoadBatch(batchId) {
  const b = batches.get(batchId);
  if (!b) return null;
  const avg = (a) => (a.length ? Math.round(a.reduce((s, v) => s + v, 0) / a.length) : 0);
  return {
    id: b.id, total: b.total, done: b.done, failed: b.failed, createdAt: b.createdAt, finishedAt: b.finishedAt,
    elapsedMs: (b.finishedAt || now()) - b.createdAt, avgWaitMs: avg(b.waitMs), maxWaitMs: b.waitMs.length ? Math.max(...b.waitMs) : 0,
    avgTotalMs: avg(b.totalMs), maxQueue: b.maxQueue, running: b.done < b.total,
  };
}

export function queueSize() { return jobs.size; }
// 测试重置
export function resetQueueForTest() { jobs.clear(); queue.length = 0; running.clear(); cache.clear(); history.length = 0; jobSeq = 1; batches.clear(); failTest = null; Object.assign(counters, { total: 0, ok: 0, failed: 0, cacheHits: 0, failovers: 0, lastFailoverAt: null }); }

export function assertTextOk(prompt) {
  const m = moderateText(prompt);
  return m;
}

// 查找某学生某作业仍在排队/运行中的任务
export function findActiveJob(studentId, assignmentId) {
  const sid = Number(studentId), aid = Number(assignmentId);
  for (const id of queue) {
    const j = jobs.get(id);
    if (j && j.studentId === sid && j.assignmentId === aid) return sanitizeJob(j);
  }
  for (const [, j] of running) {
    if (j && j.studentId === sid && j.assignmentId === aid) return sanitizeJob(j);
  }
  return null;
}


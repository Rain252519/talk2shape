// 演示数据会在首次启动时写入本机 data/ 目录。
// 班级码、登录码和分享令牌使用环境变量或随机值，不写死在公开源码里。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { all, get, run, tx, setMeta, now, UPLOAD_DIR } from './db.js';
import { parseIntent } from '../web/src/core/nlu.js';
import { generateSpec } from '../web/src/core/build/generator.js';
import { generateTaskCard } from '../web/src/core/taskcard.js';
import { suggestRubric } from '../web/src/core/rubric.js';
import { preReview } from '../web/src/core/moderation.js';

export const SCHOOL_NAME = '未来实验小学';
export const TERM = '2026 秋季学期';

const CLASS_NAMES = ['张小明', '李思涵', '王雨桐', '刘子轩', '陈梓涵', '杨浩然', '赵欣怡', '黄俊杰', '周诗涵', '吴宇航', '徐嘉怡', '孙一诺', '马晨曦', '朱可欣', '胡博文', '郭雨泽', '何佳琪', '高子墨', '林悦然', '罗子涵', '郑一鸣', '梁诗琪', '谢明轩', '宋雨欣', '唐子涵', '许嘉豪', '韩雨桐', '冯思远', '邓紫涵', '曹子健', '彭欣妍', '曾俊熙', '肖雅静', '田浩宇', '董梦瑶', '袁子涵', '潘奕辰', '于佳宁', '蒋文博', '蔡雨诺', '余思琪', '杜昊天', '沈可馨', '程俊凯', '丁心怡', '任天佑'];
const CLUB_NAMES = ['张小明', '李思涵', '王雨桐', '刘子轩', '陈梓涵', '杨浩然', '赵欣怡', '黄俊杰', '周诗涵'];
const AVATAR_COLORS = ['#F25A2B', '#2F5BE0', '#12A67F', '#F5B82E', '#7A5AF8', '#E8507A', '#0EA5B7', '#C2410C', '#4D7C0F', '#BE185D'];
const randomCode = (prefix, size = 8) => `${prefix}${crypto.randomBytes(Math.ceil(size / 2)).toString('hex').slice(0, size)}`.toUpperCase();
const DEMO_TEACHER_PIN = process.env.DTZ_DEMO_TEACHER_PIN || randomCode('PIN', 10);
const DEMO_CLASS_CODE = process.env.DTZ_DEMO_CLASS_CODE || randomCode('CLS', 6);
const DEMO_CLUB_CODE = process.env.DTZ_DEMO_CLUB_CODE || randomCode('CLB', 6);
const demoStudentCode = (base, seat) => process.env.DTZ_DEMO_STUDENT_CODE && seat === 1 ? process.env.DTZ_DEMO_STUDENT_CODE : `${base}-${seat}`;
const demoClubStudentCode = (seat) => process.env.DTZ_DEMO_CLUB_STUDENT_CODE && seat === 1 ? process.env.DTZ_DEMO_CLUB_STUDENT_CODE : `club-${seat}`;
const newShareToken = () => crypto.randomBytes(10).toString('base64url');

export function seedIfNeeded() {
  if (get('seeded'.length ? 'SELECT v FROM meta WHERE k = ?' : 'SELECT 1', 'seeded')) return false;
  tx(() => {
    const t = now();
    // 教师
    run('INSERT INTO teachers (name, role, pin, avatar_color, tagline, created_at) VALUES (?, ?, ?, ?, ?, ?)', '李老师', '信息科技教师', DEMO_TEACHER_PIN, '#F25A2B', '五年级信息科技 · 每周 16 节课 + 2 节社团', t);
    run('INSERT INTO teachers (name, role, pin, avatar_color, tagline, created_at) VALUES (?, ?, ?, ?, ?, ?)', '王老师', '美术教师', DEMO_TEACHER_PIN, '#2F5BE0', '五年级美术 · 负责校园展厅策展', t);

    // ---------- 班级 1：五（3）班（直播课） ----------
    run('INSERT INTO classes (name, grade, subject, teacher_id, code, created_at) VALUES (?, ?, ?, ?, ?, ?)', '五（3）班', '五年级', '信息科技', 1, DEMO_CLASS_CODE, t);
    CLASS_NAMES.forEach((name, i) => {
      const seat = i + 1;
      run('INSERT INTO students (class_id, name, seat_no, code, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)', 1, name, seat, demoStudentCode('student', seat), AVATAR_COLORS[i % AVATAR_COLORS.length], t);
    });

    // ---------- 班级 2：3D 创意社团（已结课样例班） ----------
    run('INSERT INTO classes (name, grade, subject, teacher_id, code, created_at) VALUES (?, ?, ?, ?, ?, ?)', '3D 创意社团', '五年级', '信息科技', 1, DEMO_CLUB_CODE, t);
    const clubIds = [];
    CLUB_NAMES.forEach((name, i) => {
      const seat = i + 1;
      const r = run('INSERT INTO students (class_id, name, seat_no, code, avatar_color, created_at) VALUES (?, ?, ?, ?, ?, ?)', 2, name, seat, demoClubStudentCode(seat), AVATAR_COLORS[(i + 2) % AVATAR_COLORS.length], t);
      clubIds.push(Number(r.lastInsertRowid));
    });

    // ---------- 模型服务商（P07） ----------
    const providers = [
      ['local', '启明引擎 · 本地快速生成', 'local', 1, 1, 'online', 'qiming-3d-v1', '', '', 0.18, 1500, '默认主引擎：意图解析 + 部件化生成，产物天然可编辑；本地运行、数据不出校', JSON.stringify({ calls: 86, ok: 86, fail: 0, totalMs: 132000 })],
      ['backup', '模板兜底引擎', 'backup', 2, 1, 'standby', 'fallback-tpl-v1', '', '', 0.06, 380, '主引擎不可用时自动接管；也用于“生成失败兜底模板”', JSON.stringify({ calls: 4, ok: 4, fail: 0, totalMs: 1600 })],
      ['hunyuan', '腾讯混元 3D', 'external', 3, 0, 'unconfigured', 'hunyuan3d-2.1', 'https://api.hunyuan.cloud.tencent.com/v1', '', 0.45, 3200, '待配置：填入 API Key 后可启用；外部接口返回的是整体网格，需要经过部件解析才能进入编辑与审核', JSON.stringify({ calls: 0, ok: 0, fail: 0, totalMs: 0 })],
      ['meshy', 'Meshy', 'external', 4, 0, 'unconfigured', 'meshy-5', 'https://api.meshy.ai/openapi/v2', '', 0.5, 4200, '待配置：境外服务，学校使用前需评估数据出境合规', JSON.stringify({ calls: 0, ok: 0, fail: 0, totalMs: 0 })],
      ['tripo', 'Tripo', 'external', 5, 0, 'unconfigured', 'tripo-v2.5', 'https://api.tripo3d.ai/v2/openapi', '', 0.4, 3000, '待配置：按接口计费，可作为第三备选', JSON.stringify({ calls: 0, ok: 0, fail: 0, totalMs: 0 })],
    ];
    for (const p of providers) {
      run(`INSERT INTO providers (id, name, kind, priority, enabled, status, model, base_url, api_key, cost_per_call, avg_ms, note, stats, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, ...p, t);
    }

    // ---------- 已结课样例：《设计一座梦想小屋》 ----------
    const histSentence = '设计一座梦想小屋';
    const histCard = generateTaskCard(histSentence, { grade: '小学高年级', subject: '信息科技', duration: 40 });
    const cardRun = run(`INSERT INTO task_cards (teacher_id, title, raw_objective, grade, subject, duration_min, data, sample_spec, fallback_spec, status, source, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      1, histCard.title, histSentence, '小学高年级', '信息科技', 40, JSON.stringify(histCard), JSON.stringify(histCard.sampleSpec), JSON.stringify(histCard.fallbackSpec), 'saved', 'generated', t - 7 * 86400000, t - 7 * 86400000);
    const histCardId = cardRun.lastInsertRowid;

    const dayStart = t - 7 * 86400000 + 9 * 3600000;
    const aStart = dayStart;
    const aEnd = dayStart + 40 * 60000;
    const asgRun = run(`INSERT INTO assignments (class_id, task_card_id, teacher_id, mode, status, phase, phase_durations, phase_ends_at, started_at, ended_at, created_at)
      VALUES (2, ?, 1, 'live', 'ended', 3, ?, ?, ?, ?, ?)`,
      histCardId, JSON.stringify([5, 10, 20, 5]), aEnd, aStart, aEnd, t - 7 * 86400000);
    const histAsgId = asgRun.lastInsertRowid;

    const seedWorks = [
      { prompt: '一座粉色屋顶的小房子，门口有小花园，屋顶上有烟囱和小旗', expl: '我把屋顶换成了圆顶，因为这样看起来更可爱，还在门口加了小花园，让小屋更有家的感觉。', scores: [3, 3, 3], comment: '部件齐全，屋顶和花园的搭配很有想法！', featured: 1, exhibit: 1, mods: ['recolor', 'replace', 'scale'] },
      { prompt: '一座蓝色的城堡，有四座塔楼和一面小旗，窗户是圆圆的', expl: '我把窗户换成了圆窗，因为圆窗看起来像城堡的瞭望孔，能看到很远的地方。', scores: [3, 3, 2], comment: '城堡结构完整，圆窗细节很到位。', featured: 0, exhibit: 1, mods: ['replace', 'recolor'] },
      { prompt: '米色的两层小房子，带一个阳台，门口有小树和花', expl: '我给房子加了一个小阳台，因为想让住在里面的人可以晒太阳、看风景。', scores: [3, 3, 3], comment: '两层的比例很舒服，阳台让小屋一下子有了生活气。', featured: 1, exhibit: 1, mods: ['replace', 'move', 'recolor'] },
      { prompt: '一座红色的学校，有钟楼和红旗，门口有小树', expl: '我把钟楼的指针调到了八点，因为那是我们每天到校的时间。', scores: [3, 2, 3], comment: '把真实生活放进作品里，很有温度。下次可以在钟楼上再改一处细节。', featured: 0, exhibit: 0, mods: ['scale', 'recolor'] },
      { prompt: '一座粉色的小房子，圆圆的屋顶，门口有花和灌木', expl: '我把大门换成了拱门，因为拱门看起来像童话里的小屋，我想让它更可爱一点。', scores: [3, 3, 3], comment: '拱门换得很妙！说明也写清楚了理由。', featured: 1, exhibit: 1, mods: ['replace', 'scale', 'recolor'] },
      { prompt: '一座红白相间的灯塔，旁边有礁石，顶上有发光的光束', expl: '我把灯塔涂成了红白相间，因为这样船在很远的地方也能一眼看清它。', scores: [3, 3, 3], comment: '配色很有说服力，灯塔的结构也搭得很稳。', featured: 1, exhibit: 1, mods: ['recolor', 'scale', 'replace'] },
      { prompt: '粉色的小商店，有遮阳棚和招牌，屋顶有星星', expl: '我在招牌上加了三个小星星，因为想让小店看起来更热闹、更吸引人。', scores: [3, 2, 3], comment: '商店的遮阳棚很醒目。还可以试着给店门也换个样式。', featured: 0, exhibit: 0, mods: ['recolor', 'recolor'] },
      { prompt: '一座蓝色的高塔，有圆圆的窗户和一面旗帜', expl: '我把塔顶换成了尖尖的屋顶，因为这样高塔看起来更高、更有气势。', scores: [3, 2, 2], comment: '塔身分段很清楚，说明可以再补一句“为什么”。', featured: 0, exhibit: 0, mods: ['scale'] },
      { prompt: '白色的医院，屋顶上有红十字，门口有两棵小树', expl: '我把窗户换成了圆圆的窗，因为圆窗看起来更温柔，病人看了心情会好一点。', scores: [3, 3, 2], comment: '很体贴的设计想法！', featured: 0, exhibit: 1, mods: ['replace', 'recolor'] },
    ];

    seedWorks.forEach((w, idx) => {
      const stuId = clubIds[idx];
      const spec = generateSpec(parseIntent(w.prompt));
      const evs = [
        { type: 'intent', at: aStart + 60 * 1000 + idx * 9000 },
        { type: 'confirm', at: aStart + 90 * 1000 + idx * 9000 },
        { type: 'generate_ok', at: aStart + 110 * 1000 + idx * 9000 },
        ...w.mods.map((m, i) => ({ type: m, at: aStart + 4 * 60000 + idx * 20000 + i * 45000 })),
        { type: 'explain', at: aStart + 26 * 60000 + idx * 10000 },
        { type: 'submit', at: aStart + 28 * 60000 + idx * 15000 },
      ];
      const suggested = suggestRubric(spec, evs, w.expl);
      const pre = preReview({ prompt: w.prompt, title: spec.title, explanation: w.expl, spec, thumbnail: null });
      const subAt = aStart + 28 * 60000 + idx * 15000;
      const revAt = aStart + 34 * 60000 + idx * 5000;
      const wr = run(`INSERT INTO works (assignment_id, class_id, student_id, title, prompt, spec, explanation, step, status, revision, pre_review, moderation, teacher_scores, teacher_comment, suggested, is_featured, gallery_level, submitted_at, reviewed_at, created_at, updated_at)
        VALUES (?, 2, ?, ?, ?, ?, ?, 4, 'approved', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        histAsgId, stuId, spec.title, w.prompt, JSON.stringify(spec), w.expl, JSON.stringify(pre), JSON.stringify(pre.layers),
        JSON.stringify({ structure: w.scores[0], iteration: w.scores[1], expression: w.scores[2] }), w.comment, JSON.stringify(suggested),
        w.featured, w.featured ? 'school' : (w.exhibit ? 'class' : null), subAt, revAt, aStart + 55 * 1000 + idx * 8000, revAt);
      for (const e of evs) {
        run('INSERT INTO events (assignment_id, student_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)', histAsgId, stuId, e.type, JSON.stringify(e.type === 'replace' ? { kind: 'replace' } : e.type === 'recolor' ? { count: 1 } : {}), e.at);
      }
      for (const l of pre.layers) {
        run('INSERT INTO moderation_logs (target_type, target_id, student_id, layer, result, reason, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          'work', wr.lastInsertRowid, stuId, l.layer, l.level, l.reason || '', JSON.stringify({ target: l.target, phase: 'pre' }), subAt);
      }
      run('INSERT INTO moderation_logs (target_type, target_id, student_id, layer, result, reason, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        'work', wr.lastInsertRowid, stuId, '教师终审', 'pass', '教师审核通过', JSON.stringify({ phase: 'final', scores: w.scores, featured: !!w.featured }), revAt);
    });

    // ---------- 今日直播课：待开始（五（3）班） ----------
    const liveSentence = '设计一辆会跑的小汽车';
    const liveCard = generateTaskCard(liveSentence, { grade: '小学高年级', subject: '信息科技', duration: 40 });
    const c2 = run(`INSERT INTO task_cards (teacher_id, title, raw_objective, grade, subject, duration_min, data, sample_spec, fallback_spec, status, source, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'saved', 'generated', ?, ?)`,
      1, liveCard.title, liveSentence, '小学高年级', '信息科技', 40, JSON.stringify(liveCard), JSON.stringify(liveCard.sampleSpec), JSON.stringify(liveCard.fallbackSpec), t - 3600000, t - 3600000);
    run(`INSERT INTO assignments (class_id, task_card_id, teacher_id, mode, status, phase, phase_durations, phase_ends_at, created_at)
      VALUES (1, ?, 1, 'live', 'ready', 0, ?, 0, ?)`, c2.lastInsertRowid, JSON.stringify([5, 10, 20, 5]), t - 1800000);

    // ---------- 展厅分享链接 ----------
    const clubStu1 = clubIds[0];
    const links = [
      [newShareToken(), 'class', 2, histAsgId, null, '3D 创意社团 · 当堂造作品展'],
      [newShareToken(), 'school', null, null, null, '当堂造 · 校园作品精选'],
      [newShareToken(), 'parent', 2, histAsgId, clubStu1, '张小明的家长只读链接'],
    ];
    for (const [token, scope, cid, aid, sid, title] of links) {
      run('INSERT INTO share_links (token, scope, class_id, assignment_id, student_id, title, created_at, revoked, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)', token, scope, cid, aid, sid, title, t, t + 90 * 86400000);
    }
    run('INSERT INTO share_links (token, scope, class_id, assignment_id, student_id, title, created_at, revoked) VALUES (?, ?, ?, ?, ?, ?, ?, 1)', newShareToken(), 'class', 2, histAsgId, null, '（示例）已撤回的旧链接', t - 86400000);

    setMeta('seeded', t);
    setMeta('seedVersion', 5);
    setMeta('gallery_rule_v2', t);
  });
  try { for (const f of fs.readdirSync(UPLOAD_DIR)) if (f.startsWith('thumb_')) fs.unlinkSync(path.join(UPLOAD_DIR, f)); } catch { /* ignore */ }
  return true;
}

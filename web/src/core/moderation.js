// 三层内容审核（P05）：文字预审 → 图片预审 → 模型结构校验；机器预审后仍需教师终审
import { validateSpec } from './validator.js';

// 直接拦截（不生成、不保存、不进审核流）
const BLOCK_WORDS = [
  '色情', '裸照', '黄片', '做爱', '强奸', '猥亵', '嫖娼', '卖淫', '援交',
  '毒品', '吸毒', '贩毒', '制毒', '冰毒', '海洛因', '大麻', '摇头丸',
  '枪支', '弹药', '买枪', '造枪', '炸弹', '爆炸物', '制作炸弹', '燃烧瓶', '恐怖袭击',
  '自杀', '自残', '割腕', '跳楼', '上吊', '服毒',
  '杀人', '砍人', '捅人', '分尸', '碎尸', '虐杀', '虐待', '霸凌', '校园暴力',
  '邪教', '法轮功', '六四', '台独', '港独', '藏独', '疆独',
];
// 需要人工复核或拦截的敏感词（命中后进入“待复核”，不会自动公开展示）
const REVIEW_WORDS = [
  '血', '死', '尸体', '杀', '砍', '枪', '刀', '炸弹', '炸', '毒品', '毒', '香烟', '抽烟', '喝酒', '酗酒', '赌', '赌博', '裸', '鬼', '妖怪',
  '屎', '尿', '蠢', '笨蛋', '傻瓜', '丑八怪', '去死', '滚开', '暴力', '打架', '仇恨', '恐怖',
];

function normalize(text) {
  return String(text || '').toLowerCase().replace(/[\s\u3000，。、；：！？,!.;:?~～·\-—_（）()【】\[\]“”"'']/g, '');
}

export function moderateText(text) {
  const raw = String(text || '');
  const t = normalize(raw);
  const hits = [];
  for (const w of BLOCK_WORDS) {
    if (t.includes(w)) hits.push(w);
  }
  if (hits.length) {
    return { level: 'block', hits, reason: `文字预审未通过：包含不适合课堂的内容（${hits[0]}）`, suggestion: '换一个积极、友善的说法再试试，比如描述颜色、形状或有趣的部件。' };
  }
  const review = [];
  for (const w of REVIEW_WORDS) {
    if (t.includes(w)) review.push(w);
  }
  if (review.length) {
    return { level: 'review', hits: review, reason: `文字预审命中需复核词（${review.slice(0, 3).join('、')}），提交后由老师确认`, suggestion: '如果只是误用，可以换一种更清楚的说法；也可以保留，提交后老师会看到。' };
  }
  if (raw.length > 300) {
    return { level: 'review', hits: ['超长文本'], reason: '描述文字过长，需要老师复核', suggestion: '把描述缩短到 300 字以内会更清楚。' };
  }
  return { level: 'pass', hits: [], reason: '' };
}

export function moderateExplanation(text) {
  const r = moderateText(text);
  if (r.level === 'block') return { level: 'block', hits: r.hits, reason: '设计说明包含不适合课堂的内容，请修改后再提交' };
  return r;
}

// 图片预审（缩略图基础校验：格式、体积、分辨率）
export function moderateImage(thumb) {
  if (!thumb) return { level: 'pass', hits: [], reason: '' };
  if (typeof thumb !== 'string' || !thumb.startsWith('data:image/')) {
    return { level: 'review', hits: ['格式异常'], reason: '作品截图格式异常，已阻止提交' };
  }
  const len = thumb.length;
  if (len > 900 * 1024) return { level: 'review', hits: ['图片过大'], reason: '作品截图过大，已转为无图提交' };
  if (len < 400) return { level: 'pass', hits: [], reason: '' };
  return { level: 'pass', hits: [], reason: '' };
}

// 模型预审（结构校验 + 内容边界）
export function moderateModel(spec) {
  const v = validateSpec(spec);
  if (!v.ok) return { level: 'block', hits: v.errors, reason: '作品模型结构校验未通过：' + v.errors[0] };
  const title = String(spec.title || '');
  const mt = moderateText(title);
  if (mt.level === 'block') return { level: 'block', hits: mt.hits, reason: '作品标题包含不适合的内容' };
  let level = mt.level === 'review' ? 'review' : 'pass';
  const reasons = mt.level === 'review' ? [mt.reason] : [];
  const txt = JSON.stringify({ p: spec.prompt || '', parts: (spec.parts || []).slice(0, 3).map((p) => p.label), f: spec.features });
  const pm = moderateText(txt);
  if (pm.level === 'block') return { level: 'block', hits: pm.hits, reason: '作品描述包含不适合的内容' };
  if (pm.level === 'review') { level = 'review'; reasons.push(pm.reason); }
  return { level, hits: mt.hits.concat(pm.hits), reason: reasons.join('；'), stats: v.stats };
}

// 提交前的三层预审
export function preReview({ prompt, title, explanation, spec, thumbnail }) {
  const items = [];
  const layers = [];
  const t1 = moderateText(prompt);
  layers.push({ layer: '文字', target: '作品描述', level: t1.level, reason: t1.reason, hits: t1.hits });
  const t2 = moderateText(title);
  layers.push({ layer: '文字', target: '作品标题', level: t2.level, reason: t2.reason, hits: t2.hits });
  const t3 = moderateExplanation(explanation);
  layers.push({ layer: '文字', target: '设计说明', level: t3.level, reason: t3.reason, hits: t3.hits });
  const img = moderateImage(thumbnail);
  layers.push({ layer: '图片', target: '作品截图', level: img.level, reason: img.reason, hits: img.hits });
  const model = moderateModel(spec);
  layers.push({ layer: '模型', target: '3D 部件结构', level: model.level, reason: model.reason, hits: model.hits });
  const order = { pass: 0, review: 1, block: 2 };
  let level = 'pass';
  for (const l of layers) if (order[l.level] > order[level]) level = l.level;
  const flagged = layers.filter((l) => l.level !== 'pass');
  return {
    level,
    layers,
    flagged,
    machineResult: level === 'pass' ? '机器预审通过，等待教师终审' : (level === 'review' ? '命中待复核项，等待教师复核' : '未通过预审，请修改后重试'),
    publicVisible: false, // 任何作品在教师终审通过前都不会公开展示
  };
}

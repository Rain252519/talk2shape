// 自然语言理解：把学生的一句话解析成结构化“设计意图”
import { COLORS, RULE_KEYS, FEATURE_LEXICON, MOD_LEXICON, NUM_MAP, PROBLEM_LEXICON } from './lexicon.js';

function cnNum(s) {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  if (s.length === 1) return NUM_MAP[s] ?? NaN;
  if (s === '十') return 10;
  if (s.startsWith('十')) return 10 + (NUM_MAP[s[1]] ?? 0);
  if (s.endsWith('十')) return (NUM_MAP[s[0]] ?? 1) * 10;
  if (s.includes('十')) {
    const [a, b] = s.split('十');
    return (NUM_MAP[a] ?? 1) * 10 + (NUM_MAP[b] ?? 0);
  }
  return NaN;
}

function detectColors(text) {
  const out = [];
  COLORS.forEach((c, order) => {
    if (c.avoid && c.avoid.test(text) && !/(色)/.test(text)) return;
    let best = Infinity;
    for (const k of c.keys) {
      const i = text.indexOf(k);
      if (i >= 0 && i < best) best = i;
      if (i >= 0 && k.length > 1) best = Math.min(best, i);
    }
    if (best < Infinity) out.push({ idx: best, order, name: c.name, hex: c.hex });
  });
  out.sort((a, b) => a.idx - b.idx || a.order - b.order);
  return out;
}

const COUNT_NOUNS = [
  { re: '车轮|轮子|轮胎', key: 'wheel' },
  { re: '窗户|窗子|窗', key: 'window' },
  { re: '门', key: 'door' },
  { re: '蜡烛', key: 'candle' },
  { re: '层楼|层', key: 'floor' },
  { re: '朵花|花朵|花瓣', key: 'petal' },
  { re: '只', key: 'animalCount' },
];

export function parseIntent(rawInput) {
  const raw = String(rawInput || '').trim();
  const text = raw.replace(/\s+/g, '');

  // 1) 找主体
  //    规则：先找“最先出现”的关键词；但如果它出现在“拿着 / 抱着 / 戴着…”之后，
  //    说明只是手里拿的道具或身上的装饰（比如“一个辣椒，手里拿着玩具飞机”里的“飞机”），
  //    不能当作主体——把这类命中降级，等正文关键词都看完了再回退。
  const PROP_CUE = /(?:拿着|抱着|捧着|举着|握着|拎着|提着|背着|戴着|骑着|牵着|叼着|夹着|挂着|插着|放着|跟着|带着|配着|旁边有|还有|配有)[^，。；,.;！!？?\n的]{0,6}$/;
  const isPropMention = (idx) => {
    const before = text.slice(Math.max(0, idx - 18), idx);
    const clause = before.split(/[，。；,.;！!？?\n]/).pop() || '';
    return PROP_CUE.test(clause);
  };
  let rule = null;
  let bestIdx = Infinity;
  let bestLen = 0;
  let propRule = null;
  let propIdx = Infinity;
  let propLen = 0;
  for (const item of RULE_KEYS) {
    let idx = text.indexOf(item.key);
    if (idx < 0) continue;
    // 同一个词可能出现多次：优先取“不是道具用法”的那一次
    while (idx >= 0 && isPropMention(idx)) {
      if (idx < propIdx || (idx === propIdx && item.key.length > propLen)) {
        propIdx = idx; propLen = item.key.length; propRule = item;
      }
      idx = text.indexOf(item.key, idx + 1);
    }
    if (idx < 0) continue;
    if (idx < bestIdx || (idx === bestIdx && item.key.length > bestLen)) {
      bestIdx = idx; bestLen = item.key.length; rule = item;
    }
  }
  if (!rule && propRule) rule = propRule;
  const matched = !!rule;
  const arch = rule ? rule.arch : 'abstract';
  const variant = rule ? rule.variant : 'blocks';
  const subject = rule ? rule.subject : '创意积木';

  // 2) 颜色
  const colorHits = detectColors(text);
  const colors = [];
  for (const h of colorHits) if (!colors.includes(h.hex)) colors.push(h.hex);
  const colorNames = [];
  for (const h of colorHits) if (!colorNames.includes(h.name)) colorNames.push(h.name);
  const rainbow = /彩虹色|七彩|五颜六色/.test(text);

  // 3) 特征。先识别否定短语，避免“不要翅膀 / 没有烟囱”被误判成要添加部件。
  const features = [];
  const negatedFeatures = [];
  const isNegated = (key) => {
    const idx = text.indexOf(key);
    if (idx < 0) return false;
    const before = text.slice(Math.max(0, idx - 8), idx);
    return /(?:不要|别要|不需要|不想要|去掉|去除|没有|无)[^，。；,.;！!？?]{0,4}$/.test(before);
  };
  for (const f of FEATURE_LEXICON) {
    if (f.keys.some((k) => text.includes(k))) {
      if (f.keys.some((k) => isNegated(k))) negatedFeatures.push(f.id);
      else features.push(f.id);
    }
  }
  if (/彩虹色|七彩|五颜六色/.test(text) && !features.includes('rainbow')) features.push('rainbow');

  // 4) 程度修饰
  const mods = {};
  for (const m of MOD_LEXICON) {
    if (m.keys.some((k) => text.includes(k))) mods[m.id] = true;
  }

  // 5) 数量
  const counts = {};
  for (const n of COUNT_NOUNS) {
    const re = new RegExp(`([一二两三四五六七八九十\\d]+)\\s*(?:个|只|扇|道|根|支|朵|颗|层|台|辆|座)?\\s*(?:${n.re})`, 'g');
    let m;
    while ((m = re.exec(text))) {
      const num = cnNum(m[1]);
      if (Number.isFinite(num) && num > 0 && num <= 12) {
        // “两只小猫”这类数量词修饰的是主体，不是部件
        if (n.key === 'animalCount') continue;
        counts[n.key] = num;
        break;
      }
    }
  }
  // “两层” 之类
  if (/两层|二层|双层|二楼/.test(text)) counts.floor = 2;
  // 对外暴露更清晰的语义名称，同时保留 floor 兼容现有建筑生成器。
  if (counts.floor) {
    if (arch === 'food' && variant === 'cake') counts.cakeLayer = counts.floor;
    if (arch === 'building') counts.buildingFloor = counts.floor;
  }

  // 6) 问题/功能词
  let problem = '';
  for (const p of PROBLEM_LEXICON) if (text.includes(p)) { problem = p; break; }

  // 7) 特色词（用于范本复述）
  const keywords = [];
  for (const c of colorNames) keywords.push(c);
  for (const f of FEATURE_LEXICON) if (features.includes(f.id)) keywords.push(f.keys[0]);

  // 8) 未识别提示
  const tooShort = text.length < 3;
  const tooVague = /^(做个|做一个|做个东西|随便|不知道|做个好玩的|做个作品|任意)$/.test(text) || tooShort;
  const needsDetail = matched && colorHits.length === 0 && features.length === 0 && Object.keys(counts).length === 0 && Object.keys(mods).length === 0;
  // 一段话里只有主体，没有颜色/特征：仍然可以生成，但复述时提示可补充

  return {
    raw, text, arch, variant, subject, matched,
    colors, colorNames, primaryColor: colors[0] || null, rainbow,
    features, negatedFeatures, mods, counts, problem, keywords,
    tooShort, tooVague, needsDetail,
    seed: hashSeed(raw),
  };
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 1000000;
}

const SUBJECT_ALIASES = {
  '小汽车': '小汽车', '赛车': '赛车', '消防车': '消防车', '警车': '警车', '救护车': '救护车', '巴士': '巴士', '校车': '校车',
  '卡车': '卡车', '越野车': '越野车', '小火车': '小火车', '直升机': '直升机', '火箭': '小火箭', '飞船': '宇宙飞船', '飞机': '飞机',
  '潜水艇': '潜水艇', '轮船': '轮船', '小游艇': '小游艇', '小帆船': '小帆船', '熊猫': '熊猫', '长颈鹿': '长颈鹿', '大象': '大象',
  '企鹅': '企鹅', '海豚': '海豚', '鲸鱼': '鲸鱼', '小兔子': '小兔子', '小恐龙': '小恐龙', '小乌龟': '小乌龟', '小猴子': '小猴子',
  '小青蛙': '小青蛙', '小狮子': '小狮子', '小老虎': '小老虎', '小绵羊': '小绵羊', '小狐狸': '小狐狸', '小熊': '小熊', '小猫': '小猫',
  '小狗': '小狗', '小鸡': '小鸡', '小鸟': '小鸟', '小鱼': '小鱼', '机器人': '机器人', '宇航员': '宇航员',
};

export const QUICK_PROMPTS = [
  { text: '一辆红色的小汽车，有四个轮子和大大的尾翼', tag: '交通工具' },
  { text: '一只戴着生日帽的黄色小猫，圆滚滚的，会笑', tag: '可爱动物' },
  { text: '一座有尖尖屋顶和烟囱的小房子，屋顶是蓝色的，门口有小花园', tag: '建筑' },
  { text: '一个可爱的机器人，蓝白配色，方方的脑袋，胸口有按钮', tag: '角色' },
  { text: '一个彩虹色的三层生日蛋糕，上面有蜡烛和草莓', tag: '美食' },
  { text: '一片粉色的樱花树，树下有几朵小花', tag: '自然' },
  { text: '一颗带着星环的土星，旁边有星星', tag: '太空' },
  { text: '一个太空主题的蓝色书包，有星星图案和笑脸', tag: '文具' },
];

export const PROMPT_TIPS = [
  '“做个东西”太笼统啦 —— 系统不知道你想造什么',
  '“一辆车”少了颜色和特点 —— 生成出来容易很普通',
  '说清楚“是什么 + 什么颜色 + 有什么特点”，就能一次造得更像！',
];


// 复述确认：把系统听到的意图讲回给学生听，并列出部件清单
import { parseIntent, QUICK_PROMPTS } from './nlu.js';
import { generateSpec } from './build/generator.js';
import { groupList } from './specOps.js';

const FEATURE_WORDS = {
  wings: '一对翅膀', spoiler: '一个大尾翼', propeller: '螺旋桨', hat: '一顶小帽子', rainbow: '彩虹配色',
  stripes: '条纹装饰', spots: '可爱的小斑点', stars: '星星装饰', glow: '发光效果', smile: '一张笑脸',
  chimney: '烟囱', smoke: '会冒烟的烟囱', garden: '门前小花园', flag: '一面小旗', twoFloors: '两层小楼',
  balcony: '小阳台', candle: '蜡烛', cherry: '水果点缀', sesame: '芝麻', sprinkles: '彩色糖针', ring: '星环',
  fruit: '小果子', blossom: '樱花', waves: '浪花', starsky: '星空',
};

const SUGGESTIONS = {
  vehicle: ['加一个大尾翼', '换成越野大轮子', '装上一对会飞的翅膀', '来一套彩虹条纹', '加一个螺旋桨'],
  aircraft: ['把舷窗换成圆形', '来一套彩虹条纹', '加一顶小帽子', '让尾翼更酷一点'],
  water: ['把舷窗换成圆形', '加一面小旗', '来一套彩虹条纹', '让烟囱冒点烟'],
  animal: ['戴一顶生日帽', '加一对小翅膀', '换一个耳朵样式', '让眼睛变成星星眼', '加一点条纹或斑点', '加一条彩虹尾巴'],
  robot: ['给机器人加对翅膀', '来点彩虹条纹', '戴一顶小帽子', '加一个发光底座'],
  astronaut: ['插一面小旗', '加几颗小星星', '来点彩虹装饰', '在头盔上戴顶小帽子'],
  building: ['加一个会冒烟的烟囱', '门口做个小花园', '再加一层，变成两层小楼', '挂一面小旗', '把屋顶换成圆顶'],
  stationery: ['加一点星星装饰', '来一套彩虹配色', '加一双小翅膀', '添一道条纹'],
  food: ['加几根彩色糖针', '来一套彩虹配色', '插一面小旗', '加一个可爱的笑脸'],
  furniture: ['加一点星星装饰', '来一道彩虹条纹', '再放两本书在桌上', '加一盆小绿植'],
  nature: ['加一双小翅膀', '来点彩虹色', '加几颗小星星', '再种几朵小花'],
  space: ['加一个星环', '来一圈发光星星', '给星球加个笑脸', '插一面小旗'],
  misc: ['加一点星星装饰', '来一套彩虹配色', '加一团小云朵', '再系一个蝴蝶结'],
  abstract: ['告诉我你想造什么：小汽车、小猫、小房子、蛋糕都可以', '比如：一辆红色的小汽车，有四个轮子和大尾翼', '比如：一只戴着生日帽的黄色小猫'],
};

const DEFAULT_SUGGEST = ['换一种颜色试试', '加一个星星装饰', '来一套彩虹配色', '加一个可爱的笑脸'];

export function buildRestatement(input) {
  const intent = typeof input === 'string' ? parseIntent(input) : input;
  const spec = generateSpec(intent);
  const groups = groupList(spec);
  const planMap = new Map();
  for (const g of groups) {
    // 眼睛/腮红等成对的部件合并展示
    let label = g.label;
    planMap.set(label, (planMap.get(label) || 0) + 1);
  }
  let plan = [...planMap.entries()].map(([label, count]) => ({
    label,
    count,
    text: count > 1 ? `${count} 个${label}` : (label === '眼睛' ? '一对眼睛' : label),
  }));
  // 去掉“腮红/嘴巴”等细节，让清单更像部件蓝图
  const detailWords = ['腮红', '嘴巴', '胡须', 'LED 嘴巴'];
  plan = plan.filter((p) => !detailWords.includes(p.label));
  const planMore = Math.max(0, plan.length - 10);
  plan = plan.slice(0, 10);

  const colorWord = intent.colorNames?.[0] || '';
  const featureWords = (intent.features || []).map((f) => FEATURE_WORDS[f]).filter(Boolean);
  const featureText = featureWords.length ? `，还想加上${featureWords.slice(0, 3).join('、')}` : '';
  let headline, sentence;
  if (!intent.matched) {
    headline = '我还没太确定你想造什么';
    sentence = `你刚才说的是“${intent.raw || '……'}”，我先按“创意积木”来准备。你可以再补一句：“是什么 + 什么颜色 + 有什么特点”。`;
  } else {
    headline = `我听到你想做：${colorWord ? colorWord + '的' : ''}${intent.subject}`;
    const partsText = plan.slice(0, 6).map((p) => p.text).join('、');
    sentence = `你想做${colorWord ? '一' + (colorWord.endsWith('色') ? '个' : '个') + colorWord + '的' : '一个'}${intent.subject}${featureText}。我准备把它拆成 ${groups.length} 个部件来造：${partsText}${groups.length > 6 ? '……' : ''}。`;
  }

  const elements = [];
  if (intent.matched) {
    elements.push({ label: '主体', value: intent.subject });
    if (intent.colors?.length) {
      elements.push({ label: '颜色', value: intent.colorNames.join(' + '), swatches: intent.colors });
    } else {
      elements.push({ label: '颜色', value: '还没指定，我会先用默认配色', swatches: [] });
    }
    const extras = (intent.features || []).map((f) => FEATURE_WORDS[f]).filter(Boolean);
    const modTexts = [];
    if (intent.mods?.big) modTexts.push('大一号');
    if (intent.mods?.small) modTexts.push('迷你一点');
    if (intent.mods?.cute) modTexts.push('更可爱');
    if (intent.mods?.cool) modTexts.push('更酷');
    if (intent.mods?.chubby) modTexts.push('圆滚滚');
    if (intent.mods?.tall) modTexts.push('高高的');
    if (intent.mods?.long) modTexts.push('长长的');
    elements.push({ label: '特点', value: [...extras, ...modTexts].join('、') || '基础款，可以再加点特点' });
    const counts = [];
    if (intent.counts?.wheel) counts.push(`${intent.counts.wheel} 个轮子`);
    if (intent.counts?.window) counts.push(`${intent.counts.window} 扇窗`);
    if (intent.variant === 'cake' && intent.counts?.cakeLayer) counts.push(`${intent.counts.cakeLayer} 层蛋糕`);
    else if (intent.arch === 'building' && intent.counts?.buildingFloor) counts.push(`${intent.counts.buildingFloor} 层楼`);
    else if (intent.counts?.layer) counts.push(`${intent.counts.layer} 层`);
    if (intent.counts?.candle) counts.push(`${intent.counts.candle} 根蜡烛`);
    if (intent.counts?.floor) counts.push(`${intent.counts.floor} 层楼`);
    if (counts.length) elements.push({ label: '数量', value: counts.join('、') });
    elements.push({ label: '部件', value: `共 ${groups.length} 组 · ${spec.parts.length} 个零件，${groups.filter((g) => g.replaceable).length} 组可以换样式` });
  }

  const warnings = [];
  if (!intent.matched) {
    warnings.push({ type: 'warn', text: '我没认出具体要造什么。把“东西”换成名词，比如小汽车、小猫、房子、蛋糕、书包。' });
  } else if (intent.tooVague) {
    warnings.push({ type: 'warn', text: '这句话有点太笼统啦——补上颜色或一个特点，会更有辨识度。' });
  } else if (intent.needsDetail) {
    warnings.push({ type: 'info', text: '你只说了主体，我已经先按经典款来理解。可以再加颜色或特点，让它更像你心里的样子。' });
  }
  if (intent.colorNames?.length > 2) warnings.push({ type: 'info', text: `一次用了 ${intent.colorNames.length} 种颜色，生成时按最多 3 种主色来搭配。` });

  const suggestPool = intent.matched ? (SUGGESTIONS[intent.arch] || DEFAULT_SUGGEST) : SUGGESTIONS.abstract;
  const suggestions = suggestPool.filter((s) => !s.startsWith('告诉') && !s.startsWith('比如')).slice(0, 4);
  const examples = QUICK_PROMPTS.slice(0, 3).map((q) => q.text);

  return {
    ok: true,
    matched: intent.matched,
    subject: intent.subject,
    arch: intent.arch,
    variant: intent.variant,
    title: spec.title,
    colorNames: intent.colorNames || [],
    colors: intent.colors || [],
    features: intent.features || [],
    headline,
    sentence,
    elements,
    plan,
    planMore,
    totalGroups: groups.length,
    totalParts: spec.parts.length,
    replaceableGroups: groups.filter((g) => g.replaceable).length,
    warnings,
    suggestions,
    examples,
    seed: intent.seed,
    prompt: intent.raw,
  };
}


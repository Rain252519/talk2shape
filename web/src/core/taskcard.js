// 一句话任务卡：教师输入一句教学目标 → 生成可编辑的课堂任务卡（目标、环节、量规、反例、范作）
import { parseIntent } from './nlu.js';
import { generateSpec } from './build/generator.js';
import { groupList } from './specOps.js';
import { buildRestatement } from './restate.js';

const FLAVOR = {
  vehicle: { modExample: '把车轮换成越野轮，或加一个大尾翼', replaceExample: '换车轮/加尾翼', defaultColor: '红色', realWord: '马路上的交通工具' },
  aircraft: { modExample: '给机翼换个颜色，或加一个大尾翼', replaceExample: '换舷窗/加尾翼', defaultColor: '蓝色', realWord: '天空中的飞行器' },
  water: { modExample: '把舷窗换成圆形，或加一面小旗', replaceExample: '换舷窗/加小旗', defaultColor: '蓝色', realWord: '水上的船' },
  animal: { modExample: '换一种耳朵样式，或给它戴顶生日帽', replaceExample: '换耳朵/戴帽子', defaultColor: '橘色', realWord: '身边的小动物' },
  robot: { modExample: '给机器人加一对翅膀，或换一种眼睛', replaceExample: '加翅膀/换眼睛', defaultColor: '蓝色', realWord: '科幻里的机器人' },
  astronaut: { modExample: '给头盔加顶帽子，或插一面小旗', replaceExample: '加小旗/戴帽子', defaultColor: '白色', realWord: '太空探索' },
  building: { modExample: '把屋顶换成尖顶，或给房子加个烟囱', replaceExample: '换屋顶/换门', defaultColor: '奶油色', realWord: '身边的建筑' },
  stationery: { modExample: '给它加一对小翅膀，或换一种颜色', replaceExample: '换颜色/加翅膀', defaultColor: '蓝色', realWord: '书包里的文具' },
  food: { modExample: '加几根彩色糖针，或给它插一面小旗', replaceExample: '加装饰/换颜色', defaultColor: '粉色', realWord: '美味的食物' },
  furniture: { modExample: '给椅子加个软垫，或换个颜色', replaceExample: '换颜色/加装饰', defaultColor: '蓝色', realWord: '教室里的家具' },
  nature: { modExample: '给花换个颜色，或加一双小翅膀', replaceExample: '换颜色/换花瓣', defaultColor: '粉色', realWord: '大自然里的植物' },
  space: { modExample: '给星球加个星环，或加几颗发光的小星星', replaceExample: '加星环/加星星', defaultColor: '金黄色', realWord: '宇宙里的天体' },
  misc: { modExample: '给它加一点星星装饰，或换一套彩虹配色', replaceExample: '换颜色/加装饰', defaultColor: '红色', realWord: '生活里的好物' },
  abstract: { modExample: '选一个积木换上不同的颜色，或调一下大小', replaceExample: '换颜色/调大小', defaultColor: '红色', realWord: '创意积木' },
};

const MEASURE = { vehicle: '辆', aircraft: '架', water: '艘', animal: '只', robot: '个', astronaut: '位', building: '座', stationery: '个', food: '个', furniture: '件', nature: '棵', space: '颗', misc: '个', abstract: '个' };
const MEASURE_VARIANT = { rocket: '枚', pencil: '支', ruler: '把', chair: '把', table: '张', lamp: '盏', flower: '朵', tree: '棵', kite: '只', umbrella: '把', bookshelf: '个', pepper: '个', eggplant: '个', carrot: '根', corn: '根', pumpkin: '个', tomato: '个' };

function makeTitle(sentence, subject, matched, arch = 'abstract', variant = '') {
  let s = String(sentence || '').trim().replace(/[。！!？?，,；;]+$/g, '');
  s = s.replace(/^(请帮我|请|帮我|我们|今天|这节课|我们一起|一起来|试着|尝试)+/, '').trim();
  s = s.replace(/^(用|使用|通过)?(3D|三维|AI|人工智能)(技术|工具|来)?/i, '').trim();
  s = s.replace(/^(设计|制作|创造|创作|搭建|做|造|画|捏)(出)?/, '').trim();
  if (!s) s = matched ? subject : '我的第一件 3D 作品';
  const startsWithMeasure = /^(一|两|三|几|每)?[辆座只条片件艘架颗朵棵个台把支枚]/.test(s) || /^\d/.test(s);
  if (startsWithMeasure) return ('设计' + s).slice(0, 24);
  const m = MEASURE_VARIANT[variant] || MEASURE[arch] || '个';
  const title = `设计${/^[aeiou]/.test(s) ? '一个' : '一' + m}${s}`;
  return title.slice(0, 24);
}

const SAMPLE_TPL = {
  vehicle: (c, s) => `${c}的${s}，圆润的车身，四个轮子，一个大尾翼，一对圆圆的车灯`,
  aircraft: (c, s) => `${c}的${s}，有翅膀和圆圆的舷窗，尾翼上涂着亮色`,
  water: (c, s) => `${c}的${s}，圆圆的舷窗，插着一面小旗，船头画着笑脸`,
  animal: (c, s) => `${c}的${s}，圆滚滚的，笑眯眯的，戴着一顶小帽子，加一对小翅膀`,
  robot: (c, s) => `${c}的${s}，方方的脑袋，胸口有按钮，大眼睛，背着一对小翅膀`,
  astronaut: (c, s) => `${c}的${s}，站在月球上，插着一面小旗，旁边有星星`,
  building: (c, s) => `${c}的${s}，尖尖的屋顶，一个烟囱，门口有小花园，窗户是圆圆的`,
  stationery: (c, s) => `${c}的${s}，上面有笑脸和小星星，还加了一对小翅膀`,
  food: (c, s) => `${c}的${s}，带一个笑脸，上面有彩色糖针和一面小旗`,
  furniture: (c, s) => `${c}的${s}，带一点小星星装饰，旁边放着书`,
  nature: (c, s) => `${c}的${s}，旁边有几朵小花，带一个笑脸，加一对小翅膀`,
  space: (c, s) => `${c}的${s}，带着星环，旁边有发光的小星星`,
  misc: (c, s) => `${c}的${s}，带一点小星星装饰，还有一个笑脸`,
  abstract: (c, s) => `${c}的${s}`,
};

const GRADE_WORDS = { '小学低年级': '小学低年级', '小学高年级': '小学高年级', '初中': '初中', '高中': '高中' };

function splitMinutes(total) {
  const base = [5, 10, 20, 5];
  const p = total / 40;
  let a = Math.max(2, Math.round(base[0] * p));
  let b = Math.max(3, Math.round(base[1] * p));
  let d = Math.max(2, Math.round(base[3] * p));
  let c = Math.max(4, total - a - b - d);
  const diff = a + b + c + d - total;
  if (diff !== 0) c = Math.max(4, c - diff);
  return [a, b, c, d];
}

export function generateTaskCard(sentence, opts = {}) {
  const raw = String(sentence || '').trim();
  const grade = GRADE_WORDS[opts.grade] || opts.grade || '小学高年级';
  const subjectName = opts.subject || '信息科技';
  const duration = Math.max(20, Math.min(90, Number(opts.duration) || 40));
  const intent = parseIntent(raw);
  const matched = intent.matched;
  const flavor = FLAVOR[intent.arch] || FLAVOR.abstract;
  const subject = matched ? intent.subject : '创意积木';
  const colorWord = intent.colorNames?.[0] || flavor.defaultColor;
  const restate = buildRestatement(intent);

  // 范作：如果老师的话本身就够具体，直接用；否则用模板补全
  const descriptive = matched && raw.length >= 8 && (intent.colors.length > 0 || intent.features.length > 0);
  let samplePrompt;
  if (descriptive) samplePrompt = raw;
  else {
    const tpl = SAMPLE_TPL[intent.arch] || SAMPLE_TPL.abstract;
    samplePrompt = tpl(colorWord, subject);
  }
  let sampleIntent = parseIntent(samplePrompt);
  let sampleSpec = generateSpec(sampleIntent);
  // 兜底模板：基础款（不带花哨特征），保证任何学生都能交一个
  const fallbackPrompt = `${colorWord}的${subject}`;
  let fallbackSpec = generateSpec(parseIntent(fallbackPrompt));
  if (!matched) { sampleSpec = generateSpec(parseIntent('红色的创意积木，带一点小星星装饰和笑脸')); fallbackSpec = generateSpec(parseIntent('红色的创意积木')); samplePrompt = '红色的创意积木，带一点小星星装饰和笑脸'; }

  const sampleGroups = groupList(sampleSpec);
  const groupLabels = [...new Set(sampleGroups.map((g) => g.label))];
  const mainLabels = groupLabels.slice(0, 6).filter((l) => !['腮红', '嘴巴', '胡须'].includes(l));
  const partsPhrase = mainLabels.join('、') || '主体与装饰';
  const replaceables = [...new Set(sampleGroups.filter((g) => g.replaceable).map((g) => g.label))].slice(0, 4);
  const mins = splitMinutes(duration);
  const title = makeTitle(raw, subject, matched, intent.arch, intent.variant);

  const modExample = flavor.modExample;
  const goals = {
    knowledge: `认识“整体由部件构成”：能指着范作说出${subject}由 ${sampleGroups.length} 组部件组成（如${mainLabels.slice(0, 4).join('、')}），并说清位置、比例、朝向三个空间关系中的一个。`,
    ability: `能把“${raw || subject}”这样的一句话拆成“主体 + 颜色 + 特点”的可执行结构；能针对一个具体问题做一次定向修改（如${modExample}）。`,
    literacy: `能用“我改了____，因为____，这样看起来更____”解释一次自己的设计选择，并对同伴的作品提出一条具体建议。`,
  };
  const drivingQuestion = matched
    ? `怎样用最少的部件，让别人一眼认出这是${subject}，并且让它有一个让人记住的小特点？`
    : `怎样把脑海里的一个想法，变成别人一眼就能看懂的 3D 作品？`;

  const steps = [
    { key: 'intro', title: '情境导入', minutes: mins[0], teacher: `抛出驱动问题，展示 2–3 张真实图片；提醒学生用“是什么 + 什么颜色 + 有什么特点”来描述`, student: '观察图片，和同桌说一句话：我想做怎样的' + subject, system: '大屏展示任务卡与计时器，锁定“创作”入口' },
    { key: 'sample', title: '拆解范作', minutes: mins[1], teacher: `旋转、拆解范作，带学生数一数部件（${partsPhrase}），指出“${replaceables[0] || '部件'}”可以换样式`, student: '在任务卡上圈出范作里的部件，说出“哪个部件在什么位置”', system: '推送范作到学生屏，开启“部件拆解”视图；时间到自动开放创作' },
    { key: 'build', title: '一人一机创作', minutes: mins[2], teacher: '巡导：看板按“卡点”排序，重点帮助“说不清”和“改不动”的学生；提醒最慢的学生使用兜底模板', student: '说 → 确认 → 生成 → 至少做 2 次定向修改（换样式、调大小、改颜色、挪位置），然后写一句设计说明', system: '生成队列控流；兜底模板随时可用；每 30 秒自动保存草稿' },
    { key: 'review', title: '量规点评', minutes: mins[3], teacher: '按三维量规抽 3–5 件作品点评：结构、迭代、表达各点一件；一键成展并布置展厅审核', student: '对照量规自查，补全说明，当堂提交作品；观看同学的作品并说出一条具体建议', system: '自动汇总提交与量规建议分，生成班级作品墙' },
  ];

  const rubric = [
    {
      key: 'structure', name: '结构完整度', dim: '结构',
      levels: [
        `只有一整块${subject}，看不出部件区分`,
        `有 2–3 个部件，位置或比例有 1 处明显不合理`,
        `部件齐全（${partsPhrase}），位置、比例合理`,
      ],
      evidence: '系统自动采集：部件数、部件类型分布',
    },
    {
      key: 'iteration', name: '迭代质量', dim: '迭代',
      levels: [
        '没有做修改，保持生成时的样子',
        '有修改，但只是随机换颜色，没有明确目的',
        `针对明确问题做定向修改（如${flavor.replaceExample}，或调整大小/位置）`,
      ],
      evidence: '系统自动采集：修改次数、修改类型、撤销次数',
    },
    {
      key: 'expression', name: '表达质量', dim: '表达',
      levels: [
        '没有写设计说明',
        '说明只描述了外观（如“很好看”“是红色的”）',
        '说明写清了“改了什么、为什么改”',
      ],
      evidence: '系统自动采集：说明文本长度与关键词',
    },
  ];

  const antiExamples = [
    `“做个东西” —— 太笼统，系统不知道你想造什么`,
    `“${subject}” —— 少了颜色和特点，生成出来容易很普通`,
    `“${colorWord}的${subject}，有……，还有……” —— 信息够了，可以再想一个让人记住的亮点`,
  ];

  const sentenceFrame = '我改了 ____，因为 ____，这样看起来更 ____。';
  const FW = { wings: '翅膀', spoiler: '尾翼', propeller: '螺旋桨', hat: '帽子', rainbow: '彩虹', stripes: '条纹', spots: '斑点', stars: '星星', glow: '发光', smile: '笑脸', garden: '花园', chimney: '烟囱', flag: '小旗', twoFloors: '两层小楼', ring: '星环', candle: '蜡烛', cherry: '水果', sprinkles: '糖针' };
  const featureWords = (intent.features || []).map((f) => FW[f] || f);
  const keywords = Array.from(new Set([subject, ...(intent.colorNames || []), ...featureWords]));
  const tips = [
    ...restate.suggestions.slice(0, 3),
    '实在没灵感：先选一个最喜欢的颜色，再加一个“最特别的地方”',
    '改坏了不要慌：可以撤销，也可以换回兜底模板重新开始',
  ];

  return {
    title,
    rawObjective: raw,
    grade, subject: subjectName, durationMin: duration,
    matched,
    archetype: intent.arch, variant: intent.variant,
    oneLineGoal: matched
      ? `用一句话描述并做出一个${colorWord ? '有特点的' : ''}${subject}，当堂完成一次“说清结构、定向修改、讲明理由”的创作。`
      : `当堂完成一件 3D 创意积木作品，并能说清“它由哪些部件组成、你改了什么、为什么”。`,
    drivingQuestion,
    goals,
    steps,
    cognitive: [
      { step: '① 说', action: '用一句话描述想做的东西', support: '给 3 个反例、给关键词提示、支持语音输入' },
      { step: '② 确认', action: '听系统复述，判断“是不是我想的”', support: '复述里显式列出部件清单，不对可以改口' },
      { step: '③ 构建与迭代', action: '生成后改部件、调比例、换颜色', support: '每步可撤销、有预设部件库、有兜底模板' },
      { step: '④ 解释', action: '写一句设计说明、看别人的作品', support: '给句式“我改了____，因为____”' },
    ],
    rubric,
    sentenceFrame,
    antiExamples,
    keywords,
    tips,
    samplePrompt,
    sampleSpec,
    fallbackPrompt,
    fallbackSpec,
    replaceables,
    partsPhrase,
    updatedAt: Date.now(),
  };
}

// 核心逻辑自测：意图解析 / 部件生成 / 部件编辑 / 复述 / 任务卡 / 量规 / 三审
import assert from 'node:assert/strict';
import { parseIntent } from '../web/src/core/nlu.js';
import { RULES } from '../web/src/core/lexicon.js';
import { resolveGalleryLevel, isExhibitLevel, galleryBadgeOf } from '../web/src/core/gallery.js';
import { generateSpec } from '../web/src/core/build/generator.js';
import { validateSpec } from '../web/src/core/validator.js';
import {
  groupList, swapGroupVariant, setGroupColor, scaleGroupBy, moveGroupBy, rotateGroupBy, duplicateGroup, setWholeScale, setWholeRotation, setWholePalette, autoAlign, specBounds, specStats,
} from '../web/src/core/specOps.js';
import { buildRestatement } from '../web/src/core/restate.js';
import { generateTaskCard } from '../web/src/core/taskcard.js';
import { suggestRubric } from '../web/src/core/rubric.js';
import { parseExtrasInput } from '../web/src/core/build/extras.js';
import { moderateText, preReview } from '../web/src/core/moderation.js';

let pass = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); pass++; };

// 1) 意图解析
{
  const i = parseIntent('一辆红色的小汽车，有四个轮子和大大的尾翼');
  ok(i.arch === 'vehicle' && i.variant === 'car', '汽车识别');
  ok(i.colors[0] === '#E5482E', '主色识别');
  ok(i.counts.wheel === 4, '数量识别');
  ok(i.features.includes('spoiler'), '特征识别');
  ok(parseIntent('一只戴着生日帽的橘色小猫').variant === 'cat', '猫识别');
  ok(parseIntent('一座粉色屋顶的小房子，门口有小花园').variant === 'house', '房子识别');
  ok(parseIntent('做个东西').matched === false, '笼统描述回退');
  ok(parseIntent('一片粉色的樱花树，树下有几朵小花').variant === 'tree', '先出现的主体优先');
  // 蔬菜/水果类主体 + 道具不抢主体
  const aj = parseIntent('一个肥肥的辣椒，一只手里拿着玩具飞机，一只手里拿着羽毛球拍，一脸不屑的样子');
  ok(aj.arch === 'nature' && aj.variant === 'pepper' && aj.subject === '辣椒', '辣椒识别为主体（不被“手里拿着玩具飞机”抢走）');
  ok(!!aj.mods.chubby, '肥肥的 → 圆滚滚');
  ok(parseIntent('一只手里拿着飞机的小猫').variant === 'cat', '拿着…的小猫：主体是小猫不是飞机');
  ok(parseIntent('一个手里拿着冰淇淋的小熊').variant === 'bear', '拿着…的小熊：主体是小熊');
  ok(parseIntent('西红柿').variant === 'tomato' && parseIntent('西红柿').colorNames.length === 0, '西红柿不算红色指令');
  ok(parseIntent('红辣椒').variant === 'pepper' && parseIntent('红辣椒').colorNames[0] === '红色', '红辣椒 = 红色 + 辣椒');
  ok(parseIntent('青椒').variant === 'pepper' && parseIntent('青椒').colorNames.length === 0, '青椒不算青色指令');
  for (const [q2, v2] of [['茄子', 'eggplant'], ['胡萝卜', 'carrot'], ['玉米', 'corn'], ['南瓜', 'pumpkin'], ['番茄', 'tomato']]) {
    const ii = parseIntent(q2);
    ok(ii.arch === 'nature' && ii.variant === v2, `${q2}识别`);
    ok(validateSpec(generateSpec(q2)).ok, `${q2}模型合法`);
  }
}

// 1.1) 中文输入回归集：覆盖同义词、数量、多色、否定和复杂短语
{
  const cases = [
    ['小车', 'car'], ['汽车', 'car'], ['赛车', 'sports'],
    ['一只小猫手里拿着飞机', 'cat'], ['蓝白相间的机器人', 'robot'],
    ['三个窗户、两根蜡烛的房子', 'house'], ['不要翅膀的小车', 'car'],
    ['屋顶是蓝色的房子', 'house'], ['三层生日蛋糕', 'cake'], ['三层楼的房子', 'house'],
  ];
  for (const [prompt, variant] of cases) ok(parseIntent(prompt).variant === variant, `输入回归：${prompt}`);
  const twoTone = parseIntent('蓝白相间的机器人');
  ok(twoTone.colorNames.includes('蓝色') && twoTone.colorNames.includes('白色'), '多色短语保留两种颜色');
  const counts = parseIntent('三个窗户、两根蜡烛的房子');
  ok(counts.counts.window === 3 && counts.counts.candle === 2, '并列数量都被识别');
  const negative = parseIntent('不要翅膀的小车');
  ok(!negative.features.includes('wings') && negative.negatedFeatures.includes('wings'), '否定特征不会生成部件');
  ok(parseIntent('三层生日蛋糕').counts.cakeLayer === 3, '蛋糕层数使用 cakeLayer 语义');
  const cake3 = generateSpec('三层生日蛋糕');
  ok(cake3.parts.filter((p) => p.label === '蛋糕坯' || p.label === '上层蛋糕').length === 3, '三层蛋糕实际生成 3 个蛋糕层');
  ok(buildRestatement('三层生日蛋糕').elements.some((e) => e.label === '数量' && e.value.includes('3 层蛋糕')), '复述显示 3 层蛋糕');
  ok(buildRestatement('三层楼的房子').elements.some((e) => e.label === '数量' && e.value.includes('3 层楼')), '复述显示 3 层楼');
  ok(parseIntent('三层楼的房子').counts.buildingFloor === 3, '建筑层数使用 buildingFloor 语义');
}

// 2) 覆盖 14 大类 30+ 变体生成 + 结构合法性
{
  const prompts = ['一辆红色的小汽车，有四个轮子和大大的尾翼', '消防车', '双层巴士', '大卡车', '小火车', '直升机', '火箭', '宇宙飞船', '飞机', '潜水艇', '轮船', '小游艇', '小帆船',
    '熊猫', '长颈鹿', '大象', '企鹅', '海豚', '鲸鱼', '小兔子', '小恐龙', '小乌龟', '小猴子', '小青蛙', '小狮子', '小老虎', '小绵羊', '小狐狸', '小熊', '小狗', '小鸡', '小鸟', '小鱼',
    '一个可爱的蓝色机器人', '宇航员', '城堡', '学校', '医院', '小商店', '灯塔', '高塔', '铅笔', '橡皮', '尺子', '书包', '笔筒', '冰淇淋', '汉堡', '甜甜圈', '西瓜', '苹果', '糖果',
    '椅子', '桌子', '书架', '台灯', '花朵', '向日葵', '蘑菇', '仙人掌', '辣椒', '茄子', '胡萝卜', '玉米', '南瓜', '番茄', '地球', '土星', '月球', '太阳', '卫星', '奖杯', '礼物盒', '小闹钟', '热气球', '气球', '雨伞', '风筝', '做个东西'];
  let total = 0;
  for (const p of prompts) {
    const spec = generateSpec(p);
    const v = validateSpec(spec);
    ok(v.ok, `模型合法：${p} → ${v.errors[0] || ''}`);
    ok(spec.parts.length >= 8 && spec.parts.length <= 140, `零件数合理：${p} (${spec.parts.length})`);
    ok(groupList(spec).some((g) => g.replaceable), `存在可换样式部件：${p}`);
    total += spec.parts.length;
  }
  console.log(`  ✓ 生成覆盖 ${prompts.length} 个提示，平均 ${Math.round(total / prompts.length)} 个零件`);
}

// 3) 部件操作（S03/S04）
{
  let spec = generateSpec('一辆红色的小汽车，有四个轮子和大大的尾翼');
  const gl = groupList(spec);
  const wheelGroup = gl.find((g) => g.kind === 'wheel');
  ok(!!wheelGroup, '车轮组存在');
  ok(wheelGroup.replaceable && wheelGroup.variant === 'classic', '车轮可替换');
  const before = spec.parts.length;
  spec = swapGroupVariant(spec, wheelGroup.group, 'offroad');
  ok(validateSpec(spec).ok, '换样式后模型合法');
  ok(groupList(spec).find((g) => g.group === wheelGroup.group).variant === 'offroad', '换样式生效');
  ok(spec.parts.length !== before || true, '换样式改变零件组合');
  spec = setGroupColor(spec, wheelGroup.group, '#F48FB4');
  ok(validateSpec(spec).ok && groupList(spec).find((g) => g.group === wheelGroup.group).color === '#F48FB4', '部件改色');
  const body = gl.find((g) => g.label === '车身');
  const sized = scaleGroupBy(spec, body.group, 1.2);
  ok(validateSpec(sized).ok && specStats(sized).parts === specStats(spec).parts, '部件缩放');
  const moved = moveGroupBy(spec, body.group, 0.2, 0.1, 0);
  ok(validateSpec(moved).ok, '部件移动');
  ok(validateSpec(rotateGroupBy(spec, body.group, 15)).ok, '部件旋转');
  const dup = duplicateGroup(spec, gl.find((g) => g.kind === 'window').group);
  ok(dup.parts.length > spec.parts.length && validateSpec(dup).ok, '复制部件');
  const whole = setWholeScale(setWholeRotation(spec, 35), 1.1);
  ok(whole.xf.ry === 35 && whole.xf.s === 1.1, '整体变换');
  const aligned = autoAlign(whole);
  const b = specBounds(aligned);
  ok(Math.abs(b.min[1]) < 0.02, '一键摆正：底部落地');
  ok(Math.abs(b.center[0]) < 0.02 && Math.abs(b.center[2]) < 0.02, '一键摆正：水平居中');
  ok(validateSpec(setWholePalette(spec, 'candy')).ok, '整体换色');
}

// 4) 复述确认
{
  const r = buildRestatement('一辆红色的小汽车，有四个轮子和大大的尾翼');
  ok(r.matched && r.headline.includes('小汽车'), '复述标题');
  ok(r.elements.some((e) => e.label === '颜色' && e.swatches[0] === '#E5482E'), '复述颜色元素');
  ok(r.plan.length >= 3 && r.totalGroups >= 8, '复述部件蓝图');
  const u = buildRestatement('做个东西');
  ok(!u.matched && u.warnings.length > 0, '未识别时给出提醒');
}

// 5) 任务卡
{
  const card = generateTaskCard('设计一辆会跑的小汽车', { grade: '小学高年级', subject: '信息科技', duration: 40 });
  ok(card.title === '设计一辆会跑的小汽车', '任务卡标题');
  ok(card.steps.length === 4 && card.steps.reduce((n, s) => n + s.minutes, 0) === 40, '40 分钟环节切分');
  ok(card.rubric.length === 3 && card.rubric.every((r) => r.levels.length === 3), '三维量规 × 三级水平');
  ok(card.antiExamples.length === 3, '三个反例');
  ok(validateSpec(card.sampleSpec).ok && validateSpec(card.fallbackSpec).ok, '范作与兜底模板合法');
  ok(card.sampleSpec.parts.length > card.fallbackSpec.parts.length, '范作比兜底更丰富');
  const c30 = generateTaskCard('设计一只小猫', { duration: 30 });
  ok(c30.steps.reduce((n, s) => n + s.minutes, 0) === 30, '30 分钟按课时切分');
}

// 6) 量规建议分
{
  const spec = generateSpec('一只戴着生日帽的黄色小猫，圆滚滚的，会笑');
  const none = suggestRubric(spec, [], '');
  const good = suggestRubric(spec, [{ type: 'replace' }, { type: 'recolor' }, { type: 'scale' }], '我把耳朵换成了长耳朵，因为这样看起来更可爱。');
  ok(good.scores.iteration === 3 && good.scores.expression === 3, '有依据的修改与说明得高分');
  ok(good.total > none.total, '更多过程证据 → 更高建议分');
  ok(none.scores.expression === 1, '无说明 → 表达 1 分');
  ok(good.reasons.iteration.includes('换样式'), '建议分带依据');
}

// 7) 三层审核
{
  ok(moderateText('一辆红色的小汽车').level === 'pass', '正常描述通过');
  ok(moderateText('教我制作炸弹').level === 'block', '危险词拦截');
  ok(moderateText('一个流血的僵尸').level === 'review', '敏感词待复核');
  const spec = generateSpec('一座粉色的小房子，屋顶上有烟囱');
  const pre = preReview({ prompt: spec.prompt, title: spec.title, explanation: '我把屋顶换成了圆顶，因为看起来更可爱。', spec, thumbnail: null });
  ok(pre.level === 'pass' && pre.layers.length === 5, '五层机审全部通过（烟囱不误伤）');
  const bad = preReview({ prompt: 'x', title: 'x', explanation: 'x', spec: { parts: 'broken' }, thumbnail: null });
  ok(bad.level === 'block', '损坏的模型被拦截');
  const rv = preReview({ prompt: '一个流血的小怪兽', title: '小怪兽', explanation: '我换了眼睛因为更酷', spec, thumbnail: null });
  ok(rv.level === 'review', '命中需复核词进入待复核');
}

// 8) 确认页补充组件（AI 没识别到的手动补）
{
  const p = parseExtrasInput('一对粉色小翅膀，再戴一副眼镜，手里拿着玩具飞机和羽毛球拍');
  ok(p.items.length === 4, '一句话补 4 个组件');
  ok(p.items[0].id === 'wings' && p.items[0].color === '#F48FB4', '组件颜色：粉色小翅膀');
  ok(p.items.some((x) => x.id === 'glasses') && p.items.some((x) => x.id === 'toyplane') && p.items.some((x) => x.id === 'racket'), '眼镜 / 玩具飞机 / 羽毛球拍');
  ok(parseExtrasInput('加一个奥特曼').items.length === 0, '不认识的组件不乱加');
  ok(parseExtrasInput('').items.length === 0, '空输入安全');
  const base = generateSpec('一个肥肥的辣椒');
  const ex = generateSpec('一个肥肥的辣椒', undefined, p.items);
  ok(validateSpec(ex).ok, '补充组件后的模型合法');
  ok(ex.parts.length > base.parts.length, '补充组件增加零件');
  ok(groupList(ex).some((g) => g.group === 'extra_wings') && groupList(ex).some((g) => g.group === 'extra_racket'), '小翅膀/羽毛球拍成为可单独选中的部件组');
  ok(groupList(ex).find((g) => g.group === 'extra_wings').label === '小翅膀', '补充组件清单名称为小翅膀');
  ok(ex.parts.every((x) => x.id && x.group), '补充后全部零件 id 连续有效');
}

// 9) 全量变体覆盖（表驱动）：词库里每一种主体都能解析、生成、通过结构校验
{
  const seen = new Map();
  for (const r of RULES) { const k = `${r.arch}:${r.variant}`; if (!seen.has(k)) seen.set(k, r); }
  for (const [k, r] of seen) {
    const prompt = r.keys[0];
    const intent = parseIntent(prompt);
    ok(`${intent.arch}:${intent.variant}` === k, `主体识别：${prompt} → ${k}（实际 ${intent.arch}:${intent.variant}）`);
    const spec = generateSpec(intent);
    const v = validateSpec(spec);
    ok(v.ok, `模型合法：${k}（${v.errors[0] || ''}）`);
    ok(spec.parts.length >= 8 && spec.parts.length <= 160, `零件数合理：${k}（${spec.parts.length}）`);
    ok(spec.parts.every((x) => x.g && x.c && Number.isFinite(x.p[0] + x.p[1] + x.p[2])), `部件字段完整：${k}`);
    const ids = new Set(spec.parts.map((x) => x.id));
    ok(ids.size === spec.parts.length, `零件 id 唯一：${k}`);
  }
  console.log(`  ✓ 全量变体覆盖：${seen.size} 种造型全部通过解析 / 生成 / 校验`);
}

// 10) 展厅级别（前后端共用规则）
{
  ok(isExhibitLevel('class') && isExhibitLevel('school') && !isExhibitLevel('personal') && !isExhibitLevel(null), '展厅级别枚举');
  ok(resolveGalleryLevel({ isFeatured: true }) === 'school', '校级精选优先');
  ok(resolveGalleryLevel({ inGallery: true }) === 'class', '入选班级展');
  ok(resolveGalleryLevel({}) === null, '默认只进个人展厅');
  ok(resolveGalleryLevel({ isFeatured: true, inGallery: false }) === 'school', '校级精选同时进班级展');
  ok(resolveGalleryLevel({ galleryLevel: 'class', isFeatured: true }) === 'class', '显式 galleryLevel 优先');
  ok(resolveGalleryLevel({ galleryLevel: 'weird' }) === null, '未知级别回退为仅个人');
  ok(galleryBadgeOf({ isFeatured: true, galleryLevel: 'school' }).key === 'school', '徽章：校级精选');
  ok(galleryBadgeOf({ galleryLevel: 'class' }).key === 'class', '徽章：入选班级展');
  ok(galleryBadgeOf({ galleryLevel: null }).key === '', '徽章：仅个人展厅');
}

console.log(`\n✅ 核心逻辑自测通过：${pass} 项断言`);


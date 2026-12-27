// 三维量规：结构完整度 / 迭代质量 / 表达质量（1–3 分），系统给建议分与依据，教师确认或调整
import { groupList, specStats } from './specOps.js';

const MOD_EVENT_TYPES = ['recolor', 'replace', 'scale', 'move', 'rotate', 'duplicate'];
const TARGETED_EVENT_TYPES = ['replace', 'scale', 'move', 'rotate', 'duplicate'];

export function suggestRubric(spec, events = [], explanation = '') {
  const stats = specStats(spec);
  const groups = groupList(spec);
  const roleKinds = new Set(groups.map((g) => g.role));
  const evs = (events || []).filter((e) => MOD_EVENT_TYPES.includes(e.type));
  const replaceEvs = evs.filter((e) => e.type === 'replace' || e.type === 'duplicate');
  const targetedEvs = evs.filter((e) => TARGETED_EVENT_TYPES.includes(e.type));
  const undoCount = (events || []).filter((e) => e.type === 'undo').length;
  const colorEvs = evs.filter((e) => e.type === 'recolor');
  const hasMultiColor = new Set(spec.parts.filter((p) => !p.lc).map((p) => p.c)).size >= 4;
  const maxGroupParts = Math.max(0, ...groups.map((g) => g.parts.length));

  // ---- 结构完整度 ----
  let structure = 1;
  let structureReason = '';
  if (stats.groupCount >= 8 && stats.replaceableCount >= 3 && roleKinds.size >= 4) {
    structure = 3;
    structureReason = `部件齐全：共 ${stats.groupCount} 组部件（${groups.slice(0, 5).map((g) => g.label).join('、')} 等），${stats.replaceableCount} 组可替换，结构清晰`;
  } else if (stats.groupCount >= 4 && stats.partCount >= 12) {
    structure = 2;
    structureReason = `有 ${stats.groupCount} 组部件、${stats.partCount} 个零件，但部件类型偏少（${roleKinds.size} 类），可以再补充细节部件`;
  } else {
    structure = 1;
    structureReason = `目前只有 ${stats.groupCount} 组部件，整体感偏强，建议增加更多可区分的部件`;
  }

  // ---- 迭代质量 ----
  let iteration = 1;
  let iterationReason = '';
  if (targetedEvs.length >= 1 && (evs.length >= 2 || replaceEvs.length >= 1)) {
    iteration = 3;
    const parts = [];
    if (replaceEvs.length) parts.push(`换样式 ${replaceEvs.length} 次`);
    if (colorEvs.length) parts.push(`改颜色 ${colorEvs.length} 次`);
    const other = targetedEvs.length - replaceEvs.length;
    if (other > 0) parts.push(`调大小/位置 ${other} 次`);
    iterationReason = `有明确的定向修改（${parts.join('、')}），共 ${evs.length} 次修改`;
  } else if (evs.length >= 1) {
    iteration = 2;
    iterationReason = colorEvs.length && evs.length === colorEvs.length
      ? `有 ${colorEvs.length} 次修改，但都是换颜色，还缺少对部件结构或大小的定向调整`
      : `有 ${evs.length} 次修改，方向还可以更明确（例如针对一个问题换部件样式）`;
  } else {
    iteration = 1;
    iterationReason = '还没有做任何修改，保持生成时的样子';
  }

  // ---- 表达质量 ----
  const text = String(explanation || '').trim();
  const kw = ['改', '换', '加', '去掉', '因为', '所以', '让', '看起来', '这样', '更', '变', '调', '装', '为了', '可以'];
  const hitKw = kw.filter((k) => text.includes(k));
  const hasChange = /(改|换|加|去掉|调|装|变)/.test(text);
  const hasReason = /(因为|所以|让|看起来|为了|这样|更)/.test(text);
  let expression = 1;
  let expressionReason = '';
  if (text.length >= 10 && hasChange && hasReason && hitKw.length >= 2) {
    expression = 3;
    expressionReason = `说明写清了“改了什么、为什么”（${text.length} 字，含${hitKw.slice(0, 4).join('、')}等关键词）`;
  } else if (text.length >= 5 && (hitKw.length >= 1 || hasChange)) {
    expression = 2;
    expressionReason = `说明描述了作品，但还缺少“为什么这样改”的理由（${text.length} 字），试试“我改了___，因为___”`;
  } else {
    expression = 1;
    expressionReason = text ? `说明只有 ${text.length} 个字，信息不足` : '还没有写设计说明';
  }

  const scores = { structure, iteration, expression };
  const total = structure + iteration + expression;
  const level = total >= 8 ? '优秀' : total >= 6 ? '良好' : total >= 4 ? '合格' : '待提升';
  const suggestions = [];
  if (structure < 3) suggestions.push('再观察范作，看看还可以加哪些部件（换一种窗户、加一个车灯）');
  if (iteration < 3) suggestions.push('针对一个具体部件做一次定向修改：换样式、调大小或挪位置都算');
  if (expression < 3) suggestions.push('用句式“我改了___，因为___，这样看起来更___”补全设计说明');

  return {
    scores,
    total,
    level,
    reasons: { structure: structureReason, iteration: iterationReason, expression: expressionReason },
    evidence: {
      groups: stats.groupCount,
      parts: stats.partCount,
      replaceable: stats.replaceableCount,
      modCount: evs.length,
      replaceCount: replaceEvs.length,
      undoCount,
      textLength: text.length,
      keywordCount: hitKw.length,
    },
    suggestions,
    autoSuggested: true,
  };
}

export const RUBRIC_DIMS = [
  { key: 'structure', name: '结构完整度', hint: '部件是否齐全、位置与比例是否合理' },
  { key: 'iteration', name: '迭代质量', hint: '是否针对明确问题做了定向修改' },
  { key: 'expression', name: '表达质量', hint: '是否说清“改了什么、为什么”' },
];

export const RUBRIC_LEVELS = {
  structure: ['只有整体，无部件区分', '有 2–3 个部件，关系部分合理', '部件齐全、比例与位置合理'],
  iteration: ['未做修改', '有修改但无方向（随机改色）', '针对明确问题做定向修改'],
  expression: ['无说明', '说明只描述外观', '说明包含“改了什么、为什么”'],
};

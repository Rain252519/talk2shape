// 模型校验（第三层审核的基础：结构合法性检查）
const GEOM_TYPES = ['box', 'rbox', 'cyl', 'sph', 'hemi', 'cone', 'cap', 'tor', 'wedge'];
const HEX = /^#[0-9a-fA-F]{6}$/;

export function validateSpec(spec) {
  const errors = [];
  const warnings = [];
  if (!spec || typeof spec !== 'object') return { ok: false, errors: ['模型数据为空'], warnings, stats: {} };
  if (!Array.isArray(spec.parts)) return { ok: false, errors: ['缺少部件列表'], warnings, stats: {} };
  const parts = spec.parts;
  if (parts.length < 1) errors.push('模型没有任何部件');
  if (parts.length > 180) errors.push(`部件数量过多（${parts.length}），超过 180 个上限`);
  let maxAbs = 0;
  const groups = new Set();
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const tag = `#${i + 1} ${p?.label || p?.role || ''}`;
    if (!p || typeof p !== 'object') { errors.push(`${tag} 部件数据损坏`); continue; }
    if (!p.group) errors.push(`${tag} 缺少所属部件组`);
    if (!p.g || !GEOM_TYPES.includes(p.g.t)) { errors.push(`${tag} 几何类型不支持`); continue; }
    const g = p.g;
    const nums = g.t === 'sph' || g.t === 'hemi' ? [g.r, g.ws ?? 1, g.hs ?? 1, g.ds ?? 1]
      : g.t === 'cyl' ? [g.rt, g.rb, g.h]
      : g.t === 'tor' ? [g.R, g.r]
      : g.t === 'cap' ? [g.r, g.len]
      : g.t === 'cone' ? [g.r, g.h]
      : [g.w, g.h, g.d];
    if (nums.some((v) => typeof v !== 'number' || !Number.isFinite(v) || v <= 0)) errors.push(`${tag} 尺寸数据非法`);
    if (!Array.isArray(p.p) || p.p.length !== 3 || p.p.some((v) => typeof v !== 'number' || !Number.isFinite(v))) errors.push(`${tag} 位置数据非法`);
    else maxAbs = Math.max(maxAbs, ...p.p.map(Math.abs));
    if (!Array.isArray(p.r) || p.r.length !== 3 || p.r.some((v) => !Number.isFinite(v))) errors.push(`${tag} 朝向数据非法`);
    if (!HEX.test(p.c || '')) errors.push(`${tag} 颜色值非法`);
    if (p.sc !== undefined && (!Number.isFinite(p.sc) || p.sc <= 0.05 || p.sc > 6)) errors.push(`${tag} 缩放数据越界`);
    groups.add(p.group);
  }
  if (maxAbs > 24) errors.push('模型尺寸超出画布范围');
  if (parts.length > 140) warnings.push('部件数量偏多，低配设备上可能较卡');
  return { ok: errors.length === 0, errors: errors.slice(0, 8), warnings, stats: { parts: parts.length, groups: groups.size, maxAbs } };
}

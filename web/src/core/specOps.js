// 模型操作（纯函数，返回新 spec）：部件编辑、整体变换、撤销栈辅助
import { buildVariantParts, VARIANT_OPTIONS } from './build/variants.js';
import { COLORS } from './lexicon.js';

export function geomExtents(g) {
  const sc = g.sc || 1;
  switch (g.t) {
    case 'box': case 'rbox': case 'wedge': return [g.w / 2 * sc, g.h / 2 * sc, g.d / 2 * sc];
    case 'cyl': return [Math.max(g.rt, g.rb) * sc, g.h / 2 * sc, Math.max(g.rt, g.rb) * sc];
    case 'sph': return [g.r * (g.ws ?? 1) * sc, g.r * (g.hs ?? 1) * sc, g.r * (g.ds ?? 1) * sc];
    case 'hemi': return [g.r * (g.ws ?? 1) * sc, g.r * (g.hs ?? 1) * sc, g.r * (g.ds ?? 1) * sc];
    case 'cone': return [g.r * sc, g.h / 2 * sc, g.r * sc];
    case 'cap': return [g.r * sc, g.len / 2 * sc, g.r * sc];
    case 'tor': {
      const R = g.R * sc, r = g.r * sc;
      const arc = g.arc ?? Math.PI * 2;
      if (arc < Math.PI * 1.6) {
        // 弧段近似为整环（偏保守）
        return [R + r, R + r, r];
      }
      return [R + r, R + r, r];
    }
    default: return [0.5, 0.5, 0.5];
  }
}

function rotMatrix(deg) {
  const [rx, ry, rz] = (deg || [0, 0, 0]).map((d) => d * Math.PI / 180);
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rx * Ry * Rz（与 three.js Euler 'XYZ' 一致）
  return [
    [cy * cz, -cy * sz, sy],
    [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy],
    [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy],
  ];
}

export function partHalfWorld(part) {
  const [ex, ey, ez] = geomExtents(part.g).map((v) => v * (part.sc || 1));
  const R = rotMatrix(part.r);
  return [
    Math.abs(R[0][0]) * ex + Math.abs(R[0][1]) * ey + Math.abs(R[0][2]) * ez,
    Math.abs(R[1][0]) * ex + Math.abs(R[1][1]) * ey + Math.abs(R[1][2]) * ez,
    Math.abs(R[2][0]) * ex + Math.abs(R[2][1]) * ey + Math.abs(R[2][2]) * ez,
  ];
}

export function partBox(part) {
  const h = partHalfWorld(part);
  // 近似：被缩放过的部件以几何中心为准（渲染时按部件原点缩放）
  return { min: [part.p[0] - h[0], part.p[1] - h[1], part.p[2] - h[2]], max: [part.p[0] + h[0], part.p[1] + h[1], part.p[2] + h[2]] };
}

export function partsBounds(parts) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const b = partBox(p);
    for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], b.min[i]); max[i] = Math.max(max[i], b.max[i]); }
  }
  if (!parts.length) return { min: [0, 0, 0], max: [1, 1, 1], center: [0.5, 0.5, 0.5], size: [1, 1, 1] };
  return {
    min, max,
    center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

export function ensureXf(spec) {
  return spec.xf || { s: 1, ry: 0, ox: 0, oy: 0, oz: 0 };
}

// 整个模型（含 xf）的包围盒
export function specBounds(spec) {
  const xf = ensureXf(spec);
  const base = partsBounds(spec.parts);
  const R = rotMatrix([0, xf.ry, 0]);
  const s = xf.s || 1;
  const hx = base.size[0] / 2 * s, hy = base.size[1] / 2 * s, hz = base.size[2] / 2 * s;
  const cx0 = base.center[0] * s, cy0 = base.center[1] * s, cz0 = base.center[2] * s;
  // 旋转后的中心与半长
  const c = [
    R[0][0] * cx0 + R[0][1] * cy0 + R[0][2] * cz0 + (xf.ox || 0),
    R[1][0] * cx0 + R[1][1] * cy0 + R[1][2] * cz0 + (xf.oy || 0),
    R[2][0] * cx0 + R[2][1] * cy0 + R[2][2] * cz0 + (xf.oz || 0),
  ];
  const h = [
    Math.abs(R[0][0]) * hx + Math.abs(R[0][1]) * hy + Math.abs(R[0][2]) * hz,
    Math.abs(R[1][0]) * hx + Math.abs(R[1][1]) * hy + Math.abs(R[1][2]) * hz,
    Math.abs(R[2][0]) * hx + Math.abs(R[2][1]) * hy + Math.abs(R[2][2]) * hz,
  ];
  return { min: [c[0] - h[0], c[1] - h[1], c[2] - h[2]], max: [c[0] + h[0], c[1] + h[1], c[2] + h[2]], center: c, size: [h[0] * 2, h[1] * 2, h[2] * 2] };
}

function reindex(spec) {
  return { ...spec, parts: spec.parts.map((p, i) => ({ ...p, id: 'p' + (i + 1) })) };
}

export function groupList(spec) {
  const map = new Map();
  for (const part of spec.parts) {
    if (!map.has(part.group)) map.set(part.group, []);
    map.get(part.group).push(part);
  }
  const out = [];
  for (const [group, parts] of map) {
    const rep = parts.find((p) => p.replace)?.replace || null;
    const bounds = partsBounds(parts);
    const colorPart = parts.find((p) => !p.lc) || parts[0];
    let dupMeta = null;
    if (rep) {
      const kind = rep.kind;
      const opts = VARIANT_OPTIONS[kind];
      dupMeta = { kind, hasOptions: !!opts };
    }
    out.push({
      group,
      label: parts[0].label || group,
      role: parts[0].role || group,
      parts,
      replace: rep,
      kind: rep?.kind || null,
      variant: rep?.variant || null,
      replaceable: !!(rep && VARIANT_OPTIONS[rep.kind]),
      variantTitle: rep && VARIANT_OPTIONS[rep.kind] ? VARIANT_OPTIONS[rep.kind].title : null,
      color: colorPart?.c || '#999999',
      colorLocked: parts.every((p) => p.lc),
      center: bounds.center,
      size: bounds.size,
      bounds,
    });
  }
  return out;
}

export function specStats(spec) {
  const groups = groupList(spec);
  return {
    partCount: spec.parts.length,
    groupCount: groups.length,
    replaceableCount: groups.filter((g) => g.replaceable).length,
    replaceableParts: groups.filter((g) => g.replaceable).reduce((n, g) => n + g.parts.length, 0),
    replaceRatio: spec.parts.length ? groups.filter((g) => g.replaceable).reduce((n, g) => n + g.parts.length, 0) / spec.parts.length : 0,
  };
}

export function setGroupColor(spec, group, hex) {
  return {
    ...spec,
    parts: spec.parts.map((p) => (p.group === group && !p.lc ? { ...p, c: hex } : p)),
  };
}

export function swapGroupVariant(spec, group, variant) {
  const parts = spec.parts;
  const idxs = [];
  parts.forEach((p, i) => { if (p.group === group) idxs.push(i); });
  if (!idxs.length) return spec;
  const first = parts[idxs[0]];
  if (!first.replace) return spec;
  const kind = first.replace.kind;
  if (!VARIANT_OPTIONS[kind]) return spec;
  const meta = JSON.parse(JSON.stringify(first.replace.meta));
  // 继承当前颜色（主色部件）
  const cur = parts.slice(idxs[0], idxs[idxs.length - 1] + 1).find((p) => !p.lc);
  if (cur && meta.color !== undefined) meta.color = cur.c;
  if (cur && kind === 'eyes' && meta.white !== undefined) { /* 眼睛保持锁定色 */ }
  meta.variant = variant;
  const label = first.label;
  const newRaw = buildVariantParts(kind, variant, meta).map((pt) => ({
    group, role: kind, label, g: pt.g, p: pt.p.map((v) => Math.round(v * 1000) / 1000), r: (pt.r || [0, 0, 0]).map((v) => Math.round(v * 10) / 10), c: pt.c, m: pt.m || 'plastic',
    ...(pt.lc ? { lc: 1 } : {}),
  }));
  if (newRaw.length) newRaw[0].replace = { kind, variant, meta };
  const before = parts.slice(0, idxs[0]);
  const after = parts.slice(idxs[idxs.length - 1] + 1);
  return reindex({ ...spec, parts: [...before, ...newRaw, ...after] });
}

export function scaleGroupBy(spec, group, f) {
  const all = partsBounds(spec.parts.filter((p) => p.group === group));
  const c = all.center;
  return {
    ...spec,
    parts: spec.parts.map((p) => {
      if (p.group !== group) return p;
      const sc = Math.max(0.25, Math.min(3, (p.sc || 1) * f));
      const px = c[0] + (p.p[0] - c[0]) * f, py = c[1] + (p.p[1] - c[1]) * f, pz = c[2] + (p.p[2] - c[2]) * f;
      return { ...p, sc: Math.round(sc * 1000) / 1000, p: [r3(px), r3(py), r3(pz)], ...(p.replace ? { replace: { ...p.replace, meta: scaleMetaAround(p.replace.meta, c, f) } } : {}) };
    }),
  };
}
function r3(v) { return Math.round(v * 1000) / 1000; }
function scaleMetaAround(meta, c, f) {
  const m = JSON.parse(JSON.stringify(meta));
  if (Array.isArray(m.p)) m.p = [r3(c[0] + (m.p[0] - c[0]) * f), r3(c[1] + (m.p[1] - c[1]) * f), r3(c[2] + (m.p[2] - c[2]) * f)];
  for (const k of ['radius', 'width', 'w', 'h', 'd', 'f']) if (typeof m[k] === 'number') m[k] = Math.round(m[k] * f * 1000) / 1000;
  return m;
}

export function moveGroupBy(spec, group, dx, dy, dz) {
  return {
    ...spec,
    parts: spec.parts.map((p) => {
      if (p.group !== group) return p;
      const np = { ...p, p: [r3(p.p[0] + dx), r3(p.p[1] + dy), r3(p.p[2] + dz)] };
      if (p.replace) np.replace = { ...p.replace, meta: { ...p.replace.meta, p: [r3(p.replace.meta.p[0] + dx), r3(p.replace.meta.p[1] + dy), r3(p.replace.meta.p[2] + dz)] } };
      return np;
    }),
  };
}

export function rotateGroupBy(spec, group, deg) {
  const all = partsBounds(spec.parts.filter((p) => p.group === group));
  const c = all.center;
  const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  return {
    ...spec,
    parts: spec.parts.map((p) => {
      if (p.group !== group) return p;
      const rx = p.p[0] - c[0], rz = p.p[2] - c[2];
      const nx = c[0] + rx * cos + rz * sin, nz = c[2] - rx * sin + rz * cos;
      const np = { ...p, p: [r3(nx), p.p[1], r3(nz)], r: [p.r[0], r3((p.r[1] || 0) + deg), p.r[2]] };
      if (p.replace) {
        const m = JSON.parse(JSON.stringify(p.replace.meta));
        if (Array.isArray(m.p)) {
          const mx = m.p[0] - c[0], mz = m.p[2] - c[2];
          m.p = [r3(c[0] + mx * cos + mz * sin), m.p[1], r3(c[2] - mx * sin + mz * cos)];
        }
        np.replace = { ...p.replace, meta: m };
      }
      return np;
    }),
  };
}

// 复制一个部件组（P1 预览能力：自由增删的“增”）
export function duplicateGroup(spec, group, offset = [0.35, 0, 0.35]) {
  const src = spec.parts.filter((p) => p.group === group);
  if (!src.length) return spec;
  let n = 1;
  while (spec.parts.some((p) => p.group === `${group}__c${n}`)) n++;
  const ng = `${group}__c${n}`;
  const copies = src.map((p, i) => {
    const np = { ...JSON.parse(JSON.stringify(p)), group: ng };
    np.id = 'tmp' + i;
    np.p = [r3(p.p[0] + offset[0]), r3(p.p[1] + offset[1]), r3(p.p[2] + offset[2])];
    if (p.replace) np.replace = { ...p.replace, meta: { ...p.replace.meta, p: [r3(p.replace.meta.p[0] + offset[0]), r3(p.replace.meta.p[1] + offset[1]), r3(p.replace.meta.p[2] + offset[2])] } };
    return np;
  });
  return reindex({ ...spec, parts: [...spec.parts, ...copies] });
}

// ---------- 整体变换（通过 xf 实现，不破坏部件） ----------
export function setWholeScale(spec, s) {
  const xf = { ...ensureXf(spec), s: Math.max(0.5, Math.min(1.8, s)) };
  return { ...spec, xf };
}
export function setWholeRotation(spec, ry) {
  const xf = { ...ensureXf(spec), ry: ((ry % 360) + 360) % 360 };
  return { ...spec, xf };
}
export function setWholePalette(spec, mode) {
  // 整体换色：给主要部件换一套主题配色
  const themes = {
    candy: ['#F48FB4', '#8FD0F2', '#F6C231', '#FFF3E2'],
    ocean: ['#3B7DE6', '#19A99B', '#8FD0F2', '#EAF4FF'],
    forest: ['#3EA45B', '#8BC34A', '#F6C231', '#F1F7E8'],
    sunset: ['#F25A2B', '#F6A13A', '#F6C231', '#FFF0DC'],
    ink: ['#3A3F4C', '#6B7280', '#F6C231', '#F2F3F5'],
  };
  const pal = themes[mode];
  if (!pal) return spec;
  let k = 0;
  const map = new Map();
  for (const p of spec.parts) {
    if (p.lc) continue;
    if (!map.has(p.c)) { map.set(p.c, pal[k % (pal.length - 1)]); k++; }
  }
  return { ...spec, parts: spec.parts.map((p) => (p.lc ? p : { ...p, c: map.get(p.c) || p.c })) };
}
// 摆正：自动落地 + 水平居中
export function autoAlign(spec) {
  const xf0 = { ...ensureXf(spec), ox: 0, oy: 0, oz: 0 };
  const b = specBounds({ ...spec, xf: xf0 });
  return { ...spec, xf: { ...xf0, ox: r3(-b.center[0]), oy: r3(-b.min[1]), oz: r3(-b.center[2]) } };
}

// 给渐变/预设色板
export const QUICK_SWATCHES = ['#E5482E', '#F58A27', '#F6C231', '#3EA45B', '#1FA99B', '#3B7DE6', '#2F5BE0', '#8B5CF6', '#F48FB4', '#9B6439', '#2C2E3A', '#F7F3EA'];

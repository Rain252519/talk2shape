// 生成器公共工具：颜色运算、部件工厂
export const DARK = '#2B2D3A';
export const WARM = '#F7EFE2';

export function hexToRgb(h) {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgbToHex(r, g, b) {
  const t = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + t(r) + t(g) + t(b);
}
// f>0 提亮（向白），f<0 压暗（向黑）
export function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  if (f >= 0) return rgbToHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f);
  return rgbToHex(r * (1 + f), g * (1 + f), b * (1 + f));
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
export function isLight(hex) { return luminance(hex) > 0.72; }
export function pickText(hex) { return luminance(hex) > 0.62 ? '#1C1B29' : '#FFFFFF'; }

export const RAINBOW = ['#E5482E', '#F58A27', '#F6C231', '#3EA45B', '#3B7DE6', '#8B5CF6'];

export function newCtx() {
  const parts = [];
  return {
    parts,
    add(o) {
      const part = {
        id: 'p' + (parts.length + 1),
        group: o.group || o.role,
        role: o.role || o.group,
        label: o.label || '部件',
        g: o.g,
        p: o.p.map((v) => round3(v)),
        r: (o.r || [0, 0, 0]).map((v) => round1(v)),
        c: o.c,
        m: o.m || 'plastic',
      };
      if (o.lc) part.lc = 1;
      if (o.sc && o.sc !== 1) part.sc = round2(o.sc);
      parts.push(part);
      return part;
    },
  };
}
const round3 = (v) => Math.round(v * 1000) / 1000;
const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;

// ---- 几何部件工厂 ----
export function box(ctx, group, label, { w, h, d, r = 0, rr }, pos, color, mat = 'plastic', opts = {}) {
  const g = r > 0 ? { t: 'rbox', w, h, d, r: Math.min(r, Math.min(w, h, d) * 0.48) } : { t: 'box', w, h, d };
  return ctx.add({ group, label, g, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function cyl(ctx, group, label, { rt, rb, h, seg = 28 }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'cyl', rt: rt ?? rb, rb, h, seg }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function sph(ctx, group, label, { r, ws = 1, hs = 1, ds = 1 }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'sph', r, ws, hs, ds }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function hemi(ctx, group, label, { r, ws = 1, hs = 1, ds = 1 }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'hemi', r, ws, hs, ds }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function cone(ctx, group, label, { r, h, seg = 24 }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'cone', r, h, seg }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function cap(ctx, group, label, { r, len }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'cap', r, len: Math.max(len, r * 2.02) }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function tor(ctx, group, label, { R, r, arc = 6.2832, seg = 32, rs = 14 }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'tor', R, r, arc: Math.round(arc * 1000) / 1000, seg, rs }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}
export function wedge(ctx, group, label, { w, h, d }, pos, color, mat = 'plastic', opts = {}) {
  return ctx.add({ group, label, g: { t: 'wedge', w, h, d }, p: pos, c: color, m: mat, ...opts, r: opts.rot || [0, 0, 0] });
}

// 基础配色：根据用户指定颜色推导 primary / secondary / accent / dark
export function makePalette(intent, defaults) {
  const colors = intent.colors || [];
  const rainbow = !!intent.rainbow || (intent.features || []).includes('rainbow');
  const primary = colors[0] || defaults.primary;
  const accent = colors[1] || defaults.accent || '#F6C231';
  const secondary = colors[2] || defaults.secondary || '#FFF7EA';
  return {
    primary, secondary, accent,
    dark: defaults.dark || DARK,
    rainbow,
    light: isLight(primary),
    contrast: pickText(primary),
    hasUserColor: colors.length > 0,
    colors,
  };
}

export function pick(variant, map, fallback) {
  return map[variant] ?? fallback;
}

// 特征判断
export function has(intent, id) { return (intent.features || []).includes(id); }
export function mod(intent, id) { return !!(intent.mods && intent.mods[id]); }
export function cnt(intent, key, fallback) {
  const c = intent.counts && intent.counts[key];
  return Number.isFinite(c) ? c : fallback;
}
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

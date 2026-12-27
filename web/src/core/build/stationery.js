// 文具：铅笔 / 橡皮 / 尺子 / 书包 / 笔筒
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';

function face(ctx, p, gap, r, variant = 'sparkle', smileY = null, cheekGap = null) {
  putVariant(ctx, 'eyes', variant, { p: [p[0], p[1], p[2]], gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  if (smileY !== null) {
    sph(ctx, 'mouth', '嘴巴', { r: r * 0.62, ws: 1.35, hs: 0.5, ds: 0.4 }, [p[0], smileY, p[2] + r * 0.2], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
    const cg = cheekGap ?? gap * 1.75;
    for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.8, ws: 1, hs: 0.7, ds: 0.36 }, [p[0] + s * cg, p[1] - r * 0.7, p[2] - r * 0.05], PINK, 'matte', { role: 'cheek', lc: 1 });
  }
}

function pencil(ctx, intent, P) {
  const primary = P.colors[0] || '#F6C231';
  const accent = P.colors[1] || '#F48FB4';
  // 橡皮
  cyl(ctx, 'eraser', '橡皮头', { rt: 0.3, rb: 0.3, h: 0.36, seg: 26 }, [0, 0.18, 0], accent, 'matte', { role: 'eraser' });
  // 金属箍
  cyl(ctx, 'ferrule', '金属箍', { rt: 0.33, rb: 0.33, h: 0.24, seg: 26 }, [0, 0.48, 0], '#C9CFD9', 'metal', { role: 'ferrule', lc: 1 });
  for (const y of [0.41, 0.55]) {
    tor(ctx, 'ferrule', '箍纹', { R: 0.335, r: 0.03, seg: 26, rs: 8 }, [0, y, 0], '#9AA3B2', 'metal', { role: 'ferrule', rot: [90, 0, 0], lc: 1 });
  }
  // 笔杆（六棱柱）
  cyl(ctx, 'body', '笔杆', { rt: 0.3, rb: 0.3, h: 2.55, seg: 6 }, [0, 1.875, 0], primary, 'gloss', { role: 'body', rot: [0, 30, 0] });
  // 削开的木头
  cone(ctx, 'tip', '笔尖', { r: 0.3, h: 0.62, seg: 6 }, [0, 3.46, 0], '#EBCB9B', 'matte', { role: 'tip', rot: [0, 30, 0] });
  cone(ctx, 'tip', '笔芯', { r: 0.1, h: 0.24, seg: 12 }, [0, 3.87, 0], EYE, 'matte', { role: 'tip', lc: 1 });
  // 表情
  face(ctx, [0, 2.05, 0.25], 0.11, 0.1, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.9, 0.19);
  // 装饰
  if (has(intent, 'stars') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent, '#FFFFFF', '#4F8FE8'];
    [[0.11, 2.7, 0.26], [-0.1, 2.45, 0.27], [0.1, 1.4, 0.27]].forEach((p, i) => sph(ctx, 'stars', '星星装饰', { r: 0.055, hs: 0.85 }, p, cols[i % cols.length], 'gloss', { role: 'star', lc: 1 }));
  }
  if (has(intent, 'stripes')) {
    for (const y of [1.25, 2.65]) cyl(ctx, 'deco', '笔杆色环', { rt: 0.305, rb: 0.305, h: 0.14, seg: 6 }, [0, y, 0], accent, 'gloss', { role: 'deco', rot: [0, 30, 0], lc: 1 });
  }
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 0.18, h: 0.55, d: 0.95, r: 0.08 }, [s * 0.42, 2.2, -0.1], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, s * 20, s * 24], lc: 1 });
  }
}

function eraser(ctx, intent, P) {
  const primary = P.colors[0] || '#F48FB4';
  const accent = P.colors[1] || '#4F8FE8';
  box(ctx, 'body', '橡皮', { w: 1.95, h: 0.8, d: 1.1, r: 0.26 }, [0, 0.42, 0], primary, 'matte', { role: 'body' });
  box(ctx, 'sleeve', '纸套', { w: 1.0, h: 0.86, d: 1.16, r: 0.1 }, [-0.2, 0.43, 0], accent, 'matte', { role: 'sleeve' });
  box(ctx, 'sleeve', '纸套白边', { w: 0.16, h: 0.88, d: 1.18, r: 0.04 }, [-0.68, 0.43, 0], '#FFF9EC', 'matte', { role: 'sleeve', lc: 1 });
  box(ctx, 'sleeve', '纸套白边', { w: 0.16, h: 0.88, d: 1.18, r: 0.04 }, [0.28, 0.43, 0], '#FFF9EC', 'matte', { role: 'sleeve', lc: 1 });
  face(ctx, [-0.2, 0.47, 0.58], 0.16, 0.14, 'sparkle', 0.3, 0.3);
  // 小星星装饰
  if (has(intent, 'stars') || true) {
    [[-0.52, 0.68, 0.57], [0.08, 0.7, 0.57], [0.48, 0.45, 0.6]].forEach((p, i) => sph(ctx, 'stars', '小星星', { r: 0.07, hs: 0.85 }, p, i % 2 ? '#FFF9EC' : '#F6C231', 'gloss', { role: 'star', lc: 1 }));
  }
  // 橡皮屑
  box(ctx, 'crumbs', '橡皮屑', { w: 0.24, h: 0.1, d: 0.2, r: 0.04 }, [1.25, 0.06, 0.32], shade(primary, -0.08), 'matte', { role: 'crumb', lc: 1, rot: [0, 20, 0] });
  box(ctx, 'crumbs', '橡皮屑', { w: 0.16, h: 0.08, d: 0.16, r: 0.03 }, [1.42, 0.05, -0.08], primary, 'matte', { role: 'crumb', lc: 1, rot: [0, -15, 0] });
}

function ruler(ctx, intent, P) {
  const primary = P.colors[0] || '#8FD0F2';
  const accent = P.colors[1] || '#F6C231';
  // 略微斜靠
  const tilt = [0, 0, -4];
  box(ctx, 'body', '尺身', { w: 0.82, h: 3.95, d: 0.13, r: 0.07 }, [0, 2.02, 0], primary, 'gloss', { role: 'body', rot: tilt });
  // 刻度
  for (let i = 0; i < 12; i++) {
    const len = i % 3 === 0 ? 0.34 : 0.2;
    box(ctx, 'ticks', '刻度', { w: len, h: 0.045, d: 0.03, r: 0.015 }, [-(0.41 - len / 2) * Math.cos(4 * Math.PI / 180) + (2.02 + 0.34 + i * 0.27) * 0.07, 0.34 + i * 0.27, 0.075], EYE, 'matte', { role: 'tick', rot: tilt, lc: 1 });
  }
  // 圆孔
  tor(ctx, 'hole', '挂孔', { R: 0.13, r: 0.045, seg: 24, rs: 8 }, [0.0, 3.72, 0.07], '#FFF9EC', 'matte', { role: 'hole', lc: 1 });
  // 表情
  face(ctx, [0.03, 2.7, 0.072], 0.15, 0.115, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.52, 0.26);
  // 小贴纸
  if (has(intent, 'stars') || true) {
    sph(ctx, 'stars', '小星星', { r: 0.09, hs: 0.85 }, [0.04, 1.55, 0.08], accent, 'gloss', { role: 'star', lc: 1 });
  }
  // 小铅笔伙伴
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent];
    cols.slice(0, 4).forEach((c, i) => box(ctx, 'deco', '彩虹条纹', { w: 0.83, h: 0.13, d: 0.14, r: 0.02 }, [0, 1.2 + i * 0.16, 0], c, 'gloss', { role: 'deco', rot: tilt, lc: 1 }));
  }
}

function schoolbag(ctx, intent, P) {
  const primary = P.colors[0] || '#4F8FE8';
  const accent = P.colors[1] || '#F6C231';
  const pocketColor = mix(primary, '#FFFFFF', 0.55);
  // 背带
  for (const s of [-1, 1]) {
    box(ctx, 'straps', '背带', { w: 0.26, h: 2.2, d: 0.14, r: 0.09 }, [s * 0.56, 1.45, -0.56], shade(primary, -0.18), 'matte', { role: 'strap' });
  }
  // 包身
  box(ctx, 'body', '包身', { w: 2.15, h: 2.55, d: 1.05, r: 0.5 }, [0, 1.52, 0], primary, 'gloss', { role: 'body' });
  // 提手
  tor(ctx, 'handle', '提手', { R: 0.36, r: 0.095, arc: Math.PI, seg: 26, rs: 12 }, [0, 2.82, 0], shade(primary, -0.25), 'matte', { role: 'handle', lc: 1 });
  // 侧袋
  for (const s of [-1, 1]) {
    box(ctx, 'pockets', '侧袋', { w: 0.3, h: 0.86, d: 0.62, r: 0.13 }, [s * 1.12, 0.96, 0], accent, 'matte', { role: 'pocket' });
  }
  // 前袋
  box(ctx, 'pocket', '前袋', { w: 1.5, h: 0.98, d: 0.42, r: 0.26 }, [0, 0.92, 0.5], pocketColor, 'gloss', { role: 'pocket' });
  // 包盖
  box(ctx, 'flap', '包盖', { w: 1.9, h: 0.72, d: 0.46, r: 0.24 }, [0, 2.2, 0.44], accent, 'gloss', { role: 'flap' });
  // 搭扣
  box(ctx, 'buckle', '搭扣带', { w: 0.22, h: 0.56, d: 0.08, r: 0.04 }, [0, 2.06, 0.7], shade(primary, -0.22), 'matte', { role: 'buckle' });
  box(ctx, 'buckle', '搭扣', { w: 0.34, h: 0.24, d: 0.1, r: 0.06 }, [0, 1.93, 0.75], '#D5DAE3', 'metal', { role: 'buckle', lc: 1 });
  // 表情（前袋）
  face(ctx, [0, 1.02, 0.72], 0.26, 0.15, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.84, 0.42);
  // 装饰
  const cols = P.rainbow ? RAINBOW : ['#FFF9EC', accent, '#F48FB4'];
  [[-0.72, 1.72, 0.53], [0.72, 1.68, 0.53], [-0.78, 0.42, 0.46], [0.78, 0.4, 0.46], [0.56, 2.6, 0.1]].forEach((p, i) => {
    if (has(intent, 'stars') || P.rainbow || i < 2) sph(ctx, 'stars', '星星贴纸', { r: 0.1, ws: 1, hs: 0.9, ds: 0.5 }, p, cols[i % cols.length], 'gloss', { role: 'star', lc: 1 });
  });
  if (has(intent, 'stripes')) {
    for (const x of [-0.55, 0.55]) box(ctx, 'deco', '包身条纹', { w: 0.16, h: 2.2, d: 0.035, r: 0.02 }, [x, 1.5, 0.532], '#FFF9EC', 'gloss', { role: 'deco', lc: 1 });
  }
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 1.0, h: 0.5, d: 0.1, r: 0.1 }, [s * 1.45, 1.8, -0.1], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, 0, s * 24], lc: 1 });
  }
}

function penholder(ctx, intent, P) {
  const primary = P.colors[0] || '#F26D8D';
  const accent = P.colors[1] || '#4F8FE8';
  // 桌面
  cyl(ctx, 'mat', '桌垫', { rt: 1.7, rb: 1.75, h: 0.08, seg: 40 }, [0, 0.04, 0], '#F3E7D2', 'matte', { role: 'mat', lc: 1 });
  // 笔筒
  cyl(ctx, 'cup', '笔筒', { rt: 0.92, rb: 0.78, h: 1.35, seg: 36 }, [0, 0.74, 0], primary, 'gloss', { role: 'cup' });
  tor(ctx, 'cup', '筒口', { R: 0.92, r: 0.075, seg: 36, rs: 12 }, [0, 1.4, 0], '#FFF9EC', 'gloss', { role: 'cup', rot: [90, 0, 0], lc: 1 });
  tor(ctx, 'cup', '筒身饰带', { R: 0.85, r: 0.05, seg: 36, rs: 8 }, [0, 0.62, 0], accent, 'gloss', { role: 'cup', rot: [90, 0, 0], lc: 1 });
  // 文具：铅笔、钢笔、画笔
  const items = [
    { x: -0.34, z: -0.1, rz: 16, rx: -8, color: '#F6C231', h: 2.5, r: 0.1, tip: '#EBCB9B', tipColor: EYE, label: '铅笔' },
    { x: 0.3, z: -0.18, rz: -14, rx: -10, color: accent, h: 2.3, r: 0.095, tip: '#D5DAE3', tipColor: accent, label: '钢笔' },
    { x: 0.02, z: 0.26, rz: 4, rx: 12, color: '#E5482E', h: 2.15, r: 0.08, tip: '#F6D7A8', tipColor: '#8B5A3C', label: '画笔' },
  ];
  items.forEach((it, i) => {
    const cy = 1.42 + it.h * 0.38;
    cyl(ctx, `item_${i}`, it.label, { rt: it.r, rb: it.r, h: it.h, seg: 16 }, [it.x, cy, it.z], it.color, 'gloss', { role: 'item', rot: [it.rx, 0, it.rz] });
    const topOffset = it.h / 2;
    const dx = Math.sin(-it.rz * Math.PI / 180) * topOffset, dy = Math.cos(it.rz * Math.PI / 180) * topOffset;
    cone(ctx, `item_${i}`, it.label, { r: it.r * 1.05, h: 0.42, seg: 14 }, [it.x + dx, cy + dy, it.z + it.rx * 0.01], it.tip, 'matte', { role: 'item', rot: [it.rx, 0, it.rz] });
    cone(ctx, `item_${i}`, it.label, { r: it.r * 0.45, h: 0.16, seg: 10 }, [it.x + dx * 1.2, cy + dy * 1.2 + 0.02, it.z + it.rx * 0.012], it.tipColor, 'matte', { role: 'item', rot: [it.rx, 0, it.rz], lc: 1 });
  });
  // 表情
  face(ctx, [0, 0.98, 0.74], 0.24, 0.15, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.76, 0.4);
  if (has(intent, 'stars') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : ['#FFF9EC', accent];
    [[-0.56, 1.14, 0.55], [0.58, 1.1, 0.54], [0.0, 0.36, 0.7]].forEach((p, i) => sph(ctx, 'stars', '星星装饰', { r: 0.09, hs: 0.8, ds: 0.5 }, p, cols[i % cols.length], 'gloss', { role: 'star', lc: 1 }));
  }
  // 便签纸
  box(ctx, 'note', '便签', { w: 0.62, h: 0.02, d: 0.62, r: 0.01 }, [1.12, 0.1, 0.45], '#FFF2B8', 'matte', { role: 'note', rot: [0, 18, 0], lc: 1 });
  box(ctx, 'note', '便签', { w: 0.62, h: 0.02, d: 0.62, r: 0.01 }, [1.06, 0.13, 0.42], '#FFE07A', 'matte', { role: 'note', rot: [0, -10, 0], lc: 1 });
}

const DEFAULTS = {
  pencil: { primary: '#F6C231', accent: '#F48FB4' },
  eraser: { primary: '#F48FB4', accent: '#4F8FE8' },
  ruler: { primary: '#8FD0F2', accent: '#F6C231' },
  schoolbag: { primary: '#4F8FE8', accent: '#F6C231' },
  penholder: { primary: '#F26D8D', accent: '#4F8FE8' },
};

export function buildStationery(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, DEFAULTS[v] || DEFAULTS.pencil);
  if (v === 'eraser') return eraser(ctx, intent, P);
  if (v === 'ruler') return ruler(ctx, intent, P);
  if (v === 'schoolbag') return schoolbag(ctx, intent, P);
  if (v === 'penholder') return penholder(ctx, intent, P);
  return pencil(ctx, intent, P);
}

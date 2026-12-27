// 家具：椅子 / 桌子 / 书架 / 台灯
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';
const WOOD = '#B98552';
const WOOD2 = '#D2A26B';

function cuteFace(ctx, p, gap, r, variant = 'sparkle', smileY, cheekGap) {
  putVariant(ctx, 'eyes', variant, { p, gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: r * 0.6, ws: 1.35, hs: 0.52, ds: 0.42 }, [p[0], smileY, p[2] + r * 0.2], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  const cg = cheekGap ?? gap * 1.75;
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.82, ws: 1, hs: 0.72, ds: 0.4 }, [p[0] + s * cg, p[1] - r * 0.62, p[2] - r * 0.04], PINK, 'matte', { role: 'cheek', lc: 1 });
}

function chair(ctx, intent, P) {
  const primary = P.colors[0] || '#4F8FE8';
  const accent = P.colors[1] || '#F6C231';
  const cushion = mix(primary, '#FFFFFF', 0.3);
  // 腿
  for (const s of [-1, 1]) for (const zs of [-1, 1]) {
    cap(ctx, 'legs', '椅腿', { r: 0.115, len: 1.16 }, [s * 0.72, 0.58, zs * 0.7], WOOD, 'matte', { role: 'leg' });
    sph(ctx, 'legs', '椅脚垫', { r: 0.13, ws: 1, hs: 0.6, ds: 1 }, [s * 0.72, 0.06, zs * 0.7], DARK, 'matte', { role: 'leg', lc: 1 });
  }
  // 座面
  box(ctx, 'seat', '座面', { w: 2.0, h: 0.28, d: 1.95, r: 0.24 }, [0, 1.18, 0], primary, 'matte', { role: 'seat' });
  box(ctx, 'cushion', '坐垫', { w: 1.78, h: 0.2, d: 1.72, r: 0.2 }, [0, 1.37, 0.02], cushion, 'gloss', { role: 'cushion' });
  // 靠背
  for (const s of [-1, 1]) {
    box(ctx, 'back', '靠背立柱', { w: 0.2, h: 1.65, d: 0.2, r: 0.08 }, [s * 0.76, 2.1, -0.84], WOOD, 'matte', { role: 'back' });
  }
  box(ctx, 'back', '靠背', { w: 1.72, h: 0.96, d: 0.24, r: 0.22 }, [0, 2.52, -0.86], primary, 'matte', { role: 'back' });
  box(ctx, 'back', '靠背软垫', { w: 1.36, h: 0.62, d: 0.12, r: 0.16 }, [0, 2.52, -0.72], cushion, 'gloss', { role: 'back' });
  // 靠背上的小表情（眼睛可换样式）
  cuteFace(ctx, [0, 2.56, -0.6], 0.27, 0.145, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.36, 0.48);
  // 扶手（可选/默认）
  if (!has(intent, 'armless')) {
    for (const s of [-1, 1]) {
      box(ctx, 'arms', '扶手', { w: 0.18, h: 0.16, d: 1.55, r: 0.08 }, [s * 0.95, 1.95, -0.05], WOOD, 'matte', { role: 'arm' });
      box(ctx, 'arms', '扶手立柱', { w: 0.16, h: 0.62, d: 0.16, r: 0.06 }, [s * 0.95, 1.62, 0.56], WOOD, 'matte', { role: 'arm' });
    }
  }
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 4).forEach((c, i) => box(ctx, 'deco', '坐垫条纹', { w: 1.7, h: 0.205, d: 0.11, r: 0.05 }, [0, 1.38, -0.5 + i * 0.34], c, 'gloss', { role: 'deco', lc: 1 }));
  }
}

function table(ctx, intent, P) {
  const primary = P.colors[0] || '#D2A26B';
  const accent = P.colors[1] || '#E5482E';
  // 桌面
  box(ctx, 'top', '桌面', { w: 3.7, h: 0.26, d: 2.25, r: 0.18 }, [0, 1.96, 0], primary, 'matte', { role: 'top' });
  box(ctx, 'apron', '桌裙', { w: 3.2, h: 0.36, d: 1.78, r: 0.08 }, [0, 1.72, 0], shade(primary, -0.12), 'matte', { role: 'apron' });
  cuteFace(ctx, [0, 1.7, 0.91], 0.26, 0.13, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.55, 0.47);
  // 桌腿
  for (const s of [-1, 1]) for (const zs of [-1, 1]) {
    box(ctx, 'legs', '桌腿', { w: 0.24, h: 1.86, d: 0.24, r: 0.08 }, [s * 1.48, 0.9, zs * 0.82], shade(primary, -0.16), 'matte', { role: 'leg' });
    sph(ctx, 'legs', '脚垫', { r: 0.15, ws: 1, hs: 0.5, ds: 1 }, [s * 1.48, 0.04, zs * 0.82], DARK, 'matte', { role: 'leg', lc: 1 });
  }
  // 桌上的书
  box(ctx, 'books', '书本', { w: 1.1, h: 0.16, d: 0.8, r: 0.04 }, [-0.85, 2.17, 0.3], accent, 'gloss', { role: 'book', rot: [0, 12, 0] });
  box(ctx, 'books', '书本', { w: 1.0, h: 0.14, d: 0.72, r: 0.04 }, [-0.8, 2.32, 0.26], '#4F8FE8', 'gloss', { role: 'book', rot: [0, -8, 0] });
  box(ctx, 'books', '书本', { w: 0.8, h: 0.12, d: 0.62, r: 0.04 }, [-0.74, 2.45, 0.22], '#F6C231', 'gloss', { role: 'book', rot: [0, 22, 0] });
  // 笔筒杯
  cyl(ctx, 'cup', '笔筒杯', { rt: 0.25, rb: 0.21, h: 0.36, seg: 24 }, [0.95, 2.27, 0.38], '#FFF9EF', 'gloss', { role: 'cup' });
  cyl(ctx, 'cup', '笔', { rt: 0.035, rb: 0.035, h: 0.55, seg: 10 }, [0.88, 2.55, 0.36], '#F26D8D', 'gloss', { role: 'pen', rot: [0, 0, 14] });
  cyl(ctx, 'cup', '笔', { rt: 0.035, rb: 0.035, h: 0.52, seg: 10 }, [1.03, 2.54, 0.4], '#4F8FE8', 'gloss', { role: 'pen', rot: [0, 0, -12] });
  // 小盆栽
  cyl(ctx, 'plant', '花盆', { rt: 0.3, rb: 0.22, h: 0.38, seg: 22 }, [-0.35, 2.28, -0.5], '#E08A5B', 'matte', { role: 'pot' });
  sph(ctx, 'plant', '叶子', { r: 0.24, ws: 1, hs: 1.15, ds: 0.92 }, [-0.35, 2.68, -0.5], '#4FA36A', 'matte', { role: 'leaf' });
  sph(ctx, 'plant', '叶子', { r: 0.18, ws: 1, hs: 1.1, ds: 0.9 }, [-0.58, 2.6, -0.46], '#67B97C', 'matte', { role: 'leaf', rot: [0, 0, 24] });
  sph(ctx, 'plant', '叶子', { r: 0.18, ws: 1, hs: 1.1, ds: 0.9 }, [-0.14, 2.62, -0.52], '#67B97C', 'matte', { role: 'leaf', rot: [0, 0, -24] });
  // 桌角贴纸
  if (has(intent, 'stars')) {
    [[1.35, 2.1, 0.72], [1.1, 2.1, 0.92], [-1.45, 2.1, -0.6]].forEach((p, i) => sph(ctx, 'stars', '小星星', { r: 0.09, ws: 1, hs: 0.9, ds: 0.4 }, p, i % 2 ? '#F6C231' : '#E5482E', 'gloss', { role: 'star', lc: 1 }));
  }
}

function bookshelf(ctx, intent, P) {
  const primary = P.colors[0] || '#C9955A';
  const accent = P.colors[1] || '#4F8FE8';
  const dark = shade(primary, -0.15);
  // 侧板 / 顶板 / 背板
  for (const s of [-1, 1]) box(ctx, 'frame', '侧板', { w: 0.26, h: 3.45, d: 1.05, r: 0.07 }, [s * 1.35, 1.745, 0], dark, 'matte', { role: 'frame' });
  box(ctx, 'frame', '顶板', { w: 3.02, h: 0.28, d: 1.12, r: 0.08 }, [0, 3.44, 0], primary, 'matte', { role: 'frame' });
  box(ctx, 'frame', '底板', { w: 2.66, h: 0.26, d: 0.98, r: 0.06 }, [0, 0.22, 0], dark, 'matte', { role: 'frame' });
  box(ctx, 'frame', '背板', { w: 2.6, h: 3.0, d: 0.1, r: 0.04 }, [0, 1.8, -0.5], mix(primary, '#FFF4E2', 0.45), 'matte', { role: 'frame' });
  // 搁板
  const shelfY = [1.12, 2.06, 2.98];
  shelfY.forEach((y) => box(ctx, 'frame', '搁板', { w: 2.62, h: 0.15, d: 0.95, r: 0.04 }, [0, y, 0.02], primary, 'matte', { role: 'shelf' }));
  // 书
  const bookCols = [accent, '#E5482E', '#3EA45B', '#F6C231', '#8B5CF6', '#F25A2B', '#19A99B', '#F48FB4'];
  const rows = [[0.32, 0.72], [1.2, 0.68], [2.14, 0.7]];
  let seed = 3;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  rows.forEach(([yBase, maxH], ri) => {
    let x = -1.08;
    let ci = ri * 2;
    while (x < 0.95) {
      const bw = 0.17 + rnd() * 0.13, bh = maxH * (0.68 + rnd() * 0.32), bd = 0.62 + rnd() * 0.16;
      const c = bookCols[ci % bookCols.length]; ci += 3;
      box(ctx, 'books', '书', { w: bw, h: bh, d: bd, r: 0.035 }, [x + bw / 2, yBase + bh / 2, 0.12], c, 'matte', { role: 'book' });
      box(ctx, 'books', '书脊线', { w: bw * 0.7, h: 0.05, d: 0.02, r: 0.01 }, [x + bw / 2, yBase + bh * 0.74, 0.12 + bd / 2 + 0.008], '#FFF9EC', 'matte', { role: 'book', lc: 1 });
      x += bw + 0.035 + (rnd() < 0.22 ? 0.16 : 0);
    }
  });
  // 顶层小摆件：地球仪 + 小盆栽
  sph(ctx, 'globe', '小地球仪', { r: 0.34 }, [-0.92, 3.86, 0.05], '#4F8FE8', 'gloss', { role: 'globe' });
  sph(ctx, 'globe', '小地球仪', { r: 0.16, ws: 1.2, hs: 0.5, ds: 0.5 }, [-0.98, 3.9, 0.3], '#4FA36A', 'gloss', { role: 'globe', lc: 1 });
  tor(ctx, 'globe', '地球仪架', { R: 0.4, r: 0.045, arc: 3.6, seg: 24, rs: 8 }, [-0.92, 3.86, 0.05], '#F6C231', 'metal', { role: 'globe', lc: 1, rot: [0, 0, -20] });
  cyl(ctx, 'globe', '地球仪座', { rt: 0.07, rb: 0.22, h: 0.18, seg: 20 }, [-0.92, 3.66, 0.05], '#8A5A3A', 'matte', { role: 'globe' });
  // 小盆栽
  cyl(ctx, 'plant', '花盆', { rt: 0.24, rb: 0.18, h: 0.32, seg: 20 }, [0.85, 3.76, 0.08], '#E08A5B', 'matte', { role: 'pot' });
  sph(ctx, 'plant', '叶子', { r: 0.26, ws: 1, hs: 1.1, ds: 0.92 }, [0.85, 4.1, 0.08], '#4FA36A', 'matte', { role: 'leaf' });
  sph(ctx, 'plant', '叶子', { r: 0.18, ws: 1, hs: 1.1, ds: 0.9 }, [0.62, 4.02, 0.1], '#67B97C', 'matte', { role: 'leaf', rot: [0, 0, 24] });
  // 底层收纳盒
  box(ctx, 'box', '收纳盒', { w: 1.05, h: 0.56, d: 0.78, r: 0.1 }, [0.55, 0.64, 0.06], accent, 'matte', { role: 'box' });
  box(ctx, 'box', '收纳盒盖', { w: 1.1, h: 0.12, d: 0.84, r: 0.06 }, [0.55, 0.95, 0.06], shade(accent, -0.12), 'matte', { role: 'box' });
  cuteFace(ctx, [0.55, 0.7, 0.47], 0.21, 0.12, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.56, 0.38);
  if (has(intent, 'garden')) {
    box(ctx, 'plant', '垂吊绿植', { w: 0.5, h: 0.52, d: 0.5, r: 0.12 }, [-0.35, 3.78, 0.1], '#4FA36A', 'matte', { role: 'plant' });
    sph(ctx, 'plant', '垂叶', { r: 0.2, ws: 0.5, hs: 1.5, ds: 0.8 }, [-0.68, 3.18, 0.3], '#67B97C', 'matte', { role: 'leaf' });
  }
}

function lamp(ctx, intent, P) {
  const primary = P.colors[0] || '#F6C231';
  const accent = P.colors[1] || '#4F8FE8';
  // 底座
  cyl(ctx, 'base', '底座', { rt: 0.64, rb: 0.72, h: 0.16, seg: 36 }, [0, 0.08, 0], '#3A3F4C', 'metal', { role: 'base', lc: 1 });
  cyl(ctx, 'base', '底座装饰', { rt: 0.38, rb: 0.52, h: 0.12, seg: 32 }, [0, 0.22, 0], accent, 'gloss', { role: 'base' });
  // 灯杆
  cyl(ctx, 'stem', '灯杆', { rt: 0.065, rb: 0.085, h: 2.05, seg: 18 }, [0, 1.22, 0], '#D5DAE3', 'metal', { role: 'stem', lc: 1 });
  tor(ctx, 'stem', '灯杆环', { R: 0.1, r: 0.045, seg: 20, rs: 8 }, [0, 1.5, 0], accent, 'gloss', { role: 'stem', rot: [90, 0, 0] });
  // 灯泡 + 灯罩
  sph(ctx, 'bulb', '灯泡', { r: 0.34 }, [0, 2.42, 0], '#FFF2B8', 'glow', { role: 'bulb', lc: 1 });
  cyl(ctx, 'shade', '灯罩', { rt: 0.5, rb: 0.98, h: 1.08, seg: 36 }, [0, 2.42, 0], primary, 'matte', { role: 'shade' });
  tor(ctx, 'shade', '灯罩上沿', { R: 0.5, r: 0.055, seg: 36, rs: 10 }, [0, 2.96, 0], shade(primary, 0.16), 'matte', { role: 'shade', rot: [90, 0, 0] });
  tor(ctx, 'shade', '灯罩下沿', { R: 0.98, r: 0.06, seg: 40, rs: 10 }, [0, 1.88, 0], '#FFF2B8', 'glow', { role: 'shade', rot: [90, 0, 0], lc: 1 });
  // 灯罩上的笑脸
  cuteFace(ctx, [0, 2.46, 0.79], 0.25, 0.145, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.27, 0.44);
  // 星星装饰 & 拉绳
  if (has(intent, 'stars') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent, '#FFF9EC', '#F26D8D'];
    [[-0.48, 2.72, 0.6], [0.5, 2.68, 0.58], [-0.2, 2.26, 0.88], [0.3, 2.24, 0.9]].forEach((p, i) => sph(ctx, 'stars', '小星星', { r: 0.085, ws: 1, hs: 0.9, ds: 0.35 }, p, cols[i % cols.length], 'glow', { role: 'star', lc: 1 }));
  }
  cyl(ctx, 'cord', '拉绳', { rt: 0.02, rb: 0.02, h: 0.5, seg: 6 }, [0.72, 1.66, 0.3], '#FFF9EC', 'matte', { role: 'cord', lc: 1 });
  sph(ctx, 'cord', '拉绳珠', { r: 0.07 }, [0.72, 1.38, 0.3], accent, 'gloss', { role: 'cord' });
  // 底座旁的小书
  box(ctx, 'book', '小书', { w: 1.0, h: 0.14, d: 0.74, r: 0.04 }, [1.22, 0.07, 0.5], accent, 'gloss', { role: 'book', rot: [0, -18, 0] });
  box(ctx, 'book', '小书', { w: 0.9, h: 0.13, d: 0.66, r: 0.04 }, [1.2, 0.2, 0.48], '#E5482E', 'gloss', { role: 'book', rot: [0, 10, 0] });
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 0.7, h: 0.3, d: 0.14, r: 0.1 }, [s * 1.1, 2.5, 0], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, 0, s * 30], lc: 1 });
  }
}

const DEFAULTS = {
  chair: { primary: '#4F8FE8', accent: '#F6C231' },
  table: { primary: '#D2A26B', accent: '#E5482E' },
  bookshelf: { primary: '#C9955A', accent: '#4F8FE8' },
  lamp: { primary: '#F6C231', accent: '#4F8FE8' },
};

export function buildFurniture(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, DEFAULTS[v] || DEFAULTS.chair);
  if (v === 'table') return table(ctx, intent, P);
  if (v === 'bookshelf') return bookshelf(ctx, intent, P);
  if (v === 'lamp') return lamp(ctx, intent, P);
  return chair(ctx, intent, P);
}

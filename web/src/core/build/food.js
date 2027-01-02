// 美食：蛋糕 / 冰淇淋 / 汉堡 / 甜甜圈 / 西瓜 / 苹果 / 糖果
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK, clamp } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';

function cuteFace(ctx, p, gap, r, variant = 'sparkle', smileY, cheekGap) {
  putVariant(ctx, 'eyes', variant, { p, gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: r * 0.6, ws: 1.35, hs: 0.52, ds: 0.42 }, [p[0], smileY, p[2] + r * 0.22], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  const cg = cheekGap ?? gap * 1.75;
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.85, ws: 1, hs: 0.72, ds: 0.4 }, [p[0] + s * cg, p[1] - r * 0.66, p[2] - r * 0.04], PINK, 'matte', { role: 'cheek', lc: 1 });
}

function cake(ctx, intent, P) {
  const primary = P.colors[0] || '#F7A8C4';
  const secondary = P.colors[1] || '#FFF3E2';
  const accent = P.colors[2] || '#F6C231';
  // 蛋糕层数使用 cakeLayer 语义，避免复用建筑的 floor 字段后在复述与生成间错位。
  const layers = clamp(intent.counts?.cakeLayer || intent.counts?.layer || (has(intent, 'twoFloors') ? 2 : 2), 1, 4);
  // 托盘
  cyl(ctx, 'plate', '托盘', { rt: 1.95, rb: 1.8, h: 0.14, seg: 44 }, [0, 0.07, 0], '#FFF9EF', 'gloss', { role: 'plate', lc: 1 });
  tor(ctx, 'plate', '托盘金边', { R: 1.92, r: 0.045, seg: 44, rs: 8 }, [0, 0.13, 0], accent, 'metal', { role: 'plate', lc: 1, rot: [90, 0, 0] });
  const colors = [primary, secondary, accent, '#9AD8F5'];
  const radii = [1.45, 1.06, 0.74, 0.5];
  const heights = [0.9, 0.72, 0.56, 0.42];
  let y = 0.14;
  let topR = radii[0];
  const tierTops = [];
  for (let i = 0; i < layers; i++) {
    const r = radii[i], h = heights[i], c = colors[i % colors.length];
    cyl(ctx, `tier_${i}`, i === 0 ? '蛋糕坯' : '上层蛋糕', { rt: r, rb: r, h, seg: 44 }, [0, y + h / 2, 0], c, 'matte', { role: 'tier' });
    // 奶油边
    const drips = i === 0 ? 16 : 12;
    const dc = i % 2 === 0 ? '#FFF9EF' : colors[(i + 1) % colors.length];
    for (let k = 0; k < drips; k++) {
      const a = (k / drips) * Math.PI * 2 + i * 0.2;
      const rr = r + 0.02;
      sph(ctx, `drip_${i}`, '奶油花边', { r: i === 0 ? 0.16 : 0.13, ws: 1, hs: 1.15, ds: 0.9 }, [Math.cos(a) * rr, y + h - 0.02, Math.sin(a) * rr], dc, 'gloss', { role: 'drip', lc: 1 });
    }
    tierTops.push({ y: y + h, r, c, i });
    y += h;
    topR = r;
    if (i < layers - 1) {
      // 层间奶油夹层
      cyl(ctx, `filling_${i}`, '奶油夹层', { rt: radii[i + 1] + 0.14, rb: radii[i + 1] + 0.2, h: 0.12, seg: 40 }, [0, y + 0.02, 0], '#FFF9EF', 'gloss', { role: 'filling', lc: 1 });
      y += 0.1;
    }
  }
  const topY = y;
  // 顶层水果
  if (has(intent, 'cherry') || has(intent, 'fruit') || true) {
    const nFruit = layers >= 3 ? 5 : 4;
    for (let i = 0; i < nFruit; i++) {
      const a = (i / nFruit) * Math.PI * 2 + 0.4;
      const rr = topR * 0.58;
      const fx = Math.cos(a) * rr, fz = Math.sin(a) * rr;
      sph(ctx, 'fruit', '草莓', { r: 0.17, ws: 1, hs: 1.1, ds: 1 }, [fx, topY + 0.16, fz], '#E5482E', 'gloss', { role: 'fruit' });
      cone(ctx, 'fruit', '草莓叶', { r: 0.09, h: 0.1, seg: 8 }, [fx, topY + 0.34, fz], '#4FA36A', 'matte', { role: 'fruit', lc: 1 });
    }
  }
  // 蜡烛
  const nCandle = clamp(intent.counts.candle || 3, 1, 6);
  for (let i = 0; i < nCandle; i++) {
    const a = (i / nCandle) * Math.PI * 2 + (nCandle === 1 ? 0 : 0.9);
    const rr = nCandle === 1 ? 0 : topR * 0.24;
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    const ch = 0.62 + (i % 2) * 0.12;
    cyl(ctx, 'candles', '蜡烛', { rt: 0.065, rb: 0.07, h: ch, seg: 16 }, [cx, topY + ch / 2, cz], i % 2 ? accent : '#FFF9EF', 'gloss', { role: 'candle' });
    // 螺旋条纹
    tor(ctx, 'candles', '蜡烛纹', { R: 0.068, r: 0.022, seg: 16, rs: 6 }, [cx, topY + ch * 0.55, cz], i % 2 ? '#FFF9EF' : '#F26D8D', 'gloss', { role: 'candle', rot: [90, 0, 0], lc: 1 });
    // 火焰
    sph(ctx, 'flame', '烛火', { r: 0.1, ws: 0.8, hs: 1.5, ds: 0.8 }, [cx, topY + ch + 0.16, cz], '#FFC53D', 'glow', { role: 'flame', lc: 1 });
    sph(ctx, 'flame', '烛芯', { r: 0.035, ws: 0.7, hs: 1.4, ds: 0.7 }, [cx, topY + ch + 0.1, cz], '#FFF6C2', 'glow', { role: 'flame', lc: 1 });
  }
  // 糖针
  if (has(intent, 'sprinkles') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent, '#FFF9EF', '#4F8FE8', '#F26D8D'];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, rr = (0.35 + (i % 5) * 0.28) * topR;
      box(ctx, 'sprinkles', '糖针', { w: 0.11, h: 0.045, d: 0.045, r: 0.02 }, [Math.cos(a) * rr, topY + 0.025, Math.sin(a) * rr], cols[i % cols.length], 'gloss', { role: 'sprinkle', rot: [0, i * 47, 0], lc: 1 });
    }
  }
  // 表情（底层正面）
  cuteFace(ctx, [0, 0.14 + heights[0] * 0.52, radii[0] - 0.02], 0.3, 0.16, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.14 + heights[0] * 0.3, 0.52);
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 4).forEach((c, i) => tor(ctx, 'rainbow', '彩虹圈', { R: radii[0] + 0.035, r: 0.05, arc: 1.3, seg: 20, rs: 8 }, [0, 0.14 + 0.2 + i * 0.12, 0], c, 'gloss', { role: 'rainbow', rot: [90, 0, 65 + i * 6], lc: 1 }));
  }
}

function icecream(ctx, intent, P) {
  const primary = P.colors[0] || '#F7A8C4';
  const secondary = P.colors[1] || '#FFF3D6';
  const accent = P.colors[2] || '#8FD0F2';
  // 小托盘
  cyl(ctx, 'plate', '托盘', { rt: 1.35, rb: 1.2, h: 0.12, seg: 40 }, [0, 0.06, 0], '#FFF9EF', 'gloss', { role: 'plate', lc: 1 });
  // 蛋筒（尖朝下）
  cone(ctx, 'cone', '蛋筒', { r: 0.62, h: 1.75, seg: 30 }, [0, 0.98, 0], '#E0A45E', 'matte', { role: 'cone', rot: [180, 0, 0] });
  // 蛋筒格纹
  for (const yy of [0.95, 1.3, 1.65]) {
    tor(ctx, 'cone', '蛋筒格纹', { R: 0.5 - (yy - 0.95) * 0.1, r: 0.028, seg: 30, rs: 6 }, [0, yy, 0], '#C68B47', 'matte', { role: 'cone', rot: [90, 0, 0], lc: 1 });
  }
  // 冰淇淋球
  sph(ctx, 'scoop_1', '冰淇淋球', { r: 0.8, ws: 1.02, hs: 0.95, ds: 1.0 }, [0, 2.12, 0], primary, 'gloss', { role: 'scoop' });
  sph(ctx, 'scoop_2', '冰淇淋球', { r: 0.66, ws: 1, hs: 0.95, ds: 1.0 }, [0.08, 2.72, -0.05], secondary, 'gloss', { role: 'scoop' });
  sph(ctx, 'scoop_3', '冰淇淋球', { r: 0.5, ws: 1, hs: 0.95, ds: 1.0 }, [-0.06, 3.18, 0.02], accent, 'gloss', { role: 'scoop' });
  // 融化的奶油滴
  for (const [dx, dy, dz, r] of [[-0.62, 1.72, 0.32, 0.15], [0.58, 1.68, 0.34, 0.14], [0.7, 1.9, 0.1, 0.12], [-0.3, 1.62, 0.55, 0.12]]) {
    sph(ctx, 'drips', '奶油滴', { r, ws: 1, hs: 1.25, ds: 1 }, [dx, dy, dz], primary, 'gloss', { role: 'drip', lc: 1 });
  }
  // 樱桃
  sph(ctx, 'cherry', '樱桃', { r: 0.19, hs: 0.95 }, [0.1, 3.72, 0], '#E5482E', 'gloss', { role: 'cherry' });
  cyl(ctx, 'cherry', '樱桃梗', { rt: 0.025, rb: 0.03, h: 0.42, seg: 8 }, [0.17, 4.0, 0], '#6B8E4E', 'matte', { role: 'cherry', rot: [0, 0, -22], lc: 1 });
  // 威化饼干
  cyl(ctx, 'wafer', '威化卷', { rt: 0.085, rb: 0.085, h: 1.05, seg: 16 }, [0.68, 2.95, 0.12], '#E8B98A', 'matte', { role: 'wafer', rot: [10, 0, -30] });
  cyl(ctx, 'wafer', '威化卷', { rt: 0.087, rb: 0.087, h: 0.12, seg: 16 }, [0.42, 3.4, 0.03], '#8B5A3C', 'matte', { role: 'wafer', rot: [10, 0, -30], lc: 1 });
  // 糖针
  if (has(intent, 'sprinkles') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent, '#F6C231', '#FFF9EF', '#F26D8D'];
    for (let i = 0; i < 10; i++) {
      const a = i * 1.9, rr = 0.5 + (i % 3) * 0.1;
      box(ctx, 'sprinkles', '糖针', { w: 0.1, h: 0.045, d: 0.045, r: 0.02 }, [Math.cos(a) * rr, 2.24 + (i % 3) * 0.32, Math.sin(a) * rr + 0.42], cols[i % cols.length], 'gloss', { role: 'sprinkle', rot: [30, i * 50, 20], lc: 1 });
    }
  }
  cuteFace(ctx, [0, 2.2, 0.72], 0.3, 0.16, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.01, 0.52);
  if (has(intent, 'stars')) {
    [[-0.9, 3.4, 0.2, 0.08], [0.95, 3.7, 0.1, 0.07], [-0.5, 4.0, -0.2, 0.06]].forEach(([x, y, z, r]) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], '#F6C231', 'glow', { role: 'star', lc: 1 }));
  }
}

function burger(ctx, intent, P) {
  const primary = P.colors[0] || '#EFA956';
  const accent = P.colors[1] || '#F6C231';
  // 木板
  cyl(ctx, 'plate', '餐板', { rt: 1.8, rb: 1.72, h: 0.13, seg: 44 }, [0, 0.065, 0], '#E3BE86', 'matte', { role: 'plate' });
  cyl(ctx, 'plate', '餐纸', { rt: 1.52, rb: 1.5, h: 0.03, seg: 44 }, [0, 0.14, 0], '#FFF9EF', 'matte', { role: 'plate', lc: 1 });
  // 下层面包
  cyl(ctx, 'bun_bottom', '下层面包', { rt: 1.32, rb: 1.18, h: 0.44, seg: 40 }, [0, 0.36, 0], '#E8A857', 'gloss', { role: 'bun', lc: 1 });
  // 肉饼
  cyl(ctx, 'patty', '肉饼', { rt: 1.42, rb: 1.4, h: 0.36, seg: 40 }, [0, 0.75, 0], '#7A4A2E', 'matte', { role: 'patty' });
  for (let i = 0; i < 3; i++) {
    box(ctx, 'patty', '烤痕', { w: 0.9, h: 0.05, d: 0.14, r: 0.04 }, [-0.45 + i * 0.72, 0.93, 0.35 - i * 0.3], '#5A3420', 'matte', { role: 'patty', rot: [0, 0.5, 0], lc: 1 });
  }
  // 芝士
  box(ctx, 'cheese', '芝士片', { w: 2.15, h: 0.07, d: 2.15, r: 0.03 }, [0, 0.97, 0], accent === '#EFA956' ? '#F6C231' : accent, 'gloss', { role: 'cheese', rot: [0, 0.35, 0] });
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    sph(ctx, 'cheese', '芝士角', { r: 0.16, ws: 1, hs: 0.5, ds: 0.9 }, [sx * 1.05, 0.93, sz * 1.05], accent === '#EFA956' ? '#F6C231' : accent, 'gloss', { role: 'cheese', lc: 1 });
  }
  // 生菜
  tor(ctx, 'lettuce', '生菜', { R: 1.22, r: 0.18, seg: 40, rs: 12 }, [0, 1.06, 0], '#6BCB5B', 'matte', { role: 'lettuce', rot: [90, 0, 0] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    sph(ctx, 'lettuce', '生菜叶', { r: 0.26, ws: 1.1, hs: 0.5, ds: 0.9 }, [Math.cos(a) * 1.42, 1.02, Math.sin(a) * 1.42], i % 2 ? '#7AD46A' : '#55B84A', 'matte', { role: 'lettuce', rot: [0, -i * 51, 10] });
  }
  // 番茄片
  [[-0.55, 0.42], [0.5, 0.5], [0.05, -0.55]].forEach(([x, z]) => {
    cyl(ctx, 'tomato', '番茄片', { rt: 0.42, rb: 0.42, h: 0.08, seg: 26 }, [x, 1.19, z], '#E5482E', 'gloss', { role: 'tomato' });
    cyl(ctx, 'tomato', '番茄芯', { rt: 0.24, rb: 0.24, h: 0.085, seg: 24 }, [x, 1.2, z], '#F2836F', 'gloss', { role: 'tomato', lc: 1 });
  });
  // 上层面包
  cyl(ctx, 'bun_top', '上层面包', { rt: 1.32, rb: 1.36, h: 0.16, seg: 40 }, [0, 1.56, 0], '#EFA956', 'gloss', { role: 'bun' });
  hemi(ctx, 'bun_top', '上层面包', { r: 1.36, ws: 1, hs: 0.78, ds: 1 }, [0, 1.6, 0], '#EFA956', 'gloss', { role: 'bun', lc: 1 });
  // 芝麻
  for (let i = 0; i < 9; i++) {
    const th = (24 + (i % 3) * 13) * Math.PI / 180;
    const ph = i * 2.4 + 0.4;
    const rr = 1.36;
    sph(ctx, 'sesame', '芝麻', { r: 0.09, ws: 1.3, hs: 0.45, ds: 0.75 }, [Math.sin(th) * Math.cos(ph) * rr, 1.6 + Math.cos(th) * rr * 0.78, Math.sin(th) * Math.sin(ph) * rr], '#FFF6DF', 'matte', { role: 'sesame', lc: 1, rot: [0, 0, 0] });
  }
  cuteFace(ctx, [0, 2.02, 1.2], 0.34, 0.17, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.84, 0.6);
  if (has(intent, 'flag')) {
    cyl(ctx, 'pick', '小旗签', { rt: 0.03, rb: 0.03, h: 1.0, seg: 8 }, [0.25, 3.2, 0], '#C68B47', 'matte', { role: 'pick', lc: 1 });
    box(ctx, 'pick', '小旗签', { w: 0.48, h: 0.34, d: 0.04, r: 0.04 }, [0.52, 3.52, 0], '#E5482E', 'matte', { role: 'pick' });
  }
}

function donut(ctx, intent, P) {
  const primary = P.colors[0] || '#F48FB4';
  const accent = P.colors[1] || '#8B5A3C';
  const drizzle = P.colors[2] || '#FFF9EF';
  // 盘子
  cyl(ctx, 'plate', '盘子', { rt: 1.95, rb: 1.8, h: 0.12, seg: 44 }, [0, 0.06, 0], '#FFF9EF', 'gloss', { role: 'plate', lc: 1 });
  tor(ctx, 'plate', '盘边', { R: 1.86, r: 0.05, seg: 44, rs: 8 }, [0, 0.12, 0], '#F1D9C0', 'gloss', { role: 'plate', rot: [90, 0, 0], lc: 1 });
  // 面包圈
  tor(ctx, 'dough', '面包圈', { R: 1.0, r: 0.52, seg: 44, rs: 24 }, [0, 0.66, 0], '#E4AC68', 'matte', { role: 'dough', rot: [90, 0, 0] });
  // 糖霜（略小一圈，盖在上面）
  tor(ctx, 'icing', '糖霜', { R: 1.0, r: 0.5, seg: 44, rs: 22 }, [0, 0.74, 0], primary, 'gloss', { role: 'icing', rot: [90, 0, 0] });
  // 淋面滴落
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const rr = 1.4 + (i % 2) * 0.03;
    sph(ctx, 'drips', '糖霜滴', { r: 0.14 + (i % 3) * 0.02, ws: 1, hs: 1.3, ds: 0.9 }, [Math.cos(a) * rr, 0.84, Math.sin(a) * rr], primary, 'gloss', { role: 'drip', lc: 1 });
  }
  // 糖针
  const cols = P.rainbow ? RAINBOW : [drizzle, '#F6C231', '#4F8FE8', '#E5482E', '#6BCB5B', '#F26D8D'];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.12;
    const rr = 0.86 + (i % 3) * 0.12;
    box(ctx, 'sprinkles', '糖针', { w: 0.11, h: 0.06, d: 0.32, r: 0.03 }, [Math.cos(a) * rr, 1.25, Math.sin(a) * rr], cols[i % cols.length], 'gloss', { role: 'sprinkle', rot: [0, i * 30, 0], lc: 1 });
  }
  // 表情（甜甜圈正面）
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, 0.9, 0.44], gap: 0.28, r: 0.15, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.09, ws: 1.3, hs: 0.55, ds: 0.42 }, [0, 0.64, 0.5], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.11, ws: 1, hs: 0.72, ds: 0.4 }, [s * 0.44, 0.76, 0.5], PINK, 'matte', { role: 'cheek', lc: 1 });
  // 小爱心糖片
  for (const [x, y, z, c] of [[0.56, 1.27, 0.82, '#FFF9EF'], [-0.7, 1.27, 0.6, '#F6C231']]) {
    sph(ctx, 'candydeco', '糖片', { r: 0.16, ws: 1, hs: 0.9, ds: 0.32 }, [x, y, z], c, 'gloss', { role: 'candy', lc: 1 });
  }
}

function watermelon(ctx, intent, P) {
  const primary = P.colors[0] || '#3EA45B';
  const accent = '#1F7A47';
  cyl(ctx, 'plate', '盘子', { rt: 1.78, rb: 1.66, h: 0.12, seg: 44 }, [0, 0.06, 0], '#FFF9EF', 'gloss', { role: 'plate', lc: 1 });
  sph(ctx, 'body', '西瓜', { r: 1.28, ws: 1.16, hs: 1.02, ds: 1.0 }, [0, 1.42, 0], primary, 'gloss', { role: 'body' });
  // 深色瓜纹（经线弧）
  for (const k of [0, 1, 2, 3, 4]) {
    const ry = k * 36;
    // 经线弧：torus 平面 XY，绕 Z 转 0.45 让弧顶朝上，再绕 Y 旋转分布
    const R = 1.285;
    tor(ctx, 'stripes', '瓜纹', { R, r: 0.06, arc: 2.1, seg: 36, rs: 8 }, [0, 1.42, 0], accent === primary ? '#1B6B3F' : accent, 'matte', { role: 'stripe', rot: [0, ry, 0], lc: 1 });
  }
  cuteFace(ctx, [0, 1.58, 1.25], 0.34, 0.18, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.36, 0.66);
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, 2.82, 0], '#F6C231', 'gloss', { role: 'hat' });
  // 旁边一小块西瓜
  const sliceX = 1.55, sliceY = 0.72, sliceZ = 0.7;
  cyl(ctx, 'slice', '西瓜块', { rt: 0.72, rb: 0.72, h: 0.26, seg: 28 }, [sliceX, sliceY, sliceZ], '#F0524A', 'gloss', { role: 'slice', rot: [90, 0, 30] });
  tor(ctx, 'slice', '西瓜皮', { R: 0.76, r: 0.09, arc: Math.PI, seg: 28, rs: 10 }, [sliceX, sliceY, sliceZ], primary, 'gloss', { role: 'slice', rot: [0, 0, -60], lc: 1 });
  tor(ctx, 'slice', '西瓜皮', { R: 0.76, r: 0.07, arc: Math.PI, seg: 28, rs: 10 }, [sliceX, sliceY, sliceZ + 0.13], primary, 'gloss', { role: 'slice', rot: [0, 0, -60], lc: 1 });
  for (const [dx, dy] of [[0.05, 0.2], [-0.18, -0.02], [0.24, -0.04]]) {
    sph(ctx, 'slice', '瓜籽', { r: 0.055, ws: 0.7, hs: 1.25, ds: 0.4 }, [sliceX + 0.74 + dx * 0.4, sliceY + dy, sliceZ + 0.15], '#2B2A33', 'gloss', { role: 'seed', lc: 1, rot: [0, 0, 30] });
  }
}

function apple(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#4FA36A';
  sph(ctx, 'body', '苹果', { r: 1.2, ws: 1.14, hs: 1.02, ds: 1.08 }, [0, 1.24, 0], primary, 'gloss', { role: 'body' });
  // 顶部凹陷
  sph(ctx, 'top', '果窝', { r: 0.34, ws: 1.4, hs: 0.35, ds: 1.2 }, [0, 2.38, 0], shade(primary, -0.2), 'matte', { role: 'top', lc: 1 });
  cyl(ctx, 'stem', '果柄', { rt: 0.055, rb: 0.075, h: 0.5, seg: 12 }, [0.04, 2.66, 0], '#7A4A2E', 'matte', { role: 'stem', rot: [8, 0, -12] });
  sph(ctx, 'leaf', '叶子', { r: 0.4, ws: 1.45, hs: 0.28, ds: 0.72 }, [0.46, 2.8, 0.06], accent, 'gloss', { role: 'leaf', rot: [0, 0, 24] });
  // 高光
  sph(ctx, 'shine', '高光', { r: 0.26, ws: 0.6, hs: 1.2, ds: 0.3 }, [-0.62, 1.86, 0.82], '#FFFFFF', 'gloss', { role: 'shine', lc: 1, rot: [0, -20, 24] });
  cuteFace(ctx, [0, 1.36, 1.22], 0.34, 0.18, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.14, 0.66);
  // 小叶子底座/小苹果
  const smallR = 0.42;
  sph(ctx, 'mini', '小苹果', { r: smallR, ws: 1.1, hs: 1.02, ds: 1.05 }, [1.55, smallR + 0.02, 0.55], shade(primary, 0.08), 'gloss', { role: 'mini' });
  cyl(ctx, 'mini', '小果柄', { rt: 0.03, rb: 0.04, h: 0.24, seg: 8 }, [1.56, smallR * 2 + 0.12, 0.55], '#7A4A2E', 'matte', { role: 'mini' });
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.48, seg: 18 }, [0, 2.72, 0], '#F6C231', 'gloss', { role: 'hat' });
}

function candy(ctx, intent, P) {
  const primary = P.colors[0] || '#F26D8D';
  const accent = P.colors[1] || '#F6C231';
  // 小底座
  cyl(ctx, 'base', '小底座', { rt: 0.62, rb: 0.7, h: 0.16, seg: 32 }, [0, 0.08, 0], '#FFF9EF', 'gloss', { role: 'base', lc: 1 });
  // 糖棍
  cyl(ctx, 'stick', '糖棍', { rt: 0.085, rb: 0.085, h: 2.4, seg: 18 }, [0, 1.36, 0], '#FFF9EF', 'gloss', { role: 'stick', lc: 1 });
  // 糖球
  sph(ctx, 'body', '糖球', { r: 1.12, ws: 0.98, hs: 0.98, ds: 0.44 }, [0, 2.86, 0.05], primary, 'gloss', { role: 'body' });
  // 螺旋纹
  if (!P.rainbow) {
    tor(ctx, 'swirl', '糖纹', { R: 0.62, r: 0.075, arc: 4.4, seg: 30, rs: 10 }, [0, 2.86, 0.55], accent, 'gloss', { role: 'swirl', lc: 1, rot: [0, 0, 30] });
    tor(ctx, 'swirl', '糖纹', { R: 0.3, r: 0.065, arc: 4.0, seg: 26, rs: 10 }, [0, 2.86, 0.56], accent, 'gloss', { role: 'swirl', lc: 1, rot: [0, 0, 110] });
  } else {
    RAINBOW.slice(0, 5).forEach((c, i) => tor(ctx, 'swirl', '彩虹糖纹', { R: 0.36 + i * 0.16, r: 0.06, seg: 26, rs: 8 }, [0, 2.86, 0.54 - i * 0.006], c, 'gloss', { role: 'swirl', lc: 1 }));
  }
  cuteFace(ctx, [0, 2.98, 0.56], 0.26, 0.15, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.8, 0.5);
  // 蝴蝶结
  for (const s of [-1, 1]) sph(ctx, 'bow', '蝴蝶结', { r: 0.2, ws: 1.2, hs: 0.72, ds: 0.42 }, [s * 0.24, 1.72, 0], accent, 'gloss', { role: 'bow', rot: [0, 0, s * 18] });
  sph(ctx, 'bow', '蝴蝶结', { r: 0.11, hs: 0.9, ds: 0.6 }, [0, 1.72, 0.06], shade(accent, 0.1), 'gloss', { role: 'bow', lc: 1 });
  if (has(intent, 'stars') || P.rainbow) {
    [[-0.95, 3.65, 0.15, 0.1], [0.92, 3.85, 0.1, 0.08], [0.7, 2.2, 0.4, 0.07]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], P.rainbow ? RAINBOW[(i + 2) % 6] : '#F6C231', 'glow', { role: 'star', lc: 1 }));
  }
}

const DEFAULTS = {
  cake: { primary: '#F7A8C4', secondary: '#FFF3E2', accent: '#F6C231' },
  icecream: { primary: '#F7A8C4', secondary: '#FFF3D6', accent: '#8FD0F2' },
  burger: { primary: '#EFA956', accent: '#F6C231' },
  donut: { primary: '#F48FB4', accent: '#8B5A3C' },
  watermelon: { primary: '#3EA45B' },
  apple: { primary: '#E5482E' },
  candy: { primary: '#F26D8D', accent: '#F6C231' },
};

export function buildFood(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, DEFAULTS[v] || DEFAULTS.cake);
  if (v === 'icecream') return icecream(ctx, intent, P);
  if (v === 'burger') return burger(ctx, intent, P);
  if (v === 'donut') return donut(ctx, intent, P);
  if (v === 'watermelon') return watermelon(ctx, intent, P);
  if (v === 'apple') return apple(ctx, intent, P);
  if (v === 'candy') return candy(ctx, intent, P);
  return cake(ctx, intent, P);
}


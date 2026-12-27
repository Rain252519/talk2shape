// 生活好物：奖杯 / 礼物盒 / 小闹钟 / 气球 / 雨伞 / 风筝 / 创意积木
import { box, cyl, sph, hemi, cone, cap, tor, wedge, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK, clamp, pick } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';
const GLASS = '#9AD8F5';

function cuteFace(ctx, p, gap, r, variant = 'sparkle', smileY, cheekGap) {
  putVariant(ctx, 'eyes', variant, { p, gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: r * 0.6, ws: 1.35, hs: 0.52, ds: 0.42 }, [p[0], smileY, p[2] + r * 0.22], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  const cg = cheekGap ?? gap * 1.75;
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.82, ws: 1, hs: 0.72, ds: 0.4 }, [p[0] + s * cg, p[1] - r * 0.62, p[2] - r * 0.04], PINK, 'matte', { role: 'cheek', lc: 1 });
}

function trophy(ctx, intent, P) {
  const gold = P.colors[0] || '#E9B53C';
  const accent = P.colors[1] || '#E5482E';
  const goldDark = shade(gold, -0.14), goldLight = shade(gold, 0.22);
  // 底座
  box(ctx, 'base', '底座', { w: 2.0, h: 0.36, d: 2.0, r: 0.14 }, [0, 0.18, 0], '#2B2D3A', 'gloss', { role: 'base' });
  box(ctx, 'base', '底座铭牌', { w: 1.16, h: 0.2, d: 0.08, r: 0.05 }, [0, 0.2, 1.01], gold, 'metal', { role: 'plate', lc: 1 });
  cyl(ctx, 'base', '底座台', { rt: 0.78, rb: 0.88, h: 0.24, seg: 32 }, [0, 0.48, 0], '#8A5A3A', 'matte', { role: 'base' });
  // 杯柱
  cyl(ctx, 'stem', '杯柱', { rt: 0.22, rb: 0.34, h: 0.6, seg: 24 }, [0, 0.88, 0], gold, 'metal', { role: 'stem' });
  sph(ctx, 'stem', '杯柱球', { r: 0.26 }, [0, 1.12, 0], goldLight, 'metal', { role: 'stem' });
  // 杯身
  cyl(ctx, 'cup', '奖杯杯身', { rt: 0.98, rb: 0.36, h: 1.22, seg: 36 }, [0, 1.84, 0], gold, 'metal', { role: 'cup' });
  tor(ctx, 'cup', '杯口', { R: 0.98, r: 0.085, seg: 36, rs: 12 }, [0, 2.45, 0], goldLight, 'metal', { role: 'cup', rot: [90, 0, 0] });
  // 双耳
  for (const s of [-1, 1]) {
    tor(ctx, 'handles', '奖杯耳', { R: 0.38, r: 0.09, seg: 26, rs: 12 }, [s * 1.12, 1.98, 0], goldLight, 'metal', { role: 'handle' });
  }
  // 杯身小表情（眼睛可换样式）
  cuteFace(ctx, [0, 1.94, 0.665], 0.25, 0.13, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 1.74, 0.46);
  [[-0.55, 2.26, 0.56], [0.56, 2.2, 0.52], [0.3, 1.5, 0.44]].forEach((p) => sph(ctx, 'sparkles', '闪光', { r: 0.075 }, p, '#FFF7D6', 'glow', { role: 'sparkle', lc: 1 }));
  if (has(intent, 'stars') || P.rainbow) {
    [[-1.5, 2.6, 0.3, 0.09], [1.55, 2.85, 0.2, 0.08], [1.25, 3.35, -0.2, 0.065], [-1.2, 3.3, 0.15, 0.07]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], RAINBOW[(i * 2) % 6], 'glow', { role: 'star', lc: 1 }));
  }
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 0.8, h: 0.5, d: 0.1, r: 0.1 }, [s * 1.5, 2.25, -0.1], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, 0, s * 26], lc: 1 });
  }
}

function gift(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#F6C231';
  const boxC = primary, lidC = shade(primary, 0.08);
  box(ctx, 'body', '礼盒', { w: 2.2, h: 1.75, d: 2.2, r: 0.16 }, [0, 0.875, 0], boxC, 'gloss', { role: 'body' });
  box(ctx, 'lid', '盒盖', { w: 2.42, h: 0.46, d: 2.42, r: 0.16 }, [0, 1.93, 0], lidC, 'gloss', { role: 'lid' });
  // 两条缎带
  box(ctx, 'ribbon', '缎带', { w: 0.4, h: 1.78, d: 2.25, r: 0.03 }, [0, 0.875, 0], accent, 'gloss', { role: 'ribbon' });
  box(ctx, 'ribbon', '缎带', { w: 2.25, h: 1.78, d: 0.4, r: 0.03 }, [0, 0.875, 0], accent, 'gloss', { role: 'ribbon' });
  box(ctx, 'ribbon', '缎带', { w: 0.42, h: 0.48, d: 2.46, r: 0.03 }, [0, 1.93, 0], accent, 'gloss', { role: 'ribbon', lc: 1 });
  box(ctx, 'ribbon', '缎带', { w: 2.46, h: 0.48, d: 0.42, r: 0.03 }, [0, 1.93, 0], accent, 'gloss', { role: 'ribbon', lc: 1 });
  // 礼盒上的小表情（眼睛可换样式）
  cuteFace(ctx, [0, 0.94, 1.11], 0.46, 0.15, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.56, 0.8);
  // 蝴蝶结
  for (const s of [-1, 1]) {
    tor(ctx, 'bow', '蝴蝶结', { R: 0.36, r: 0.13, seg: 28, rs: 12 }, [s * 0.4, 2.5, 0], accent, 'gloss', { role: 'bow', rot: [0, 0, s * 24] });
  }
  sph(ctx, 'bow', '蝴蝶结', { r: 0.2, hs: 0.9 }, [0, 2.42, 0], shade(accent, 0.12), 'gloss', { role: 'bow' });
  // 小吊牌
  box(ctx, 'tag', '祝福卡', { w: 0.62, h: 0.44, d: 0.05, r: 0.06 }, [0.86, 1.24, 1.14], '#FFF9EC', 'matte', { role: 'tag', rot: [0, 0, -12], lc: 1 });
  cyl(ctx, 'tag', '吊牌绳', { rt: 0.015, rb: 0.015, h: 0.34, seg: 6 }, [0.72, 1.46, 1.12], accent, 'matte', { role: 'tag', rot: [0, 0, 32], lc: 1 });
  sph(ctx, 'tag', '爱心', { r: 0.09, ws: 1, hs: 0.9, ds: 0.3 }, [0.86, 1.24, 1.175], '#E5482E', 'gloss', { role: 'tag', rot: [0, 0, -12], lc: 1 });
  if (has(intent, 'stars') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : ['#FFF9EC', accent, '#FFF2B8'];
    [[-0.72, 0.6, 1.12], [-0.62, 1.42, 1.11], [0.74, 0.56, 1.12], [0.78, 1.78, 1.11]].forEach((p, i) => sph(ctx, 'stars', '星星装饰', { r: 0.095, ws: 1, hs: 0.9, ds: 0.35 }, p, cols[i % cols.length], 'glow', { role: 'star', lc: 1 }));
  }
}

function clock(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#F6C231';
  const cy = 1.82;
  // 支脚
  for (const s of [-1, 1]) {
    cap(ctx, 'feet', '小脚', { r: 0.15, len: 0.55 }, [s * 0.82, 0.3, 0.05], accent === '#F6C231' ? '#F6C231' : accent, 'gloss', { role: 'foot', rot: [0, 0, -s * 16] });
    sph(ctx, 'feet', '脚垫', { r: 0.17, ws: 1.1, hs: 0.6, ds: 1.2 }, [s * 0.94, 0.1, 0.1], DARK, 'matte', { role: 'foot', lc: 1 });
  }
  // 表身
  cyl(ctx, 'body', '表身', { rt: 1.42, rb: 1.42, h: 0.7, seg: 44 }, [0, cy, 0], primary, 'gloss', { role: 'body', rot: [90, 0, 0] });
  // 表圈
  tor(ctx, 'body', '表圈', { R: 1.3, r: 0.11, seg: 44, rs: 14 }, [0, cy, 0.36], shade(primary, -0.18), 'gloss', { role: 'body' });
  // 表盘
  cyl(ctx, 'face', '表盘', { rt: 1.18, rb: 1.18, h: 0.1, seg: 44 }, [0, cy, 0.34], '#FFF9EC', 'gloss', { role: 'face', lc: 1, rot: [90, 0, 0] });
  // 刻度
  for (let i = 0; i < 12; i++) {
    const a = i * 30 * Math.PI / 180;
    const big = i % 3 === 0;
    const rr = big ? 0.94 : 0.99;
    if (big) {
      sph(ctx, 'ticks', '刻度', { r: 0.085, ws: 1, hs: 0.7, ds: 0.35 }, [Math.sin(a) * rr, cy + Math.cos(a) * rr, 0.4], i === 0 ? '#E5482E' : EYE, 'gloss', { role: 'tick', lc: 1, rot: [0, 0, -i * 30] });
    } else {
      sph(ctx, 'ticks', '刻度', { r: 0.05, hs: 0.6, ds: 0.3 }, [Math.sin(a) * rr, cy + Math.cos(a) * rr, 0.4], EYE, 'matte', { role: 'tick', lc: 1 });
    }
  }
  // 指针：10 点 10 分
  box(ctx, 'hands', '时针', { w: 0.11, h: 0.62, d: 0.05, r: 0.05 }, [-0.24, cy + 0.24, 0.43], EYE, 'matte', { role: 'hand', rot: [0, 0, 42], lc: 1 });
  box(ctx, 'hands', '分针', { w: 0.085, h: 0.88, d: 0.05, r: 0.04 }, [0.33, cy + 0.24, 0.44], EYE, 'matte', { role: 'hand', rot: [0, 0, -54], lc: 1 });
  sph(ctx, 'hands', '指针帽', { r: 0.12, ds: 0.6 }, [0, cy, 0.47], accent, 'gloss', { role: 'hand', lc: 1 });
  // 表盘下半部分的小脸（眼睛可换样式）
  cuteFace(ctx, [0, cy - 0.38, 0.395], 0.3, 0.125, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', cy - 0.62, 0.48);
  // 小铃铛
  for (const s of [-1, 1]) {
    hemi(ctx, 'bells', '小铃铛', { r: 0.44, ws: 1, hs: 0.92, ds: 1 }, [s * 0.86, cy + 1.0, 0], accent, 'metal', { role: 'bell', rot: [0, 0, -s * 26] });
    sph(ctx, 'bells', '铃锤', { r: 0.09 }, [s * 0.86, cy + 0.66, 0.0], DARK, 'metal', { role: 'bell', lc: 1 });
    cyl(ctx, 'bells', '铃柱', { rt: 0.045, rb: 0.06, h: 0.3, seg: 10 }, [s * 0.56, cy + 1.36, 0], '#D5DAE3', 'metal', { role: 'bell', lc: 1 });
  }
  // 提手
  tor(ctx, 'handle', '提手', { R: 0.3, r: 0.075, arc: 3.3, seg: 26, rs: 10 }, [0, cy + 1.5, 0], '#D5DAE3', 'metal', { role: 'handle', lc: 1, rot: [0, 0, -12] });
  // 底部小装饰
  if (has(intent, 'stars') || P.rainbow) {
    [[-1.55, 2.8, 0.2, 0.08], [1.6, 2.6, 0.2, 0.075], [1.35, 3.35, 0, 0.06]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], RAINBOW[(i * 2) % 6], 'glow', { role: 'star', lc: 1 }));
  }
}

function hotair(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#F6C231';
  const white = '#FFF9EC';
  const cy = 3.05, R = 1.5;
  // 吊篮
  box(ctx, 'basket', '吊篮', { w: 0.95, h: 0.66, d: 0.95, r: 0.14 }, [0, 0.48, 0], '#C9955A', 'matte', { role: 'basket' });
  tor(ctx, 'basket', '篮口', { R: 0.6, r: 0.09, seg: 28, rs: 10 }, [0, 0.82, 0], '#A9744A', 'matte', { role: 'basket', rot: [90, 0, 0] });
  for (const x of [-0.25, 0.25]) box(ctx, 'basket', '编织纹', { w: 0.07, h: 0.68, d: 0.98, r: 0.03 }, [x, 0.48, 0], '#B07C45', 'matte', { role: 'basket', lc: 1 });
  // 绳索
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    cap(ctx, 'ropes', '绳索', { r: 0.03, len: 1.35 }, [sx * 0.42, 1.48, sz * 0.38], '#D9C7A4', 'matte', { role: 'rope', rot: [sz * -14, 0, sx * 16], lc: 1 });
  }
  // 球囊
  sph(ctx, 'envelope', '球囊', { r: R, ws: 1, hs: 1.2, ds: 1 }, [0, cy, 0], primary, 'gloss', { role: 'envelope' });
  // 竖向彩色条纹（贴片）
  const cols = P.rainbow ? RAINBOW.slice(0, 5) : [accent, white];
  for (let i = 0; i < 4; i++) {
    const ang = (i * 45 + 22.5) * Math.PI / 180;
    const x = Math.cos(ang) * R * 0.62, z = Math.sin(ang) * R * 0.62;
    sph(ctx, 'stripes', '球囊条纹', { r: 0.46, ws: 0.75, hs: 2.5, ds: 0.3 }, [x, cy, z], cols[i % cols.length], 'gloss', { role: 'stripe', lc: 1, rot: [0, -i * 45 - 22.5 + 90, 0] });
  }
  // 顶部小旗
  cyl(ctx, 'flag', '小旗杆', { rt: 0.03, rb: 0.04, h: 0.4, seg: 8 }, [0, cy + R * 1.2 + 0.16, 0], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
  box(ctx, 'flag', '小旗', { w: 0.46, h: 0.3, d: 0.04, r: 0.04 }, [0.26, cy + R * 1.2 + 0.3, 0], accent === primary ? '#FFF9EC' : accent, 'matte', { role: 'flag' });
  // 表情
  cuteFace(ctx, [0, cy + 0.1, R * 0.955], 0.42, 0.2, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', cy - 0.22, 0.76);
  // 云朵
  [[-1.7, 0.9, -0.3, 0.5], [1.65, 0.8, -0.2, 0.46], [1.35, 1.35, 0.3, 0.34]].forEach(([x, y, z, r]) => sph(ctx, 'clouds', '云朵', { r, ws: 1.3, hs: 0.72, ds: 1 }, [x, y, z], '#FFFFFF', 'matte', { role: 'cloud', lc: 1 }));
}

function balloons(ctx, intent, P) {
  const primary = P.colors[0] || '#F26D8D';
  const accent = P.colors[1] || '#F6C231';
  const third = P.colors[2] || '#4F8FE8';
  // 配重
  box(ctx, 'weight', '小配重', { w: 0.56, h: 0.42, d: 0.56, r: 0.1 }, [0, 0.21, 0], '#3A3F4C', 'gloss', { role: 'weight', lc: 1 });
  box(ctx, 'weight', '配重蝴蝶结', { w: 0.64, h: 0.15, d: 0.64, r: 0.05 }, [0, 0.38, 0], accent, 'gloss', { role: 'weight' });
  const list = [
    { x: -0.82, y: 3.2, z: 0.02, r: 0.74, c: primary, rx: 12, rz: 10 },
    { x: 0.72, y: 3.55, z: -0.14, r: 0.68, c: accent, rx: -8, rz: -10 },
    { x: 0.02, y: 2.62, z: 0.42, r: 0.6, c: third, rx: 8, rz: 2 },
  ];
  list.forEach((b, i) => {
    sph(ctx, `balloon_${i}`, '气球', { r: b.r, ws: 0.96, hs: 1.12, ds: 0.96 }, [b.x, b.y, b.z], b.c, 'gloss', { role: 'balloon' });
    cone(ctx, `balloon_${i}`, '气球结', { r: 0.12, h: 0.2, seg: 12 }, [b.x, b.y - b.r * 1.12 - 0.06, b.z], shade(b.c, -0.08), 'gloss', { role: 'balloon' });
    // 高光
    sph(ctx, `balloon_${i}`, '气球高光', { r: b.r * 0.26, ws: 0.55, hs: 1.2, ds: 0.3 }, [b.x - b.r * 0.38, b.y + b.r * 0.36, b.z + b.r * 0.78], '#FFFFFF', 'gloss', { role: 'balloon', lc: 1, rot: [0, 0, 28] });
    // 绳子
    const mid = [(b.x + 0) / 2, (b.y - b.r - 0.2 + 0.42) / 2, (b.z + 0) / 2];
    const dx = -b.x, dy = 0.42 - (b.y - b.r - 0.2), dz = -b.z;
    const len = Math.hypot(dx, dy, dz);
    const ry = Math.atan2(dx, dz) * 180 / Math.PI;
    const rx = Math.acos(dy / len) * 180 / Math.PI;
    cap(ctx, 'strings', '气球绳', { r: 0.022, len }, mid, '#FFF9EC', 'matte', { role: 'string', rot: [rx, ry, 0], lc: 1 });
    // 表情
    putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [b.x, b.y + b.r * 0.08, b.z + b.r * 0.92], gap: b.r * 0.3, r: b.r * 0.15, variant: 'round', color: EYE, white: '#FFFFFF' }, `balloon_eyes_${i}`, '眼睛');
    sph(ctx, 'mouth', '嘴巴', { r: b.r * 0.085, ws: 1.3, hs: 0.55, ds: 0.42 }, [b.x, b.y - b.r * 0.2, b.z + b.r * 0.97], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
    for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: b.r * 0.13, ws: 1, hs: 0.7, ds: 0.36 }, [b.x + s * b.r * 0.5, b.y - b.r * 0.06, b.z + b.r * 0.8], PINK, 'matte', { role: 'cheek', lc: 1 });
  });
  if (has(intent, 'stars')) {
    [[-1.6, 4.1, 0, 0.09], [1.55, 4.45, -0.1, 0.075], [1.3, 2.55, 0.3, 0.06], [-1.35, 2.4, 0.2, 0.07]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], '#F6C231', 'glow', { role: 'star', lc: 1 }));
  }
}

function umbrella(ctx, intent, P) {
  const primary = P.colors[0] || '#E5484D';
  const accent = P.colors[1] || '#F6C231';
  // 水洼
  cyl(ctx, 'puddle', '小水洼', { rt: 1.55, rb: 1.65, h: 0.05, seg: 44 }, [0.15, 0.03, 0.1], '#9AD8F5', 'gloss', { role: 'puddle', lc: 1 });
  // 伞杆
  cyl(ctx, 'shaft', '伞杆', { rt: 0.06, rb: 0.06, h: 3.3, seg: 16 }, [0.25, 1.8, 0], '#D5DAE3', 'metal', { role: 'shaft', lc: 1 });
  // J 形手柄
  tor(ctx, 'handle', '伞柄', { R: 0.3, r: 0.085, arc: Math.PI, seg: 28, rs: 12 }, [0.55, 0.18, 0], '#B9793F', 'gloss', { role: 'handle', rot: [0, 0, 180] });
  cyl(ctx, 'handle', '手柄套', { rt: 0.095, rb: 0.095, h: 0.42, seg: 16 }, [0.25, 0.38, 0], '#B9793F', 'gloss', { role: 'handle', lc: 1 });
  // 伞面（8 片）
  const cy = 2.72;
  cone(ctx, 'canopy', '伞面', { r: 2.05, h: 1.05, seg: 8 }, [0.25, cy, 0], primary, 'gloss', { role: 'canopy' });
  // 伞沿花边
  for (let i = 0; i < 8; i++) {
    const a = (i * 45 + 22.5) * Math.PI / 180;
    sph(ctx, 'scallop', '伞沿花边', { r: 0.3, ws: 1.1, hs: 0.55, ds: 1.1 }, [0.25 + Math.cos(a) * 1.9, cy - 0.5, Math.sin(a) * 1.9], i % 2 ? primary : shade(primary, -0.12), 'gloss', { role: 'scallop' });
  }
  // 伞尖
  sph(ctx, 'tip', '伞尖', { r: 0.16 }, [0.25, cy + 0.62, 0], accent, 'gloss', { role: 'tip' });
  cyl(ctx, 'tip', '伞尖', { rt: 0.02, rb: 0.07, h: 0.42, seg: 12 }, [0.25, cy + 0.86, 0], '#D5DAE3', 'metal', { role: 'tip', lc: 1 });
  // 表情（伞面上）
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0.25, cy - 0.12, 1.1], gap: 0.32, r: 0.16, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.115, ws: 1.35, hs: 0.52, ds: 0.42 }, [0.25, cy - 0.4, 1.18], '#5A1F1F', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.14, ws: 1, hs: 0.72, ds: 0.36 }, [0.25 + s * 0.62, cy - 0.26, 0.94], PINK, 'matte', { role: 'cheek', lc: 1 });
  // 雨滴
  [[-1.45, 3.35, 0.2, 0.15], [1.75, 3.05, 0.1, 0.13], [1.3, 3.75, -0.1, 0.11], [-1.05, 1.35, 0.4, 0.1], [1.85, 1.15, 0.3, 0.09]].forEach(([x, y, z, r]) => {
    sph(ctx, 'raindrops', '小雨滴', { r, ws: 0.8, hs: 1.35, ds: 0.8 }, [x, y, z], '#BFE7FF', 'glass', { role: 'raindrop', lc: 1 });
  });
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 5).forEach((c, i) => sph(ctx, 'deco', '彩虹花边', { r: 0.16, ws: 1.2, hs: 0.55, ds: 0.7 }, [-1.1 + i * 0.42, cy - 0.48, 0.95], c, 'gloss', { role: 'deco', lc: 1 }));
  }
}

function kite(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#F6C231';
  // 云朵底座
  [[-0.7, 0.42, 0, 0.46], [0.1, 0.5, 0.1, 0.52], [0.85, 0.4, 0, 0.42], [0.32, 0.32, 0.32, 0.36], [-0.35, 0.32, -0.2, 0.34]].forEach(([x, y, z, r]) => sph(ctx, 'cloud', '云朵', { r, ws: 1.25, hs: 0.72, ds: 1.05 }, [x, y, z], '#FFFFFF', 'matte', { role: 'cloud', lc: 1 }));
  // 风筝主体（菱形）
  const cy = 3.15;
  box(ctx, 'body', '风筝面', { w: 1.72, h: 1.72, d: 0.1, r: 0.14 }, [0.1, cy, 0], primary, 'gloss', { role: 'body', rot: [0, 0, 45] });
  box(ctx, 'center', '风筝中心', { w: 0.86, h: 0.86, d: 0.12, r: 0.1 }, [0.1, cy, 0.02], accent, 'gloss', { role: 'center', rot: [0, 0, 45] });
  // 骨架
  for (const a of [45, -45]) box(ctx, 'frame', '骨架', { w: 0.06, h: 2.3, d: 0.06, r: 0.03 }, [0.1, cy, 0.06], '#B9793F', 'matte', { role: 'frame', rot: [0, 0, a], lc: 1 });
  // 表情
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0.1, cy + 0.1, 0.11], gap: 0.26, r: 0.145, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.1, ws: 1.35, hs: 0.52, ds: 0.42 }, [0.1, cy - 0.14, 0.12], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.12, ws: 1, hs: 0.72, ds: 0.36 }, [0.1 + s * 0.46, cy - 0.02, 0.1], PINK, 'matte', { role: 'cheek', lc: 1 });
  // 尾巴（飘带 + 蝴蝶结）
  const tail = [[0.1, cy - 1.55, 0], [0.52, cy - 2.05, 0.05], [0.32, cy - 2.5, 0.05], [0.72, cy - 2.85, 0.1]];
  for (let i = 0; i < tail.length - 1; i++) {
    const [x1, y1, z1] = tail[i], [x2, y2, z2] = tail[i + 1];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    box(ctx, 'tail', '风筝尾', { w: 0.07, h: len + 0.1, d: 0.04, r: 0.02 }, [(x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2 + 0.01], accent, 'matte', { role: 'tail', rot: [0, 0, -Math.atan2(dx, dy) * 180 / Math.PI], lc: 1 });
    for (const s of [-1, 1]) sph(ctx, 'bows', '小蝴蝶结', { r: 0.14, ws: 1.25, hs: 0.7, ds: 0.4 }, [x2 + s * 0.12, y2, z2 + 0.05], i % 2 ? primary : '#4F8FE8', 'gloss', { role: 'bow', rot: [0, 0, s * 22] });
  }
  // 风筝线
  const sx = 0.1, sy = cy - 1.2;
  cap(ctx, 'string', '风筝线', { r: 0.022, len: 2.35 }, [sx - 0.1, sy - 1.1, 0.1], '#FFF9EC', 'matte', { role: 'string', rot: [0, 0, -8], lc: 1 });
  if (has(intent, 'stars')) {
    [[-1.45, 4.2, 0.1, 0.08], [1.55, 4.35, 0, 0.075], [1.45, 2.3, 0.2, 0.06]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], RAINBOW[(i * 2) % 6], 'glow', { role: 'star', lc: 1 }));
  }
}

function blocks(ctx, intent, P) {
  const primary = P.colors[0] || '#F25A2B';
  const secondary = P.colors[1] || '#2F5BE0';
  const accent = P.colors[2] || '#F6C231';
  const palette = [primary, secondary, accent, '#19A99B', '#8B5CF6', '#F48FB4'];
  const seed = intent.seed || 1;
  // 底座
  box(ctx, 'base', '积木底板', { w: 3.9, h: 0.24, d: 2.5, r: 0.14 }, [0, 0.12, 0], '#F1E4CC', 'matte', { role: 'base', lc: 1 });
  // 大拱门
  tor(ctx, 'arch', '彩虹拱门', { R: 0.92, r: 0.3, arc: Math.PI, seg: 34, rs: 16 }, [0, 1.38, 0], palette[seed % 3], 'gloss', { role: 'arch', lc: 0 });
  // 左侧积木塔
  const c1 = palette[(seed + 1) % 6], c2 = palette[(seed + 2) % 6], c3 = palette[(seed + 3) % 6];
  box(ctx, 'tower', '方块', { w: 0.68, h: 0.68, d: 0.68, r: 0.1 }, [-1.32, 0.58, 0.28], c1, 'gloss', { role: 'block' });
  box(ctx, 'tower', '方块', { w: 0.58, h: 0.58, d: 0.58, r: 0.09 }, [-1.28, 1.21, 0.24], c2, 'gloss', { role: 'block', rot: [0, 22, 0] });
  cone(ctx, 'tower', '尖顶', { r: 0.4, h: 0.72, seg: 4 }, [-1.28, 1.95, 0.24], c3, 'gloss', { role: 'roof', rot: [0, 45, 0] });
  // 右侧圆柱 + 球
  cyl(ctx, 'pillar', '圆柱', { rt: 0.34, rb: 0.38, h: 1.15, seg: 28 }, [1.28, 0.82, 0.15], palette[(seed + 4) % 6], 'gloss', { role: 'pillar' });
  sph(ctx, 'ball', '圆球', { r: 0.46 }, [1.28, 1.88, 0.15], palette[(seed + 5) % 6], 'gloss', { role: 'ball' });
  // 中间小积木 & 星星
  box(ctx, 'cube_mid', '小方块', { w: 0.44, h: 0.44, d: 0.44, r: 0.08 }, [0.25, 0.46, 0.62], palette[(seed + 2) % 6], 'gloss', { role: 'block', rot: [0, 28, 0] });
  box(ctx, 'cube_mid', '小方块', { w: 0.36, h: 0.36, d: 0.36, r: 0.07 }, [-0.15, 1.0, 0.4], palette[(seed + 4) % 6], 'gloss', { role: 'block', rot: [0, -16, 12] });
  [[-0.58, 0.62, 0.72, 0.17], [0.78, 0.62, 0.58, 0.15], [0.02, 0.62, 0.9, 0.13]].forEach(([x, y, z, r], i) => sph(ctx, 'dots', '小圆球', { r }, [x, y, z], palette[(seed + i) % 6], 'gloss', { role: 'dot' }));
  // 表情在拱门上
  // 拱门中心（torus 半环中心在 y=1.38，内径 0.62），放个小云朵笑脸在拱门洞里
  sph(ctx, 'smile', '云朵笑脸', { r: 0.34, ws: 1.2, hs: 0.85, ds: 0.7 }, [0, 0.82, 0.1], '#FFF9EC', 'matte', { role: 'smile', lc: 1 });
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, 0.88, 0.35], gap: 0.125, r: 0.068, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  if (has(intent, 'stars') || P.rainbow) {
    [[-1.75, 2.75, 0.2, 0.085], [1.72, 2.85, 0.1, 0.08], [0.6, 2.95, -0.25, 0.07], [-0.4, 2.9, -0.3, 0.065]].forEach(([x, y, z, r], i) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], palette[(i + 2) % 6], 'glow', { role: 'star', lc: 1 }));
  }
}

function buildMisc(ctx, intent, P) {
  const v = intent.variant;
  if (v === 'gift') return gift(ctx, intent, P);
  if (v === 'clock') return clock(ctx, intent, P);
  if (v === 'balloon') {
    if (/热气球/.test(intent.text || '')) return hotair(ctx, intent, P);
    return balloons(ctx, intent, P);
  }
  if (v === 'umbrella') return umbrella(ctx, intent, P);
  if (v === 'kite') return kite(ctx, intent, P);
  if (v === 'blocks') return blocks(ctx, intent, P);
  return trophy(ctx, intent, P);
}

export function buildMiscGeneric(ctx, intent) {
  const v = intent.variant;
  const defaults = {
    trophy: { primary: '#E9B53C', accent: '#E5482E' },
    gift: { primary: '#E5482E', accent: '#F6C231' },
    clock: { primary: '#E5484D', accent: '#F6C231' },
    balloon: { primary: '#F26D8D', accent: '#F6C231' },
    umbrella: { primary: '#E5484D', accent: '#F6C231' },
    kite: { primary: '#E5484D', accent: '#F6C231' },
    blocks: { primary: '#F25A2B', accent: '#F6C231' },
  };
  const P = makePalette(intent, defaults[v] || defaults.blocks);
  return buildMisc(ctx, { ...intent, variant: v === 'abstract' ? 'blocks' : v }, P);
}

export function buildAbstract(ctx, intent) {
  return blocks(ctx, intent, makePalette(intent, { primary: '#F25A2B', accent: '#F6C231' }));
}

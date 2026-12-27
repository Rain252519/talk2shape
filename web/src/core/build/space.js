// 太空：行星 / 月球 / 太阳 / 卫星
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK, newCtx } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';
const NAVY = '#2B3058';
function cuteFace(ctx, p, gap, r, variant = 'sparkle', smileY, cheekGap) {
  putVariant(ctx, 'eyes', variant, { p, gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: r * 0.6, ws: 1.35, hs: 0.52, ds: 0.42 }, [p[0], smileY, p[2] + r * 0.22], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
  const cg = cheekGap ?? gap * 1.75;
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.82, ws: 1, hs: 0.72, ds: 0.4 }, [p[0] + s * cg, p[1] - r * 0.62, p[2] - r * 0.04], PINK, 'matte', { role: 'cheek', lc: 1 });
}

function spaceBase(ctx, r = 2.05) {
  cyl(ctx, 'base', '星轨底座', { rt: r, rb: r * 1.04, h: 0.18, seg: 48 }, [0, 0.09, 0], NAVY, 'gloss', { role: 'base', lc: 1 });
  tor(ctx, 'base', '星轨', { R: r * 0.78, r: 0.045, seg: 48, rs: 8 }, [0, 0.19, 0], '#8FA6FF', 'glow', { role: 'base', rot: [90, 0, 0], lc: 1 });
  // 底座上的小星星
  [[-r * 0.6, 0.22, r * 0.4, 0.07], [r * 0.55, 0.22, -r * 0.5, 0.06], [r * 0.68, 0.22, r * 0.25, 0.05], [-r * 0.35, 0.22, -r * 0.62, 0.055]].forEach(([x, y, z, rr]) => {
    sph(ctx, 'base', '小星星', { r: rr, hs: 0.5 }, [x, y, z], '#FFF2B8', 'glow', { role: 'star', lc: 1 });
  });
}

function starOrbs(ctx, list) {
  list.forEach(([x, y, z, r, c]) => sph(ctx, 'stars', '发光星星', { r, ws: 0.7, hs: 1.4, ds: 0.7 }, [x, y, z], c || '#FFF2B8', 'glow', { role: 'star', lc: 1 }));
}

function planet(ctx, intent, P) {
  const text = intent.text || '';
  const earth = /地球/.test(text) || (!P.hasUserColor && !/土星|行星|星球|光环|星环/.test(text) && !has(intent, 'ring'));
  const ringed = !earth && (/土星/.test(text) || has(intent, 'ring') || (!P.hasUserColor && /行星|星球/.test(text) && false));
  spaceBase(ctx, 2.05);
  const R = 1.25, cy = 1.92;
  const baseC = earth ? (P.colors[0] || '#3B7DE6') : ringed ? (P.colors[0] || '#E8B86A') : (P.colors[0] || '#8B5CF6');
  const accent = P.colors[1] || (earth ? '#4CAF6E' : ringed ? '#F6C231' : '#F6C231');
  sph(ctx, 'body', '星球', { r: R, ws: 1, hs: 1, ds: 1 }, [0, cy, 0], baseC, 'gloss', { role: 'body' });
  if (earth) {
    // 大陆板块
    const lands = [[-0.42, 0.36, 1.06, 0.44, 0.95], [0.42, 0.1, 1.08, 0.38, 0.85], [0.05, -0.42, 1.02, 0.34, 0.8], [-0.72, 0.62, 0.66, 0.3, 0.8], [0.72, 0.62, 0.58, 0.26, 0.75], [-0.2, 0.82, 0.6, 0.24, 0.8], [0.34, -0.68, 0.72, 0.24, 0.8], [-0.9, 0.1, 0.48, 0.3, 0.7]];
    lands.forEach(([x, y, z, r, flat]) => sph(ctx, 'land', '大陆', { r, ws: 1.2, hs: 0.9, ds: 0.36 }, [x, cy + y, z], accent === '#4CAF6E' ? (r > 0.35 ? '#4FA36A' : '#63BD7C') : accent, 'matte', { role: 'land', lc: 1 }));
    // 云朵
    [[-0.2, 0.62, 0.98], [0.68, -0.28, 0.92], [-0.62, -0.52, 0.82]].forEach(([x, y, z]) => sph(ctx, 'clouds', '云朵', { r: 0.24, ws: 1.7, hs: 0.5, ds: 0.32 }, [x, cy + y, z], '#FFFFFF', 'matte', { role: 'cloud', lc: 1, rot: [0, 0, 30] }));
    // 大气柔光边
    tor(ctx, 'atmo', '大气层', { R: R * 1.01, r: 0.05, seg: 48, rs: 8 }, [0, cy, 0], '#9FD0FF', 'glow', { role: 'atmo', lc: 1, rot: [80, 0, 0] });
  } else if (ringed) {
    // 星环
    tor(ctx, 'ring', '星环', { R: R * 1.6, r: 0.15, seg: 56, rs: 14 }, [0, cy, 0], accent, 'matte', { role: 'ring', rot: [76, 0, -16] });
    tor(ctx, 'ring', '星环', { R: R * 1.95, r: 0.07, seg: 56, rs: 10 }, [0, cy, 0], '#FFF0C2', 'matte', { role: 'ring', rot: [76, 0, -16] });
    tor(ctx, 'ring', '星环', { R: R * 1.36, r: 0.06, seg: 56, rs: 10 }, [0, cy, 0], '#FFF0C2', 'matte', { role: 'ring', rot: [76, 0, -16] });
    // 星球表面条带
    for (const [dy, c] of [[0.42, '#F7D391'], [-0.35, '#D19A52'], [-0.78, '#F7D391']]) {
      const rr = Math.sqrt(Math.max(0.01, R * R - dy * dy)) + 0.012;
      tor(ctx, 'bands', '云带', { R: rr, r: 0.075, seg: 44, rs: 8 }, [0, cy + dy, 0], c, 'matte', { role: 'band', rot: [90, 0, 0], lc: 1 });
    }
  } else {
    // 条带
    for (const [dy, c] of [[0.45, accent], [-0.3, shade(baseC, 0.28)], [-0.72, accent]]) {
      const rr = Math.sqrt(Math.max(0.01, R * R - dy * dy)) + 0.012;
      tor(ctx, 'bands', '云带', { R: rr, r: 0.08, seg: 44, rs: 8 }, [0, cy + dy, 0], c, 'matte', { role: 'band', rot: [90, 0, 0], lc: 1 });
    }
    // 一个大风暴眼
    sph(ctx, 'storm', '风暴眼', { r: 0.26, ws: 1.3, hs: 0.8, ds: 0.32 }, [0.52, cy - 0.08, 1.08], '#FFF0C2', 'gloss', { role: 'storm', lc: 1, rot: [0, 0, -18] });
  }
  // 星球小伙伴的眼睛（可换样式：圆眼 / 星星眼 / 眯眯眼）
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, cy + 0.1, R * 0.93], gap: R * 0.34, r: R * 0.14, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: R * 0.13, ws: 1, hs: 0.72, ds: 0.36 }, [s * R * 0.56, cy - 0.14, R * 0.93], PINK, 'matte', { role: 'cheek', lc: 1 });
  starOrbs(ctx, [[-1.55, 2.55, 0.45, 0.11], [1.6, 2.9, 0.2, 0.085, '#9FD0FF'], [1.35, 3.35, -0.3, 0.07, accent], [-1.2, 3.2, -0.2, 0.075]]);
  if (has(intent, 'stars') || true) {
    sph(ctx, 'stars', '发光星星', { r: 0.08, hs: 0.9 }, [-1.7, 1.45, 0.3], '#FFF2B8', 'glow', { role: 'star', lc: 1 });
  }
}

function moon(ctx, intent, P) {
  spaceBase(ctx, 1.95);
  const R = 1.15, cy = 1.8;
  const baseC = P.colors[0] || '#C9CED8';
  sph(ctx, 'body', '月球', { r: R, ws: 1, hs: 0.98, ds: 1 }, [0, cy, 0], baseC, 'matte', { role: 'body' });
  // 环形山
  const craters = [[-0.46, 0.32, 0.94, 0.3], [0.52, 0.2, 0.92, 0.24], [0.1, -0.42, 0.98, 0.2], [0.78, 0.62, 0.52, 0.16], [-0.72, 0.62, 0.5, 0.15], [-0.18, 0.76, 0.66, 0.14], [0.44, -0.56, 0.76, 0.13]];
  craters.forEach(([x, y, z, r]) => {
    sph(ctx, 'craters', '环形山', { r, ws: 1, hs: 1, ds: 0.28 }, [x, cy + y, z], shade(baseC, -0.16), 'matte', { role: 'crater', lc: 1 });
    sph(ctx, 'craters', '环形山', { r: r * 0.55, ws: 1, hs: 1, ds: 0.2 }, [x, cy + y, z + 0.06], shade(baseC, -0.08), 'matte', { role: 'crater', lc: 1 });
  });
  cuteFace(ctx, [0, cy + 0.04, 0.96], 0.28, 0.155, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', cy - 0.16, 0.54);
  starOrbs(ctx, [[-1.5, 2.7, 0.3, 0.1], [1.5, 2.5, 0.35, 0.085, '#9FD0FF'], [1.25, 3.1, -0.2, 0.07], [-1.15, 3.2, 0, 0.065, '#9FD0FF']]);
  if (has(intent, 'flag')) {
    cyl(ctx, 'flag', '旗杆', { rt: 0.035, rb: 0.05, h: 1.1, seg: 10 }, [0.55, cy + 1.35, 0.3], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
    box(ctx, 'flag', '小旗', { w: 0.6, h: 0.38, d: 0.04, r: 0.04 }, [0.87, cy + 1.72, 0.3], '#E5482E', 'matte', { role: 'flag' });
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, cy + R + 0.22, 0], '#F6C231', 'gloss', { role: 'hat' });
}

function sun(ctx, intent, P) {
  const primary = P.colors[0] || '#F6C231';
  const accent = P.colors[1] || '#FF9A2E';
  // 云朵底座
  cyl(ctx, 'base', '底座', { rt: 1.5, rb: 1.58, h: 0.16, seg: 44 }, [0, 0.08, 0], NAVY, 'gloss', { role: 'base', lc: 1 });
  [[-1.05, 0.52, 0.55, 0.46], [1.0, 0.46, 0.5, 0.42], [0.1, 0.4, 0.86, 0.4], [-0.4, 0.42, -0.6, 0.42], [0.62, 0.44, -0.55, 0.4]].forEach(([x, y, z, r]) => {
    sph(ctx, 'clouds', '云朵', { r, ws: 1.25, hs: 0.75, ds: 1.0 }, [x, y, z], '#FFFDF6', 'matte', { role: 'cloud', lc: 1 });
  });
  const R = 1.45, cy = 2.12;
  // 光芒
  for (let i = 0; i < 12; i++) {
    const deg = i * 30;
    const a = deg * Math.PI / 180;
    const rr = R + 0.55;
    cone(ctx, 'rays', '光芒', { r: 0.3, h: i % 2 ? 0.62 : 0.86, seg: 18 }, [Math.cos(a) * rr, cy + Math.sin(a) * rr, -0.12], i % 2 ? accent : primary, 'glow', { role: 'ray', rot: [0, 0, deg - 90] });
  }
  sph(ctx, 'body', '太阳', { r: R, ws: 1, hs: 1, ds: 1 }, [0, cy, 0], primary, 'glow', { role: 'body' });
  // 高光
  sph(ctx, 'shine', '高光', { r: 0.26, ws: 0.7, hs: 1.2, ds: 0.3 }, [-0.7, cy + 0.62, 1.12], '#FFF7D6', 'glow', { role: 'shine', lc: 1, rot: [0, 0, 32] });
  // 表情
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, cy + 0.12, R - 0.06], gap: 0.42, r: 0.2, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.17, ws: 1.35, hs: 0.62, ds: 0.42 }, [0, cy - 0.42, R - 0.04], '#8A3A18', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.2, ws: 1, hs: 0.72, ds: 0.36 }, [s * 0.78, cy - 0.1, R - 0.22], '#F2705A', 'matte', { role: 'cheek', lc: 1 });
  starOrbs(ctx, [[-1.7, 3.2, 0.2, 0.09], [1.72, 3.5, -0.1, 0.08, '#9FD0FF'], [1.5, 1.5, 0.55, 0.07]]);
}

function satellite(ctx, intent, P) {
  const primary = P.colors[0] || '#E9B53C';
  const accent = P.colors[1] || '#2F5BE0';
  spaceBase(ctx, 1.7);
  const cy = 2.42;
  // 太阳能板
  for (const s of [-1, 1]) {
    box(ctx, 'panel_L', '太阳能板', { w: 2.0, h: 0.1, d: 1.25, r: 0.05 }, [s * 1.72, cy, 0], accent, 'gloss', { role: 'panel' });
    for (const dx of [-0.62, 0, 0.62]) {
      box(ctx, 'panel_L', '太阳能板栅格', { w: 0.045, h: 0.12, d: 1.27, r: 0.02 }, [s * 1.72 + dx, cy, 0], '#BFD4FF', 'gloss', { role: 'panel', lc: 1 });
    }
    box(ctx, 'panel_L', '太阳能板栅格', { w: 2.0, h: 0.12, d: 0.045, r: 0.02 }, [s * 1.72, cy, 0], '#BFD4FF', 'gloss', { role: 'panel', lc: 1 });
    cyl(ctx, 'panel_L', '连接杆', { rt: 0.07, rb: 0.07, h: 0.5, seg: 14 }, [s * 0.78, cy, 0], '#D5DAE3', 'metal', { role: 'rod', rot: [0, 0, 90], lc: 1 });
  }
  // 星体
  box(ctx, 'body', '卫星主体', { w: 1.12, h: 1.28, d: 1.12, r: 0.16 }, [0, cy, 0], primary, 'gloss', { role: 'body' });
  box(ctx, 'body', '隔热层', { w: 1.18, h: 0.16, d: 1.18, r: 0.06 }, [0, cy + 0.36, 0], '#F6D46A', 'metal', { role: 'body', lc: 1 });
  // 顶部天线
  cyl(ctx, 'dish', '天线杆', { rt: 0.04, rb: 0.06, h: 0.44, seg: 12 }, [0, cy + 0.9, 0], '#D5DAE3', 'metal', { role: 'dish', lc: 1 });
  cone(ctx, 'dish', '接收天线', { r: 0.52, h: 0.28, seg: 28 }, [0, cy + 1.2, 0], '#E6EAF1', 'metal', { role: 'dish', lc: 1, rot: [180, 0, 0] });
  cyl(ctx, 'dish', '馈源', { rt: 0.03, rb: 0.03, h: 0.34, seg: 8 }, [0, cy + 1.36, 0], '#D5DAE3', 'metal', { role: 'dish', lc: 1 });
  sph(ctx, 'dish', '信号灯', { r: 0.09 }, [0, cy + 1.56, 0], '#E5482E', 'glow', { role: 'dish', lc: 1 });
  // 侧面小天线
  cyl(ctx, 'antenna', '侧天线', { rt: 0.03, rb: 0.035, h: 0.55, seg: 8 }, [0.62, cy + 0.15, 0.2], '#D5DAE3', 'metal', { role: 'antenna', rot: [0, 0, -38], lc: 1 });
  sph(ctx, 'antenna', '侧天线球', { r: 0.08 }, [0.8, cy + 0.38, 0.2], '#4F8FE8', 'glow', { role: 'antenna', lc: 1 });
  // 底部推进器
  cone(ctx, 'thruster', '推进器', { r: 0.32, h: 0.42, seg: 24 }, [0, cy - 0.86, 0], '#5B6270', 'metal', { role: 'thruster', lc: 1, rot: [180, 0, 0] });
  // 表情
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, cy + 0.1, 0.56], gap: 0.24, r: 0.14, variant: 'round', color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.09, ws: 1.35, hs: 0.55, ds: 0.42 }, [0, cy - 0.16, 0.57], '#5A3A10', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.11, ws: 1, hs: 0.72, ds: 0.36 }, [s * 0.42, cy - 0.02, 0.52], '#F2705A', 'matte', { role: 'cheek', lc: 1 });
  starOrbs(ctx, [[-1.5, 3.9, 0.2, 0.085], [1.45, 4.1, -0.1, 0.075, '#9FD0FF'], [-1.3, 1.3, 0.6, 0.06], [1.35, 1.2, 0.6, 0.065, '#9FD0FF']]);
}

export function buildSpace(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, { primary: '#3B7DE6', accent: '#F6C231' });
  if (v === 'moon') return moon(ctx, intent, P);
  if (v === 'sun') return sun(ctx, intent, P);
  if (v === 'satellite') return satellite(ctx, intent, P);
  return planet(ctx, intent, P);
}

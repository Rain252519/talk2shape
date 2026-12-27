// 自然：大树 / 花朵 / 蘑菇 / 仙人掌
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK, clamp, newCtx } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';
const GRASS = '#8FD08A';

function cuteFace(ctx, p, gap, r, variant = 'sparkle', smileY, cheekGap, mouthColor = '#3A2530') {
  putVariant(ctx, 'eyes', variant, { p, gap, r, variant, color: EYE, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: r * 0.62, ws: 1.35, hs: 0.52, ds: 0.42 }, [p[0], smileY, p[2] + r * 0.22], mouthColor, 'matte', { role: 'mouth', lc: 1 });
  const cg = cheekGap ?? gap * 1.75;
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: r * 0.82, ws: 1, hs: 0.72, ds: 0.4 }, [p[0] + s * cg, p[1] - r * 0.62, p[2] - r * 0.04], PINK, 'matte', { role: 'cheek', lc: 1 });
}

function grassPatch(ctx, r = 1.55) {
  cyl(ctx, 'ground', '草地', { rt: r, rb: r * 1.06, h: 0.14, seg: 40 }, [0, 0.07, 0], GRASS, 'matte', { role: 'ground', lc: 1 });
  const tufts = [[-1.05, 0.55, 0.22], [1.1, 0.42, 0.2], [0.85, -0.82, 0.22], [-0.8, -0.82, 0.2], [0.2, 1.08, 0.18]];
  tufts.forEach(([x, z, s]) => {
    for (const k of [-1, 0, 1]) {
      cone(ctx, 'grass', '小草', { r: 0.1 * s * 2, h: 0.38 * s * 2, seg: 6 }, [x + k * 0.12, 0.14 + 0.16 * s, z], '#5BAE68', 'matte', { role: 'grass', rot: [0, 0, k * -16], lc: 1 });
    }
  });
}

function tinyFlower(ctx, x, z, color, s = 1) {
  cyl(ctx, 'ground', '花茎', { rt: 0.03 * s, rb: 0.04 * s, h: 0.34 * s, seg: 6 }, [x, 0.14 + 0.17 * s, z], '#4E9A5B', 'matte', { role: 'stem' });
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180;
    sph(ctx, 'ground', '小花', { r: 0.085 * s, ws: 1, hs: 0.55, ds: 1, }, [x + Math.cos(a) * 0.1 * s, 0.14 + 0.36 * s, z + Math.sin(a) * 0.1 * s], color, 'gloss', { role: 'petal' });
  }
  sph(ctx, 'ground', '花心', { r: 0.07 * s, hs: 0.8 }, [x, 0.14 + 0.385 * s, z], '#F6C231', 'gloss', { role: 'petal', lc: 1 });
}

function tree(ctx, intent, P) {
  const text = intent.text || '';
  const pine = /圣诞树|松树|柏树/.test(text);
  const blossom = /樱花|开满花/.test(text);
  const leafC = P.colors[0] || (blossom ? '#F5A9C8' : '#4FA36A');
  const leaf2 = shade(leafC, 0.14);
  const leaf3 = shade(leafC, -0.1);
  grassPatch(ctx, 1.65);
  if (pine) {
    // 松树 / 圣诞树
    cyl(ctx, 'trunk', '树干', { rt: 0.3, rb: 0.44, h: 1.5, seg: 20 }, [0, 0.85, 0], '#8A5A3A', 'matte', { role: 'trunk' });
    const tiers = [[1.65, 1.75, 2.35, leaf3], [1.32, 1.55, 3.25, leafC], [0.98, 1.38, 4.05, leaf2], [0.62, 1.1, 4.72, leaf2]];
    tiers.forEach(([r, h, y, c]) => cone(ctx, 'leaf', '树冠', { r, h, seg: 28 }, [0, y, 0], c, 'matte', { role: 'leaf' }));
    // 彩球 / 星星
    if (has(intent, 'stars') || /圣诞/.test(text)) {
      const cols = RAINBOW;
      [[-1.1, 2.45, 0.5], [0.95, 2.6, 0.62], [-0.7, 3.15, 0.82], [0.72, 3.32, 0.62], [-0.42, 3.95, 0.72], [0.5, 4.08, 0.55], [0.05, 2.25, 1.12], [-0.5, 2.85, 0.95]].forEach(([x, y, z], i) => {
        sph(ctx, 'ornaments', '小彩球', { r: 0.13 }, [x, y, z], cols[i % cols.length], 'gloss', { role: 'ornament', lc: 1 });
      });
      // 顶部星星（用小球拼的闪亮星）
      sph(ctx, 'star', '星星', { r: 0.26, ws: 1, hs: 1, ds: 0.45 }, [0, 5.52, 0], '#F6C231', 'glow', { role: 'star', lc: 1 });
      for (let i = 0; i < 4; i++) {
        const a = i * 45 * Math.PI / 180;
        box(ctx, 'star', '星星', { w: 0.1, h: 0.62, d: 0.1, r: 0.04 }, [0, 5.52, 0], '#FFD75E', 'glow', { role: 'star', rot: [0, 0, 90 + i * 45], lc: 1 });
      }
    } else {
      sph(ctx, 'star', '树顶', { r: 0.2 }, [0, 5.36, 0], '#F6C231', 'gloss', { role: 'star', lc: 1 });
    }
    return;
  }
  // 阔叶树
  cyl(ctx, 'trunk', '树干', { rt: 0.34, rb: 0.52, h: 2.15, seg: 22 }, [0, 1.15, 0], '#9A6A3F', 'matte', { role: 'trunk' });
  // 树干纹理
  for (const y of [0.7, 1.3, 1.8]) {
    tor(ctx, 'trunk', '树皮纹', { R: 0.42 - (y - 0.7) * 0.06, r: 0.035, arc: 2.6, seg: 24, rs: 8 }, [0, y, 0.02], '#845632', 'matte', { role: 'trunk', rot: [90, 0, 20], lc: 1 });
  }
  // 主冠
  const blobs = [[0, 3.45, 0, 1.45, leafC], [-1.12, 3.05, 0.15, 1.02, leaf2], [1.1, 3.1, -0.05, 1.0, leaf2], [0.1, 4.3, 0.1, 1.02, leaf2], [-0.35, 3.05, 0.95, 0.86, leaf3], [0.42, 3.2, -0.92, 0.9, leaf3], [-0.82, 3.72, -0.72, 0.82, leafC], [0.86, 3.68, 0.6, 0.8, leafC]];
  blobs.forEach(([x, y, z, r, c]) => sph(ctx, 'leaf', '树冠', { r, ws: 1.04, hs: 0.92, ds: 1.02 }, [x, y, z], c, 'matte', { role: 'leaf' }));
  // 树冠上的小果子 / 花朵
  if (has(intent, 'fruit') || /果树|苹果|橘子|橙子/.test(text)) {
    const fc = /橘子|橙/.test(text) ? '#F58A27' : '#E5482E';
    [[-0.95, 3.2, 0.92], [0.6, 3.62, 0.98], [0.35, 2.95, 1.25], [-0.55, 4.05, 0.74], [1.15, 3.35, 0.6], [-1.2, 3.75, 0.3]].forEach(([x, y, z]) => {
      sph(ctx, 'fruit', '小果子', { r: 0.17, hs: 0.95 }, [x, y, z], fc, 'gloss', { role: 'fruit' });
    });
  }
  if (blossom || has(intent, 'blossom')) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.2, rr = 0.55 + (i % 3) * 0.24;
      sph(ctx, 'petals', '小花瓣', { r: 0.1, ws: 1, hs: 0.5, ds: 1 }, [Math.cos(a) * rr, 3.15 + ((i * 0.37) % 1.3), 1.12 + Math.sin(a) * rr * 0.4], '#FBD3E2', 'matte', { role: 'petal', lc: 1 });
    }
    [[-1.1, 0.28, -0.5], [1.05, 0.3, -0.75], [0.55, 0.32, 1.05]].forEach(([x, y, z]) => sph(ctx, 'petals', '落花', { r: 0.11, ws: 1, hs: 0.35, ds: 1 }, [x, y, z], '#FBD3E2', 'matte', { role: 'petal', lc: 1 }));
  }
  cuteFace(ctx, [0, 3.55, 1.32], 0.34, 0.175, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 3.36, 0.64);
  tinyFlower(ctx, -1.25, 0.95, '#FFF9EC');
  tinyFlower(ctx, 1.2, 0.9, '#F6C231');
  tinyFlower(ctx, 0.98, 1.18, '#F26D8D', 0.9);
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, 4.95, 0.05], P.colors[1] || '#E5482E', 'gloss', { role: 'hat' });
}

function flower(ctx, intent, P) {
  const text = intent.text || '';
  const sunflower = /向日葵/.test(text);
  const primary = P.colors[0] || (sunflower ? '#F6C231' : '#F48FB4');
  const accent = P.colors[1] || '#F6C231';
  // 草地
  cyl(ctx, 'ground', '草地', { rt: 1.25, rb: 1.32, h: 0.13, seg: 36 }, [0, 0.065, 0], GRASS, 'matte', { role: 'ground', lc: 1 });
  for (const [x, z] of [[-0.95, 0.55], [0.9, 0.5], [0.55, -0.85]]) {
    cone(ctx, 'grass', '小草', { r: 0.11, h: 0.36, seg: 6 }, [x, 0.3, z], '#5BAE68', 'matte', { role: 'grass', rot: [0, 0, 10], lc: 1 });
  }
  // 茎
  cap(ctx, 'stem', '花茎', { r: 0.1, len: 2.7 }, [0, 1.42, 0], '#4FA36A', 'matte', { role: 'stem' });
  // 叶子
  for (const s of [-1, 1]) {
    sph(ctx, 'leaves', '叶子', { r: 0.3, ws: 1.7, hs: 0.32, ds: 0.72 }, [s * 0.48, 1.32 + (s > 0 ? 0.3 : 0), 0.02], '#5FB871', 'matte', { role: 'leaf', rot: [0, 0, s * 28] });
  }
  const cy = 3.02, cz = 0.06;
  if (sunflower) {
    // 向日葵花盘
    for (let i = 0; i < 14; i++) {
      const a = i * (360 / 14) * Math.PI / 180;
      sph(ctx, 'petals', '花瓣', { r: 0.34, ws: 0.6, hs: 1.05, ds: 0.32 }, [Math.cos(a) * 0.78, cy + Math.sin(a) * 0.78, cz], i % 2 ? '#F6C231' : '#FFD24A', 'gloss', { role: 'petal', rot: [0, 0, i * (360 / 14) - 90] });
    }
    sph(ctx, 'center', '花盘', { r: 0.56, ws: 1, hs: 1, ds: 0.5 }, [0, cy, cz + 0.14], '#7A4B2A', 'matte', { role: 'center' });
    sph(ctx, 'center', '花盘芯', { r: 0.38, ws: 1, hs: 1, ds: 0.38 }, [0, cy, cz + 0.32], '#8F5A33', 'matte', { role: 'center', lc: 1 });
    cuteFace(ctx, [0, cy + 0.04, cz + 0.42], 0.18, 0.1, 'sparkle', cy - 0.16, 0.36, '#F6E6C8');
  } else {
    const n = clamp(intent.counts.petal || 8, 6, 10);
    for (let i = 0; i < n; i++) {
      const deg = i * (360 / n);
      const a = deg * Math.PI / 180;
      sph(ctx, 'petals', '花瓣', { r: 0.36, ws: 0.64, hs: 1.05, ds: 0.34 }, [Math.cos(a) * 0.66, cy + Math.sin(a) * 0.66, cz], i % 2 ? primary : shade(primary, 0.1), 'gloss', { role: 'petal', rot: [0, 0, deg - 90] });
    }
    sph(ctx, 'center', '花心', { r: 0.46, ws: 1, hs: 1, ds: 0.55 }, [0, cy, cz + 0.2], accent === primary ? '#F6C231' : accent, 'matte', { role: 'center' });
    cuteFace(ctx, [0, cy + 0.03, cz + 0.42], 0.17, 0.1, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', cy - 0.14, 0.34);
  }
  // 旁边的小花
  tinyFlower(ctx, -0.8, 0.42, '#FFF9EC', 1.6);
  tinyFlower(ctx, 0.82, 0.36, '#F6C231', 1.45);
  tinyFlower(ctx, 0.58, -0.7, '#F48FB4', 1.2);
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 0.8, h: 0.42, d: 0.1, r: 0.1 }, [s * 1.45, 2.2, -0.1], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, 0, s * 26], lc: 1 });
  }
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 5).forEach((c, i) => sph(ctx, 'deco', '彩虹叶', { r: 0.13, ws: 1, hs: 0.8, ds: 0.4 }, [-0.22 + i * 0.11, 1.9 + i * 0.02, 0.1], c, 'gloss', { role: 'deco', lc: 1 }));
  }
}

function mushroom(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const accent = P.colors[1] || '#FFF7E8';
  cyl(ctx, 'ground', '草地', { rt: 1.55, rb: 1.62, h: 0.13, seg: 38 }, [0, 0.065, 0], GRASS, 'matte', { role: 'ground', lc: 1 });
  // 草
  for (const [x, z, s] of [[-1.05, 0.62, 1.2], [1.12, 0.4, 1.1], [0.9, -0.85, 1.3], [-0.8, -0.8, 1.0], [0.1, 1.05, 0.9]]) {
    for (const k of [-1, 0, 1]) cone(ctx, 'grass', '小草', { r: 0.09, h: 0.4 * s, seg: 6 }, [x + k * 0.1, 0.28 * s + 0.08, z], '#5BAE68', 'matte', { role: 'grass', rot: [0, 0, k * -16], lc: 1 });
  }
  // 菌柄
  cap(ctx, 'stem', '菌柄', { r: 0.46, len: 1.35 }, [0, 0.82, 0], '#FFF3E0', 'matte', { role: 'stem' });
  // 菌褶
  cyl(ctx, 'gills', '菌褶', { rt: 1.02, rb: 0.88, h: 0.16, seg: 36 }, [0, 1.5, 0], '#F4DFC2', 'matte', { role: 'gills', lc: 1 });
  // 菌盖
  hemi(ctx, 'cap', '菌盖', { r: 1.22, ws: 1, hs: 0.86, ds: 1 }, [0, 1.54, 0], primary, 'gloss', { role: 'cap' });
  // 白色斑点
  [[-0.62, 2.1, 0.62, 0.26], [0.5, 2.24, 0.55, 0.22], [0.0, 2.54, 0.24, 0.2], [0.82, 1.86, -0.18, 0.18], [-0.86, 1.84, -0.12, 0.18], [0.24, 1.9, -0.86, 0.18], [-0.28, 2.0, 0.95, 0.17], [0.86, 1.9, 0.42, 0.15], [-0.9, 1.88, 0.4, 0.14]].forEach(([x, y, z, r]) => {
    sph(ctx, 'spots', '斑点', { r, ws: 1.1, hs: 0.38, ds: 1.0 }, [x, y, z], '#FFF9EE', 'matte', { role: 'spot', lc: 1 });
  });
  cuteFace(ctx, [0, 1.02, 0.44], 0.2, 0.125, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 0.83, 0.38);
  // 小蘑菇伴
  const small = (x, z, s, c) => {
    cap(ctx, 'mini', '小蘑菇', { r: 0.24 * s, len: 0.55 * s }, [x, 0.14 + 0.28 * s, z], '#FFF3E0', 'matte', { role: 'mini' });
    hemi(ctx, 'mini', '小蘑菇', { r: 0.44 * s, hs: 0.8 }, [x, 0.14 + 0.5 * s, z], c, 'gloss', { role: 'mini' });
  };
  small(-1.0, 0.75, 0.75, '#F6C231');
  small(1.05, 0.72, 0.62, '#F48FB4');
  if (has(intent, 'stars')) {
    [[-1.1, 2.3, 0.2, 0.07], [1.15, 2.15, 0.15, 0.06], [0.75, 2.8, -0.1, 0.055]].forEach(([x, y, z, r]) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], '#F6C231', 'glow', { role: 'star', lc: 1 }));
  }
}

function cactus(ctx, intent, P) {
  const primary = P.colors[0] || '#4FA36A';
  const accent = P.colors[1] || '#F48FB4';
  const potC = '#D9855B';
  // 花盆
  cyl(ctx, 'pot', '花盆', { rt: 0.92, rb: 0.7, h: 0.98, seg: 36 }, [0, 0.49, 0], potC, 'matte', { role: 'pot' });
  tor(ctx, 'pot', '盆沿', { R: 0.92, r: 0.1, seg: 36, rs: 12 }, [0, 0.99, 0], '#C9734A', 'matte', { role: 'pot', rot: [90, 0, 0] });
  cyl(ctx, 'pot', '盆土', { rt: 0.82, rb: 0.82, h: 0.08, seg: 32 }, [0, 1.0, 0], '#7A5A40', 'matte', { role: 'soil' });
  // 主干
  cap(ctx, 'body', '主干', { r: 0.5, len: 2.75 }, [0, 2.28, 0], primary, 'matte', { role: 'body' });
  // 棱线
  for (const x of [-0.3, 0, 0.3]) {
    cap(ctx, 'ribs', '棱', { r: 0.055, len: 2.2 }, [x, 2.28, Math.sqrt(Math.max(0.01, 0.25 - x * x)) * 0.94], shade(primary, 0.16), 'matte', { role: 'rib', lc: 1 });
  }
  // 左臂
  cap(ctx, 'arm_L', '左臂', { r: 0.22, len: 0.9 }, [-0.55, 1.95, 0], primary, 'matte', { role: 'arm', rot: [0, 0, 90] });
  cap(ctx, 'arm_L', '左臂', { r: 0.22, len: 1.25 }, [-0.98, 2.5, 0], primary, 'matte', { role: 'arm' });
  // 右臂
  cap(ctx, 'arm_R', '右臂', { r: 0.22, len: 0.85 }, [0.55, 2.42, 0], primary, 'matte', { role: 'arm', rot: [0, 0, 90] });
  cap(ctx, 'arm_R', '右臂', { r: 0.22, len: 1.1 }, [0.96, 2.88, 0], primary, 'matte', { role: 'arm' });
  // 刺（小点）
  for (let i = 0; i < 8; i++) {
    const y = 1.6 + (i % 4) * 0.45, x = (i < 4 ? 0.3 : -0.3) * ((i % 2) ? 1 : -1);
    sph(ctx, 'spines', '小刺', { r: 0.035, ws: 0.6, hs: 1.4, ds: 0.6 }, [x, y, 0.47 + (i % 2) * 0.02], '#FFF7D6', 'matte', { role: 'spine', lc: 1, rot: [0, 0, (i % 2 ? -1 : 1) * 40] });
  }
  // 头顶小花
  const ty = 3.66;
  for (let i = 0; i < 6; i++) {
    const a = i * 60 * Math.PI / 180;
    sph(ctx, 'flower', '小花', { r: 0.17, ws: 0.85, hs: 0.5, ds: 0.95 }, [Math.cos(a) * 0.24, ty + 0.04, Math.sin(a) * 0.24], i % 2 ? accent : shade(accent, 0.15), 'gloss', { role: 'petal' });
  }
  sph(ctx, 'flower', '花心', { r: 0.13, hs: 0.9 }, [0, ty + 0.06, 0], '#F6C231', 'gloss', { role: 'petal', lc: 1 });
  cuteFace(ctx, [0, 2.34, 0.46], 0.2, 0.125, mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', 2.15, 0.38);
  // 地面
  cyl(ctx, 'ground', '桌垫', { rt: 1.15, rb: 1.2, h: 0.08, seg: 36 }, [0, 0.04, 0], '#F3E7D2', 'matte', { role: 'ground', lc: 1 });
  if (has(intent, 'stars')) {
    [[-0.9, 2.9, 0.3, 0.075], [1.05, 3.6, 0.2, 0.065], [0.8, 1.55, 0.5, 0.06]].forEach(([x, y, z, r]) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], '#F6C231', 'glow', { role: 'star', lc: 1 }));
  }
}

// ---------- 蔬菜水果一家：辣椒 / 茄子 / 胡萝卜 / 玉米 / 南瓜 / 番茄 ----------
function vegBase(ctx) {
  cyl(ctx, 'ground', '草地', { rt: 1.28, rb: 1.34, h: 0.13, seg: 36 }, [0, 0.065, 0], GRASS, 'matte', { role: 'ground', lc: 1 });
  for (const [x, z, rz] of [[-1.0, 0.56, -14], [1.0, 0.5, 12], [0.84, -0.78, 10], [-0.8, -0.82, -8]]) {
    cone(ctx, 'grass', '小草', { r: 0.09, h: 0.4, seg: 6 }, [x, 0.28, z], '#5BAE68', 'matte', { role: 'grass', rot: [0, 0, rz], lc: 1 });
  }
}

function vegStars(ctx, pts) {
  pts.forEach(([x, y, z, r]) => sph(ctx, 'stars', '小星星', { r }, [x, y, z], '#F6C231', 'glow', { role: 'star', lc: 1 }));
}

function vegFaceVariant(intent) {
  return mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round';
}

function pepper(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const green = '#4E9A5B';
  vegBase(ctx);
  // 胖胖的椒身：上圆下收，带一个小尖
  sph(ctx, 'body', '椒身', { r: 0.86, ws: 1, hs: 1.08, ds: 1 }, [0, 1.56, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'body', '椒肚', { r: 0.6, ws: 1, hs: 1.05, ds: 1 }, [0.08, 0.82, 0.02], primary, 'gloss', { role: 'body' });
  cone(ctx, 'body', '椒尖', { r: 0.27, h: 0.8, seg: 20 }, [0.66, 0.52, 0.2], primary, 'gloss', { role: 'body', rot: [0, 0, -118] });
  sph(ctx, 'shine', '高光', { r: 0.16, ws: 0.5, hs: 1.4, ds: 0.3 }, [-0.42, 2.02, 0.58], '#FFFFFF', 'gloss', { role: 'shine', lc: 1, rot: [0, 0, 22] });
  // 绿蒂 + 五片萼
  cyl(ctx, 'stem', '椒蒂', { rt: 0.17, rb: 0.26, h: 0.34, seg: 20 }, [0, 2.44, 0], green, 'matte', { role: 'stem' });
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180;
    sph(ctx, 'calyx', '萼片', { r: 0.22, ws: 1.15, hs: 0.32, ds: 0.62 }, [Math.cos(a) * 0.28, 2.36, Math.sin(a) * 0.28], shade(green, 0.08), 'matte', { role: 'calyx', lc: 1, rot: [0, -i * 72, 0] });
  }
  cap(ctx, 'stem', '弯弯的蒂', { r: 0.14, len: 0.66 }, [0.1, 2.78, 0], green, 'matte', { role: 'stem', rot: [0, 0, -18] });
  // 小手臂（想拿东西的姿势）
  for (const s of [-1, 1]) {
    cap(ctx, s < 0 ? 'arm_L' : 'arm_R', s < 0 ? '左手臂' : '右手臂', { r: 0.15, len: 0.78 }, [s * 0.9, 1.46, 0.02], primary, 'gloss', { role: 'arm', rot: [0, 0, s * -78] });
    sph(ctx, s < 0 ? 'arm_L' : 'arm_R', '小手', { r: 0.19, ws: 1, hs: 0.95, ds: 1 }, [s * 1.22, 1.58, 0.04], primary, 'gloss', { role: 'arm' });
  }
  cuteFace(ctx, [0, 1.72, 0.82], 0.3, 0.135, vegFaceVariant(intent), 1.34, 0.47);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.15, 2.8, 0.2, 0.075], [1.2, 2.5, 0.15, 0.06], [0.75, 3.32, -0.1, 0.055]]);
}

function eggplant(ctx, intent, P) {
  const primary = P.colors[0] || '#7C4FA6';
  const green = '#5E9E52';
  vegBase(ctx);
  sph(ctx, 'body', '茄身', { r: 0.74, ws: 0.95, hs: 1.5, ds: 0.95 }, [0, 1.72, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'body', '茄肚', { r: 0.84, ws: 1, hs: 1.04, ds: 1 }, [0.02, 1.03, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'shine', '高光', { r: 0.15, ws: 0.5, hs: 1.6, ds: 0.3 }, [-0.4, 2.2, 0.6], '#FFFFFF', 'gloss', { role: 'shine', lc: 1, rot: [0, 0, 14] });
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180;
    sph(ctx, 'calyx', '萼片', { r: 0.3, ws: 1.2, hs: 0.34, ds: 0.62 }, [Math.cos(a) * 0.3, 3.0, Math.sin(a) * 0.3], i % 2 ? green : shade(green, 0.1), 'matte', { role: 'calyx', lc: 1, rot: [0, -i * 72, 0] });
  }
  cap(ctx, 'stem', '茄蒂', { r: 0.17, len: 0.62 }, [0.02, 3.34, 0], green, 'matte', { role: 'stem', rot: [0, 0, 8] });
  cuteFace(ctx, [0, 1.5, 0.78], 0.27, 0.125, vegFaceVariant(intent), 1.12, 0.43);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.1, 2.9, 0.2, 0.075], [1.1, 2.6, 0.15, 0.06], [0.68, 3.4, -0.1, 0.055]]);
}

function carrot(ctx, intent, P) {
  const primary = P.colors[0] || '#F58A27';
  const green = '#4E9A5B';
  vegBase(ctx);
  cone(ctx, 'body', '胡萝卜身', { r: 0.62, h: 2.55, seg: 28 }, [0, 1.42, 0], primary, 'gloss', { role: 'body', rot: [0, 0, 180] });
  sph(ctx, 'body', '胡萝卜肩', { r: 0.62, ws: 1, hs: 0.52, ds: 1 }, [0, 2.66, 0], primary, 'gloss', { role: 'body' });
  for (let i = 0; i < 5; i++) {
    const az = (i - 2) * 0.52;
    sph(ctx, 'leaves', '叶子', { r: 0.22, ws: 0.62, hs: 1.85, ds: 0.42 }, [Math.sin(az) * 0.36, 3.28 + (i % 2) * 0.1, -0.1 + Math.cos(az) * 0.08], i % 2 ? '#5BAE68' : green, 'matte', { role: 'leaf', lc: i === 4 ? 0 : 1, rot: [az * 0.4, 0, -Math.sin(az) * 42] });
  }
  cuteFace(ctx, [0, 2.02, 0.4], 0.19, 0.1, vegFaceVariant(intent), 1.86, 0.31);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.0, 2.9, 0.2, 0.07], [1.05, 2.6, 0.15, 0.06], [0.6, 3.5, -0.1, 0.055]]);
}

function corn(ctx, intent, P) {
  const primary = P.colors[0] || '#F6C231';
  const husk = '#5BAE68';
  vegBase(ctx);
  cap(ctx, 'cob', '玉米棒', { r: 0.5, len: 2.3 }, [0, 1.85, 0], primary, 'gloss', { role: 'body' });
  for (let i = 0; i < 7; i++) {
    tor(ctx, 'kernels', '玉米粒', { R: 0.505, r: 0.05, seg: 22, rs: 8 }, [0, 1.05 + i * 0.27, 0], shade(primary, i % 2 ? 0.12 : -0.06), 'matte', { role: 'kernel', lc: 1, rot: [90, 0, 0] });
  }
  for (const s of [-1, 1]) cap(ctx, 'silk', '玉米须', { r: 0.075, len: 0.72 }, [s * 0.14, 3.12, 0], '#D9B45A', 'matte', { role: 'silk', lc: 1, rot: [0, 0, s * -22] });
  for (const s of [-1, 1]) sph(ctx, 'husk', '苞叶', { r: 0.42, ws: 0.52, hs: 1.7, ds: 0.34 }, [s * 0.5, 1.02, 0.08], s > 0 ? shade(husk, 0.08) : husk, 'matte', { role: 'leaf', lc: s < 0 ? 1 : 0, rot: [0, 0, s * -24] });
  sph(ctx, 'husk', '苞叶', { r: 0.36, ws: 0.58, hs: 1.4, ds: 0.3 }, [0.08, 0.9, 0.36], shade(husk, 0.12), 'matte', { role: 'leaf', rot: [10, 0, 8], lc: 1 });
  cuteFace(ctx, [0, 2.02, 0.56], 0.22, 0.12, vegFaceVariant(intent), 1.72, 0.36);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.1, 2.9, 0.2, 0.075], [1.12, 2.6, 0.15, 0.06], [0.68, 3.5, -0.1, 0.055]]);
}

function pumpkin(ctx, intent, P) {
  const primary = P.colors[0] || '#F58A27';
  const green = '#6F8E3F';
  vegBase(ctx);
  sph(ctx, 'body', '南瓜身', { r: 1.02, ws: 1.18, hs: 0.88, ds: 1.12 }, [0, 1.02, 0], primary, 'gloss', { role: 'body' });
  for (let i = 0; i < 8; i++) {
    const a = i * 45 * Math.PI / 180;
    sph(ctx, 'ribs', '瓜瓣', { r: 0.33, ws: 1, hs: 2.62, ds: 1 }, [Math.cos(a) * 0.86, 1.02, Math.sin(a) * 0.82], i % 2 ? shade(primary, 0.07) : primary, 'gloss', { role: 'rib', lc: i % 2 ? 1 : 0 });
  }
  cap(ctx, 'stem', '瓜蒂', { r: 0.17, len: 0.72 }, [0.05, 2.02, 0], green, 'matte', { role: 'stem', rot: [0, 0, -14] });
  tor(ctx, 'vine', '卷须', { R: 0.3, r: 0.055, arc: 4.2, seg: 24, rs: 10 }, [0.62, 2.02, 0], green, 'matte', { role: 'vine', lc: 1, rot: [0, 0, 20] });
  sph(ctx, 'leaves', '瓜叶', { r: 0.4, ws: 1.5, hs: 0.32, ds: 0.86 }, [-0.72, 1.84, 0.06], shade(GRASS, -0.12), 'matte', { role: 'leaf', lc: 1, rot: [0, 0, 18] });
  cuteFace(ctx, [0, 1.04, 1.1], 0.34, 0.145, vegFaceVariant(intent), 0.66, 0.56);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.35, 2.4, 0.2, 0.075], [1.4, 2.2, 0.15, 0.06], [0.8, 2.9, -0.1, 0.055]]);
}

function tomato(ctx, intent, P) {
  const primary = P.colors[0] || '#E5482E';
  const green = '#5E9E52';
  vegBase(ctx);
  sph(ctx, 'body', '番茄身', { r: 1.0, ws: 1.14, hs: 0.9, ds: 1.08 }, [0, 1.0, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'shine', '高光', { r: 0.2, ws: 0.45, hs: 1.3, ds: 0.3 }, [-0.48, 1.48, 0.72], '#FFFFFF', 'gloss', { role: 'shine', lc: 1, rot: [0, 0, 24] });
  for (let i = 0; i < 5; i++) {
    const a = i * 72 * Math.PI / 180;
    sph(ctx, 'calyx', '萼片', { r: 0.3, ws: 1.25, hs: 0.26, ds: 0.55 }, [Math.cos(a) * 0.34, 1.88, Math.sin(a) * 0.3], i % 2 ? green : shade(green, 0.1), 'matte', { role: 'calyx', lc: 1, rot: [0, -i * 72 + 90, 0] });
  }
  cap(ctx, 'stem', '番茄蒂', { r: 0.14, len: 0.56 }, [0.02, 2.12, 0], green, 'matte', { role: 'stem', rot: [0, 0, 6] });
  cuteFace(ctx, [0, 1.02, 1.08], 0.34, 0.14, vegFaceVariant(intent), 0.66, 0.56);
  if (has(intent, 'stars')) vegStars(ctx, [[-1.3, 2.4, 0.2, 0.075], [1.3, 2.2, 0.15, 0.06], [0.78, 2.9, -0.1, 0.055]]);
}

const NATURE_DEFAULTS = {
  pepper: { primary: '#E5482E', accent: '#5BAE68' },
  eggplant: { primary: '#7C4FA6', accent: '#5E9E52' },
  carrot: { primary: '#F58A27', accent: '#4E9A5B' },
  corn: { primary: '#F6C231', accent: '#5BAE68' },
  pumpkin: { primary: '#F58A27', accent: '#6F8E3F' },
  tomato: { primary: '#E5482E', accent: '#5E9E52' },
};

export function buildNature(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, NATURE_DEFAULTS[v] || { primary: '#4FA36A', accent: '#F6C231' });
  if (v === 'flower') return flower(ctx, intent, P);
  if (v === 'mushroom') return mushroom(ctx, intent, P);
  if (v === 'cactus') return cactus(ctx, intent, P);
  if (v === 'pepper') return pepper(ctx, intent, P);
  if (v === 'eggplant') return eggplant(ctx, intent, P);
  if (v === 'carrot') return carrot(ctx, intent, P);
  if (v === 'corn') return corn(ctx, intent, P);
  if (v === 'pumpkin') return pumpkin(ctx, intent, P);
  if (v === 'tomato') return tomato(ctx, intent, P);
  return tree(ctx, intent, P);
}

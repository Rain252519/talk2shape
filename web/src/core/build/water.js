// 水上：帆船 / 轮船 / 潜水艇 / 游艇
import { box, cyl, sph, hemi, cone, cap, tor, wedge, makePalette, has, mod, shade, isLight, RAINBOW } from './helpers.js';
import { putVariant } from './variants.js';

const GLASS = '#9AD8F5';
const METAL = '#D5DAE3';
const DARK = '#2B2D3A';
const WATER = '#7CC6EE';

const DEFAULTS = {
  sailboat: { primary: '#E4572E', secondary: '#FFF7E8', accent: '#F6C231' },
  steamship: { primary: '#2F5BE0', secondary: '#FFF7E8', accent: '#E5482E' },
  submarine: { primary: '#F6C231', secondary: '#FFF7E8', accent: '#E5482E' },
  yacht: { primary: '#F7F1E6', secondary: '#2F5BE0', accent: '#E5482E' },
};

function waterBase(ctx, w, d, waves = true) {
  box(ctx, 'water', '水面', { w, h: 0.16, d, r: Math.min(w, d) * 0.3 }, [0, 0.08, 0], WATER, 'gloss', { role: 'water', lc: 1 });
  if (waves) {
    for (const s of [-1, 1]) {
      box(ctx, 'water', '浪花', { w: w * 0.24, h: 0.05, d: 0.12, r: 0.05 }, [s * w * 0.28, 0.17, d * 0.32], '#FFFFFF', 'matte', { role: 'water', lc: 1 });
      box(ctx, 'water', '浪花', { w: w * 0.16, h: 0.05, d: 0.1, r: 0.04 }, [-s * w * 0.12, 0.17, -d * 0.33], '#FFFFFF', 'matte', { role: 'water', lc: 1 });
    }
  }
}

function buildSailboat(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.sailboat);
  const primary = P.primary, accent = P.accent;
  waterBase(ctx, 4.8, 2.6);
  // 船体
  box(ctx, 'hull', '船体', { w: 3.6, h: 0.62, d: 1.55, r: 0.3 }, [-0.2, 0.56, 0], primary, 'gloss', { role: 'hull' });
  wedge(ctx, 'bow', '船头', { w: 1.5, h: 0.62, d: 1.15 }, [1.92, 0.56, 0], primary, 'gloss', { role: 'bow', rot: [0, 90, 0] });
  box(ctx, 'deck', '甲板', { w: 3.15, h: 0.1, d: 1.3, r: 0.05 }, [-0.3, 0.9, 0], '#F7EDD9', 'matte', { role: 'deck', lc: 1 });
  // 舷窗
  putVariant(ctx, 'window', 'round', { p: [-0.55, 0.6, 0.775], w: 0.34, h: 0.34, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'round', f: 0.05 }, 'window_L', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [-0.55, 0.6, -0.775], w: 0.34, h: 0.34, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'round', f: 0.05 }, 'window_R', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [0.45, 0.6, 0.775], w: 0.34, h: 0.34, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'round', f: 0.05 }, 'window_L2', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [0.45, 0.6, -0.775], w: 0.34, h: 0.34, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'round', f: 0.05 }, 'window_R2', '舷窗');
  // 桅杆
  cyl(ctx, 'mast', '桅杆', { rt: 0.07, rb: 0.1, h: 3.5, seg: 16 }, [-0.1, 2.7, 0], '#B98552', 'matte', { role: 'mast' });
  sph(ctx, 'mast', '桅杆顶', { r: 0.13 }, [-0.1, 4.48, 0], accent, 'gloss', { role: 'mast' });
  // 主帆 & 前帆
  box(ctx, 'sail', '主帆', { w: 1.65, h: 2.55, d: 0.08, r: 0.12 }, [-1.02, 2.65, 0], '#FFF9EC', 'matte', { role: 'sail', lc: 1 });
  box(ctx, 'sail', '主帆色带', { w: 0.42, h: 2.45, d: 0.1, r: 0.1 }, [-1.55, 2.65, 0], primary, 'matte', { role: 'sail' });
  box(ctx, 'sail', '前帆', { w: 1.15, h: 2.05, d: 0.08, r: 0.1 }, [0.62, 2.35, 0], '#FFF9EC', 'matte', { role: 'sail', rot: [0, 0, 18], lc: 1 });
  box(ctx, 'sail', '前帆色带', { w: 0.3, h: 1.95, d: 0.1, r: 0.08 }, [0.9, 2.32, 0], accent, 'matte', { role: 'sail', rot: [0, 0, 18] });
  // 小旗
  box(ctx, 'flag', '小旗', { w: 0.5, h: 0.3, d: 0.04, r: 0.03 }, [0.22, 4.32, 0], accent, 'matte', { role: 'flag' });
  // 救生圈
  tor(ctx, 'ring', '救生圈', { R: 0.24, r: 0.09 }, [-0.1, 1.04, 0.38], '#FFF9EC', 'matte', { role: 'ring', lc: 1 });
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => box(ctx, 'deco', '船体条纹', { w: 3.0, h: 0.1, d: 0.04, r: 0.02 }, [-0.2, 0.42 + i * 0.1, 0.79], c, 'gloss', { role: 'deco', lc: 1 }));
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.28, h: 0.46, seg: 18 }, [-0.1, 4.78, 0], P.accent, 'gloss', { role: 'hat' });
  }
}

function buildSteamship(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.steamship);
  const primary = P.primary, accent = P.accent;
  waterBase(ctx, 6.4, 2.9);
  // 船体
  box(ctx, 'hull', '船体', { w: 5.2, h: 0.85, d: 1.9, r: 0.34 }, [-0.25, 0.64, 0], primary, 'gloss', { role: 'hull' });
  wedge(ctx, 'bow', '船头', { w: 1.9, h: 0.85, d: 1.2 }, [2.65, 0.64, 0], primary, 'gloss', { role: 'bow', rot: [0, 90, 0] });
  // 红白水线
  box(ctx, 'deco', '水线', { w: 5.0, h: 0.16, d: 1.94, r: 0.05 }, [-0.25, 0.42, 0], accent, 'gloss', { role: 'deco', lc: 1 });
  box(ctx, 'deck', '甲板', { w: 5.0, h: 0.12, d: 1.82, r: 0.05 }, [-0.25, 1.1, 0], '#F7EDD9', 'matte', { role: 'deck', lc: 1 });
  // 舷窗
  [-1.6, -0.7, 0.2, 1.1].forEach((x, i) => {
    for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
      putVariant(ctx, 'window', 'round', { p: [x, 0.72, s * 0.952], w: 0.36, h: 0.36, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.055 }, `window_${side}${i + 1}`, '舷窗');
    }
  });
  // 客舱
  box(ctx, 'cabin', '客舱', { w: 2.7, h: 0.62, d: 1.52, r: 0.14 }, [-0.35, 1.45, 0], '#FFF7E8', 'gloss', { role: 'cabin' });
  box(ctx, 'cabin2', '驾驶室', { w: 1.7, h: 0.5, d: 1.15, r: 0.12 }, [-0.45, 2.0, 0], '#FFF7E8', 'gloss', { role: 'cabin2' });
  box(ctx, 'roof', '驾驶室顶', { w: 1.86, h: 0.1, d: 1.3, r: 0.05 }, [-0.45, 2.3, 0], primary, 'gloss', { role: 'roof' });
  // 驾驶室窗
  putVariant(ctx, 'window', 'rect', { p: [0.41, 2.02, 0], w: 0.85, h: 0.28, facing: 'x', frame: primary, tint: GLASS, variant: 'rect', f: 0.05 }, 'window_bridge', '驾驶室窗');
  // 大烟囱
  cyl(ctx, 'funnel', '大烟囱', { rt: 0.26, rb: 0.3, h: 1.05, seg: 22 }, [-0.35, 2.9, 0], accent, 'gloss', { role: 'funnel' });
  cyl(ctx, 'funnel', '烟囱箍', { rt: 0.31, rb: 0.31, h: 0.2, seg: 22 }, [-0.35, 3.28, 0], DARK, 'matte', { role: 'funnel', lc: 1 });
  if (has(intent, 'smoke') || has(intent, 'smile')) {
    sph(ctx, 'smoke', '蒸汽', { r: 0.22 }, [-0.15, 3.68, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
    sph(ctx, 'smoke', '蒸汽', { r: 0.3 }, [0.2, 3.96, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
    sph(ctx, 'smoke', '蒸汽', { r: 0.2 }, [0.62, 4.14, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
  }
  // 前桅杆 & 旗
  cyl(ctx, 'mast', '前桅杆', { rt: 0.05, rb: 0.07, h: 1.55, seg: 14 }, [1.55, 1.92, 0], '#B98552', 'matte', { role: 'mast' });
  box(ctx, 'flag', '小旗', { w: 0.46, h: 0.28, d: 0.04, r: 0.03 }, [1.82, 2.56, 0], accent, 'matte', { role: 'flag' });
  // 救生艇
  cap(ctx, 'lifeboat', '救生艇', { r: 0.14, len: 0.8 }, [-0.55, 1.92, 0.86], accent, 'gloss', { role: 'lifeboat', rot: [0, 0, 90] });
  cap(ctx, 'lifeboat', '救生艇', { r: 0.14, len: 0.8 }, [-0.55, 1.92, -0.86], accent, 'gloss', { role: 'lifeboat', rot: [0, 0, 90] });
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => {
      for (const s of [-1, 1]) box(ctx, 'deco', '船体条纹', { w: 2.2, h: 0.08, d: 0.03 }, [-0.35, 1.22 + i * 0.09, s * 0.77], c, 'gloss', { role: 'deco', lc: 1 });
    });
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.28, h: 0.46, seg: 18 }, [-0.35, 3.72, 0], P.accent === accent ? '#3B7DE6' : accent, 'gloss', { role: 'hat' });
  }
}

function buildSubmarine(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.submarine);
  const primary = P.primary, accent = P.accent;
  const cy = 1.32;
  waterBase(ctx, 6.2, 2.9);
  // 艇身
  cap(ctx, 'hull', '艇身', { r: 0.78, len: 4.9 }, [0, cy, 0], primary, 'gloss', { role: 'hull', rot: [0, 0, 90] });
  // 指挥塔
  box(ctx, 'tower', '指挥塔', { w: 1.25, h: 0.78, d: 0.82, r: 0.24 }, [0.15, 2.16, 0], primary, 'gloss', { role: 'tower' });
  box(ctx, 'tower', '指挥塔顶', { w: 1.38, h: 0.12, d: 0.94, r: 0.05 }, [0.15, 2.58, 0], shade(primary, -0.12), 'gloss', { role: 'tower' });
  // 潜望镜
  cyl(ctx, 'periscope', '潜望镜', { rt: 0.06, rb: 0.07, h: 0.72, seg: 14 }, [0.3, 2.98, 0], METAL, 'metal', { role: 'periscope', lc: 1 });
  box(ctx, 'periscope', '潜望镜', { w: 0.32, h: 0.14, d: 0.14, r: 0.05 }, [0.42, 3.36, 0], DARK, 'matte', { role: 'periscope', lc: 1 });
  // 观察窗
  putVariant(ctx, 'window', 'round', { p: [2.5, cy + 0.06, 0], w: 0.7, h: 0.7, facing: 'x', frame: METAL, tint: GLASS, variant: 'round', f: 0.08 }, 'window_front', '观察窗');
  putVariant(ctx, 'window', 'round', { p: [0.8, cy + 0.12, 0.765], w: 0.4, h: 0.4, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.06 }, 'window_L', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [0.8, cy + 0.12, -0.765], w: 0.4, h: 0.4, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.06 }, 'window_R', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [-0.25, cy + 0.12, 0.765], w: 0.4, h: 0.4, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.06 }, 'window_L2', '舷窗');
  putVariant(ctx, 'window', 'round', { p: [-0.25, cy + 0.12, -0.765], w: 0.4, h: 0.4, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.06 }, 'window_R2', '舷窗');
  // 围壳舵 & 尾舵
  for (const s of [-1, 1]) {
    box(ctx, 'fins', '水平舵', { w: 0.85, h: 0.1, d: 0.95, r: 0.05 }, [2.45, cy - 0.18, s * 0.72], shade(primary, -0.1), 'gloss', { role: 'fins' });
    box(ctx, 'fins', '尾舵', { w: 0.62, h: 0.95, d: 0.1, r: 0.05 }, [-2.45, cy, 0], accent, 'gloss', { role: 'fins' });
  }
  // 螺旋桨
  sph(ctx, 'propeller', '螺旋桨', { r: 0.22, ws: 0.6 }, [-2.72, cy, 0], METAL, 'metal', { role: 'propeller', lc: 1 });
  for (let i = 0; i < 4; i++) {
    box(ctx, 'propeller', '螺旋桨', { w: 0.07, h: 0.95, d: 0.32, r: 0.05 }, [-2.78, cy, 0], accent, 'gloss', { role: 'propeller', rot: [i * 60, 0, 0] });
  }
  // 气泡
  [[2.25, 2.25, 0.3, 0.1], [2.5, 2.6, -0.2, 0.075], [2.1, 2.9, 0.1, 0.06]].forEach(([x, y, z, r]) => {
    sph(ctx, 'bubbles', '气泡', { r }, [x, y, z], '#E8F7FF', 'glass', { role: 'bubbles', lc: 1 });
  });
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => box(ctx, 'deco', '艇身条纹', { w: 3.2, h: 0.1, d: 0.05, r: 0.02 }, [0, cy - 0.3 + i * 0.1, 0.735], c, 'gloss', { role: 'deco', lc: 1 }));
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.28, h: 0.46, seg: 18 }, [0.15, 2.95, 0], accent, 'gloss', { role: 'hat' });
  }
}

function buildYacht(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.yacht);
  const primary = P.primary, accent = P.accent;
  waterBase(ctx, 5.6, 2.7);
  box(ctx, 'hull', '船体', { w: 4.3, h: 0.72, d: 1.65, r: 0.36 }, [-0.1, 0.6, 0], primary, 'gloss', { role: 'hull' });
  wedge(ctx, 'bow', '船头', { w: 1.6, h: 0.72, d: 1.15 }, [2.28, 0.6, 0], primary, 'gloss', { role: 'bow', rot: [0, 90, 0] });
  box(ctx, 'deco', '船体腰线', { w: 4.3, h: 0.14, d: 0.03, r: 0.02 }, [-0.1, 0.48, 0.84], accent, 'gloss', { role: 'deco', lc: 1 });
  box(ctx, 'deco', '船体腰线', { w: 4.3, h: 0.14, d: 0.03, r: 0.02 }, [-0.1, 0.48, -0.84], accent, 'gloss', { role: 'deco', lc: 1 });
  box(ctx, 'deck', '甲板', { w: 3.9, h: 0.1, d: 1.5, r: 0.05 }, [-0.15, 0.99, 0], '#EEDFC6', 'matte', { role: 'deck', lc: 1 });
  // 舱室
  box(ctx, 'cabin', '舱室', { w: 2.1, h: 0.74, d: 1.28, r: 0.24 }, [-0.5, 1.4, 0], primary, 'gloss', { role: 'cabin' });
  box(ctx, 'roof', '舱顶', { w: 2.3, h: 0.1, d: 1.42, r: 0.05 }, [-0.5, 1.8, 0], P.hasUserColor ? '#FFF7E8' : '#2F5BE0', 'gloss', { role: 'roof' });
  putVariant(ctx, 'window', 'rect', { p: [0.565, 1.46, 0], w: 1.0, h: 0.42, facing: 'x', frame: '#FFF7E8', tint: GLASS, variant: 'rect', f: 0.055 }, 'window_front', '前挡风玻璃');
  putVariant(ctx, 'window', 'rect', { p: [-0.45, 1.46, 0.645], w: 1.45, h: 0.38, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'rect', f: 0.055 }, 'window_L', '侧窗');
  putVariant(ctx, 'window', 'rect', { p: [-0.45, 1.46, -0.645], w: 1.45, h: 0.38, facing: 'z', frame: '#FFF7E8', tint: GLASS, variant: 'rect', f: 0.055 }, 'window_R', '侧窗');
  // 雷达拱架
  for (const s of [-1, 1]) {
    box(ctx, 'arch', '雷达拱架', { w: 0.14, h: 0.62, d: 0.12, r: 0.05 }, [-1.25, 2.12, s * 0.5], '#FFF7E8', 'gloss', { role: 'arch' });
  }
  box(ctx, 'arch', '雷达拱架', { w: 0.36, h: 0.14, d: 1.15, r: 0.06 }, [-1.25, 2.46, 0], '#FFF7E8', 'gloss', { role: 'arch' });
  cyl(ctx, 'radar', '雷达', { rt: 0.09, rb: 0.11, h: 0.24, seg: 16 }, [-1.25, 2.64, 0], accent, 'gloss', { role: 'radar' });
  // 船尾旗
  cyl(ctx, 'mast', '旗杆', { rt: 0.035, rb: 0.05, h: 0.95, seg: 12 }, [-2.05, 1.46, 0], METAL, 'metal', { role: 'mast' });
  box(ctx, 'flag', '小旗', { w: 0.44, h: 0.26, d: 0.04, r: 0.03 }, [-1.8, 1.78, 0], accent, 'matte', { role: 'flag' });
  // 甲板躺椅/泳圈
  tor(ctx, 'ring', '救生圈', { R: 0.24, r: 0.09 }, [1.15, 1.12, 0.4], '#FFF9EC', 'matte', { role: 'ring', lc: 1 });
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => box(ctx, 'deco', '舱身条纹', { w: 1.9, h: 0.08, d: 0.03 }, [-0.5, 1.18 + i * 0.09, 0.65], c, 'gloss', { role: 'deco', lc: 1 }));
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.28, h: 0.46, seg: 18 }, [-0.5, 2.08, 0], accent, 'gloss', { role: 'hat' });
  }
}

export function buildWater(ctx, intent) {
  const v = intent.variant;
  if (v === 'steamship') return buildSteamship(ctx, intent);
  if (v === 'submarine') return buildSubmarine(ctx, intent);
  if (v === 'yacht') return buildYacht(ctx, intent);
  return buildSailboat(ctx, intent);
}

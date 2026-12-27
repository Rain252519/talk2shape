// 航空与航天：飞机 / 火箭 / 直升机 / 飞碟
import { box, cyl, sph, hemi, cone, cap, tor, wedge, makePalette, has, mod, mix, shade, isLight, RAINBOW } from './helpers.js';
import { putVariant } from './variants.js';

const GLASS = '#8FD0F2';
const METAL = '#D5DAE3';
const DARK = '#2B2D3A';
const LIGHT = '#FFF2B8';

const DEFAULTS = {
  plane: { primary: '#F7F1E6', secondary: '#EDE5D6', accent: '#E5482E' },
  rocket: { primary: '#F7F1E6', secondary: '#DDE3EC', accent: '#E5482E' },
  helicopter: { primary: '#E5482E', secondary: '#FFF4E2', accent: '#F6C231' },
  spaceship: { primary: '#C9D2DE', secondary: '#F7F1E6', accent: '#19A99A' },
};

function buildPlane(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.plane);
  const primary = P.primary, accent = P.accent;
  const cy = 1.38;
  // 机身
  const fuseColor = P.hasUserColor ? primary : '#F7F1E6';
  cyl(ctx, 'fuselage', '机身', { rt: 0.5, rb: 0.5, h: 3.3, seg: 32 }, [0, cy, 0], fuseColor, 'gloss', { role: 'fuselage', rot: [0, 0, 90] });
  sph(ctx, 'nose', '机头', { r: 0.5, ws: 1.1, hs: 1, ds: 1 }, [1.62, cy, 0], fuseColor, 'gloss', { role: 'nose' });
  sph(ctx, 'tail', '机尾', { r: 0.42, ws: 1.4, hs: 0.8, ds: 0.9 }, [-1.6, cy + 0.12, 0], fuseColor, 'gloss', { role: 'tail' });
  // 机头色带
  tor(ctx, 'band', '机头色带', { R: 0.5, r: 0.07 }, [1.55, cy, 0], accent, 'gloss', { role: 'band', rot: [0, 0, 90], lc: 1 });
  // 驾驶舱玻璃
  sph(ctx, 'cockpit', '驾驶舱', { r: 0.36, ws: 1.35, hs: 0.85, ds: 0.86 }, [1.22, cy + 0.34, 0], GLASS, 'glass', { role: 'cockpit', lc: 1 });
  // 舷窗（可替换）
  [0.5, -0.3].forEach((x, i) => {
    for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
      putVariant(ctx, 'window', 'round', { p: [x, cy + 0.08, s * 0.425], w: 0.27, h: 0.27, facing: 'z', frame: METAL, tint: GLASS, variant: 'round', f: 0.045 }, `window_${side}${i + 1}`, '舷窗');
    }
  });
  // 主翼
  const wingColor = P.hasUserColor ? P.secondary : '#FBF7EF';
  box(ctx, 'wing', '主翼', { w: 1.15, h: 0.13, d: 5.6, r: 0.09 }, [0.12, cy - 0.18, 0], wingColor, 'gloss', { role: 'wing' });
  for (const s of [-1, 1]) {
    box(ctx, 'wing', '翼尖小翼', { w: 0.56, h: 0.42, d: 0.09, r: 0.05 }, [-0.04, cy + 0.02, s * 2.8], accent, 'gloss', { role: 'wing', rot: [s * 18, 0, 0] });
    box(ctx, 'deco', '机翼条纹', { w: 0.3, h: 0.14, d: 4.6, r: 0.05 }, [0.55, cy - 0.16, 0], accent, 'gloss', { role: 'deco', lc: 1 });
  }
  // 尾翼
  box(ctx, 'tailwing', '水平尾翼', { w: 0.78, h: 0.09, d: 2.1, r: 0.07 }, [-1.92, cy + 0.16, 0], wingColor, 'gloss', { role: 'tailwing' });
  box(ctx, 'tailfin', '垂直尾翼', { w: 1.0, h: 1.05, d: 0.1, r: 0.08 }, [-1.98, cy + 0.72, 0], accent, 'gloss', { role: 'tailfin', rot: [0, 0, 22] });
  // 发动机
  for (const s of [-1, 1]) {
    cap(ctx, 'engine', '发动机', { r: 0.23, len: 1.25 }, [0.25, cy - 0.4, s * 1.42], P.hasUserColor ? P.primary : METAL, 'metal', { role: 'engine', rot: [0, 0, 90] });
    sph(ctx, 'engine', '发动机', { r: 0.235, ws: 0.45 }, [0.86, cy - 0.4, s * 1.42], accent, 'gloss', { role: 'engine', lc: 1 });
    // 起落架
    box(ctx, 'gear', '起落架', { w: 0.07, h: 0.36, d: 0.07, r: 0.03 }, [0.0, 0.42, s * 1.42], DARK, 'metal', { role: 'gear', lc: 1 });
    putVariant(ctx, 'wheel', 'classic', { p: [0.0, 0.24, s * 1.42], radius: 0.24, width: 0.17, color: '#262833', hub: METAL, accent: accent, variant: 'classic' }, `wheel_${s > 0 ? 'L' : 'R'}`, '起落架轮');
  }
  box(ctx, 'gear', '前起落架', { w: 0.07, h: 0.5, d: 0.07, r: 0.03 }, [1.45, 0.48, 0], DARK, 'metal', { role: 'gear', lc: 1 });
  putVariant(ctx, 'wheel', 'classic', { p: [1.45, 0.19, 0], radius: 0.19, width: 0.14, color: '#262833', hub: METAL, accent: accent, variant: 'classic' }, 'wheel_N', '前轮');
  // 螺旋桨（可选）
  if (has(intent, 'propeller') || mod(intent, 'cute')) {
    cone(ctx, 'propeller', '螺旋桨', { r: 0.2, h: 0.34, seg: 20 }, [2.22, cy, 0], accent, 'gloss', { role: 'propeller', rot: [0, 0, -90] });
    for (let i = 0; i < 3; i++) {
      box(ctx, 'propeller', '螺旋桨', { w: 0.06, h: 1.55, d: 0.24, r: 0.05 }, [2.24, cy, 0], DARK, 'matte', { role: 'propeller', rot: [(i * 60), 0, 0], lc: 1 });
    }
  }
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => {
      for (const s of [-1, 1]) {
        box(ctx, 'deco', '机身条纹', { w: 3.0, h: 0.1, d: 0.04, r: 0.02 }, [-0.2, cy - 0.22 + i * 0.11, s * 0.47], s > 0 ? c : c, 'gloss', { role: 'deco', lc: 1 });
      }
    });
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [1.2, cy + 0.82, 0], accent, 'gloss', { role: 'hat' });
  }
  if (has(intent, 'wings') && !P.hasUserColor) {
    // 双层翅膀装饰
  }
}

function buildRocket(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.rocket);
  const primary = P.hasUserColor ? P.primary : '#F7F1E6';
  const accent = P.colors[1] || '#E5482E';
  // 发射台
  cyl(ctx, 'pad', '发射台', { rt: 1.2, rb: 1.36, h: 0.3, seg: 36 }, [0, 0.15, 0], '#C7CDD8', 'matte', { role: 'pad', lc: 1 });
  cyl(ctx, 'pad', '发射台', { rt: 0.86, rb: 0.96, h: 0.16, seg: 36 }, [0, 0.36, 0], '#9AA3B2', 'matte', { role: 'pad', lc: 1 });
  // 喷嘴
  cyl(ctx, 'nozzle', '喷嘴', { rt: 0.42, rb: 0.62, h: 0.42, seg: 28 }, [0, 0.66, 0], '#5B6270', 'metal', { role: 'nozzle', lc: 1 });
  // 箭体
  cyl(ctx, 'body', '箭体', { rt: 0.66, rb: 0.66, h: 3.0, seg: 36 }, [0, 2.32, 0], primary, 'gloss', { role: 'body' });
  tor(ctx, 'band', '色带', { R: 0.67, r: 0.07 }, [0, 3.2, 0], accent, 'gloss', { role: 'band', rot: [90, 0, 0], lc: 1 });
  tor(ctx, 'band', '色带', { R: 0.67, r: 0.07 }, [0, 1.05, 0], accent, 'gloss', { role: 'band', rot: [90, 0, 0], lc: 1 });
  // 整流罩
  cone(ctx, 'nose', '整流罩', { r: 0.66, h: 1.35, seg: 36 }, [0, 4.5, 0], accent, 'gloss', { role: 'nose' });
  sph(ctx, 'nose', '整流罩顶', { r: 0.13 }, [0, 5.22, 0], '#F6C231', 'gloss', { role: 'nose', lc: 1 });
  // 舷窗
  putVariant(ctx, 'window', 'round', { p: [0, 3.45, 0.63], w: 0.82, h: 0.82, facing: 'z', frame: '#D5DAE3', tint: GLASS, variant: 'round', f: 0.08 }, 'window', '舷窗');
  // 尾翼 4 片
  [45, 135, 225, 315].forEach((deg) => {
    const a = deg * Math.PI / 180;
    box(ctx, `fin_${deg}`, '尾翼', { w: 0.78, h: 1.25, d: 0.14, r: 0.06 }, [Math.cos(a) * 0.82, 1.22, Math.sin(a) * 0.82], accent, 'gloss', { role: 'fin', rot: [0, -deg, 0] });
  });
  // 火焰
  if (has(intent, 'glow') || mod(intent, 'cool') || P.rainbow) {
    cone(ctx, 'flame', '火焰', { r: 0.5, h: 1.25, seg: 22 }, [0, -0.1, 0], '#FF9A2E', 'glow', { role: 'flame', rot: [180, 0, 0], lc: 1 });
    cone(ctx, 'flame', '火焰', { r: 0.28, h: 0.8, seg: 20 }, [0, 0.12, 0], '#FFF3A8', 'glow', { role: 'flame', rot: [180, 0, 0], lc: 1 });
  }
  // 星星装饰
  if (has(intent, 'stars') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW : [accent, '#F6C231', '#3B7DE6'];
    [[0.45, 2.1, 0.66], [-0.48, 1.7, 0.6], [0.5, 1.35, 0.56], [-0.42, 4.15, 0.42]].forEach((pos, i) => {
      sph(ctx, 'stars', '星星装饰', { r: 0.1 }, pos, cols[i % cols.length], 'glow', { role: 'stars', lc: 1 });
    });
  }
  // 侧助推器（可选：大/翅膀）
  if (mod(intent, 'big') || has(intent, 'wings')) {
    for (const s of [-1, 1]) {
      cyl(ctx, 'booster', '助推器', { rt: 0.24, rb: 0.24, h: 1.7, seg: 24 }, [s * 0.86, 1.65, 0], '#F1EADB', 'gloss', { role: 'booster' });
      cone(ctx, 'booster', '助推器', { r: 0.24, h: 0.5, seg: 24 }, [s * 0.86, 2.75, 0], accent, 'gloss', { role: 'booster' });
      cone(ctx, 'booster', '助推器', { r: 0.2, h: 0.5, seg: 20 }, [s * 0.86, 0.62, 0], accent, 'gloss', { role: 'booster', rot: [180, 0, 0] });
    }
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, 5.5, 0], '#3B7DE6', 'gloss', { role: 'hat' });
  }
}

function buildHelicopter(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.helicopter);
  const primary = P.primary, accent = P.accent;
  // 机身
  box(ctx, 'body', '机身', { w: 2.4, h: 1.15, d: 1.25, r: 0.5 }, [-0.15, 1.6, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'nose', '机头', { r: 0.66, ws: 0.95, hs: 0.95, ds: 0.95 }, [1.05, 1.52, 0], primary, 'gloss', { role: 'nose' });
  // 驾驶舱玻璃
  sph(ctx, 'cockpit', '驾驶舱玻璃', { r: 0.52, ws: 0.8, hs: 0.82, ds: 0.97 }, [1.16, 1.66, 0], GLASS, 'glass', { role: 'cockpit', lc: 1 });
  // 侧窗
  putVariant(ctx, 'window', 'rect', { p: [-0.35, 1.74, 0.625], w: 0.72, h: 0.5, facing: 'z', frame: isLight(primary) ? shade(primary, -0.1) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_L', '侧窗');
  putVariant(ctx, 'window', 'rect', { p: [-0.35, 1.74, -0.625], w: 0.72, h: 0.5, facing: 'z', frame: isLight(primary) ? shade(primary, -0.1) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_R', '侧窗');
  // 尾梁
  cap(ctx, 'tailboom', '尾梁', { r: 0.24, len: 3.0 }, [-2.25, 1.95, 0], primary, 'gloss', { role: 'tailboom', rot: [0, 0, 90] });
  box(ctx, 'tailfin', '尾翼', { w: 0.62, h: 0.95, d: 0.1, r: 0.06 }, [-3.65, 2.32, 0], accent, 'gloss', { role: 'tailfin', rot: [0, 0, 16] });
  box(ctx, 'tailfin', '水平尾翼', { w: 0.55, h: 0.07, d: 1.05, r: 0.05 }, [-3.5, 2.02, 0], primary, 'gloss', { role: 'tailfin' });
  // 尾桨
  sph(ctx, 'tailrotor', '尾桨', { r: 0.16 }, [-3.86, 2.12, 0.12], DARK, 'matte', { role: 'tailrotor', lc: 1 });
  for (const a of [35, -55]) {
    box(ctx, 'tailrotor', '尾桨', { w: 0.07, h: 1.15, d: 0.13, r: 0.04 }, [-3.86, 2.12, 0.18], accent, 'gloss', { role: 'tailrotor', rot: [0, 0, a] });
  }
  // 主旋翼
  cyl(ctx, 'rotor', '旋翼轴', { rt: 0.1, rb: 0.14, h: 0.52 }, [0.15, 2.42, 0], DARK, 'metal', { role: 'rotor', lc: 1 });
  sph(ctx, 'rotor', '旋翼轴', { r: 0.2 }, [0.15, 2.7, 0], accent, 'gloss', { role: 'rotor' });
  box(ctx, 'rotor', '主旋翼', { w: 5.0, h: 0.07, d: 0.28, r: 0.035 }, [0.15, 2.76, 0], DARK, 'matte', { role: 'rotor', lc: 1 });
  box(ctx, 'rotor', '主旋翼', { w: 5.0, h: 0.07, d: 0.28, r: 0.035 }, [0.15, 2.76, 0], DARK, 'matte', { role: 'rotor', rot: [0, 90, 0], lc: 1 });
  for (const s of [-1, 1]) {
    box(ctx, 'rotor', '旋翼警示条', { w: 0.42, h: 0.075, d: 0.29, r: 0.035 }, [0.15 + s * 2.3, 2.76, 0], accent, 'gloss', { role: 'rotor', lc: 1 });
  }
  // 起落滑橇
  for (const s of [-1, 1]) {
    cyl(ctx, 'skid', '起落滑橇', { rt: 0.085, rb: 0.085, h: 3.2, seg: 18 }, [0.15, 0.16, s * 0.82], DARK, 'metal', { role: 'skid', rot: [0, 0, 90], lc: 1 });
    cyl(ctx, 'skid', '滑橇支架', { rt: 0.06, rb: 0.06, h: 0.7, seg: 14 }, [0.78, 0.5, s * 0.7], DARK, 'metal', { role: 'skid', rot: [s * 12, 0, 0], lc: 1 });
    cyl(ctx, 'skid', '滑橇支架', { rt: 0.06, rb: 0.06, h: 0.7, seg: 14 }, [-0.55, 0.5, s * 0.7], DARK, 'metal', { role: 'skid', rot: [s * 12, 0, 0], lc: 1 });
  }
  // 机头灯
  sph(ctx, 'light', '探照灯', { r: 0.11 }, [1.68, 1.42, 0], LIGHT, 'glow', { role: 'light', lc: 1 });
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => box(ctx, 'deco', '机身条纹', { w: 1.9, h: 0.09, d: 0.03 }, [-0.25, 1.36 + i * 0.1, 0.63], c, 'gloss', { role: 'deco', lc: 1 }));
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.28, h: 0.46, seg: 18 }, [-0.9, 2.26, 0], accent, 'gloss', { role: 'hat' });
  }
}

function isLightHex(hex) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
}

function buildSpaceship(ctx, intent) {
  const P = makePalette(intent, DEFAULTS.spaceship);
  const primary = P.hasUserColor ? P.primary : '#C9D2DE';
  const accent = P.colors[1] || '#19A99A';
  // 碟身
  sph(ctx, 'saucer', '飞碟主体', { r: 2.05, ws: 1, hs: 0.27, ds: 1 }, [0, 1.25, 0], primary, 'gloss', { role: 'saucer' });
  cyl(ctx, 'saucer', '飞碟底环', { rt: 1.15, rb: 0.85, h: 0.35, seg: 36 }, [0, 0.98, 0], '#8F99A8', 'metal', { role: 'saucer', lc: 1 });
  tor(ctx, 'underglow', '底部光环', { R: 0.82, r: 0.07, seg: 36 }, [0, 0.82, 0], accent, 'glow', { role: 'underglow' });
  // 舱盖
  hemi(ctx, 'dome', '透明舱盖', { r: 1.02, ws: 1, hs: 0.82, ds: 1 }, [0, 1.5, 0], GLASS, 'glass', { role: 'dome', lc: 1 });
  // 前舷窗（可替换样式）
  putVariant(ctx, 'window', 'round', { p: [0, 1.3, 2.05], w: 0.78, h: 0.78, facing: 'z', frame: '#D5DAE3', tint: GLASS, variant: 'round', f: 0.075 }, 'window_front', '舷窗');
  sph(ctx, 'pilot', '小驾驶员', { r: 0.24, hs: 0.85 }, [0, 1.92, 0], '#7CE0B8', 'gloss', { role: 'pilot', lc: 1 });
  // 一圈灯
  for (let i = 0; i < 10; i++) {
    const a = (i * 36) * Math.PI / 180;
    sph(ctx, 'lights', '飞碟灯', { r: 0.1 }, [Math.cos(a) * 1.86, 1.25, Math.sin(a) * 1.86], i % 2 ? accent : '#FFF2B8', 'glow', { role: 'lights', lc: 1 });
  }
  // 三条支腿
  for (const deg of [90, 210, 330]) {
    const a = deg * Math.PI / 180;
    cyl(ctx, 'legs', '支腿', { rt: 0.08, rb: 0.1, h: 0.85, seg: 14 }, [Math.cos(a) * 1.1, 0.5, Math.sin(a) * 1.1], '#7E8797', 'metal', { role: 'legs', rot: [Math.sin(a) * 18, 0, -Math.cos(a) * 18], lc: 1 });
    sph(ctx, 'legs', '支腿脚垫', { r: 0.16, hs: 0.55 }, [Math.cos(a) * 1.26, 0.1, Math.sin(a) * 1.26], accent, 'gloss', { role: 'legs' });
  }
  // 天线
  cyl(ctx, 'antenna', '天线', { rt: 0.035, rb: 0.05, h: 0.7 }, [0.72, 2.28, -0.5], METAL, 'metal', { role: 'antenna', lc: 1 });
  sph(ctx, 'antenna', '天线球', { r: 0.11 }, [0.72, 2.66, -0.5], '#E5482E', 'glow', { role: 'antenna', lc: 1 });
  // 周围星点
  [[1.9, 2.3, -0.7], [-1.7, 2.0, 0.6], [-1.1, 2.6, -1.2], [1.4, 2.7, 0.9]].forEach((pos, i) => {
    sph(ctx, 'stars', '星点', { r: 0.075 }, pos, i % 2 ? '#F6C231' : '#FFFFFF', 'glow', { role: 'stars', lc: 1 });
  });
  if (has(intent, 'smile') || mod(intent, 'cute')) {
    // 舱盖上的可爱贴纸
    sph(ctx, 'deco', '贴纸', { r: 0.09 }, [-0.5, 1.92, 0.56], '#E5482E', 'glow', { role: 'deco', lc: 1 });
  }
}

export function buildAircraft(ctx, intent) {
  const v = intent.variant;
  if (v === 'rocket') return buildRocket(ctx, intent);
  if (v === 'helicopter') return buildHelicopter(ctx, intent);
  if (v === 'spaceship') return buildSpaceship(ctx, intent);
  return buildPlane(ctx, intent);
}

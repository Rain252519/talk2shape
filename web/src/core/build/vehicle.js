// 交通：小汽车 / 赛车 / 越野车 / 巴士 / 卡车 / 消防车 / 警车 / 救护车 / 小火车
import { box, cyl, sph, cone, tor, wedge, makePalette, has, mod, cnt, mix, shade, isLight, RAINBOW, DARK } from './helpers.js';
import { putVariant } from './variants.js';

const LIGHT = '#FFF2B8';
const TIRE = '#262833';
const GLASS = '#8FD0F2';
const FRAME_DARK = '#2B2D3A';

const DEFAULTS = {
  car: { primary: '#E4572E', secondary: '#FFF4E2', accent: '#F6C231' },
  sports: { primary: '#E5482E', secondary: '#FFF4E2', accent: '#F6C231' },
  suv: { primary: '#3E9B63', secondary: '#FFF4E2', accent: '#F6C231' },
  bus: { primary: '#F6C231', secondary: '#FFF9EC', accent: '#2B2D3A' },
  truck: { primary: '#3B7DE6', secondary: '#F4EFE4', accent: '#F6C231' },
  fire: { primary: '#D93A2B', secondary: '#FFF4E2', accent: '#F6C231' },
  police: { primary: '#2F5BE0', secondary: '#FFFFFF', accent: '#F6C231' },
  ambulance: { primary: '#FFFFFF', secondary: '#F4F7FB', accent: '#E5482E' },
  train: { primary: '#3B7DE6', secondary: '#FFF4E2', accent: '#E5482E' },
};

function addWheel(ctx, intent, P, { group, x, z, R, variant, width }) {
  const W = width || R * 0.68;
  let v = variant;
  if (P.rainbow) v = 'candy';
  putVariant(ctx, 'wheel', v, {
    p: [x, R, z], radius: R, width: W,
    color: TIRE, hub: '#DADEE7', accent: P.rainbow ? P.accent : (P.accent || '#F6C231'),
    variant: v,
  }, group, '车轮');
}

function axlesFor(intent, base) {
  const n = cnt(intent, 'wheel', 4);
  const pairs = Math.max(1, Math.min(4, Math.floor(n / 2) || 2));
  if (pairs === base.length / 2) return base;
  const [front, rear] = base;
  if (pairs === 2) return [front, rear];
  if (pairs === 3) return [front, (front + rear) / 2, rear];
  return [front, front * 0.36, rear * 0.36, rear];
}

function carLike(ctx, intent, variant) {
  const P = makePalette(intent, DEFAULTS[variant]);
  const isSports = variant === 'sports';
  const isSuv = variant === 'suv';
  const isPolice = variant === 'police';
  const isAmbulance = variant === 'ambulance';

  if (isAmbulance) return van(ctx, intent, P);

  const L = isSports ? 4.35 : isSuv ? 4.3 : 4.15;
  const W = isSports ? 1.96 : isSuv ? 2.08 : 2.0;
  let bodyH = isSports ? 0.52 : isSuv ? 0.92 : 0.74;
  let ground = isSuv ? 0.46 : isSports ? 0.26 : 0.32;
  let R = isSports ? 0.47 : isSuv ? 0.6 : 0.5;
  if (mod(intent, 'bigWheels')) R *= 1.12;
  const wb = L * 0.31;
  const bodyTop = ground + bodyH;
  const primary = P.primary, accent = P.accent, secondary = P.secondary;

  // 底盘 & 车身
  box(ctx, 'chassis', '底盘', { w: L * 0.9, h: 0.16, d: W * 0.84, r: 0.06 }, [0, ground + 0.04, 0], DARK, 'matte', { role: 'chassis' });
  box(ctx, 'body', '车身', { w: L, h: bodyH, d: W, r: 0.3 }, [0, ground + bodyH / 2, 0], primary, 'gloss', { role: 'body' });
  // 侧裙
  box(ctx, 'skirt', '侧裙', { w: L * 0.8, h: 0.13, d: W + 0.05, r: 0.05 }, [0, ground + 0.07, 0], DARK, 'matte', { role: 'skirt', lc: 1 });

  // 驾驶舱
  const cabinW = isSuv ? L * 0.52 : isSports ? L * 0.4 : L * 0.46;
  const cabinH = isSuv ? 0.7 : isSports ? 0.44 : 0.62;
  const cabinD = W * 0.86;
  const cabinX = isSuv ? -0.38 : isSports ? -0.28 : -0.16;
  const cabinY = bodyTop + cabinH / 2 - 0.04;
  box(ctx, 'cabin', '驾驶舱', { w: cabinW, h: cabinH, d: cabinD, r: Math.min(0.26, cabinH * 0.45) }, [cabinX, cabinY, 0], primary, 'gloss', { role: 'cabin' });
  // 车顶饰条
  box(ctx, 'roof', '车顶', { w: cabinW * 0.92, h: 0.07, d: cabinD * 0.9, r: 0.03 }, [cabinX, cabinY + cabinH / 2 - 0.01, 0], isLight(primary) ? shade(primary, -0.06) : shade(primary, 0.14), 'gloss', { role: 'roof' });

  // 车窗
  const winVariant = 'rect';
  const sideWinW = cabinW * 0.72;
  const sideWinH = Math.max(0.26, cabinH * 0.62);
  const winY = cabinY + cabinH * 0.04;
  putVariant(ctx, 'window', winVariant, { p: [cabinX, winY, cabinD / 2], w: sideWinW, h: sideWinH, facing: 'z', frame: isLight(primary) ? primary : '#FFF9EF', tint: GLASS, variant: winVariant }, 'window_L', '侧车窗');
  putVariant(ctx, 'window', winVariant, { p: [cabinX, winY, -cabinD / 2], w: sideWinW, h: sideWinH, facing: 'z', frame: isLight(primary) ? primary : '#FFF9EF', tint: GLASS, variant: winVariant }, 'window_R', '侧车窗');
  putVariant(ctx, 'window', isSports ? 'rect' : 'rect', { p: [cabinX + cabinW / 2, winY, 0], w: cabinD * 0.72, h: sideWinH * 0.92, facing: 'x', frame: isLight(primary) ? primary : '#FFF9EF', tint: GLASS, variant: winVariant }, 'window_front', '前挡风玻璃');

  // 车轮
  const variantWheel = P.rainbow ? 'candy' : isSports ? (mod(intent, 'bigWheels') ? 'offroad' : 'sport') : isSuv ? 'offroad' : (mod(intent, 'bigWheels') ? 'offroad' : 'classic');
  const axles = axlesFor(intent, [wb, -wb]);
  const zW = W / 2 - (R * 0.68) * 0.26;
  axles.forEach((ax, i) => {
    addWheel(ctx, intent, P, { group: `wheel_L${i + 1}`, x: ax, z: zW, R, variant: variantWheel });
    addWheel(ctx, intent, P, { group: `wheel_R${i + 1}`, x: ax, z: -zW, R, variant: variantWheel });
  });

  // 车灯
  for (const s of [-1, 1]) {
    sph(ctx, 'headlights', '前车灯', { r: 0.14, ws: 0.8, hs: 1, ds: 1 }, [L / 2 - 0.02, ground + bodyH * 0.62, s * W * 0.3], LIGHT, 'glow', { role: 'headlight', lc: 1 });
    box(ctx, 'taillights', '尾灯', { w: 0.08, h: 0.16, d: 0.3, r: 0.04 }, [-L / 2 - 0.02, ground + bodyH * 0.62, s * W * 0.32], '#E5482E', 'glow', { role: 'taillight', lc: 1 });
  }
  // 保险杠 & 格栅
  box(ctx, 'bumper_f', '前保险杠', { w: 0.2, h: 0.2, d: W * 0.84, r: 0.08 }, [L / 2 + 0.02, ground + 0.2, 0], DARK, 'matte', { role: 'bumper' });
  box(ctx, 'bumper_r', '后保险杠', { w: 0.2, h: 0.2, d: W * 0.84, r: 0.08 }, [-L / 2 - 0.02, ground + 0.2, 0], DARK, 'matte', { role: 'bumper' });
  box(ctx, 'grille', '进气格栅', { w: 0.06, h: 0.16, d: W * 0.36, r: 0.03 }, [L / 2 + 0.005, ground + bodyH * 0.52, 0], DARK, 'matte', { role: 'grille', lc: 1 });
  // 后视镜
  for (const s of [-1, 1]) {
    box(ctx, 'mirrors', '后视镜', { w: 0.24, h: 0.14, d: 0.16, r: 0.06 }, [cabinX + cabinW * 0.34, cabinY + 0.06, s * (cabinD / 2 + 0.12)], primary, 'gloss', { role: 'mirror' });
  }

  // 尾翼
  if (has(intent, 'spoiler') || isSports || mod(intent, 'cool')) {
    const sx = -L / 2 + 0.3;
    for (const s of [-1, 1]) box(ctx, 'spoiler', '尾翼', { w: 0.12, h: 0.26, d: 0.1, r: 0.03 }, [sx, bodyTop + 0.16, s * W * 0.3], DARK, 'matte', { role: 'spoiler', lc: 1 });
    box(ctx, 'spoiler', '尾翼', { w: 0.44, h: 0.09, d: W * 0.94, r: 0.04 }, [sx - 0.06, bodyTop + 0.3, 0], P.hasUserColor || isSports ? accent : DARK, 'gloss', { role: 'spoiler' });
  }
  // 条纹 / 彩虹
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => {
      const y = ground + bodyH * (P.rainbow ? 0.3 + i * 0.13 : 0.55);
      for (const s of [-1, 1]) {
        box(ctx, 'deco', '车身条纹', { w: L * 0.82, h: P.rainbow ? 0.07 : 0.14, d: 0.03 }, [0, y, s * (W / 2 + 0.008)], c, 'gloss', { role: 'deco', lc: 1 });
      }
    });
  }
  // 越野生行李架
  if (isSuv) {
    for (const s of [-1, 1]) {
      box(ctx, 'roofrack', '行李架', { w: cabinW * 0.82, h: 0.07, d: 0.07, r: 0.02 }, [cabinX, cabinY + cabinH / 2 + 0.09, s * cabinD * 0.32], DARK, 'metal', { role: 'roofrack', lc: 1 });
    }
    for (const dx of [-cabinW * 0.3, cabinW * 0.3]) {
      box(ctx, 'roofrack', '行李架', { w: 0.06, h: 0.05, d: cabinD * 0.66 }, [cabinX + dx, cabinY + cabinH / 2 + 0.1, 0], DARK, 'metal', { role: 'roofrack', lc: 1 });
    }
  }
  // 警车
  if (isPolice) {
    const ly = cabinY + cabinH / 2 + 0.1;
    box(ctx, 'lightbar', '警灯', { w: 0.34, h: 0.07, d: 0.92, r: 0.04 }, [cabinX, ly, 0], DARK, 'matte', { role: 'lightbar', lc: 1 });
    box(ctx, 'lightbar', '警灯', { w: 0.3, h: 0.14, d: 0.4, r: 0.07 }, [cabinX, ly + 0.09, 0.2], '#E5482E', 'glow', { role: 'lightbar', lc: 1 });
    box(ctx, 'lightbar', '警灯', { w: 0.3, h: 0.14, d: 0.4, r: 0.07 }, [cabinX, ly + 0.09, -0.2], '#3B7DE6', 'glow', { role: 'lightbar', lc: 1 });
    box(ctx, 'deco', '警车条纹', { w: L * 0.88, h: 0.2, d: 0.03, r: 0.02 }, [0, ground + bodyH * 0.5, W / 2 + 0.012], accent, 'gloss', { role: 'deco', lc: 1 });
    box(ctx, 'deco', '警车条纹', { w: L * 0.88, h: 0.2, d: 0.03, r: 0.02 }, [0, ground + bodyH * 0.5, -W / 2 - 0.012], accent, 'gloss', { role: 'deco', lc: 1 });
  }
  // 翅膀 / 螺旋桨 / 发光底盘 / 帽子
  extrasOnVehicle(ctx, intent, P, { x: cabinX, roofY: cabinY + cabinH / 2, width: W, L });
}

function extrasOnVehicle(ctx, intent, P, o) {
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) {
      box(ctx, 'wings', '翅膀', { w: 1.1, h: 0.08, d: 2.1, r: 0.07 }, [-0.5, o.roofY + 0.18, s * (o.width / 2 + 0.78)], '#FFF7E8', 'gloss', { role: 'wing', rot: [s * 14, s * 16, s * 10], lc: 1 });
      box(ctx, 'wings', '翅膀', { w: 0.7, h: 0.07, d: 1.2, r: 0.06 }, [-0.95, o.roofY + 0.34, s * (o.width / 2 + 1.45)], P.accent, 'gloss', { role: 'wing', rot: [s * 18, s * 22, s * 12] });
    }
  }
  if (has(intent, 'propeller')) {
    cyl(ctx, 'propeller', '螺旋桨', { rt: 0.06, rb: 0.08, h: 0.34 }, [o.x, o.roofY + 0.24, 0], DARK, 'metal', { role: 'propeller', lc: 1 });
    for (let i = 0; i < 3; i++) {
      box(ctx, 'propeller', '螺旋桨', { w: 1.5, h: 0.06, d: 0.2, r: 0.05 }, [o.x, o.roofY + 0.42, 0], P.accent, 'gloss', { role: 'propeller', rot: [0, i * 60, 0] });
    }
    sph(ctx, 'propeller', '螺旋桨', { r: 0.1 }, [o.x, o.roofY + 0.44, 0], '#FFF7E8', 'gloss', { role: 'propeller', lc: 1 });
  }
  if (has(intent, 'glow')) {
    box(ctx, 'underglow', '底盘灯', { w: o.L * 0.72, h: 0.06, d: o.width * 0.86, r: 0.03 }, [0, 0.1, 0], P.accent, 'glow', { role: 'glow' });
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.38, h: 0.62, seg: 18 }, [o.x, o.roofY + 0.36, 0], P.accent, 'gloss', { role: 'hat' });
    sph(ctx, 'hat', '小帽子', { r: 0.1 }, [o.x, o.roofY + 0.7, 0], '#FFF7E8', 'gloss', { role: 'hat', lc: 1 });
  }
}

function van(ctx, intent, P) {
  // 救护车：厢式车身
  const L = 4.7, W = 2.08, R = 0.52, ground = 0.3;
  const primary = P.primary, accent = P.accent;
  box(ctx, 'chassis', '底盘', { w: L * 0.9, h: 0.16, d: W * 0.84, r: 0.06 }, [0, ground + 0.06, 0], DARK, 'matte', { role: 'chassis' });
  box(ctx, 'body', '车身', { w: L, h: 1.72, d: W, r: 0.34 }, [0, ground + 0.86 + 0.02, 0], primary, 'gloss', { role: 'body' });
  // 红色腰线
  for (const s of [-1, 1]) box(ctx, 'deco', '腰线', { w: L * 0.9, h: 0.2, d: 0.03, r: 0.02 }, [0, ground + 0.72, s * (W / 2 + 0.01)], '#E5482E', 'gloss', { role: 'deco', lc: 1 });
  // 红十字
  for (const s of [-1, 1]) {
    box(ctx, 'cross', '红十字', { w: 0.56, h: 0.18, d: 0.04, r: 0.03 }, [-0.5, ground + 1.24, s * (W / 2 + 0.03)], '#E5482E', 'gloss', { role: 'cross', lc: 1 });
    box(ctx, 'cross', '红十字', { w: 0.18, h: 0.56, d: 0.04, r: 0.03 }, [-0.5, ground + 1.24, s * (W / 2 + 0.03)], '#E5482E', 'gloss', { role: 'cross', lc: 1 });
  }
  putVariant(ctx, 'window', 'rect', { p: [L / 2 - 0.02, ground + 1.32, 0], w: W * 0.72, h: 0.56, facing: 'x', frame: FRAME_DARK, tint: GLASS, variant: 'rect' }, 'window_front', '前挡风玻璃');
  putVariant(ctx, 'window', 'rect', { p: [1.25, ground + 1.3, W / 2], w: 0.82, h: 0.5, facing: 'z', frame: '#F3F4F6', tint: GLASS, variant: 'rect' }, 'window_L1', '侧车窗');
  putVariant(ctx, 'window', 'rect', { p: [1.25, ground + 1.3, -W / 2], w: 0.82, h: 0.5, facing: 'z', frame: '#F3F4F6', tint: GLASS, variant: 'rect' }, 'window_R1', '侧车窗');
  putVariant(ctx, 'window', 'rect', { p: [0.25, ground + 1.3, W / 2], w: 0.72, h: 0.5, facing: 'z', frame: '#F3F4F6', tint: GLASS, variant: 'rect' }, 'window_L2', '侧车窗');
  putVariant(ctx, 'window', 'rect', { p: [0.25, ground + 1.3, -W / 2], w: 0.72, h: 0.5, facing: 'z', frame: '#F3F4F6', tint: GLASS, variant: 'rect' }, 'window_R2', '侧车窗');
  const variantWheel = P.rainbow ? 'candy' : 'classic';
  const axles = axlesFor(intent, [1.5, -1.45]);
  axles.forEach((ax, i) => {
    addWheel(ctx, intent, P, { group: `wheel_L${i + 1}`, x: ax, z: W / 2 - 0.1, R, variant: variantWheel });
    addWheel(ctx, intent, P, { group: `wheel_R${i + 1}`, x: ax, z: -W / 2 + 0.1, R, variant: variantWheel });
  });
  for (const s of [-1, 1]) sph(ctx, 'headlights', '前车灯', { r: 0.14, ws: 0.8 }, [L / 2 - 0.02, ground + 0.68, s * W * 0.3], LIGHT, 'glow', { role: 'headlight', lc: 1 });
  // 警灯
  box(ctx, 'lightbar', '警灯', { w: 0.36, h: 0.07, d: 1.1, r: 0.04 }, [1.0, ground + 1.74 + 0.03, 0], DARK, 'matte', { role: 'lightbar', lc: 1 });
  box(ctx, 'lightbar', '警灯', { w: 0.3, h: 0.15, d: 0.46, r: 0.07 }, [1.0, ground + 1.74 + 0.13, 0.24], '#E5482E', 'glow', { role: 'lightbar', lc: 1 });
  box(ctx, 'lightbar', '警灯', { w: 0.3, h: 0.15, d: 0.46, r: 0.07 }, [1.0, ground + 1.74 + 0.13, -0.24], '#3B7DE6', 'glow', { role: 'lightbar', lc: 1 });
  box(ctx, 'bumper_f', '前保险杠', { w: 0.2, h: 0.22, d: W * 0.86, r: 0.08 }, [L / 2 + 0.02, ground + 0.22, 0], DARK, 'matte', { role: 'bumper' });
  extrasOnVehicle(ctx, intent, P, { x: 0.4, roofY: ground + 1.76, width: W, L });
}

function bus(ctx, intent, P) {
  const L = 6.0, W = 2.24, H = 2.2, R = 0.56, ground = 0.32;
  const primary = P.primary, accent = P.accent;
  box(ctx, 'chassis', '底盘', { w: L * 0.92, h: 0.18, d: W * 0.86, r: 0.06 }, [0, ground + 0.06, 0], DARK, 'matte', { role: 'chassis' });
  box(ctx, 'body', '车身', { w: L, h: H, d: W, r: 0.46 }, [0, ground + H / 2, 0], primary, 'gloss', { role: 'body' });
  box(ctx, 'roof', '车顶', { w: L * 0.9, h: 0.12, d: W * 0.82, r: 0.06 }, [0, ground + H + 0.02, 0], '#FFF9EC', 'gloss', { role: 'roof', lc: 1 });
  // 腰线
  for (const s of [-1, 1]) box(ctx, 'deco', '腰线', { w: L * 0.94, h: 0.16, d: 0.03, r: 0.02 }, [0, ground + 0.62, s * (W / 2 + 0.008)], accent, 'gloss', { role: 'deco', lc: 1 });
  // 三对侧窗
  const winY = ground + 1.5;
  [-1.75, 0, 1.75].forEach((x, i) => {
    const frame = isLight(primary) ? shade(primary, -0.12) : '#FFF9EC';
    putVariant(ctx, 'window', 'rect', { p: [x, winY, W / 2], w: 1.28, h: 0.68, facing: 'z', frame, tint: GLASS, variant: 'rect' }, `window_L${i + 1}`, '侧车窗');
    putVariant(ctx, 'window', 'rect', { p: [x, winY, -W / 2], w: 1.28, h: 0.68, facing: 'z', frame, tint: GLASS, variant: 'rect' }, `window_R${i + 1}`, '侧车窗');
  });
  putVariant(ctx, 'window', 'rect', { p: [L / 2 - 0.02, winY + 0.12, 0], w: W * 0.76, h: 0.86, facing: 'x', frame: isLight(primary) ? shade(primary, -0.12) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_front', '前挡风玻璃');
  // 车门（右侧前部）
  putVariant(ctx, 'door', 'rect', { p: [2.15, ground + 0.42, W / 2], w: 0.84, h: 1.55, facing: 'z', color: shade(primary, -0.08), frame: '#FFF9EC', knob: '#F6C231' }, 'door', '车门');
  // 车轮
  const variantWheel = P.rainbow ? 'candy' : 'classic';
  const axles = axlesFor(intent, [1.92, -1.9]);
  axles.forEach((ax, i) => {
    addWheel(ctx, intent, P, { group: `wheel_L${i + 1}`, x: ax, z: W / 2 - 0.1, R, variant: variantWheel });
    addWheel(ctx, intent, P, { group: `wheel_R${i + 1}`, x: ax, z: -W / 2 + 0.1, R, variant: variantWheel });
  });
  for (const s of [-1, 1]) {
    sph(ctx, 'headlights', '前车灯', { r: 0.16, ws: 0.75 }, [L / 2 - 0.02, ground + 0.75, s * W * 0.31], LIGHT, 'glow', { role: 'headlight', lc: 1 });
    box(ctx, 'taillights', '尾灯', { w: 0.08, h: 0.22, d: 0.2, r: 0.04 }, [-L / 2 - 0.02, ground + 0.95, s * W * 0.36], '#E5482E', 'glow', { role: 'taillight', lc: 1 });
  }
  box(ctx, 'bumper_f', '前保险杠', { w: 0.2, h: 0.24, d: W * 0.86, r: 0.08 }, [L / 2 + 0.02, ground + 0.24, 0], DARK, 'matte', { role: 'bumper' });
  box(ctx, 'bumper_r', '后保险杠', { w: 0.2, h: 0.24, d: W * 0.86, r: 0.08 }, [-L / 2 - 0.02, ground + 0.24, 0], DARK, 'matte', { role: 'bumper' });
  extrasOnVehicle(ctx, intent, P, { x: 0.3, roofY: ground + H + 0.06, width: W, L });
}

function truck(ctx, intent, P, fire) {
  const L = fire ? 6.0 : 5.9, W = 2.2, R = fire ? 0.62 : 0.58, ground = 0.4;
  const primary = P.primary, accent = P.accent;
  const cabW = fire ? 1.9 : 1.8;
  const cabX = L / 2 - cabW / 2;
  const cabH = fire ? 1.8 : 1.7;
  const cargoW = L - cabW - 0.5;
  const cargoX = -L / 2 + cargoW / 2;
  const cargoH = fire ? 1.6 : 1.9;
  const cargoColor = fire ? P.primary : (P.hasUserColor ? mix(primary, '#FFFFFF', 0.7) : P.secondary);
  box(ctx, 'chassis', '底盘', { w: L - 0.2, h: 0.26, d: W * 0.7, r: 0.05 }, [0, ground + 0.2, 0], DARK, 'matte', { role: 'chassis' });
  // 货厢
  box(ctx, 'cargo', '货厢', { w: cargoW, h: cargoH, d: W + 0.04, r: 0.14 }, [cargoX, ground + 0.34 + cargoH / 2, 0], cargoColor, 'plastic', { role: 'cargo' });
  if (!fire) {
    // 货厢压条
    for (const dx of [-cargoW * 0.28, 0, cargoW * 0.28]) {
      box(ctx, 'cargo', '货厢压条', { w: 0.08, h: cargoH + 0.02, d: W + 0.08, r: 0.03 }, [cargoX + dx, ground + 0.34 + cargoH / 2, 0], shade(cargoColor, -0.12), 'plastic', { role: 'cargo' });
    }
  }
  // 驾驶室
  box(ctx, 'cabin', '驾驶室', { w: cabW, h: cabH, d: W, r: 0.3 }, [cabX, ground + 0.34 + cabH / 2, 0], primary, 'gloss', { role: 'cabin' });
  const winY = ground + 0.34 + cabH * 0.66;
  putVariant(ctx, 'window', 'rect', { p: [cabX + cabW / 2, winY, 0], w: W * 0.72, h: cabH * 0.4, facing: 'x', frame: isLight(primary) ? shade(primary, -0.1) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_front', '前挡风玻璃');
  putVariant(ctx, 'window', 'rect', { p: [cabX, winY, W / 2], w: cabW * 0.58, h: cabH * 0.36, facing: 'z', frame: isLight(primary) ? shade(primary, -0.1) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_L', '侧车窗');
  putVariant(ctx, 'window', 'rect', { p: [cabX, winY, -W / 2], w: cabW * 0.58, h: cabH * 0.36, facing: 'z', frame: isLight(primary) ? shade(primary, -0.1) : '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_R', '侧车窗');
  // 车轮：6 轮
  const variantWheel = P.rainbow ? 'candy' : 'offroad';
  [cabX - 0.2, cargoX + cargoW * 0.28, cargoX - cargoW * 0.26].forEach((ax, i) => {
    addWheel(ctx, intent, P, { group: `wheel_L${i + 1}`, x: ax, z: W / 2 - 0.12, R, variant: variantWheel });
    addWheel(ctx, intent, P, { group: `wheel_R${i + 1}`, x: ax, z: -W / 2 + 0.12, R, variant: variantWheel });
  });
  for (const s of [-1, 1]) {
    sph(ctx, 'headlights', '前车灯', { r: 0.15, ws: 0.8 }, [L / 2 - 0.02, ground + 0.72, s * W * 0.32], LIGHT, 'glow', { role: 'headlight', lc: 1 });
  }
  box(ctx, 'bumper_f', '前保险杠', { w: 0.2, h: 0.24, d: W * 0.86, r: 0.08 }, [L / 2 + 0.02, ground + 0.24, 0], DARK, 'matte', { role: 'bumper' });
  if (fire) {
    // 警灯 + 云梯
    const ly = ground + 0.34 + cabH;
    box(ctx, 'lightbar', '警灯', { w: 0.34, h: 0.08, d: 1.1, r: 0.04 }, [cabX, ly + 0.05, 0], DARK, 'matte', { role: 'lightbar', lc: 1 });
    box(ctx, 'lightbar', '警灯', { w: 0.28, h: 0.15, d: 0.46, r: 0.07 }, [cabX, ly + 0.16, 0.25], '#E5482E', 'glow', { role: 'lightbar', lc: 1 });
    box(ctx, 'lightbar', '警灯', { w: 0.28, h: 0.15, d: 0.46, r: 0.07 }, [cabX, ly + 0.16, -0.25], '#3B7DE6', 'glow', { role: 'lightbar', lc: 1 });
    const topY = ground + 0.34 + cargoH + 0.18;
    const ladderX = cargoX - 0.15;
    for (const s of [-1, 1]) {
      box(ctx, 'ladder', '云梯', { w: 4.4, h: 0.1, d: 0.09, r: 0.03 }, [ladderX, topY, s * 0.34], '#D9DDE6', 'metal', { role: 'ladder', lc: 1 });
      box(ctx, 'ladder', '云梯', { w: 4.4, h: 0.22, d: 0.07, r: 0.02 }, [ladderX, topY + 0.12, s * 0.34], '#D9DDE6', 'metal', { role: 'ladder', lc: 1 });
    }
    for (let i = 0; i < 9; i++) {
      box(ctx, 'ladder', '云梯', { w: 0.07, h: 0.06, d: 0.72 }, [ladderX - 1.9 + i * 0.475, topY - 0.02, 0], '#B9C0CC', 'metal', { role: 'ladder', lc: 1 });
    }
    // 侧面器材舱
    for (const s of [-1, 1]) {
      for (const dx of [-cargoW * 0.26, cargoW * 0.1]) {
        box(ctx, 'hatch', '器材舱门', { w: 0.95, h: 0.66, d: 0.05, r: 0.05 }, [cargoX + dx, ground + 0.9, s * (W / 2 + 0.03)], '#F7F1E6', 'plastic', { role: 'hatch', lc: 1 });
      }
    }
    for (const s of [-1, 1]) box(ctx, 'deco', '白色腰线', { w: L * 0.86, h: 0.14, d: 0.03, r: 0.02 }, [0, ground + 0.62, s * (W / 2 + 0.01)], '#FFF9EC', 'gloss', { role: 'deco', lc: 1 });
  }
  // 卡车后轮挡泥板
  box(ctx, 'bumper_r', '后保险杠', { w: 0.16, h: 0.2, d: W * 0.8, r: 0.06 }, [-L / 2 - 0.02, ground + 0.26, 0], DARK, 'matte', { role: 'bumper' });
  extrasOnVehicle(ctx, intent, P, { x: cabX, roofY: ground + 0.34 + cabH, width: W, L });
}

function train(ctx, intent, P) {
  const primary = P.primary, accent = P.accent;
  // 车架
  box(ctx, 'chassis', '车架', { w: 4.4, h: 0.24, d: 1.5, r: 0.08 }, [0, 0.62, 0], DARK, 'matte', { role: 'chassis' });
  // 锅炉
  cyl(ctx, 'boiler', '锅炉', { rt: 0.62, rb: 0.62, h: 3.1, seg: 32 }, [0.55, 1.3, 0], primary, 'gloss', { role: 'boiler', r: [0, 0, 90] });
  // 前脸
  cyl(ctx, 'face', '前脸', { rt: 0.68, rb: 0.68, h: 0.18, seg: 32 }, [2.16, 1.3, 0], accent, 'gloss', { role: 'face', r: [0, 0, 90] });
  cyl(ctx, 'face', '前脸', { rt: 0.22, rb: 0.22, h: 0.2, seg: 20 }, [2.27, 1.3, 0], '#FFF2B8', 'glow', { role: 'face', r: [0, 0, 90], lc: 1 });
  // 烟囱
  cyl(ctx, 'chimney', '烟囱', { rt: 0.2, rb: 0.26, h: 0.8, seg: 22 }, [1.5, 2.32, 0], DARK, 'matte', { role: 'chimney', lc: 1 });
  cyl(ctx, 'chimney', '烟囱', { rt: 0.3, rb: 0.24, h: 0.16, seg: 22 }, [1.5, 2.76, 0], accent, 'gloss', { role: 'chimney' });
  if (has(intent, 'smoke') || has(intent, 'smile')) {
    sph(ctx, 'smoke', '蒸汽', { r: 0.26 }, [1.72, 3.14, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1, sc: 1 });
    sph(ctx, 'smoke', '蒸汽', { r: 0.36 }, [2.1, 3.44, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
    sph(ctx, 'smoke', '蒸汽', { r: 0.24 }, [2.55, 3.66, 0], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
  }
  // 蒸汽包
  sph(ctx, 'dome', '蒸汽包', { r: 0.3, hs: 0.86 }, [0.55, 1.95, 0], accent, 'gloss', { role: 'dome' });
  // 驾驶室
  box(ctx, 'cabin', '驾驶室', { w: 1.36, h: 1.55, d: 1.72, r: 0.18 }, [-1.45, 1.62, 0], primary, 'gloss', { role: 'cabin' });
  box(ctx, 'roof', '车顶', { w: 1.56, h: 0.14, d: 1.92, r: 0.07 }, [-1.45, 2.44, 0], accent, 'gloss', { role: 'roof' });
  putVariant(ctx, 'window', 'rect', { p: [-1.45, 1.95, 0.86], w: 0.78, h: 0.52, facing: 'z', frame: '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_L', '驾驶室窗');
  putVariant(ctx, 'window', 'rect', { p: [-1.45, 1.95, -0.86], w: 0.78, h: 0.52, facing: 'z', frame: '#FFF9EC', tint: GLASS, variant: 'rect' }, 'window_R', '驾驶室窗');
  // 排障器
  wedge(ctx, 'plow', '排障器', { w: 1.7, h: 0.6, d: 0.8 }, [2.42, 0.44, 0], accent, 'gloss', { role: 'plow', r: [0, 90, 0] });
  // 车轮
  const variantWheel = P.rainbow ? 'candy' : 'sport';
  [1.35, 0.42, -0.55].forEach((ax, i) => {
    addWheel(ctx, intent, P, { group: `wheel_L${i + 1}`, x: ax, z: 0.84, R: 0.42, variant: variantWheel, width: 0.28 });
    addWheel(ctx, intent, P, { group: `wheel_R${i + 1}`, x: ax, z: -0.84, R: 0.42, variant: variantWheel, width: 0.28 });
  });
  // 连杆
  box(ctx, 'rod', '连杆', { w: 2.1, h: 0.08, d: 0.08, r: 0.03 }, [0.4, 0.42, 0.96], '#D9DDE6', 'metal', { role: 'rod', lc: 1 });
  box(ctx, 'rod', '连杆', { w: 2.1, h: 0.08, d: 0.08, r: 0.03 }, [0.4, 0.42, -0.96], '#D9DDE6', 'metal', { role: 'rod', lc: 1 });
  // 车头灯
  for (const s of [-1, 1]) sph(ctx, 'headlights', '车头灯', { r: 0.13 }, [2.25, 1.62, s * 0.38], LIGHT, 'glow', { role: 'headlight', lc: 1 });
  // 条纹
  if (has(intent, 'stripes') || P.rainbow) {
    for (const s of [-1, 1]) box(ctx, 'deco', '锅炉饰带', { w: 2.8, h: 0.14, d: 0.03 }, [0.55, 1.3, s * 0.6], accent, 'gloss', { role: 'deco', lc: 1 });
  }
  extrasOnVehicle(ctx, intent, P, { x: -1.45, roofY: 2.5, width: 1.7, L: 4.6 });
}

export function buildVehicle(ctx, intent) {
  const v = intent.variant;
  if (v === 'bus') return bus(ctx, intent, makePalette(intent, DEFAULTS.bus));
  if (v === 'truck') return truck(ctx, intent, makePalette(intent, DEFAULTS.truck), false);
  if (v === 'fire') return truck(ctx, intent, makePalette(intent, DEFAULTS.fire), true);
  if (v === 'train') return train(ctx, intent, makePalette(intent, DEFAULTS.train));
  return carLike(ctx, intent, v);
}

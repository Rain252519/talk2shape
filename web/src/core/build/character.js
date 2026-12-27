// 角色：机器人 / 宇航员
import { box, cyl, sph, hemi, cone, cap, tor, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE = '#26242E';

// ---------------- 机器人 ----------------
export function buildRobotSafe(ctx, intent) {
  const P = makePalette(intent, { primary: '#4F8FE4', secondary: '#F5F7FA', accent: '#F6C231' });
  const primary = P.primary;
  const secondary = P.colors[1] || '#F3F5F9';
  const accent = P.colors[2] || '#F6C231';
  const dark = '#2E3342';
  const light = shade(primary, 0.1), deep = shade(primary, -0.16);
  const cute = mod(intent, 'cute') || has(intent, 'smile');

  // 脚
  for (const s of [-1, 1]) {
    box(ctx, 'boots', '脚掌', { w: 0.68, h: 0.36, d: 1.0, r: 0.17 }, [s * 0.5, 0.24, 0.14], secondary, 'gloss', { role: 'boot' });
    box(ctx, 'boots', '鞋底', { w: 0.72, h: 0.12, d: 1.06, r: 0.06 }, [s * 0.5, 0.06, 0.14], dark, 'matte', { role: 'sole', lc: 1 });
    sph(ctx, 'boots', '鞋头', { r: 0.2, ws: 1.05, hs: 0.62, ds: 0.72 }, [s * 0.5, 0.17, 0.64], accent, 'gloss', { role: 'boot' });
  }
  // 腿
  for (const s of [-1, 1]) {
    cap(ctx, 'legs', '小腿', { r: 0.205, len: 0.82 }, [s * 0.5, 0.76, 0], lighter(shade(deep, 0.2)), 'gloss', { role: 'leg' });
    sph(ctx, 'knees', '膝盖', { r: 0.23 }, [s * 0.5, 1.12, 0.04], accent, 'gloss', { role: 'knee' });
    cap(ctx, 'legs', '大腿', { r: 0.235, len: 0.86 }, [s * 0.5, 1.48, 0], deep, 'gloss', { role: 'leg' });
    tor(ctx, 'legs', '腿部条纹', { R: 0.235, r: 0.045, seg: 24, rs: 8 }, [s * 0.5, 0.62, 0], accent, 'gloss', { role: 'leg', rot: [90, 0, 0], lc: 1 });
  }
  // 腰部
  cyl(ctx, 'waist', '腰', { rt: 0.56, rb: 0.62, h: 0.34, seg: 28 }, [0, 1.95, 0], dark, 'metal', { role: 'waist', lc: 1 });
  tor(ctx, 'waist', '腰带', { R: 0.6, r: 0.075, seg: 30, rs: 10 }, [0, 1.95, 0], accent, 'metal', { role: 'waist', rot: [90, 0, 0] });
  // 躯干
  box(ctx, 'torso', '身体', { w: 1.56, h: 1.36, d: 1.04, r: 0.28 }, [0, 2.72, 0], primary, 'gloss', { role: 'torso' });
  box(ctx, 'chest', '胸甲', { w: 1.02, h: 0.82, d: 0.14, r: 0.14 }, [0, 2.78, 0.5], secondary, 'gloss', { role: 'chest' });
  // 胸口的能量核心
  tor(ctx, 'core', '能量核心', { R: 0.2, r: 0.075, seg: 28, rs: 12 }, [0, 2.86, 0.58], accent, 'glow', { role: 'core', lc: 1 });
  sph(ctx, 'core', '能量核心', { r: 0.11, ds: 0.5 }, [0, 2.86, 0.61], '#FFF2B8', 'glow', { role: 'core', lc: 1 });
  // 按钮
  [[-0.27, 2.48, 0.585, '#4FE3D0'], [0, 2.48, 0.585, '#FFD24A'], [0.27, 2.48, 0.585, '#FF6B6B']].forEach(([x, y, z, c]) => sph(ctx, 'buttons', '按钮', { r: 0.075, ds: 0.5 }, [x, y, z], c, 'glow', { role: 'button', lc: 1 }));
  // 肩 & 手臂
  for (const s of [-1, 1]) {
    sph(ctx, 'shoulders', '肩膀', { r: 0.32, ws: 1.05, hs: 0.95, ds: 1 }, [s * 0.98, 3.16, 0], accent, 'gloss', { role: 'shoulder' });
    cap(ctx, 'arm_L', s < 0 ? '左臂' : '右臂', { r: 0.2, len: 0.9 }, [s * 1.26, 2.76, 0.02], light, 'gloss', { role: 'arm', rot: [0, 0, -s * 16] });
    sph(ctx, 'elbows', '肘关节', { r: 0.21 }, [s * 1.4, 2.36, 0.05], dark, 'metal', { role: 'elbow', lc: 1 });
    cap(ctx, 'arm_L', s < 0 ? '左臂' : '右臂', { r: 0.185, len: 0.84 }, [s * 1.45, 1.98, 0.14], deep, 'gloss', { role: 'arm', rot: [24, 0, -s * 6] });
    // 手：圆球 + 两根夹爪
    sph(ctx, 'hands', '手', { r: 0.25, ws: 1, hs: 0.9, ds: 0.95 }, [s * 1.48, 1.5, 0.34], secondary, 'gloss', { role: 'hand' });
    for (const k of [-1, 1]) {
      box(ctx, 'hands', '夹爪', { w: 0.11, h: 0.34, d: 0.16, r: 0.05 }, [s * 1.48 + k * 0.14, 1.24, 0.38], accent, 'gloss', { role: 'claw', rot: [0, 0, -k * 10] });
    }
  }
  // 脖子
  cyl(ctx, 'neck', '脖子', { rt: 0.19, rb: 0.23, h: 0.3, seg: 20 }, [0, 3.55, 0], dark, 'metal', { role: 'neck', lc: 1 });
  // 头
  box(ctx, 'head', '脑袋', { w: 1.3, h: 0.98, d: 1.04, r: 0.32 }, [0, 4.12, 0], primary, 'gloss', { role: 'head' });
  // 面屏
  box(ctx, 'screen', '面屏', { w: 0.98, h: 0.6, d: 0.12, r: 0.16 }, [0, 4.13, 0.49], '#1E2433', 'gloss', { role: 'screen', lc: 1 });
  // 发光眼睛
  putVariant(ctx, 'eyes', cute ? 'sparkle' : 'round', { p: [0, 4.17, 0.565], gap: 0.25, r: 0.135, variant: cute ? 'sparkle' : 'round', color: '#7DF3FF', white: '#FFFDF2' }, 'eyes', '眼睛');
  // LED 笑嘴
  for (const [dx, hh, yy] of [[-0.15, 0.05, 3.935], [0, 0.05, 3.91], [0.15, 0.05, 3.935]]) {
    box(ctx, 'mouth', 'LED 嘴巴', { w: 0.11, h: hh, d: 0.05, r: 0.02 }, [dx, yy, 0.565], '#7DF3FF', 'glow', { role: 'mouth', lc: 1 });
  }
  // 耳朵（侧边圆盘）
  for (const s of [-1, 1]) {
    cyl(ctx, 'ears', '耳麦', { rt: 0.2, rb: 0.2, h: 0.16, seg: 24 }, [s * 0.72, 4.12, 0], accent, 'gloss', { role: 'ear', rot: [0, 0, 90] });
    sph(ctx, 'ears', '耳麦灯', { r: 0.075, ds: 0.5 }, [s * 0.81, 4.12, 0], '#FFF2B8', 'glow', { role: 'ear', lc: 1 });
  }
  // 天线
  cyl(ctx, 'antenna', '天线', { rt: 0.04, rb: 0.055, h: 0.46, seg: 10 }, [0.34, 4.72, 0], dark, 'metal', { role: 'antenna', lc: 1 });
  sph(ctx, 'antenna', '天线球', { r: 0.12 }, [0.34, 4.98, 0], accent === '#F6C231' ? '#FF6B6B' : accent, 'glow', { role: 'antenna' });
  // 彩带 / 装饰
  if (has(intent, 'stripes') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [accent];
    cols.forEach((c, i) => box(ctx, 'deco', '机身条纹', { w: 1.44, h: 0.09, d: 0.03, r: 0.02 }, [0, 2.36 + i * 0.11, 0.528], c, 'gloss', { role: 'deco', lc: 1 }));
  }
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) {
      box(ctx, 'wings', '翅膀', { w: 1.15, h: 0.12, d: 0.95, r: 0.08 }, [s * 1.25, 3.05, -0.62], '#FFF7E8', 'gloss', { role: 'wing', rot: [s * 14, -s * 26, s * 16], lc: 1 });
      box(ctx, 'wings', '翅膀', { w: 0.8, h: 0.1, d: 0.62, r: 0.07 }, [s * 1.72, 3.36, -0.98], accent, 'gloss', { role: 'wing', rot: [s * 16, -s * 28, s * 18] });
    }
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.34, h: 0.56, seg: 18 }, [0, 4.82, 0.06], P.colors[1] || '#E5482E', 'gloss', { role: 'hat' });
    sph(ctx, 'hat', '帽球', { r: 0.1 }, [0, 5.14, 0.06], '#FFF7E8', 'gloss', { role: 'hat', lc: 1 });
  }
  if (has(intent, 'glow')) {
    box(ctx, 'underglow', '底盘灯', { w: 1.3, h: 0.06, d: 0.9, r: 0.03 }, [0, 0.06, 0], accent, 'glow', { role: 'glow' });
  }
}

function lighter(c) { return c; }

// ---------------- 宇航员 ----------------
export function buildAstronautSafe(ctx, intent) {
  const P = makePalette(intent, { primary: '#F6F4EE', accent: '#F26D8D' });
  const suit = P.hasUserColor ? P.primary : '#F6F4EE';
  const accent = P.colors[1] || '#F26D8D';
  const grey = '#D7DDE6';
  const dark = '#2E3342';
  // 月面底座
  cyl(ctx, 'base', '月面', { rt: 2.05, rb: 2.15, h: 0.22, seg: 44 }, [0, 0.11, 0], '#B9BFC9', 'matte', { role: 'base', lc: 1 });
  [[-1.45, 0.02, 0.85, 0.42], [1.5, 0.02, -0.55, 0.36], [1.2, 0.02, 1.05, 0.26], [-0.95, 0.02, -1.15, 0.3]].forEach(([x, y, z, r]) => {
    sph(ctx, 'base', '环形山', { r, ws: 1.2, hs: 0.18, ds: 1.1 }, [x, 0.2, z], '#A2A9B5', 'matte', { role: 'crater', lc: 1 });
  });
  // 靴子
  for (const s of [-1, 1]) {
    box(ctx, 'boots', '靴子', { w: 0.56, h: 0.38, d: 0.92, r: 0.16 }, [s * 0.4, 0.42, 0.12], grey, 'gloss', { role: 'boot' });
    box(ctx, 'boots', '靴底', { w: 0.6, h: 0.12, d: 0.98, r: 0.06 }, [s * 0.4, 0.24, 0.12], dark, 'matte', { role: 'sole', lc: 1 });
  }
  // 腿
  for (const s of [-1, 1]) {
    cap(ctx, 'legs', '腿', { r: 0.235, len: 1.05 }, [s * 0.4, 1.02, 0], suit, 'gloss', { role: 'leg' });
    tor(ctx, 'legs', '裤脚条', { R: 0.245, r: 0.055, seg: 24, rs: 8 }, [s * 0.4, 0.82, 0], accent, 'gloss', { role: 'leg', rot: [90, 0, 0], lc: 1 });
    tor(ctx, 'legs', '膝部条', { R: 0.245, r: 0.045, seg: 24, rs: 8 }, [s * 0.4, 1.24, 0], grey, 'gloss', { role: 'leg', rot: [90, 0, 0], lc: 1 });
  }
  // 躯干
  box(ctx, 'torso', '宇航服', { w: 1.42, h: 1.4, d: 0.98, r: 0.32 }, [0, 2.24, 0], suit, 'gloss', { role: 'torso' });
  // 腰带
  tor(ctx, 'belt', '腰带', { R: 0.72, r: 0.085, seg: 32, rs: 10 }, [0, 1.62, 0], accent, 'gloss', { role: 'belt', rot: [90, 0, 0] });
  sph(ctx, 'belt', '腰带扣', { r: 0.14, ds: 0.6 }, [0, 1.62, 0.72], '#F6C231', 'gloss', { role: 'belt', lc: 1 });
  // 胸前控制盒
  box(ctx, 'chest', '胸前控制盒', { w: 0.92, h: 0.66, d: 0.24, r: 0.12 }, [0, 2.34, 0.52], grey, 'gloss', { role: 'chest' });
  [[-0.25, 2.42, 0.66, '#FF6B6B'], [0, 2.42, 0.66, '#FFD24A'], [0.25, 2.42, 0.66, '#4FE3D0']].forEach(([x, y, z, c]) => sph(ctx, 'buttons', '按钮', { r: 0.075, ds: 0.5 }, [x, y, z], c, 'glow', { role: 'button', lc: 1 }));
  box(ctx, 'buttons', '显示屏', { w: 0.44, h: 0.12, d: 0.04, r: 0.04 }, [0, 2.2, 0.66], '#2E3342', 'gloss', { role: 'display', lc: 1 });
  // 背包
  box(ctx, 'pack', '生命维持背包', { w: 1.12, h: 1.28, d: 0.56, r: 0.22 }, [0, 2.3, -0.66], grey, 'gloss', { role: 'pack' });
  for (const s of [-1, 1]) {
    cyl(ctx, 'pack', '氧气罐', { rt: 0.13, rb: 0.13, h: 0.86, seg: 20 }, [s * 0.3, 2.32, -0.98], accent, 'gloss', { role: 'pack' });
    sph(ctx, 'pack', '氧气罐顶', { r: 0.13, hs: 0.8 }, [s * 0.3, 2.76, -0.98], shade(accent, 0.2), 'gloss', { role: 'pack', lc: 1 });
  }
  // 手臂
  for (const s of [-1, 1]) {
    sph(ctx, 'shoulders', '肩', { r: 0.3 }, [s * 0.86, 2.74, 0], suit, 'gloss', { role: 'shoulder' });
    cap(ctx, `arm_${s < 0 ? 'L' : 'R'}`, '手臂', { r: 0.215, len: 0.88 }, [s * 1.06, 2.38, 0.06], suit, 'gloss', { role: 'arm', rot: [12, 0, -s * 24] });
    sph(ctx, `arm_${s < 0 ? 'L' : 'R'}`, '肘', { r: 0.2 }, [s * 1.24, 1.96, 0.14], grey, 'gloss', { role: 'elbow' });
    cap(ctx, `arm_${s < 0 ? 'L' : 'R'}`, '手臂', { r: 0.2, len: 0.82 }, [s * 1.32, 1.62, 0.32], suit, 'gloss', { role: 'arm', rot: [40, 0, -s * 6] });
    sph(ctx, `arm_${s < 0 ? 'L' : 'R'}`, '手套', { r: 0.26, ws: 1, hs: 0.95, ds: 1.02 }, [s * 1.36, 1.18, 0.52], accent, 'gloss', { role: 'glove' });
    tor(ctx, `arm_${s < 0 ? 'L' : 'R'}`, '袖口条', { R: 0.215, r: 0.05, seg: 22, rs: 8 }, [s * 1.31, 1.5, 0.38], grey, 'gloss', { role: 'arm', rot: [40, 0, 0], lc: 1 });
  }
  // 头盔颈环
  tor(ctx, 'collar', '头盔颈环', { R: 0.5, r: 0.1, seg: 34, rs: 12 }, [0, 3.0, 0], grey, 'metal', { role: 'collar', rot: [90, 0, 0] });
  // 头盔
  sph(ctx, 'helmet', '头盔', { r: 0.74, ws: 1.03, hs: 0.98, ds: 1.0 }, [0, 3.56, 0], '#FAF8F2', 'gloss', { role: 'helmet' });
  // 面罩
  sph(ctx, 'visor', '面罩', { r: 0.6, ws: 0.94, hs: 0.74, ds: 0.62 }, [0, 3.55, 0.38], '#31435F', 'gloss', { role: 'visor', lc: 1 });
  // 面罩高光
  sph(ctx, 'visor', '面罩高光', { r: 0.2, ws: 0.55, hs: 1.1, ds: 0.25 }, [-0.24, 3.74, 0.68], '#FFFFFF', 'glow', { role: 'shine', lc: 1, rot: [0, -20, 26] });
  // 面罩里的脸
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') || true ? 'sparkle' : 'round', { p: [0, 3.58, 0.735], gap: 0.2, r: 0.11, variant: 'sparkle', color: '#1B2638', white: '#E8FBFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '微笑', { r: 0.075, ws: 1.35, hs: 0.52, ds: 0.4 }, [0, 3.36, 0.75], '#E8FBFF', 'glow', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.1, ws: 1, hs: 0.7, ds: 0.36 }, [s * 0.34, 3.44, 0.68], '#FF8FA3', 'glow', { role: 'cheek', lc: 1 });
  // 头盔耳灯
  for (const s of [-1, 1]) {
    cyl(ctx, 'helmet', '耳灯', { rt: 0.18, rb: 0.18, h: 0.14, seg: 24 }, [s * 0.74, 3.56, 0], accent, 'gloss', { role: 'earlight', rot: [0, 0, 90] });
    sph(ctx, 'helmet', '耳灯', { r: 0.08, ds: 0.5 }, [s * 0.82, 3.56, 0], '#FFF2B8', 'glow', { role: 'earlight', lc: 1 });
  }
  // 天线
  cyl(ctx, 'antenna', '头盔天线', { rt: 0.03, rb: 0.045, h: 0.34, seg: 8 }, [0.42, 4.42, -0.06], grey, 'metal', { role: 'antenna', lc: 1 });
  sph(ctx, 'antenna', '天线球', { r: 0.085 }, [0.42, 4.62, -0.06], accent, 'glow', { role: 'antenna' });
  // 月球旗
  if (has(intent, 'flag') || true) {
    const fx = 1.42, fz = -0.5;
    cyl(ctx, 'flag', '旗杆', { rt: 0.035, rb: 0.05, h: 2.1, seg: 10 }, [fx, 1.25, fz], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
    box(ctx, 'flag', '小旗', { w: 0.86, h: 0.54, d: 0.04, r: 0.04 }, [fx + 0.46, 1.98, fz + 0.02], accent, 'matte', { role: 'flag' });
    sph(ctx, 'flag', '旗上星星', { r: 0.09, ws: 1, hs: 0.9, ds: 0.3 }, [fx + 0.28, 2.06, fz + 0.05], '#FFF7E8', 'glow', { role: 'flag', lc: 1 });
    sph(ctx, 'flag', '旗上星星', { r: 0.06, ws: 1, hs: 0.9, ds: 0.3 }, [fx + 0.52, 1.98, fz + 0.05], '#FFF7E8', 'glow', { role: 'flag', lc: 1 });
  }
  // 小月岩
  [[-1.35, 0.26, 0.5, 0.18], [1.55, 0.24, 0.62, 0.15], [-0.9, 0.24, 1.1, 0.12]].forEach(([x, y, z, r]) => sph(ctx, 'rocks', '小月岩', { r, ws: 1.15, hs: 0.7, ds: 1 }, [x, y, z], '#99A1AD', 'matte', { role: 'rock', lc: 1 }));
  // 飘浮小星星
  if (has(intent, 'stars') || has(intent, 'starsky') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : ['#FFF2B8', '#FFD24A'];
    [[-1.65, 3.4, 0.4, 0.09], [1.72, 3.9, 0.2, 0.08], [-1.4, 4.5, -0.2, 0.07], [0.95, 4.9, 0.1, 0.07]].forEach(([x, y, z, r], i) => {
      sph(ctx, 'stars', '小星星', { r, ws: 0.8, hs: 1.35, ds: 0.8 }, [x, y, z], cols[i % cols.length], 'glow', { role: 'star', lc: 1 });
    });
  }
  if (has(intent, 'hat')) {
    cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, 4.58, 0], '#F6C231', 'gloss', { role: 'hat' });
  }
}

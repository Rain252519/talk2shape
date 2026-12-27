// 建筑：小房子 / 城堡 / 学校 / 医院 / 小商店 / 高塔 / 灯塔
import { box, cyl, sph, hemi, cone, cap, tor, wedge, makePalette, has, mod, mix, shade, isLight, RAINBOW, DARK } from './helpers.js';
import { putVariant } from './variants.js';

const GLASS = '#8FD0F2';
const FRAME = '#FFFBF2';
const WOOD = '#B9793F';
const STONE = '#D9D2C2';
const LEAF = '#4FA36A';
const LEAF2 = '#67B97C';

function plinth(ctx, w, d, color = STONE) {
  box(ctx, 'base', '地基', { w: w + 1.2, h: 0.24, d: d + 1.1, r: 0.14 }, [0, 0.12, 0], color, 'matte', { role: 'base', lc: 1 });
}

function bush(ctx, x, z, r = 0.36, color = LEAF, y = 0.24) {
  sph(ctx, 'garden', '灌木', { r, ws: 1.1, hs: 0.86, ds: 1.05 }, [x, y + r * 0.72, z], color, 'matte', { role: 'bush' });
  sph(ctx, 'garden', '灌木', { r: r * 0.68, ws: 1, hs: 0.86, ds: 1 }, [x + r * 0.72, y + r * 0.52, z + r * 0.1], color === LEAF ? LEAF2 : color, 'matte', { role: 'bush' });
}

function flower(ctx, x, z, color, y = 0.24, s = 1) {
  cyl(ctx, 'garden', '花茎', { rt: 0.035 * s, rb: 0.045 * s, h: 0.44 * s, seg: 8 }, [x, y + 0.22 * s, z], '#4E9A5B', 'matte', { role: 'stem' });
  for (let i = 0; i < 5; i++) {
    const a = (i * 72) * Math.PI / 180;
    sph(ctx, 'garden', '花瓣', { r: 0.11 * s, ws: 1, hs: 0.6, ds: 1 }, [x + Math.cos(a) * 0.12 * s, y + 0.47 * s, z + Math.sin(a) * 0.12 * s], color, 'gloss', { role: 'petal' });
  }
  sph(ctx, 'garden', '花心', { r: 0.09 * s, hs: 0.8 }, [x, y + 0.5 * s, z], '#F6C231', 'gloss', { role: 'petal', lc: 1 });
}

function tree(ctx, x, z, s = 1, y = 0.24) {
  cyl(ctx, 'garden', '树干', { rt: 0.13 * s, rb: 0.19 * s, h: 1.0 * s, seg: 12 }, [x, y + 0.5 * s, z], '#9A6A3F', 'matte', { role: 'trunk' });
  sph(ctx, 'garden', '树冠', { r: 0.62 * s, ws: 1.05, hs: 0.92, ds: 1.05 }, [x, y + 1.35 * s, z], LEAF, 'matte', { role: 'leaf' });
  sph(ctx, 'garden', '树冠', { r: 0.42 * s }, [x + 0.4 * s, y + 1.12 * s, z + 0.15 * s], LEAF2, 'matte', { role: 'leaf' });
  sph(ctx, 'garden', '树冠', { r: 0.38 * s }, [x - 0.36 * s, y + 1.5 * s, z - 0.12 * s], LEAF2, 'matte', { role: 'leaf' });
}

function gardenDecor(ctx, w, d) {
  // 门前小路
  for (let i = 0; i < 3; i++) {
    box(ctx, 'garden', '石板路', { w: 1.05 - i * 0.05, h: 0.08, d: 0.46, r: 0.12 }, [0, 0.26, d / 2 + 0.62 + i * 0.52], '#E7DFD0', 'matte', { role: 'path', lc: 1 });
  }
  bush(ctx, -w / 2 - 0.05, d / 2 + 0.48, 0.38);
  bush(ctx, w / 2 + 0.1, d / 2 + 0.52, 0.34);
  flower(ctx, -w / 2 + 0.55, d / 2 + 0.42, '#F26D8D');
  flower(ctx, w / 2 - 0.55, d / 2 + 0.4, '#F6C231', 0.24, 0.9);
  flower(ctx, -w / 2 - 0.65, d / 2 + 0.3, '#FFFFFF');
}

function frontWindows(ctx, positions, { w = 0.86, h = 0.96, frame = FRAME, tint = GLASS, variant = 'rect', facing = 'z', f } = {}) {
  positions.forEach((p, i) => {
    const [x, y, z] = p;
    putVariant(ctx, 'window', variant, { p: [x, y, z], w, h, facing, frame, tint, variant, f }, `window_${i + 1}`, i === 0 && facing === 'z' ? '窗户' : '窗户');
  });
}

// ---------------- 小房子 ----------------
function house(ctx, intent, P) {
  const primary = P.primary, accent = P.accent, secondary = P.secondary;
  const w = 4.2, d = 3.4;
  const two = has(intent, 'twoFloors') || (intent.counts && intent.counts.floor >= 2);
  const base = 0.24;
  plinth(ctx, w, d);
  const roofVariant = has(intent, 'flatroof') ? 'flat' : (has(intent, 'dome') ? 'dome' : 'gable');
  const ridge = d <= w ? 'z' : 'x';
  const frameColor = isLight(primary) ? FRAME : '#FFF9EC';
  const wallMat = 'matte';

  let topY, roofW, roofD, roofX = 0;
  if (two) {
    const h1 = 1.95, h2 = 1.55;
    box(ctx, 'walls', '一楼墙面', { w, h: h1, d, r: 0.08 }, [0, base + h1 / 2, 0], primary, wallMat, { role: 'wall' });
    box(ctx, 'trim', '楼层腰线', { w: w + 0.16, h: 0.14, d: d + 0.16, r: 0.05 }, [0, base + h1, 0], secondary, 'matte', { role: 'trim', lc: 1 });
    const w2 = w * 0.78, d2 = d * 0.8, x2 = -0.3;
    box(ctx, 'walls2', '二楼墙面', { w: w2, h: h2, d: d2, r: 0.08 }, [x2, base + h1 + h2 / 2, -0.05], primary, wallMat, { role: 'wall' });
    topY = base + h1 + h2;
    roofW = w2; roofD = d2; roofX = x2;
    // 一楼正面窗 + 门
    putVariant(ctx, 'window', 'rect', { p: [-1.22, base + 1.22, d / 2], w: 0.86, h: 0.96, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_F1', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [1.22, base + 1.22, d / 2], w: 0.86, h: 0.96, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_F2', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [-w / 2, base + 1.2, 0.25], w: 0.82, h: 0.92, facing: 'x', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_S1', '侧窗');
    putVariant(ctx, 'window', 'rect', { p: [w / 2, base + 1.2, -0.2], w: 0.82, h: 0.92, facing: 'x', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_S2', '侧窗');
    // 二楼窗
    putVariant(ctx, 'window', 'rect', { p: [x2 - 0.72, base + h1 + h2 * 0.56, -0.05 + d2 / 2], w: 0.72, h: 0.78, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_U1', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [x2 + 0.72, base + h1 + h2 * 0.56, -0.05 + d2 / 2], w: 0.72, h: 0.78, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_U2', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [x2 + w2 / 2, base + h1 + h2 * 0.56, 0.2], w: 0.66, h: 0.78, facing: 'x', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_U3', '侧窗');
    putVariant(ctx, 'door', 'rect', { p: [0, base, d / 2 + 0.01], w: 0.94, h: 1.42, facing: 'z', color: WOOD, frame: frameColor, knob: '#F6C231' }, 'door', '大门');
    if (has(intent, 'balcony')) {
      box(ctx, 'balcony', '小阳台', { w: 1.9, h: 0.12, d: 0.72, r: 0.05 }, [x2, base + h1 + 0.02, -0.05 + d2 / 2 + 0.35], secondary, 'matte', { role: 'balcony' });
      for (const xx of [-0.85, -0.3, 0.3, 0.85]) {
        box(ctx, 'balcony', '阳台栏杆', { w: 0.06, h: 0.52, d: 0.06, r: 0.02 }, [x2 + xx, base + h1 + 0.32, -0.05 + d2 / 2 + 0.68], secondary, 'matte', { role: 'balcony' });
      }
      box(ctx, 'balcony', '阳台扶手', { w: 1.9, h: 0.07, d: 0.09, r: 0.03 }, [x2, base + h1 + 0.58, -0.05 + d2 / 2 + 0.68], accent, 'matte', { role: 'balcony' });
    }
  } else {
    const h = 2.55;
    box(ctx, 'walls', '墙面', { w, h, d, r: 0.08 }, [0, base + h / 2, 0], primary, wallMat, { role: 'wall' });
    // 墙角石块装饰
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(ctx, 'corner', '墙角石', { w: 0.22, h: h * 0.96, d: 0.22, r: 0.06 }, [sx * (w / 2 - 0.04), base + h / 2, sz * (d / 2 - 0.04)], shade(primary, -0.07), 'matte', { role: 'corner' });
    }
    topY = base + h;
    roofW = w; roofD = d; roofX = 0;
    const wy = base + 1.48;
    putVariant(ctx, 'window', 'rect', { p: [-1.3, wy, d / 2], w: 0.86, h: 0.98, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_F1', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [1.3, wy, d / 2], w: 0.86, h: 0.98, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_F2', '窗户');
    putVariant(ctx, 'window', 'rect', { p: [-w / 2, wy, 0.25], w: 0.82, h: 0.92, facing: 'x', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_S1', '侧窗');
    putVariant(ctx, 'window', 'rect', { p: [w / 2, wy, -0.15], w: 0.82, h: 0.92, facing: 'x', frame: frameColor, tint: GLASS, variant: 'rect' }, 'window_S2', '侧窗');
    putVariant(ctx, 'door', 'rect', { p: [0, base, d / 2 + 0.01], w: 0.94, h: 1.48, facing: 'z', color: WOOD, frame: frameColor, knob: '#F6C231' }, 'door', '大门');
    // 门廊台阶
    box(ctx, 'porch', '门前台阶', { w: 1.5, h: 0.12, d: 0.46, r: 0.06 }, [0, 0.28, d / 2 + 0.3], shade(STONE, 0.2), 'matte', { role: 'porch', lc: 1 });
    // 门楣小雨棚
    box(ctx, 'porch', '门楣', { w: 1.36, h: 0.1, d: 0.42, r: 0.05 }, [0, base + 1.62, d / 2 + 0.18], accent, 'gloss', { role: 'porch' });
  }
  // 屋顶
  putVariant(ctx, 'roof', roofVariant, { p: [roofX, topY, two ? -0.05 : 0], w: roofW + 0.85, d: roofD + 0.85, h: roofVariant === 'flat' ? 0.25 : 1.5, ridge, color: accent, accent: P.colors[1] || '#F6C231', mat: 'plastic', variant: roofVariant }, 'roof', '屋顶');
  // 烟囱
  if (has(intent, 'chimney') || has(intent, 'smoke') || !two) {
    const cx = roofX + roofW * 0.24, cz = -roofD * 0.16;
    const cy = topY + 0.92;
    box(ctx, 'chimney', '烟囱', { w: 0.48, h: 1.15, d: 0.48, r: 0.07 }, [cx, cy, cz], '#C56A4A', 'matte', { role: 'chimney' });
    box(ctx, 'chimney', '烟囱帽', { w: 0.62, h: 0.14, d: 0.62, r: 0.05 }, [cx, cy + 0.62, cz], '#E7D9C4', 'matte', { role: 'chimney', lc: 1 });
    if (has(intent, 'smoke') || has(intent, 'smile')) {
      [[0.02, 0.95, 0.06, 0.16], [0.16, 1.24, 0.02, 0.21], [0.34, 1.55, 0.08, 0.15]].forEach(([dx, dy, dz, r]) => {
        sph(ctx, 'smoke', '炊烟', { r }, [cx + dx, cy + dy, cz + dz], '#FFFFFF', 'matte', { role: 'smoke', lc: 1 });
      });
    }
  }
  if (has(intent, 'garden')) gardenDecor(ctx, w, d);
  if (has(intent, 'wings')) {
    for (const s of [-1, 1]) box(ctx, 'wings', '小翅膀', { w: 0.5, h: 0.3, d: 1.25, r: 0.12 }, [roofX + s * (roofW / 2 + 0.5), topY + 0.45, 0], '#FFF7E8', 'gloss', { role: 'wing', rot: [0, 0, s * 28] });
  }
  if (has(intent, 'rainbow')) {
    // 屋檐彩虹旗串
    const R = RAINBOW.slice(0, 5);
    cyl(ctx, 'bunting', '彩旗绳', { rt: 0.018, rb: 0.018, h: w + 0.2, seg: 6 }, [0, topY + 0.12, d / 2 + 0.5], '#8A7B68', 'matte', { role: 'rope', rot: [0, 0, 90], lc: 1 });
    R.forEach((c, i) => box(ctx, 'bunting', '彩旗', { w: 0.3, h: 0.38, d: 0.04, r: 0.05 }, [-1.4 + i * 0.7, topY + 0.02, d / 2 + 0.52], c, 'matte', { role: 'flag', rot: [0, 0, 45], lc: 1 }));
  }
  if (has(intent, 'flag')) {
    cyl(ctx, 'flag', '旗杆', { rt: 0.035, rb: 0.05, h: 1.2, seg: 10 }, [roofX - roofW * 0.16, topY + (roofVariant === 'gable' ? 2.0 : 0.7), 0], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
    box(ctx, 'flag', '小旗', { w: 0.66, h: 0.42, d: 0.04, r: 0.04 }, [roofX - roofW * 0.16 + 0.36, topY + (roofVariant === 'gable' ? 2.38 : 1.08), 0], '#E5482E', 'matte', { role: 'flag' });
  }
}

// ---------------- 城堡 ----------------
function castle(ctx, intent, P) {
  const primary = P.hasUserColor ? P.primary : '#EDE3D1';
  const accent = P.colors[1] || '#3B6FD4';
  const light = shade(primary, 0.1), dark = shade(primary, -0.08);
  plinth(ctx, 6.2, 5.4, '#CFC7B6');
  // 中央主楼
  const kw = 2.7, kh = 3.5, kd = 2.4, ky = 0.24 + kh / 2;
  box(ctx, 'keep', '主楼', { w: kw, h: kh, d: kd, r: 0.08 }, [0, ky, -0.3], primary, 'matte', { role: 'keep' });
  box(ctx, 'keep', '主楼腰线', { w: kw + 0.14, h: 0.16, d: kd + 0.14, r: 0.05 }, [0, 0.24 + 1.35, -0.3], dark, 'matte', { role: 'keep' });
  // 主楼垛口
  for (const zz of [-kd / 2 - 0.12, kd / 2 + 0.12]) {
    for (let i = 0; i < 5; i++) {
      box(ctx, 'crenels', '城垛', { w: 0.36, h: 0.34, d: 0.26, r: 0.04 }, [(-1.08 + i * 0.54), 0.24 + kh + 0.17, -0.3 + zz], light, 'matte', { role: 'crenel' });
    }
  }
  for (const xx of [-kw / 2 - 0.1, kw / 2 + 0.1]) {
    for (let i = 0; i < 3; i++) {
      box(ctx, 'crenels', '城垛', { w: 0.26, h: 0.34, d: 0.36, r: 0.04 }, [xx, 0.24 + kh + 0.17, -0.55 + i * 0.6], light, 'matte', { role: 'crenel' });
    }
  }
  // 主楼屋顶（四角攒尖）
  putVariant(ctx, 'roof', 'pyramid', { p: [0, 0.24 + kh + 0.02, -0.3], w: kw + 0.3, d: kd + 0.3, h: 1.6, color: accent, accent: '#F6C231', variant: 'pyramid' }, 'roof', '主楼屋顶');
  // 主楼圆窗 + 拱门
  putVariant(ctx, 'window', 'round', { p: [-0.62, 0.24 + 2.55, -0.3 + kd / 2], w: 0.58, h: 0.58, facing: 'z', frame: '#F6E9C8', tint: GLASS, variant: 'round', f: 0.07 }, 'window_K1', '圆窗');
  putVariant(ctx, 'window', 'round', { p: [0.62, 0.24 + 2.55, -0.3 + kd / 2], w: 0.58, h: 0.58, facing: 'z', frame: '#F6E9C8', tint: GLASS, variant: 'round', f: 0.07 }, 'window_K2', '圆窗');
  putVariant(ctx, 'door', 'arch', { p: [0, 0.24, -0.3 + kd / 2 + 0.02], w: 1.15, h: 1.9, facing: 'z', color: WOOD, frame: '#D8CBB2', knob: '#F6C231' }, 'door', '城堡大门');
  // 门前吊桥
  box(ctx, 'bridge', '吊桥', { w: 1.7, h: 0.12, d: 1.25, r: 0.06 }, [0, 0.26, -0.3 + kd / 2 + 0.64], '#A9744A', 'matte', { role: 'bridge' });
  // 四角塔楼
  const towers = [[-2.55, 1.85], [2.55, 1.85], [-2.55, -2.35], [2.55, -2.35]];
  towers.forEach(([tx, tz], i) => {
    const th = 4.2, tr = 0.7, ty = 0.24 + th / 2;
    cyl(ctx, `tower_${i}`, '塔楼', { rt: tr * 0.9, rb: tr, h: th, seg: 28 }, [tx, ty, tz], i < 2 ? primary : light, 'matte', { role: 'tower' });
    tor(ctx, `tower_ring_${i}`, '塔楼檐口', { R: tr * 0.98, r: 0.15, seg: 28, rs: 10 }, [tx, 0.24 + th, tz], dark, 'matte', { role: 'tower', lc: 1, rot: [90, 0, 0] });
    putVariant(ctx, 'roof', 'pyramid', { p: [tx, 0.24 + th + 0.12, tz], w: tr * 2.2, d: tr * 2.2, h: 1.55, color: accent, accent: '#F6C231', variant: 'pyramid' }, `roof_${i}`, '塔楼屋顶');
    // 塔楼圆窗
    putVariant(ctx, 'window', 'round', { p: [tx, 2.55, tz + (tz > 0 ? tr * 0.92 : tr * 0.94)], w: 0.44, h: 0.44, facing: 'z', frame: '#F6E9C8', tint: GLASS, variant: 'round', f: 0.06 }, `window_T${i}`, '塔楼圆窗');
    if (i < 2) {
      // 塔顶旗帜
      const fy = 0.24 + th + 0.12 + 1.55;
      cyl(ctx, `pole_${i}`, '旗杆', { rt: 0.032, rb: 0.045, h: 0.95, seg: 10 }, [tx, fy + 0.42, tz], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
      box(ctx, `flag_${i}`, '旗帜', { w: 0.62, h: 0.36, d: 0.04, r: 0.04 }, [tx + 0.34, fy + 0.72, tz], accent === '#3B6FD4' ? '#E5482E' : accent, 'matte', { role: 'flag' });
    }
  });
  // 城墙（连接前塔）
  box(ctx, 'wall', '城墙', { w: 4.5, h: 0.9, d: 0.36, r: 0.08 }, [0, 0.69, 2.0], light, 'matte', { role: 'wall' });
  for (let i = 0; i < 7; i++) {
    box(ctx, 'crenels', '城垛', { w: 0.3, h: 0.3, d: 0.34, r: 0.04 }, [-1.95 + i * 0.65, 1.29, 2.0], primary, 'matte', { role: 'crenel' });
  }
  // 花园点缀
  if (has(intent, 'garden') || true) {
    bush(ctx, -1.5, 2.75, 0.32);
    bush(ctx, 1.55, 2.8, 0.3);
    flower(ctx, -2.15, 2.9, '#F26D8D');
    flower(ctx, 2.2, 2.92, '#F6C231', 0.24, 0.9);
  }
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 5).forEach((c, i) => box(ctx, 'bunting', '彩旗', { w: 0.32, h: 0.4, d: 0.04, r: 0.05 }, [-1.6 + i * 0.78, 2.5, 2.45], c, 'matte', { role: 'flag', rot: [0, 0, 45], lc: 1 }));
    cyl(ctx, 'bunting', '彩旗绳', { rt: 0.02, rb: 0.02, h: 4.3, seg: 6 }, [0, 2.62, 2.45], '#8A7B68', 'matte', { role: 'rope', rot: [0, 0, 90], lc: 1 });
  }
}

// ---------------- 学校 ----------------
function school(ctx, intent, P) {
  const primary = P.hasUserColor ? P.primary : '#F6E7C8';
  const accent = P.colors[1] || '#E5482E';
  const secondary = '#FFF9EC';
  const w = 7.4, d = 2.9, h = 3.4;
  plinth(ctx, w, d, '#D8D2C4');
  box(ctx, 'building', '教学楼', { w, h, d, r: 0.1 }, [0, 0.24 + h / 2, 0], primary, 'matte', { role: 'building' });
  box(ctx, 'trim', '楼层线', { w: w + 0.12, h: 0.14, d: d + 0.12, r: 0.05 }, [0, 0.24 + h * 0.52, 0], secondary, 'matte', { role: 'trim', lc: 1 });
  box(ctx, 'trim', '檐口', { w: w + 0.34, h: 0.2, d: d + 0.34, r: 0.07 }, [0, 0.24 + h + 0.06, 0], accent, 'matte', { role: 'trim' });
  // 屋顶
  putVariant(ctx, 'roof', 'gable', { p: [0, 0.24 + h + 0.14, 0], w: w + 0.4, d: d + 0.4, h: 0.95, ridge: 'x', color: accent, accent: '#F6C231', variant: 'gable', finial: '#F6C231' }, 'roof', '屋顶');
  // 正面窗户：中央钟楼两侧各 2 列 × 2 层
  const frameColor = isLight(primary) ? FRAME : '#FFF9EC';
  const xs = [-3.0, -2.05, 2.05, 3.0];
  let wi = 0;
  [1.45, 2.62].forEach((y) => {
    xs.forEach((x) => {
      wi++;
      putVariant(ctx, 'window', 'rect', { p: [x, 0.24 + y, d / 2], w: 0.66, h: 0.78, facing: 'z', frame: frameColor, tint: GLASS, variant: 'rect' }, `window_F${wi}`, '窗户');
    });
  });
  // 侧面窗
  putVariant(ctx, 'window', 'arch', { p: [w / 2, 0.24 + 1.6, 0.6], w: 0.7, h: 1.1, facing: 'x', frame: frameColor, tint: GLASS, variant: 'arch' }, 'window_S1', '拱窗');
  putVariant(ctx, 'window', 'arch', { p: [w / 2, 0.24 + 1.6, -0.55], w: 0.7, h: 1.1, facing: 'x', frame: frameColor, tint: GLASS, variant: 'arch' }, 'window_S2', '拱窗');
  putVariant(ctx, 'window', 'arch', { p: [-w / 2, 0.24 + 1.6, 0.2], w: 0.7, h: 1.1, facing: 'x', frame: frameColor, tint: GLASS, variant: 'arch' }, 'window_S3', '拱窗');
  // 中央钟楼（门厅）
  const tw = 1.75, th = 4.9, td = 1.15, tz = d / 2 + td / 2 - 0.15;
  box(ctx, 'tower', '钟楼', { w: tw, h: th, d: td, r: 0.1 }, [0, 0.24 + th / 2, tz], secondary, 'matte', { role: 'tower' });
  box(ctx, 'tower', '钟楼饰带', { w: tw + 0.12, h: 0.14, d: td + 0.12, r: 0.05 }, [0, 0.24 + 2.5, tz], accent, 'matte', { role: 'tower' });
  // 钟面
  const clockY = 0.24 + 3.85, clockZ = tz + td / 2 + 0.02;
  cyl(ctx, 'clock', '钟面', { rt: 0.52, rb: 0.52, h: 0.1, seg: 32 }, [0, clockY, clockZ + 0.02], '#FFFDF6', 'gloss', { role: 'clock', rot: [90, 0, 0], lc: 1 });
  tor(ctx, 'clock', '钟框', { R: 0.56, r: 0.07, seg: 32, rs: 10 }, [0, clockY, clockZ + 0.06], accent, 'gloss', { role: 'clock', lc: 1 });
  box(ctx, 'clock', '时针', { w: 0.07, h: 0.28, d: 0.05, r: 0.025 }, [0, clockY + 0.12, clockZ + 0.1], '#2B2D3A', 'matte', { role: 'clock', lc: 1 });
  box(ctx, 'clock', '分针', { w: 0.06, h: 0.4, d: 0.05, r: 0.025 }, [0.17, clockY, clockZ + 0.1], '#2B2D3A', 'matte', { role: 'clock', rot: [0, 0, -90], lc: 1 });
  sph(ctx, 'clock', '钟心', { r: 0.07 }, [0, clockY, clockZ + 0.12], accent, 'gloss', { role: 'clock', lc: 1 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    sph(ctx, 'clock', '刻度', { r: 0.04 }, [Math.cos(a) * 0.4, clockY + Math.sin(a) * 0.4, clockZ + 0.09], '#2B2D3A', 'matte', { role: 'clock', lc: 1 });
  }
  // 钟楼顶
  putVariant(ctx, 'roof', 'pyramid', { p: [0, 0.24 + th + 0.02, tz], w: tw + 0.45, d: tw + 0.45, h: 1.55, color: accent, accent: '#F6C231', variant: 'pyramid' }, 'roof_tower', '钟楼顶');
  // 旗杆
  const fy = 0.24 + th + 1.62;
  cyl(ctx, 'flag', '旗杆', { rt: 0.035, rb: 0.055, h: 1.5, seg: 10 }, [0, fy + 0.6, tz], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
  box(ctx, 'flag', '红旗', { w: 1.05, h: 0.66, d: 0.04, r: 0.05 }, [0.56, fy + 1.06, tz], '#E5482E', 'matte', { role: 'flag', lc: 1 });
  // 大门 + 台阶
  putVariant(ctx, 'door', 'double', { p: [0, 0.24, tz + td / 2 + 0.01], w: 1.12, h: 1.72, facing: 'z', color: '#2F5FA8', frame: '#EADFC8', knob: '#F6C231', roof: '#FFF9EC' }, 'door', '学校大门');
  box(ctx, 'steps', '台阶', { w: 2.0, h: 0.1, d: 0.5, r: 0.05 }, [0, 0.28, tz + td / 2 + 0.34], '#E7DFD0', 'matte', { role: 'step', lc: 1 });
  box(ctx, 'steps', '台阶', { w: 2.3, h: 0.09, d: 0.34, r: 0.05 }, [0, 0.19, tz + td / 2 + 0.72], '#DDD4C3', 'matte', { role: 'step', lc: 1 });
  // 校牌
  box(ctx, 'sign', '校牌', { w: 1.16, h: 0.28, d: 0.08, r: 0.05 }, [0, 0.24 + 2.22, tz + td / 2 + 0.03], accent, 'gloss', { role: 'sign' });
  // 绿化
  bush(ctx, -w / 2 + 0.15, d / 2 + 0.55, 0.36);
  bush(ctx, w / 2 - 0.1, d / 2 + 0.55, 0.34);
  tree(ctx, -w / 2 - 0.55, d / 2 + 0.55, 0.9);
  flower(ctx, -2.2, d / 2 + 0.55, '#F26D8D');
  flower(ctx, 2.25, d / 2 + 0.55, '#F6C231', 0.24, 0.9);
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 5).forEach((c, i) => box(ctx, 'bunting', '彩旗', { w: 0.3, h: 0.38, d: 0.04, r: 0.05 }, [-2.2 + i * 1.1, 3.05, d / 2 + 0.3], c, 'matte', { role: 'flag', rot: [0, 0, 45], lc: 1 }));
  }
}

// ---------------- 医院 ----------------
function hospital(ctx, intent, P) {
  const primary = P.hasUserColor ? P.primary : '#F8F6F0';
  const red = P.colors[1] || '#E5482E';
  const w = 6.4, d = 2.8, h = 3.5;
  plinth(ctx, w, d, '#D5D2CB');
  box(ctx, 'building', '门诊楼', { w, h, d, r: 0.12 }, [0, 0.24 + h / 2, 0], primary, 'matte', { role: 'building' });
  // 顶部蓝色饰带 + 平屋顶
  box(ctx, 'trim', '饰带', { w: w + 0.12, h: 0.34, d: d + 0.12, r: 0.06 }, [0, 0.24 + h * 0.72, 0], '#4F8FE8', 'gloss', { role: 'trim', lc: 1 });
  putVariant(ctx, 'roof', 'flat', { p: [0, 0.24 + h, 0], w: w, d, h: 0.24, color: '#DDE4EC', parapet: '#C6D2E0', variant: 'flat' }, 'roof', '屋顶');
  // 红十字
  const crossY = 0.24 + h - 0.62, crossZ = d / 2 + 0.05;
  box(ctx, 'cross', '红十字', { w: 1.15, h: 0.38, d: 0.1, r: 0.06 }, [0, crossY, crossZ], red, 'gloss', { role: 'cross', lc: 1 });
  box(ctx, 'cross', '红十字', { w: 0.38, h: 1.15, d: 0.1, r: 0.06 }, [0, crossY, crossZ], red, 'gloss', { role: 'cross', lc: 1 });
  // 窗户：2 行 × 4 列（避开入口中轴）
  const frameColor = '#FFFFFF';
  let wi = 0;
  [1.35, 2.48].forEach((y) => {
    [-2.45, -1.5, 1.5, 2.45].forEach((x) => {
      wi++;
      putVariant(ctx, 'window', y > 2 ? 'round' : 'rect', { p: [x, 0.24 + y, d / 2], w: 0.6, h: y > 2 ? 0.6 : 0.72, facing: 'z', frame: frameColor, tint: GLASS, variant: y > 2 ? 'round' : 'rect', f: 0.06 }, `window_F${wi}`, '窗户');
    });
  });
  putVariant(ctx, 'window', 'round', { p: [w / 2, 0.24 + 2.5, 0.5], w: 0.62, h: 0.62, facing: 'x', frame: frameColor, tint: GLASS, variant: 'round', f: 0.06 }, 'window_S1', '侧窗');
  putVariant(ctx, 'window', 'round', { p: [w / 2, 0.24 + 2.5, -0.45], w: 0.62, h: 0.62, facing: 'x', frame: frameColor, tint: GLASS, variant: 'round', f: 0.06 }, 'window_S2', '侧窗');
  putVariant(ctx, 'window', 'round', { p: [-w / 2, 0.24 + 2.5, 0.2], w: 0.62, h: 0.62, facing: 'x', frame: frameColor, tint: GLASS, variant: 'round', f: 0.06 }, 'window_S3', '侧窗');
  // 入口雨棚 & 双开门
  box(ctx, 'canopy', '入口雨棚', { w: 2.7, h: 0.16, d: 1.25, r: 0.07 }, [0, 0.24 + 1.86, d / 2 + 0.58], '#4F8FE8', 'gloss', { role: 'canopy' });
  for (const s of [-1, 1]) {
    cyl(ctx, 'canopy', '雨棚立柱', { rt: 0.07, rb: 0.08, h: 1.8, seg: 14 }, [s * 1.18, 0.24 + 0.92, d / 2 + 1.05], '#FFFFFF', 'gloss', { role: 'canopy' });
  }
  putVariant(ctx, 'door', 'double', { p: [0, 0.24, d / 2 + 0.02], w: 1.42, h: 1.72, facing: 'z', color: '#7FB8F2', frame: '#FFFFFF', knob: '#F6C231', roof: '#4F8FE8' }, 'door', '大门');
  // 门牌“门诊”
  box(ctx, 'sign', '急诊标识', { w: 1.5, h: 0.34, d: 0.1, r: 0.08 }, [0, 0.24 + 2.12, d / 2 + 0.05], red, 'gloss', { role: 'sign', lc: 1 });
  // 无障碍坡道 & 绿植
  box(ctx, 'steps', '坡道', { w: 2.4, h: 0.1, d: 0.56, r: 0.05 }, [0, 0.27, d / 2 + 0.66], '#E4E0D8', 'matte', { role: 'step', lc: 1 });
  bush(ctx, -2.6, d / 2 + 0.66, 0.32);
  bush(ctx, 2.65, d / 2 + 0.66, 0.3);
  tree(ctx, -w / 2 - 0.35, d / 2 + 0.6, 0.85);
  if (has(intent, 'garden')) {
    flower(ctx, -1.9, d / 2 + 0.7, '#F26D8D');
    flower(ctx, 1.95, d / 2 + 0.7, '#F6C231', 0.24, 0.9);
  }
}

// ---------------- 小商店 ----------------
function shop(ctx, intent, P) {
  const primary = P.hasUserColor ? P.primary : '#F3C969';
  const accent = P.colors[1] || '#E5482E';
  const secondary = '#FFF9EC';
  const w = 5.2, d = 3.0, h = 2.75;
  plinth(ctx, w, d, '#D8D2C4');
  box(ctx, 'building', '店面', { w, h, d, r: 0.1 }, [0, 0.24 + h / 2, 0], primary, 'matte', { role: 'building' });
  putVariant(ctx, 'roof', 'flat', { p: [0, 0.24 + h, 0], w, d, h: 0.24, color: shade(primary, -0.15), parapet: secondary, variant: 'flat' }, 'roof', '屋顶');
  // 大橱窗（左）
  putVariant(ctx, 'window', 'rect', { p: [-1.35, 0.24 + 1.42, d / 2], w: 1.55, h: 1.36, facing: 'z', frame: secondary, tint: GLASS, variant: 'rect', f: 0.09 }, 'window_F1', '橱窗');
  // 门（右）
  putVariant(ctx, 'door', 'rect', { p: [1.45, 0.24, d / 2 + 0.01], w: 1.0, h: 1.9, facing: 'z', color: '#F7F1E6', frame: secondary, knob: '#F6C231' }, 'door', '店门');
  putVariant(ctx, 'window', 'arch', { p: [1.45, 0.24 + 1.5, d / 2 + 0.075], w: 0.8, h: 0.95, facing: 'z', frame: secondary, tint: GLASS, variant: 'arch', f: 0.07 }, 'window_door', '门玻璃');
  // 侧窗
  putVariant(ctx, 'window', 'round', { p: [w / 2, 0.24 + 1.55, 0.3], w: 0.66, h: 0.66, facing: 'x', frame: secondary, tint: GLASS, variant: 'round', f: 0.06 }, 'window_S1', '侧窗');
  putVariant(ctx, 'window', 'round', { p: [w / 2, 0.24 + 1.55, -0.55], w: 0.66, h: 0.66, facing: 'x', frame: secondary, tint: GLASS, variant: 'round', f: 0.06 }, 'window_S2', '侧窗');
  // 条纹遮阳棚
  const n = 6, aw = (w + 0.2) / n;
  for (let i = 0; i < n; i++) {
    const x = -(w + 0.2) / 2 + aw * (i + 0.5);
    box(ctx, 'awning', '遮阳棚', { w: aw + 0.01, h: 0.09, d: 1.08, r: 0.02 }, [x, 0.24 + 2.34, d / 2 + 0.42], i % 2 ? secondary : accent, 'matte', { role: 'awning', rot: [18, 0, 0], lc: i % 2 ? 1 : 0 });
  }
  // 招牌
  box(ctx, 'sign', '招牌', { w: 2.5, h: 0.6, d: 0.14, r: 0.1 }, [0, 0.24 + h + 0.42, -0.5], secondary, 'gloss', { role: 'sign' });
  box(ctx, 'sign', '招牌底色', { w: 2.3, h: 0.42, d: 0.06, r: 0.07 }, [0, 0.24 + h + 0.42, -0.41], shade(primary, -0.25), 'gloss', { role: 'sign', lc: 1 });
  // 招牌上的小图案（三个圆点/星星）
  [accent, '#F6C231', '#4F8FE8'].forEach((c, i) => sph(ctx, 'sign', '招牌星星', { r: 0.12 }, [-0.6 + i * 0.6, 0.24 + h + 0.42, -0.37], c, 'glow', { role: 'star', lc: 1 }));
  // 门口小黑板 & 花箱
  box(ctx, 'board', '小黑板', { w: 0.62, h: 0.82, d: 0.07, r: 0.05 }, [-2.05, 0.24 + 0.5, d / 2 + 0.5], '#2F4A3C', 'matte', { role: 'board', rot: [-12, 0, 0] });
  box(ctx, 'board', '黑板框', { w: 0.72, h: 0.92, d: 0.05, r: 0.05 }, [-2.05, 0.24 + 0.5, d / 2 + 0.46], '#B9793F', 'matte', { role: 'board', rot: [-12, 0, 0] });
  for (const s of [-1, 1]) {
    box(ctx, 'planter', '花箱', { w: 0.95, h: 0.3, d: 0.32, r: 0.06 }, [s * 1.9 + 1.1, 0.39, d / 2 + 0.42], '#B9793F', 'matte', { role: 'planter' });
  }
  bush(ctx, 1.72, d / 2 + 0.42, 0.2, LEAF, 0.52);
  bush(ctx, 2.42, d / 2 + 0.42, 0.2, LEAF2, 0.52);
  flower(ctx, -1.25, d / 2 + 0.42, '#F26D8D', 0.42, 0.75);
  flower(ctx, -0.8, d / 2 + 0.44, '#F6C231', 0.42, 0.7);
  if (has(intent, 'rainbow')) {
    RAINBOW.slice(0, 5).forEach((c, i) => box(ctx, 'bunting', '彩旗', { w: 0.3, h: 0.36, d: 0.04, r: 0.05 }, [-1.4 + i * 0.7, 0.24 + 2.12, d / 2 + 0.95], c, 'matte', { role: 'flag', rot: [0, 0, 45], lc: 1 }));
  }
}

// ---------------- 高塔 ----------------
function tower(ctx, intent, P) {
  const primary = P.hasUserColor ? P.primary : '#E9DCC3';
  const accent = P.colors[1] || '#D9613F';
  plinth(ctx, 3.6, 3.6, '#CFC7B6');
  // 三段塔身
  const tiers = [[1.55, 3.0, 0.0], [1.25, 2.1, 3.0], [0.98, 1.6, 5.1]];
  tiers.forEach(([r, h, y0], i) => {
    cyl(ctx, 'tower', '塔身', { rt: r * 0.94, rb: r, h, seg: 32 }, [0, 0.24 + y0 + h / 2, 0], i % 2 ? shade(primary, 0.08) : primary, 'matte', { role: 'tower' });
    tor(ctx, 'tower', '塔檐', { R: r * 1.02, r: 0.12, seg: 32, rs: 10 }, [0, 0.24 + y0 + h + 0.02, 0], shade(primary, -0.12), 'matte', { role: 'tower', lc: 1, rot: [90, 0, 0] });
  });
  // 塔顶
  const topY = 0.24 + 6.7;
  putVariant(ctx, 'roof', 'pyramid', { p: [0, topY, 0], w: 2.5, d: 2.5, h: 1.9, color: accent, accent: '#F6C231', variant: 'pyramid' }, 'roof', '塔顶');
  // 塔顶旗帜
  const fy = topY + 1.95;
  cyl(ctx, 'flag', '旗杆', { rt: 0.035, rb: 0.05, h: 1.2, seg: 10 }, [0, fy + 0.5, 0], '#D5DAE3', 'metal', { role: 'flagpole', lc: 1 });
  box(ctx, 'flag', '旗帜', { w: 0.72, h: 0.44, d: 0.04, r: 0.05 }, [0.38, fy + 0.86, 0], '#E5482E', 'matte', { role: 'flag' });
  // 窗 & 门
  putVariant(ctx, 'window', 'round', { p: [0, 0.24 + 2.1, 1.55], w: 0.56, h: 0.56, facing: 'z', frame: '#FFF9EC', tint: GLASS, variant: 'round', f: 0.07 }, 'window_1', '圆窗');
  putVariant(ctx, 'window', 'round', { p: [0, 0.24 + 4.1, 1.25], w: 0.5, h: 0.5, facing: 'z', frame: '#FFF9EC', tint: GLASS, variant: 'round', f: 0.07 }, 'window_2', '圆窗');
  putVariant(ctx, 'window', 'round', { p: [0, 0.24 + 5.9, 0.98], w: 0.44, h: 0.44, facing: 'z', frame: '#FFF9EC', tint: GLASS, variant: 'round', f: 0.06 }, 'window_3', '圆窗');
  putVariant(ctx, 'door', 'arch', { p: [0, 0.24, 1.48], w: 0.85, h: 1.42, facing: 'z', color: WOOD, frame: '#D8CBB2', knob: '#F6C231' }, 'door', '塔门');
  // 塔基绿植
  bush(ctx, -1.55, 1.35, 0.34);
  bush(ctx, 1.5, 1.45, 0.32);
  flower(ctx, 1.75, 1.7, '#F26D8D');
}

function lighthouse(ctx, intent, P) {
  const primary = P.colors[0] || '#F7F1E6';
  const accent = P.colors[1] || '#E5482E';
  // 海面圆台
  cyl(ctx, 'water', '海面', { rt: 3.0, rb: 3.15, h: 0.22, seg: 44 }, [0, 0.11, 0], '#7CC6EE', 'gloss', { role: 'water', lc: 1 });
  tor(ctx, 'water', '浪花', { R: 2.55, r: 0.07, seg: 44, rs: 8 }, [0, 0.23, 0], '#FFFFFF', 'matte', { role: 'water', lc: 1, rot: [90, 0, 0], arc: 4.2 });
  // 岩石
  [[-1.5, 0.55, 1.3, 0.62], [1.55, 0.5, 1.1, 0.56], [1.1, 0.45, -1.4, 0.52], [-1.3, 0.42, -1.3, 0.48], [0.2, 0.42, 1.75, 0.4]].forEach(([x, y, z, r]) => {
    sph(ctx, 'rocks', '礁石', { r, ws: 1.15, hs: 0.8, ds: 1.05 }, [x, y, z], '#98A1AE', 'matte', { role: 'rock', lc: 1 });
  });
  // 塔身：红白相间 5 段
  const segs = 5, hSeg = 1.05;
  for (let i = 0; i < segs; i++) {
    const rb = 1.5 - i * 0.17, rt = rb - 0.16;
    const c = i % 2 === 0 ? accent : primary;
    cyl(ctx, 'tower', '塔身', { rt, rb, h: hSeg, seg: 36 }, [0, 0.55 + hSeg * i + hSeg / 2, 0], c, 'gloss', { role: 'tower' });
  }
  const deckY = 0.55 + hSeg * segs;
  cyl(ctx, 'gallery', '观景台', { rt: 1.02, rb: 0.86, h: 0.24, seg: 36 }, [0, deckY + 0.12, 0], '#3A3F4C', 'metal', { role: 'gallery', lc: 1 });
  tor(ctx, 'gallery', '护栏', { R: 0.96, r: 0.05, seg: 36, rs: 8 }, [0, deckY + 0.48, 0], '#D5DAE3', 'metal', { role: 'gallery', rot: [90, 0, 0], lc: 1 });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    cyl(ctx, 'gallery', '栏杆', { rt: 0.03, rb: 0.03, h: 0.36, seg: 8 }, [Math.cos(a) * 0.94, deckY + 0.32, Math.sin(a) * 0.94], '#D5DAE3', 'metal', { role: 'gallery', lc: 1 });
  }
  // 灯室
  const lampY = deckY + 0.24 + 0.46;
  cyl(ctx, 'lamp', '灯室', { rt: 0.6, rb: 0.64, h: 0.92, seg: 24 }, [0, lampY, 0], '#CFF0FF', 'glass', { role: 'lamp', lc: 1 });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4 + Math.PI / 4;
    box(ctx, 'lamp', '灯室窗棂', { w: 0.07, h: 0.94, d: 0.07, r: 0.02 }, [Math.cos(a) * 0.62, lampY, Math.sin(a) * 0.62], '#3A3F4C', 'metal', { role: 'lamp', lc: 1 });
  }
  sph(ctx, 'lamp', '灯芯', { r: 0.34 }, [0, lampY, 0], '#FFF2B8', 'glow', { role: 'lamp', lc: 1 });
  // 灯室顶
  putVariant(ctx, 'roof', 'pyramid', { p: [0, lampY + 0.48, 0], w: 1.7, d: 1.7, h: 0.9, color: accent, accent: '#F6C231', variant: 'pyramid' }, 'roof', '塔顶');
  sph(ctx, 'roof', '顶饰', { r: 0.14 }, [0, lampY + 1.44, 0], '#F6C231', 'gloss', { role: 'roof', lc: 1 });
  // 门 + 圆窗
  putVariant(ctx, 'door', 'arch', { p: [0, 0.55, 1.43], w: 0.72, h: 1.3, facing: 'z', color: '#2F5FA8', frame: '#F3EAD8', knob: '#F6C231' }, 'door', '灯塔门');
  putVariant(ctx, 'window', 'round', { p: [0, 2.55, 1.27], w: 0.5, h: 0.5, facing: 'z', frame: '#F3EAD8', tint: GLASS, variant: 'round', f: 0.06 }, 'window_1', '圆窗');
  putVariant(ctx, 'window', 'round', { p: [0, 3.95, 1.04], w: 0.46, h: 0.46, facing: 'z', frame: '#F3EAD8', tint: GLASS, variant: 'round', f: 0.06 }, 'window_2', '圆窗');
  // 灯光光束（发光锥体）
  if (has(intent, 'glow') || true) {
    for (const s of [-1, 1]) {
      cone(ctx, 'beam', '光束', { r: 0.34, h: 2.6, seg: 18 }, [s * 1.55, lampY, 0], '#FFF0A8', 'glow', { role: 'beam', rot: [0, 0, -s * 90], lc: 1, sc: 1 });
    }
  }
}

const DEFAULTS = {
  house: { primary: '#F4E3C6', accent: '#D9613F', secondary: '#FFF9EC' },
  castle: { primary: '#EDE3D1', accent: '#3B6FD4', secondary: '#FFF9EC' },
  school: { primary: '#F6E7C8', accent: '#E5482E', secondary: '#FFF9EC' },
  hospital: { primary: '#F8F6F0', accent: '#4F8FE8', secondary: '#FFF9EC' },
  shop: { primary: '#F3C969', accent: '#E5482E', secondary: '#FFF9EC' },
  tower: { primary: '#E9DCC3', accent: '#D9613F', secondary: '#FFF9EC' },
  lighthouse: { primary: '#F7F1E6', accent: '#E5482E', secondary: '#FFF9EC' },
};

export function buildBuilding(ctx, intent) {
  const v = intent.variant;
  const P = makePalette(intent, DEFAULTS[v] || DEFAULTS.house);
  if (v === 'castle') return castle(ctx, intent, P);
  if (v === 'school') return school(ctx, intent, P);
  if (v === 'hospital') return hospital(ctx, intent, P);
  if (v === 'shop') return shop(ctx, intent, P);
  if (v === 'lighthouse') return lighthouse(ctx, intent, P);
  if (v === 'tower') return tower(ctx, intent, P);
  return house(ctx, intent, P);
}

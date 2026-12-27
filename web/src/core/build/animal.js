// 动物：21 种预设，共用一套“身体-脑袋-五官-四肢-尾巴”结构，支持部件替换
import { box, cyl, sph, hemi, cone, cap, tor, wedge, makePalette, has, mod, mix, shade, isLight, RAINBOW, clamp } from './helpers.js';
import { putVariant } from './variants.js';

const PINK = '#F79DB0';
const EYE_DARK = '#26242E';

function critter(ctx, c) {
  const primary = c.primary, secondary = c.secondary, accent = c.accent;
  const B = c.B;
  const hsK = B.hs || 1, wsK = B.ws || 1.12, dsK = B.ds || 1;
  const legH = c.legH ?? 0.5;
  const bodyY = c.bodyY ?? (legH + B.r * hsK * 0.9);
  const bodyTop = bodyY + B.r * hsK;
  const fz = B.r * dsK;
  const head = c.head || {};
  const hr = head.r || 0.62;
  const headY = head.y ?? (bodyTop + hr * 0.34 + (head.neck || 0));
  const headZ = head.z ?? (fz * 0.62 + hr * 0.42);

  // 身体
  sph(ctx, 'body', '身体', { r: B.r, ws: wsK, hs: hsK, ds: dsK }, [head.bodyX || 0, bodyY, 0], primary, 'plastic', { role: 'body' });
  // 肚皮
  if (c.belly) {
    const bl = c.belly;
    sph(ctx, 'belly', '肚皮', { r: B.r * (bl.r || 0.8), ws: bl.ws ?? 0.84, hs: bl.hs ?? 0.92, ds: 0.6 }, [0, bodyY - B.r * (bl.yOff ?? 0.12), fz * (bl.z ?? 0.58)], bl.color || secondary, 'plastic', { role: 'belly', lc: bl.lock === false ? 0 : 1 });
  }
  // 腿
  if (c.legs !== 'none') {
    const legR = c.legR ?? 0.16;
    const sx = c.legSpreadX ?? B.r * 0.52, sz = c.legSpreadZ ?? fz * 0.46;
    const len = Math.max(legR * 2.2, bodyY - B.r * hsK + B.r * 0.55);
    const legColor = c.legColor || primary;
    const feetColor = c.feetColor || secondary;
    for (const s of [-1, 1]) for (const zs of [-1, 1]) {
      if (c.legs === 'hind' && zs > 0) continue;
      const lx = s * sx, lz = zs * sz;
      cap(ctx, 'legs', '腿', { r: legR, len }, [lx, len / 2, lz], legColor, 'plastic', { role: 'leg' });
      if (c.feet !== false) {
        sph(ctx, 'feet', '脚掌', { r: legR * 1.28, ws: 1, hs: 0.72, ds: 1.32 }, [lx, legR * 0.62, lz + legR * 0.32], feetColor, 'plastic', { role: 'foot', lc: c.feetLocked ? 1 : 0 });
      }
    }
    if (c.arms) {
      for (const s of [-1, 1]) {
        cap(ctx, 'arms', '手臂', { r: c.armR ?? legR * 0.9, len: c.armLen ?? 0.8 }, [s * (B.r * wsK + 0.02), bodyY + B.r * 0.18, fz * 0.28], c.armColor || primary, 'plastic', { role: 'arm', rot: [24, 0, -s * 26] });
        sph(ctx, 'arms', '手', { r: (c.armR ?? legR * 0.9) * 1.05 }, [s * (B.r * wsK + 0.26), bodyY - (c.armLen ?? 0.8) * 0.42 + B.r * 0.1, fz * 0.28 + 0.2], c.handColor || c.armColor || primary, 'plastic', { role: 'hand' });
      }
    }
  }
  // 脖子
  if (head.neck) {
    cyl(ctx, 'neck', '长脖子', { rt: hr * 0.52, rb: hr * 0.78, h: head.neck + hr * 0.4, seg: 24 }, [0, bodyTop + head.neck * 0.46, headZ - hr * 0.38], primary, 'plastic', { role: 'neck' });
  }
  // 脑袋
  sph(ctx, 'head', '脑袋', { r: hr, ws: head.ws || 1.06, hs: head.hs || 0.95, ds: head.ds || 0.96 }, [0, headY, headZ], head.color || primary, 'plastic', { role: 'head' });
  // 耳朵
  if (c.ears && c.ears.variant && c.ears.variant !== 'none') {
    const e = c.ears;
    putVariant(ctx, 'ears', e.variant, {
      p: [0, headY, headZ], r: e.r || hr, spread: e.spread ?? hr * 0.68,
      color: e.color || primary, inner: e.inner || PINK, variant: e.variant,
    }, 'ears', '耳朵');
  }
  // 眼睛
  const e = c.eyes || {};
  const eyeVariant = e.variant || 'round';
  putVariant(ctx, 'eyes', eyeVariant, {
    p: [0, headY + (e.yOff ?? 0.06) * hr, headZ + (e.zOff ?? 0.83) * hr],
    gap: (e.gap ?? 0.47) * hr, r: (e.r ?? 0.2) * hr,
    variant: eyeVariant, color: e.color || EYE_DARK, white: e.white || '#FFFFFF',
  }, 'eyes', '眼睛');
  // 吻部
  const m = c.muzzle || {};
  if (m.kind !== 'none') {
    sph(ctx, 'muzzle', '嘴巴', { r: hr * (m.r ?? 0.42), ws: m.ws ?? 1.16, hs: m.hs ?? 0.72, ds: m.ds ?? 0.78 }, [0, headY - hr * (m.yOff ?? 0.2), headZ + hr * (m.zOff ?? 0.72)], m.color || secondary, 'plastic', { role: 'muzzle' });
    if (m.nose !== false) {
      sph(ctx, 'muzzle', '鼻头', { r: hr * (m.noseR ?? 0.1), ws: 1.05, hs: 0.85, ds: 0.8 }, [0, headY - hr * (m.noseY ?? 0.1), headZ + hr * (m.noseZ ?? 1.05)], m.noseColor || '#2B2A33', 'gloss', { role: 'nose', lc: 1 });
    }
  }
  // 嘴
  if (c.mouth !== 'none') {
    const my = headY - hr * (m.kind === 'none' ? 0.24 : 0.36);
    const mz = headZ + hr * (m.kind === 'none' ? 0.88 : 0.955);
    sph(ctx, 'mouth', '嘴巴', { r: hr * 0.105, ws: 1.25, hs: 0.55, ds: 0.4 }, [0, my, mz], '#3A2530', 'matte', { role: 'mouth', lc: 1 });
    if (c.tongue) {
      sph(ctx, 'mouth', '舌头', { r: hr * 0.085, ws: 1.05, hs: 0.6, ds: 0.5 }, [0, my - hr * 0.05, mz + hr * 0.05], '#F27E93', 'matte', { role: 'tongue', lc: 1 });
    }
  }
  // 腮红
  if (c.cheeks) {
    const cc = typeof c.cheeks === 'string' ? c.cheeks : PINK;
    for (const s of [-1, 1]) {
      sph(ctx, 'cheeks', '腮红', { r: hr * 0.16, ws: 1, hs: 0.72, ds: 0.36 }, [s * hr * 0.64, headY - hr * 0.13, headZ + hr * 0.63], cc, 'matte', { role: 'cheek', lc: 1 });
    }
  }
  // 尾巴
  if (c.tail && c.tail.variant) {
    const t = c.tail;
    putVariant(ctx, 'tail', t.variant, {
      p: [t.x || 0, bodyY + (t.yOff ?? 0.06), -fz * (t.zOff ?? 0.94) + (t.zShift || 0)],
      len: t.len || 1.3, r: t.r || 0.13, color: t.color || primary, tip: t.tip || secondary,
      variant: t.variant, dir: t.dir,
    }, 'tail', '尾巴');
  }
  return { bodyY, bodyTop, fz, headY, headZ, hr, head, primary, secondary, accent, B, wsK, dsK };
}

function whiskers(ctx, g, color = '#5A4638') {
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) {
      box(ctx, 'whiskers', '胡须', { w: 0.44, h: 0.025, d: 0.025, r: 0.012 }, [s * (g.hr * 0.78 + 0.12), g.headY - g.hr * 0.22 - k * 0.08, g.headZ + g.hr * 0.86], color, 'matte', { role: 'whisker', rot: [0, 0, s * (k ? -12 : 6)], lc: 1 });
    }
  }
}

function backStripes(ctx, g, color, n = 4) {
  const { bodyY, bodyTop, B, wsK, hsK, fz } = g;
  for (let i = 0; i < n; i++) {
    const z = -fz * 0.45 + i * fz * 0.24;
    sph(ctx, 'stripes', '花纹', { r: 0.13, ws: 0.9, hs: 0.5, ds: 1.5 }, [0, bodyTop - 0.02, z], color, 'matte', { role: 'stripe', lc: 1 });
  }
}

const BUILDERS = {
  cat(intent, P, ctx) {
    const primary = P.colors[0] || '#F2A03D';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#F7A8B8';
    const cute = mod(intent, 'cute');
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.8, ws: 1.14, hs: 1.0, ds: 1.06 }, legH: 0.48, legR: 0.15,
      head: { r: 0.64, ws: 1.12, hs: 0.95 },
      ears: { variant: has(intent, 'stripes') ? 'pointy' : 'pointy', color: primary, inner: accent, spread: 0.48 },
      eyes: { variant: cute || has(intent, 'smile') ? 'sparkle' : 'round', r: 0.2, gap: 0.48 },
      muzzle: { color: secondary, r: 0.4 }, mouth: 'smile', cheeks: true, tongue: false,
      tail: { variant: 'long', len: 1.5, r: 0.13, color: primary, tip: primary === '#F2A03D' ? '#C77A24' : shade(primary, -0.2) },
      belly: { color: secondary, ws: 0.8, hs: 0.86, ds: 0.62, yOff: 0.14 },
    });
    // 把 g 的 dummy 去掉：critter 需要真实 ctx，这里通过闭包内 ctx 传递（见 buildAnimal 对 ctx 的绑定）
    return g;
  },
  dog(intent, P, ctx) {
    const primary = P.colors[0] || '#C08A55';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#8A5A3A';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.82, ws: 1.26, hs: 0.98, ds: 1.02 }, legH: 0.5, legR: 0.17, legSpreadZ: 0.42,
      head: { r: 0.66, ws: 1.08 },
      ears: { variant: 'floppy', color: shade(primary, -0.12), inner: accent, spread: 0.66 },
      eyes: { variant: 'round', r: 0.19, gap: 0.46 },
      muzzle: { color: secondary, r: 0.46, zOff: 0.78, noseR: 0.12 }, mouth: 'smile', tongue: true, cheeks: false,
      tail: { variant: 'long', len: 1.25, r: 0.15, color: primary, tip: secondary },
      belly: { color: secondary, ws: 0.84, hs: 0.88, ds: 0.6 },
    });
    return g;
  },
  panda(intent, P, ctx) {
    const primary = P.colors[0] || '#F7F4EC';
    const dark = '#2C2E3A';
    const g = critter(ctxDummy(), {
      primary, secondary: dark, accent: '#F7A8B8', B: { r: 0.88, ws: 1.12, hs: 1.0, ds: 1.04 }, legH: 0.44, legR: 0.21,
      legs: 'quad', legColor: dark, feetColor: dark, feet: true, feetLocked: true, legSpreadX: 0.52,
      head: { r: 0.72, ws: 1.14, hs: 0.95 },
      ears: { variant: 'round', color: dark, inner: '#4A4C5A', spread: 0.56 },
      eyes: { variant: 'round', r: 0.2, gap: 0.45, yOff: 0.05, zOff: 0.86 },
      muzzle: { color: '#FFFDF7', r: 0.4, noseColor: dark, zOff: 0.78 }, mouth: 'smile', cheeks: true,
      tail: { variant: 'short', len: 0.55, r: 0.1, color: dark, tip: dark },
      belly: null,
    });
    // 黑眼圈
    for (const s of [-1, 1]) {
      sph(ctx, 'eyepatches', '黑眼圈', { r: g.hr * 0.3, ws: 0.92, hs: 1.25, ds: 0.34 }, [s * g.hr * 0.46, g.headY + g.hr * 0.06, g.headZ + g.hr * 0.74], dark, 'matte', { role: 'eyepatch', lc: 1, rot: [0, 0, s * 18] });
    }
    return g;
  },
  rabbit(intent, P, ctx) {
    const primary = P.colors[0] || '#F6EDE2';
    const secondary = P.colors[1] || '#FFFFFF';
    const g = critter(ctxDummy(), {
      primary, secondary, accent: '#F7A8B8', B: { r: 0.76, ws: 1.05, hs: 0.98, ds: 1.05 }, legH: 0.4, legR: 0.19,
      head: { r: 0.6, ws: 1.1, hs: 0.95 },
      ears: { variant: 'long', color: primary, inner: '#F7A8B8', spread: 0.44 },
      eyes: { variant: 'sparkle', r: 0.2, gap: 0.47 },
      muzzle: { color: secondary, r: 0.38 }, mouth: 'smile', cheeks: true, tongue: false,
      tail: { variant: 'fluffy', len: 0.62, r: 0.1, color: secondary, tip: secondary },
      belly: { color: secondary, ws: 0.82, hs: 0.86, ds: 0.6, lock: false },
    });
    // 小门牙
    for (const s of [-1, 1]) {
      box(ctx, 'mouth', '门牙', { w: 0.1, h: 0.16, d: 0.07, r: 0.03 }, [s * 0.07, g.headY - g.hr * 0.44, g.headZ + g.hr * 0.98], '#FFFFFF', 'gloss', { role: 'teeth', lc: 1 });
    }
    return g;
  },
  dino(intent, P, ctx) {
    const primary = P.colors[0] || '#5DBB63';
    const secondary = P.colors[1] || '#FBEDB0';
    const accent = P.colors[2] || '#F6C231';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.9, ws: 1.04, hs: 1.0, ds: 1.02 }, legH: 0.52, legR: 0.24, legSpreadX: 0.5, legSpreadZ: 0.42,
      head: { r: 0.72, ws: 1.12, hs: 0.95 },
      ears: null,
      eyes: { variant: 'round', r: 0.18, gap: 0.5 },
      muzzle: { color: secondary, r: 0.46, zOff: 0.76, noseR: 0.07, noseColor: '#3B7A45' }, mouth: 'smile', cheeks: true,
      tail: { variant: 'long', len: 2.1, r: 0.32, color: primary, tip: primary, yOff: -0.05 },
      belly: { color: secondary, ws: 0.84, hs: 0.92, ds: 0.62, yOff: 0.16 },
    });
    // 背板
    const backZ = [-1.35, -0.95, -0.55, -0.15, 0.2];
    backZ.forEach((z, i) => {
      const s = 1 - Math.abs(i - 2) * 0.14;
      cone(ctx, 'plates', '背板', { r: 0.28 * s, h: 0.55 * s, seg: 4 }, [0, g.bodyTop + 0.32 * s - (i < 2 ? (2 - i) * 0.1 : 0), z], accent, 'gloss', { role: 'plate', rot: [0, 45, 0], lc: 1 });
    });
    // 小短手
    for (const s of [-1, 1]) {
      cap(ctx, 'arms', '小短手', { r: 0.11, len: 0.45 }, [s * 0.66, g.bodyY + 0.15, g.fz * 0.62], primary, 'plastic', { role: 'arm', rot: [50, 0, -s * 20] });
    }
    if (has(intent, 'stripes') || has(intent, 'spots')) {
      [[0.45, 0.1, 0.42], [-0.48, 0.05, 0.35], [0.4, 0.2, -0.4]].forEach(([x, y, z]) => {
        sph(ctx, 'stripes', '斑点', { r: 0.17, ws: 0.5, hs: 0.7, ds: 1.1 }, [x * 1.6, g.bodyY + y, z], accent === '#F6C231' ? '#3F9E50' : accent, 'matte', { role: 'stripe', lc: 1 });
      });
    }
    return g;
  },
  elephant(intent, P, ctx) {
    const primary = P.colors[0] || '#9AA6B8';
    const secondary = P.colors[1] || '#C7D0DD';
    const g = critter(ctxDummy(), {
      primary, secondary, accent: '#F7A8B8', B: { r: 1.0, ws: 1.06, hs: 1.0, ds: 1.02 }, legH: 0.55, legR: 0.3, legSpreadX: 0.56, legSpreadZ: 0.46,
      head: { r: 0.76, ws: 1.05, hs: 0.96 },
      ears: { variant: 'big', color: primary, inner: '#C6A6B6', spread: 0.56 },
      eyes: { variant: 'round', r: 0.17, gap: 0.5, yOff: 0.1, zOff: 0.84 },
      muzzle: { kind: 'none' }, mouth: 'none', cheeks: true,
      tail: { variant: 'long', len: 0.95, r: 0.09, color: primary, tip: secondary },
      belly: null,
    });
    // 长鼻子（三段）
    const hz = g.headZ, hy = g.headY, hr = g.hr;
    cap(ctx, 'trunk', '长鼻子', { r: 0.24, len: 0.92 }, [0, hy - 0.12, hz + hr * 0.98], primary, 'plastic', { role: 'trunk', rot: [28, 0, 0] });
    cap(ctx, 'trunk', '长鼻子', { r: 0.19, len: 0.78 }, [0, hy - 0.52, hz + hr * 1.38], primary, 'plastic', { role: 'trunk', rot: [-8, 0, 0] });
    cap(ctx, 'trunk', '长鼻子', { r: 0.145, len: 0.52 }, [0, hy - 0.8, hz + hr * 1.48], primary, 'plastic', { role: 'trunk', rot: [-48, 0, 0] });
    sph(ctx, 'trunk', '鼻尖', { r: 0.15, ws: 1, hs: 0.9, ds: 0.8 }, [0, hy - 0.62, hz + hr * 1.72], shade(primary, -0.1), 'plastic', { role: 'trunk' });
    // 象牙
    for (const s of [-1, 1]) {
      cone(ctx, 'tusks', '象牙', { r: 0.09, h: 0.52, seg: 14 }, [s * 0.4, hy - 0.34, hz + hr * 1.02], '#FFF9EC', 'gloss', { role: 'tusk', rot: [110, 0, s * -14], lc: 1 });
    }
    return g;
  },
  giraffe(intent, P, ctx) {
    const primary = P.colors[0] || '#F2B84B';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#A9692F';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.82, ws: 0.98, hs: 0.95, ds: 0.95 }, legH: 1.25, legR: 0.15, legSpreadX: 0.42, legSpreadZ: 0.36, feetColor: accent,
      head: { r: 0.5, ws: 1.08, hs: 0.92, neck: 1.15, z: 0.62 },
      ears: { variant: 'round', color: primary, inner: '#F7A8B8', spread: 0.46 },
      eyes: { variant: 'sparkle', r: 0.21, gap: 0.48 },
      muzzle: { color: secondary, r: 0.46, zOff: 0.76, noseColor: accent }, mouth: 'smile', cheeks: true,
      tail: { variant: 'long', len: 1.05, r: 0.08, color: primary, tip: accent },
      belly: { color: secondary, ws: 0.78, hs: 0.86, ds: 0.6, yOff: 0.1 },
    });
    // 角
    for (const s of [-1, 1]) {
      cap(ctx, 'horns', '小角', { r: 0.055, len: 0.42 }, [s * 0.19, g.headY + g.hr * 1.02, g.headZ - 0.04], accent, 'plastic', { role: 'horn' });
      sph(ctx, 'horns', '小角', { r: 0.085 }, [s * 0.19, g.headY + g.hr * 1.26, g.headZ - 0.04], '#6E4A2A', 'matte', { role: 'horn', lc: 1 });
    }
    // 斑点
    const spots = [
      [0.5, g.bodyY + 0.35, -0.3, 0.19], [-0.5, g.bodyY + 0.2, 0.1, 0.17], [0.52, g.bodyY - 0.05, 0.35, 0.16],
      [-0.48, g.bodyY + 0.3, -0.45, 0.18], [0.52, g.bodyY + 0.12, -0.7, 0.15], [0.3, g.bodyTop + 0.38, -0.75, 0.15],
      [-0.32, g.bodyTop + 0.58, -0.85, 0.13], [0.8, 0.9, 0.5, 0.14], [-0.8, 0.7, -0.4, 0.14],
    ];
    for (const [x, y, z, r] of spots) {
      sph(ctx, 'spots', '斑点', { r, ws: 0.42, hs: 1.05, ds: 1.05 }, [x, y, z], accent, 'matte', { role: 'spot', lc: 1 });
    }
    return g;
  },
  lion(intent, P, ctx) {
    const primary = P.colors[0] || '#F1B24A';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#D07A26';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.88, ws: 1.1, hs: 1.0, ds: 1.04 }, legH: 0.5, legR: 0.18,
      head: { r: 0.64, ws: 1.14, hs: 0.98 },
      ears: { variant: 'round', color: primary, inner: '#F7A8B8', spread: 0.42, r: 0.62 },
      eyes: { variant: 'round', r: 0.19, gap: 0.46 },
      muzzle: { color: secondary, r: 0.42 }, mouth: 'smile', cheeks: false, tongue: false,
      tail: { variant: 'long', len: 1.5, r: 0.12, color: primary, tip: accent },
      belly: { color: secondary, ws: 0.8, hs: 0.86, ds: 0.6, yOff: 0.12 },
    });
    // 鬃毛：环状 + 下摆绒球
    tor(ctx, 'mane', '鬃毛', { R: g.hr * 0.94, r: g.hr * 0.34, seg: 36, rs: 18 }, [0, g.headY - g.hr * 0.02, g.headZ - g.hr * 0.12], accent, 'plastic', { role: 'mane' });
    for (let i = 0; i < 7; i++) {
      const a = (-150 + i * 25) * Math.PI / 180;
      sph(ctx, 'mane', '鬃毛', { r: g.hr * 0.3 }, [Math.cos(a) * g.hr * 0.98, g.headY + Math.sin(a) * g.hr * 0.86, g.headZ - g.hr * 0.32], accent, 'plastic', { role: 'mane', rot: [0, 0, 0] });
    }
    return g;
  },
  tiger(intent, P, ctx) {
    const primary = P.colors[0] || '#F58A27';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#3A2A22';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.85, ws: 1.2, hs: 0.98, ds: 1.02 }, legH: 0.5, legR: 0.17,
      head: { r: 0.66, ws: 1.14, hs: 0.95 },
      ears: { variant: 'round', color: primary, inner: '#F7A8B8', spread: 0.5, r: 0.58 },
      eyes: { variant: 'round', r: 0.19, gap: 0.47 },
      muzzle: { color: secondary, r: 0.42 }, mouth: 'smile', cheeks: false, tongue: false,
      tail: { variant: 'long', len: 1.45, r: 0.13, color: primary, tip: accent },
      belly: { color: secondary, ws: 0.82, hs: 0.88, ds: 0.6, yOff: 0.14 },
    });
    backStripes(ctx, g, accent, 5);
    // 额头“王”字纹 & 脸颊纹
    for (const k of [-1, 0, 1]) {
      box(ctx, 'stripes', '花纹', { w: 0.26 - Math.abs(k) * 0.05, h: 0.06, d: 0.05, r: 0.025 }, [k * 0.2, g.headY + g.hr * 0.62, g.headZ + g.hr * 0.56], accent, 'matte', { role: 'stripe', lc: 1, rot: [-20, 0, 0] });
      box(ctx, 'stripes', '花纹', { w: 0.2, h: 0.055, d: 0.05, r: 0.025 }, [k * 0.17, g.headY + g.hr * 0.42, g.headZ + g.hr * 0.74], accent, 'matte', { role: 'stripe', lc: 1, rot: [-20, 0, 0] });
    }
    for (const s of [-1, 1]) {
      box(ctx, 'stripes', '花纹', { w: 0.05, h: 0.3, d: 0.05, r: 0.02 }, [s * g.hr * 0.82, g.headY - g.hr * 0.12, g.headZ + g.hr * 0.52], accent, 'matte', { role: 'stripe', lc: 1 });
    }
    return g;
  },
  monkey(intent, P, ctx) {
    const primary = P.colors[0] || '#A9744F';
    const secondary = P.colors[1] || '#F4D6B6';
    const g = critter(ctxDummy(), {
      primary, secondary, accent: '#F7A8B8', B: { r: 0.72, ws: 1.05, hs: 1.02, ds: 1.0 }, legH: 0.5, legR: 0.16,
      head: { r: 0.64, ws: 1.12, hs: 0.95 },
      ears: { variant: 'big', color: primary, inner: secondary, spread: 0.58 },
      eyes: { variant: 'sparkle', r: 0.2, gap: 0.46, zOff: 0.86 },
      muzzle: { color: secondary, r: 0.44, zOff: 0.72, nose: true, noseR: 0.09, noseColor: '#6B4630' }, mouth: 'smile', cheeks: true,
      tail: { variant: 'curl', len: 1.55, r: 0.11, color: primary, tip: primary },
      belly: { color: secondary, ws: 0.82, hs: 0.88, ds: 0.6, yOff: 0.14 },
    });
    // 桃心脸（位于五官下方）
    sph(ctx, 'face', '桃心脸', { r: g.hr * 0.66, ws: 1.0, hs: 1.0, ds: 0.42 }, [0, g.headY - g.hr * 0.04, g.headZ + g.hr * 0.56], secondary, 'matte', { role: 'face', lc: 1 });
    return g;
  },
  bear(intent, P, ctx) {
    const primary = P.colors[0] || '#9A6238';
    const secondary = P.colors[1] || '#F1D8B8';
    const g = critter(ctxDummy(), {
      primary, secondary, accent: '#F7A8B8', B: { r: 0.95, ws: 1.08, hs: 1.0, ds: 1.02 }, legH: 0.46, legR: 0.23, legSpreadX: 0.56,
      head: { r: 0.7, ws: 1.12, hs: 0.95 },
      ears: { variant: 'round', color: primary, inner: secondary, spread: 0.56 },
      eyes: { variant: 'round', r: 0.16, gap: 0.46 },
      muzzle: { color: secondary, r: 0.44, noseR: 0.12, zOff: 0.76, noseColor: '#2B2A33' }, mouth: 'smile', cheeks: true, tongue: false,
      tail: { variant: 'short', len: 0.55, r: 0.11, color: primary, tip: primary },
      belly: { color: secondary, ws: 0.82, hs: 0.88, ds: 0.6, yOff: 0.14 },
    });
    return g;
  },
  fox(intent, P, ctx) {
    const primary = P.colors[0] || '#F07A2E';
    const secondary = P.colors[1] || '#FFF3DE';
    const accent = P.colors[2] || '#3A2B25';
    const g = critter(ctxDummy(), {
      primary, secondary, accent, B: { r: 0.74, ws: 1.16, hs: 0.96, ds: 1.0 }, legH: 0.46, legR: 0.14, feetColor: accent, feetLocked: true,
      head: { r: 0.62, ws: 1.14, hs: 0.92 },
      ears: { variant: 'pointy', color: primary, inner: '#3A2B25', spread: 0.48, r: 0.64 },
      eyes: { variant: 'round', r: 0.19, gap: 0.46 },
      muzzle: { color: secondary, r: 0.44, ws: 1.05, hs: 0.68, ds: 0.95, zOff: 0.82, noseR: 0.11, noseColor: '#2B2A33' }, mouth: 'smile', cheeks: false, tongue: false,
      tail: { variant: 'fluffy', len: 1.75, r: 0.2, color: primary, tip: secondary, yOff: -0.02 },
      belly: { color: secondary, ws: 0.8, hs: 0.88, ds: 0.6, yOff: 0.16 },
    });
    // 耳尖深色
    for (const s of [-1, 1]) {
      cone(ctx, 'eartips', '耳尖', { r: g.hr * 0.13, h: g.hr * 0.3, seg: 14 }, [s * g.hr * 0.42, g.headY + g.hr * 1.02, g.headZ + 0.02], accent, 'matte', { role: 'eartip', rot: [0, 0, -s * 16], lc: 1 });
    }
    return g;
  },
};

// 因为构建函数里需要真实 ctx，这里用“绑定代理”：ctxDummy() 会被 buildAnimal 替换
let __ctx = null;
function ctxDummy() { return __ctx; }

// ---------------- 非四足家族：企鹅 / 小鸟 / 小鱼 / 鲸鱼 / 海豚 / 乌龟 / 青蛙 / 绵羊 ----------------
function penguin(ctx, intent, P) {
  const primary = P.colors[0] || '#2F3442';
  const secondary = P.colors[1] || '#FFF7E8';
  const orange = '#F6A13A';
  const bodyR = 0.92, bodyY = 1.42;
  // 脚
  for (const s of [-1, 1]) {
    box(ctx, 'feet', '脚丫', { w: 0.36, h: 0.14, d: 0.52, r: 0.07 }, [s * 0.32, 0.1, 0.18], orange, 'gloss', { role: 'foot', lc: 1 });
    cyl(ctx, 'legs', '腿', { rt: 0.12, rb: 0.13, h: 0.22 }, [s * 0.3, 0.22, 0.06], orange, 'gloss', { role: 'leg', lc: 1 });
  }
  // 身体 + 白肚皮
  sph(ctx, 'body', '身体', { r: bodyR, ws: 0.94, hs: 1.18, ds: 0.9 }, [0, bodyY, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'belly', '白肚皮', { r: bodyR * 0.82, ws: 0.84, hs: 1.06, ds: 0.66 }, [0, bodyY - 0.06, bodyR * 0.5], secondary, 'matte', { role: 'belly', lc: 1 });
  // 翅膀（鳍肢）
  for (const s of [-1, 1]) {
    putNothing();
    sprFlipper(ctx, s, bodyR, bodyY, primary);
  }
  // 头
  const headY = 2.72, headR = 0.58;
  sph(ctx, 'head', '脑袋', { r: headR, ws: 1.04, hs: 0.95, ds: 0.98 }, [0, headY, 0.08], primary, 'gloss', { role: 'head' });
  // 白脸
  sph(ctx, 'face', '白脸', { r: headR * 0.66, ws: 0.66, hs: 0.84, ds: 0.46 }, [0, headY - 0.03, headR * 0.66], secondary, 'matte', { role: 'face', lc: 1 });
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, headY + headR * 0.06, 0.08 + headR * 0.84], gap: headR * 0.36, r: headR * 0.17, variant: 'round', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  // 嘴（扁扁的橙子色喙）
  sph(ctx, 'beak', '嘴巴', { r: headR * 0.28, ws: 1.25, hs: 0.5, ds: 1.15 }, [0, headY - headR * 0.24, 0.08 + headR * 1.0], orange, 'gloss', { role: 'beak', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: headR * 0.15, ws: 1, hs: 0.7, ds: 0.36 }, [s * headR * 0.5, headY - headR * 0.14, 0.08 + headR * 0.7], PINK, 'matte', { role: 'cheek', lc: 1 });
  putVariant(ctx, 'tail', 'short', { p: [0, 0.72, -bodyR * 0.82], len: 0.55, r: 0.1, color: primary, tip: primary, variant: 'short', dir: 'v' }, 'tail', '尾巴');
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, headY + headR * 0.9, 0.02], P.colors[1] || '#E5482E', 'gloss', { role: 'hat' });
  if (P.rainbow) {
    for (let i = 0; i < 4; i++) box(ctx, 'deco', '彩虹围巾', { w: 0.42, h: 0.14, d: 1.32, r: 0.06 }, [-0.62 + i * 0.41, 2.08, 0.08], RAINBOW[i], 'matte', { role: 'deco', lc: 1 });
  }
}

function putNothing() {}
function sprFlipper(ctx, s, bodyR, bodyY, color) {
  sph(ctx, 'flippers', '翅膀', { r: bodyR * 0.32, ws: 0.55, hs: 1.45, ds: 0.95 }, [s * (bodyR * 0.98), bodyY + 0.05, -0.02], color, 'gloss', { role: 'flipper', rot: [0, 0, -s * 24] });
}

function bird(ctx, intent, P) {
  const primary = P.colors[0] || '#4FA3F7';
  const secondary = P.colors[1] || '#FFF7E8';
  const orange = '#F6A13A';
  const isChick = intent.variant === 'chick';
  const bodyR = 0.66, bodyY = 1.02;
  // 细腿
  for (const s of [-1, 1]) {
    cyl(ctx, 'legs', '腿', { rt: 0.045, rb: 0.05, h: 0.44 }, [s * 0.2, 0.3, 0.06], orange, 'gloss', { role: 'leg', lc: 1 });
    box(ctx, 'feet', '脚丫', { w: 0.26, h: 0.07, d: 0.34, r: 0.045 }, [s * 0.2, 0.05, 0.14], orange, 'gloss', { role: 'foot', lc: 1 });
  }
  sph(ctx, 'body', '身体', { r: bodyR, ws: 1.02, hs: 1.08, ds: 1.02 }, [0, bodyY, 0], primary, 'plastic', { role: 'body' });
  sph(ctx, 'belly', '肚皮', { r: bodyR * 0.8, ws: 0.82, hs: 0.94, ds: 0.62 }, [0, bodyY - 0.06, bodyR * 0.56], secondary, 'matte', { role: 'belly', lc: 1 });
  // 头顶
  const headY = 1.86, headR = 0.47;
  sph(ctx, 'head', '脑袋', { r: headR, ws: 1.06, hs: 0.95, ds: 0.98 }, [0, headY, 0.12], primary, 'plastic', { role: 'head' });
  // 翅膀
  for (const s of [-1, 1]) {
    sph(ctx, 'wings', '翅膀', { r: 0.34, ws: 0.34, hs: 1.05, ds: 0.8 }, [s * (bodyR * 1.02), bodyY + 0.06, -0.06], isChick ? primary : shade(primary, -0.08), 'plastic', { role: 'wing', rot: [0, 0, -s * 26] });
  }
  // 眼睛
  putVariant(ctx, 'eyes', 'sparkle', { p: [0, headY + headR * 0.08, 0.12 + headR * 0.84], gap: headR * 0.44, r: headR * 0.2, variant: 'sparkle', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  // 喙
  cone(ctx, 'beak', '嘴巴', { r: isChick ? 0.15 : 0.16, h: isChick ? 0.3 : 0.4, seg: 16 }, [0, headY - headR * 0.14, 0.12 + headR * 0.95 + 0.08], orange, 'gloss', { role: 'beak', rot: [90, 0, 0], lc: 1 });
  // 腮红 + 冠羽
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: headR * 0.16, ws: 1, hs: 0.7, ds: 0.36 }, [s * headR * 0.52, headY - headR * 0.14, 0.12 + headR * 0.68], PINK, 'matte', { role: 'cheek', lc: 1 });
  for (let i = -1; i <= 1; i++) {
    cap(ctx, 'crest', '冠羽', { r: 0.055, len: 0.36 }, [i * 0.11, headY + headR * 0.86, 0.06 - Math.abs(i) * 0.05], shade(primary, -0.06), 'plastic', { role: 'crest', rot: [18, 0, -i * 16] });
  }
  // 尾羽
  putVariant(ctx, 'tail', 'fluke', { p: [0, bodyY + 0.02, -bodyR * 0.9], len: 1.05, r: 0.1, color: primary, tip: secondary, variant: 'fluke', dir: 'v' }, 'tail', '尾巴');
  if (P.rainbow || has(intent, 'stripes')) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [P.colors[1] || PINK];
    cols.forEach((c, i) => sph(ctx, 'stripes', '花纹', { r: 0.09, ws: 1.3, hs: 0.4, ds: 0.55 }, [0, bodyY + 0.34 - i * 0.16, bodyR * 0.62], c, 'matte', { role: 'stripe', lc: 1 }));
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, headY + headR * 0.86, 0.02], P.colors[1] || '#E5482E', 'gloss', { role: 'hat' });
}

function fish(ctx, intent, P) {
  const primary = P.colors[0] || '#F58A27';
  const secondary = P.colors[1] || '#FFF0D6';
  const accent = P.colors[2] || '#E5482E';
  const bodyY = 1.32, bodyR = 0.88;
  // 小水洼
  box(ctx, 'water', '水面', { w: 3.4, h: 0.14, d: 2.3, r: 0.6 }, [0, 0.07, 0], '#7CC6EE', 'gloss', { role: 'water', lc: 1 });
  box(ctx, 'water', '浪花', { w: 0.9, h: 0.05, d: 0.12, r: 0.05 }, [-0.9, 0.15, 0.78], '#FFFFFF', 'matte', { role: 'water', lc: 1 });
  // 身体
  sph(ctx, 'body', '身体', { r: bodyR, ws: 0.86, hs: 1.12, ds: 1.0 }, [0, bodyY, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'belly', '肚皮', { r: bodyR * 0.78, ws: 0.74, hs: 0.98, ds: 0.62 }, [0, bodyY - 0.06, bodyR * 0.52], secondary, 'matte', { role: 'belly', lc: 1 });
  // 背鳍 & 侧鳍
  sph(ctx, 'fin_back', '背鳍', { r: 0.42, ws: 0.22, hs: 0.78, ds: 0.62 }, [0, bodyY + bodyR * 0.92, -0.1], accent, 'gloss', { role: 'fin', rot: [-18, 0, 0] });
  for (const s of [-1, 1]) {
    sph(ctx, 'fins', '侧鳍', { r: 0.32, ws: 0.85, hs: 0.4, ds: 0.6 }, [s * bodyR * 0.86, bodyY - 0.16, 0.2], accent, 'gloss', { role: 'fin', rot: [0, s * 20, s * 26] });
  }
  // 尾鳍
  putVariant(ctx, 'tail', 'fluke', { p: [0, bodyY + 0.02, -bodyR * 0.92], len: 1.3, r: 0.1, color: primary, tip: accent, variant: 'fluke', dir: 'v' }, 'tail', '尾巴');
  // 眼睛
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, bodyY + bodyR * 0.26, bodyR * 0.86], gap: bodyR * 0.46, r: bodyR * 0.19, variant: 'round', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  // 嘟嘟嘴
  tor(ctx, 'lips', '嘴巴', { R: 0.14, r: 0.065, seg: 20, rs: 10 }, [0, bodyY - bodyR * 0.18, bodyR * 0.99], accent, 'gloss', { role: 'lips', lc: 1 });
  // 腮红
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.14, ws: 1, hs: 0.7, ds: 0.36 }, [s * bodyR * 0.46, bodyY - bodyR * 0.12, bodyR * 0.8], PINK, 'matte', { role: 'cheek', lc: 1 });
  // 气泡
  [[0.9, 2.55, 0.2, 0.12], [1.12, 2.95, 0.05, 0.08], [0.72, 3.15, 0.22, 0.06]].forEach(([x, y, z, r]) => {
    sph(ctx, 'bubbles', '泡泡', { r }, [x, y, z], '#E8F7FF', 'glass', { role: 'bubble', lc: 1 });
  });
  if (P.rainbow) {
    RAINBOW.slice(0, 4).forEach((c, i) => sph(ctx, 'stripes', '彩虹鳞', { r: 0.13, ws: 1.25, hs: 0.42, ds: 0.5 }, [-0.2, bodyY + 0.36 - i * 0.18, bodyR * 0.5], c, 'gloss', { role: 'stripe', lc: 1 }));
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, bodyY + bodyR * 1.15, 0], accent, 'gloss', { role: 'hat' });
}

function whale(ctx, intent, P) {
  const primary = P.colors[0] || '#4F86E8';
  const secondary = P.colors[1] || '#EAF2FF';
  const bodyR = 1.35, bodyY = 1.5;
  box(ctx, 'water', '水面', { w: 5.2, h: 0.16, d: 3.0, r: 0.9 }, [0, 0.08, 0], '#7CC6EE', 'gloss', { role: 'water', lc: 1 });
  box(ctx, 'water', '浪花', { w: 1.3, h: 0.06, d: 0.16, r: 0.07 }, [-1.5, 0.18, 1.05], '#FFFFFF', 'matte', { role: 'water', lc: 1 });
  box(ctx, 'water', '浪花', { w: 0.8, h: 0.06, d: 0.14, r: 0.06 }, [1.35, 0.18, -0.95], '#FFFFFF', 'matte', { role: 'water', lc: 1 });
  sph(ctx, 'body', '身体', { r: bodyR, ws: 1.26, hs: 0.9, ds: 0.98 }, [0, bodyY, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'belly', '白肚皮', { r: bodyR * 0.92, ws: 0.98, hs: 0.62, ds: 0.64 }, [0.1, bodyY - bodyR * 0.42, bodyR * 0.38], secondary, 'matte', { role: 'belly', lc: 1 });
  // 侧鳍
  for (const s of [-1, 1]) {
    sph(ctx, 'fins', '胸鳍', { r: 0.62, ws: 0.85, hs: 0.28, ds: 0.6 }, [s * bodyR * 1.06, bodyY - 0.38, bodyR * 0.32], primary, 'gloss', { role: 'fin', rot: [0, 0, -s * 28] });
  }
  // 背鳍
  sph(ctx, 'fin_back', '背鳍', { r: 0.36, ws: 0.7, hs: 0.6, ds: 0.5 }, [0.1, bodyY + bodyR * 0.84, -0.25], primary, 'gloss', { role: 'fin', rot: [0, 0, 0] });
  // 尾鳍（水平）
  putVariant(ctx, 'tail', 'fluke', { p: [0, bodyY + 0.05, -bodyR * 1.16], len: 1.9, r: 0.3, color: primary, tip: shade(primary, -0.14), variant: 'fluke', dir: 'h' }, 'tail', '尾巴');
  // 眼睛
  putVariant(ctx, 'eyes', 'round', { p: [0, bodyY + 0.1, bodyR * 0.9], gap: bodyR * 0.55, r: bodyR * 0.11, variant: 'round', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  // 微笑 & 腮红
  sph(ctx, 'mouth', '嘴巴', { r: 0.2, ws: 1.6, hs: 0.44, ds: 0.4 }, [0, bodyY - 0.12, bodyR * 1.1], '#2C3A66', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.17, ws: 1, hs: 0.7, ds: 0.36 }, [s * bodyR * 0.64, bodyY - 0.02, bodyR * 0.8], PINK, 'matte', { role: 'cheek', lc: 1 });
  // 喷水
  for (const [dx, dy, dz, r] of [[0, 1.42, 0.15, 0.2], [-0.3, 1.6, 0.15, 0.13], [0.3, 1.58, 0.15, 0.15], [0, 1.78, 0.12, 0.1]]) {
    sph(ctx, 'spout', '喷水', { r, ws: 0.9, hs: 1.15, ds: 0.9 }, [dx, bodyY + dy, dz], '#DDF3FF', 'glass', { role: 'spout', lc: 1 });
  }
  // 斑点
  if (has(intent, 'spots') || P.rainbow) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : ['#BFD9FF'];
    [[-0.5, 0.5, -0.4], [-0.95, 0.3, 0.2], [0.55, 0.42, -0.6], [-0.2, 0.6, -0.85]].forEach(([x, y, z], i) => {
      sph(ctx, 'spots', '花纹', { r: 0.16, ws: 0.55, hs: 0.75, ds: 0.9 }, [x * 1.3, bodyY + y, z], cols[i % cols.length], 'matte', { role: 'spot', lc: 1 });
    });
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.3, h: 0.5, seg: 18 }, [0, bodyY + bodyR * 0.9, 0.2], P.colors[1] || '#F6C231', 'gloss', { role: 'hat' });
}

function dolphin(ctx, intent, P) {
  const primary = P.colors[0] || '#7FB3F0';
  const secondary = P.colors[1] || '#F2F8FF';
  const bodyY = 1.38, bodyR = 0.82;
  box(ctx, 'water', '水面', { w: 4.6, h: 0.15, d: 2.6, r: 0.8 }, [0, 0.075, 0], '#7CC6EE', 'gloss', { role: 'water', lc: 1 });
  sph(ctx, 'body', '身体', { r: bodyR, ws: 0.92, hs: 1.05, ds: 1.75 }, [0, bodyY, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'belly', '白肚皮', { r: bodyR * 0.82, ws: 0.76, hs: 0.7, ds: 1.35 }, [0, bodyY - bodyR * 0.42, bodyR * 0.35], secondary, 'matte', { role: 'belly', lc: 1 });
  // 吻部
  cap(ctx, 'beak', '长嘴巴', { r: 0.2, len: 0.72 }, [0, bodyY - 0.12, bodyR * 1.72 + 0.18], primary, 'gloss', { role: 'beak', rot: [90, 0, 0] });
  sph(ctx, 'nose', '鼻尖', { r: 0.2, ws: 1, hs: 0.9, ds: 0.8 }, [0, bodyY - 0.12, bodyR * 1.72 + 0.5], shade(primary, -0.06), 'gloss', { role: 'nose' });
  // 背鳍
  sph(ctx, 'fin_back', '背鳍', { r: 0.5, ws: 0.24, hs: 0.95, ds: 0.62 }, [0, bodyY + bodyR * 0.92, -0.15], primary, 'gloss', { role: 'fin', rot: [-26, 0, 0] });
  // 胸鳍
  for (const s of [-1, 1]) {
    sph(ctx, 'fins', '胸鳍', { r: 0.4, ws: 0.7, hs: 0.34, ds: 0.9 }, [s * bodyR * 0.92, bodyY - 0.3, bodyR * 0.55], primary, 'gloss', { role: 'fin', rot: [20, 0, -s * 30] });
  }
  putVariant(ctx, 'tail', 'fluke', { p: [0, bodyY + 0.03, -bodyR * 1.62], len: 1.45, r: 0.2, color: primary, tip: shade(primary, -0.12), variant: 'fluke', dir: 'h' }, 'tail', '尾巴');
  putVariant(ctx, 'eyes', 'sparkle', { p: [0, bodyY + 0.16, bodyR * 1.22], gap: bodyR * 0.46, r: bodyR * 0.16, variant: 'sparkle', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.13, ws: 1, hs: 0.7, ds: 0.36 }, [s * bodyR * 0.52, bodyY - 0.02, bodyR * 1.05], PINK, 'matte', { role: 'cheek', lc: 1 });
  [[0.4, 2.95, -0.1, 0.11], [0.62, 3.3, -0.15, 0.075], [0.25, 3.52, -0.05, 0.055]].forEach(([x, y, z, r]) => {
    sph(ctx, 'bubbles', '泡泡', { r }, [x, y, z], '#E8F7FF', 'glass', { role: 'bubble', lc: 1 });
  });
  if (P.rainbow) {
    RAINBOW.slice(0, 4).forEach((c, i) => sph(ctx, 'stripes', '彩虹条纹', { r: 0.1, ws: 1.2, hs: 1.6, ds: 0.5 }, [0, bodyY + 0.3, 0.7 - i * 0.34], c, 'gloss', { role: 'stripe', lc: 1 }));
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, bodyY + bodyR * 1.05, -0.15], P.accent, 'gloss', { role: 'hat' });
}

function turtle(ctx, intent, P) {
  const primary = P.colors[0] || '#5BB87A';
  const secondary = P.colors[1] || '#F5E3A0';
  const shell = P.colors[2] || '#2F8F63';
  const bodyY = 0.82;
  // 腹甲
  sph(ctx, 'belly', '腹甲', { r: 1.02, ws: 1.0, hs: 0.42, ds: 1.12 }, [0, bodyY - 0.08, 0], secondary, 'matte', { role: 'belly', lc: 1 });
  // 龟壳
  sph(ctx, 'shell', '龟壳', { r: 1.1, ws: 1.0, hs: 0.78, ds: 1.05 }, [0, bodyY + 0.16, 0], shell, 'gloss', { role: 'shell' });
  sph(ctx, 'shellrim', '壳边', { r: 1.14, ws: 1.03, hs: 0.22, ds: 1.08 }, [0, bodyY + 0.02, 0], secondary, 'matte', { role: 'shell', lc: 1 });
  // 壳纹
  const pat = [[0, 0.85, 0, 0.36], [-0.48, 0.72, 0.2, 0.26], [0.48, 0.72, 0.2, 0.26], [-0.44, 0.7, -0.42, 0.25], [0.44, 0.7, -0.42, 0.25], [0, 0.66, -0.62, 0.26], [0, 0.66, 0.62, 0.27]];
  pat.forEach(([x, y, z, r]) => {
    sph(ctx, 'shell', '壳纹', { r, ws: 1, hs: 0.42, ds: 1 }, [x, bodyY + y - 0.12, z], primary, 'gloss', { role: 'shell', lc: 1 });
  });
  // 四肢
  for (const s of [-1, 1]) for (const zs of [-1, 1]) {
    sph(ctx, 'legs', '腿', { r: 0.26, ws: 1, hs: 0.9, ds: 1.15 }, [s * 0.98, 0.24, zs * 0.58], primary, 'plastic', { role: 'leg' });
  }
  // 头
  const headY = 1.02, headR = 0.44, headZ = 1.3;
  cyl(ctx, 'neck', '脖子', { rt: 0.26, rb: 0.32, h: 0.62 }, [0, 0.9, 1.05], primary, 'plastic', { role: 'neck', rot: [72, 0, 0] });
  sph(ctx, 'head', '脑袋', { r: headR, ws: 1.08, hs: 0.95, ds: 1.05 }, [0, headY, headZ], primary, 'plastic', { role: 'head' });
  putVariant(ctx, 'eyes', 'sparkle', { p: [0, headY + headR * 0.1, headZ + headR * 0.82], gap: headR * 0.45, r: headR * 0.22, variant: 'sparkle', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'mouth', '嘴巴', { r: 0.07, ws: 1.3, hs: 0.5, ds: 0.45 }, [0, headY - headR * 0.28, headZ + headR * 0.92], '#27503A', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.12, ws: 1, hs: 0.7, ds: 0.36 }, [s * headR * 0.62, headY - headR * 0.1, headZ + headR * 0.66], PINK, 'matte', { role: 'cheek', lc: 1 });
  putVariant(ctx, 'tail', 'short', { p: [0, 0.62, -1.15], len: 0.42, r: 0.08, color: primary, tip: primary, variant: 'short' }, 'tail', '尾巴');
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, headY + headR * 0.92, headZ], '#F6C231', 'gloss', { role: 'hat' });
}

function frog(ctx, intent, P) {
  const primary = P.colors[0] || '#6BCB5B';
  const secondary = P.colors[1] || '#FFF6D8';
  const bodyY = 0.82, bodyR = 0.86;
  sph(ctx, 'body', '身体', { r: bodyR, ws: 1.14, hs: 0.82, ds: 1.02 }, [0, bodyY, 0], primary, 'gloss', { role: 'body' });
  sph(ctx, 'belly', '肚皮', { r: bodyR * 0.8, ws: 0.9, hs: 0.72, ds: 0.6 }, [0, bodyY - 0.14, bodyR * 0.56], secondary, 'matte', { role: 'belly', lc: 1 });
  // 后腿
  for (const s of [-1, 1]) {
    sph(ctx, 'legs', '后腿', { r: 0.44, ws: 0.82, hs: 0.68, ds: 1.25 }, [s * 0.9, 0.34, -0.2], shade(primary, -0.08), 'gloss', { role: 'leg', rot: [0, s * 18, 0] });
    box(ctx, 'feet', '脚掌', { w: 0.5, h: 0.12, d: 0.58, r: 0.1 }, [s * 1.02, 0.08, 0.16], shade(primary, -0.12), 'gloss', { role: 'foot' });
    sph(ctx, 'arms', '前腿', { r: 0.15, ws: 1, hs: 2.0, ds: 1 }, [s * 0.5, 0.3, 0.66], shade(primary, -0.04), 'gloss', { role: 'arm', rot: [18, 0, 0] });
  }
  // 眼睛（在头顶）
  putVariant(ctx, 'eyes', mod(intent, 'cute') || has(intent, 'smile') ? 'sparkle' : 'round', { p: [0, bodyY + bodyR * 0.62, bodyR * 0.4], gap: bodyR * 0.5, r: bodyR * 0.27, variant: 'round', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  // 大眼睛的底座
  for (const s of [-1, 1]) {
    sph(ctx, 'eyebumps', '眼泡', { r: bodyR * 0.33, ws: 1, hs: 0.85, ds: 0.9 }, [s * bodyR * 0.5, bodyY + bodyR * 0.52, bodyR * 0.34], primary, 'gloss', { role: 'eyebump' });
  }
  // 大嘴
  sph(ctx, 'mouth', '嘴巴', { r: 0.13, ws: 2.3, hs: 0.5, ds: 0.42 }, [0, bodyY - 0.04, bodyR * 0.96], '#2A4A2F', 'matte', { role: 'mouth', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: 0.16, ws: 1, hs: 0.72, ds: 0.36 }, [s * bodyR * 0.72, bodyY + 0.02, bodyR * 0.68], PINK, 'matte', { role: 'cheek', lc: 1 });
  if (P.rainbow || has(intent, 'spots')) {
    const cols = P.rainbow ? RAINBOW.slice(0, 4) : [secondary];
    [[-0.42, 0.42, -0.1], [0.42, 0.36, 0.15], [0, 0.5, -0.36], [-0.2, 0.46, 0.32]].forEach(([x, y, z], i) => {
      sph(ctx, 'spots', '花纹', { r: 0.12, ws: 1, hs: 0.3, ds: 1 }, [x, bodyY + y, z], cols[i % cols.length], 'matte', { role: 'spot', lc: 1 });
    });
  }
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, bodyY + bodyR * 0.95, -0.1], '#F6C231', 'gloss', { role: 'hat' });
}

function sheep(ctx, intent, P) {
  const wool = P.colors[0] || '#F8F3E7';
  const skin = P.colors[1] || '#E8C9A6';
  const bodyY = 1.02, fz = 0.86;
  // 云朵一样的羊毛
  sph(ctx, 'body', '身体', { r: 0.92, ws: 1.12, hs: 0.95, ds: 1.04 }, [0, bodyY, 0], wool, 'matte', { role: 'body' });
  const puffs = [[-0.62, 0.26, 0.12, 0.52], [0.6, 0.3, 0.05, 0.5], [0, 0.52, -0.2, 0.56], [-0.36, 0.34, -0.62, 0.48], [0.4, 0.3, -0.58, 0.5], [0.05, 0.16, 0.66, 0.52], [-0.58, 0.2, -0.42, 0.46]];
  puffs.forEach(([x, y, z, r]) => sph(ctx, 'wool', '羊毛', { r }, [x, bodyY + y, z], wool, 'matte', { role: 'wool', lc: 1 }));
  // 四条腿
  for (const s of [-1, 1]) for (const zs of [-1, 1]) {
    const lx = s * 0.5, lz = zs * 0.42;
    cap(ctx, 'legs', '腿', { r: 0.12, len: 1.0 }, [lx, 0.5, lz], skin, 'plastic', { role: 'leg' });
    sph(ctx, 'feet', '蹄子', { r: 0.15, ws: 1, hs: 0.7, ds: 1.25 }, [lx, 0.08, lz + 0.05], '#6B5344', 'matte', { role: 'foot', lc: 1 });
  }
  // 脑袋
  const headY = 1.86, headR = 0.5, headZ = 0.98;
  sph(ctx, 'head', '脑袋', { r: headR, ws: 0.95, hs: 1.05, ds: 0.95 }, [0, headY, headZ], skin, 'plastic', { role: 'head' });
  // 头顶羊毛
  sph(ctx, 'wool', '刘海', { r: 0.34, ws: 1.15, hs: 0.72, ds: 1.0 }, [0, headY + headR * 0.82, headZ - 0.06], wool, 'matte', { role: 'wool', lc: 1 });
  putVariant(ctx, 'ears', 'floppy', { p: [0, headY + 0.02, headZ], r: headR * 0.82, spread: headR * 0.68, variant: 'floppy', color: skin, inner: '#D9A9B0' }, 'ears', '耳朵');
  putVariant(ctx, 'eyes', 'round', { p: [0, headY + headR * 0.04, headZ + headR * 0.82], gap: headR * 0.44, r: headR * 0.2, variant: 'round', color: EYE_DARK, white: '#FFFFFF' }, 'eyes', '眼睛');
  sph(ctx, 'muzzle', '嘴巴', { r: headR * 0.42, ws: 1.1, hs: 0.72, ds: 0.72 }, [0, headY - headR * 0.24, headZ + headR * 0.66], '#F7E3D0', 'matte', { role: 'muzzle', lc: 1 });
  sph(ctx, 'muzzle', '鼻头', { r: 0.07, ws: 1.1, hs: 0.8, ds: 0.7 }, [0, headY - headR * 0.18, headZ + headR * 0.96], '#C98B8B', 'gloss', { role: 'nose', lc: 1 });
  for (const s of [-1, 1]) sph(ctx, 'cheeks', '腮红', { r: headR * 0.17, ws: 1, hs: 0.7, ds: 0.36 }, [s * headR * 0.62, headY - headR * 0.12, headZ + headR * 0.6], PINK, 'matte', { role: 'cheek', lc: 1 });
  putVariant(ctx, 'tail', 'fluffy', { p: [0, bodyY + 0.22, -0.98], len: 0.66, r: 0.1, color: wool, tip: wool, variant: 'fluffy' }, 'tail', '尾巴');
  if (has(intent, 'hat')) cone(ctx, 'hat', '小帽子', { r: 0.26, h: 0.44, seg: 18 }, [0, headY + headR * 1.02, headZ - 0.04], P.colors[1] || '#E5482E', 'gloss', { role: 'hat' });
}

// 进入各预设时，把真实 ctx 绑定给 critter
export function buildAnimal(ctx, intent) {
  __ctx = ctx;
  const pal = makePalette(intent, { primary: '#F2A03D', secondary: '#FFF3DE', accent: '#F7A8B8' });
  const v = intent.variant;
  if (v === 'penguin') return penguin(ctx, intent, pal);
  if (v === 'chick' || v === 'bird') return bird(ctx, intent, pal);
  if (v === 'fish') return fish(ctx, intent, pal);
  if (v === 'whale') return whale(ctx, intent, pal);
  if (v === 'dolphin') return dolphin(ctx, intent, pal);
  if (v === 'turtle') return turtle(ctx, intent, pal);
  if (v === 'frog') return frog(ctx, intent, pal);
  if (v === 'sheep') return sheep(ctx, intent, pal);
  const fn = BUILDERS[v] || BUILDERS.cat;
  return fn(intent, pal, ctx);
}

export function animalDefaultColors(variant) {
  const map = {
    cat: '#F2A03D', dog: '#C08A55', panda: '#F7F4EC', rabbit: '#F6EDE2', dino: '#5DBB63', elephant: '#9AA6B8',
    giraffe: '#F2B84B', lion: '#F1B24A', tiger: '#F58A27', monkey: '#A9744F', bear: '#9A6238', fox: '#F07A2E',
    penguin: '#2F3442', bird: '#4FA3F7', chick: '#F9D34C', fish: '#F58A27', whale: '#4F86E8', dolphin: '#7FB3F0',
    turtle: '#5BB87A', frog: '#6BCB5B', sheep: '#F8F3E7',
  };
  return map[variant] || '#F2A03D';
}

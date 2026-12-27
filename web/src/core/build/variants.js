// 可替换部件（档位②：预置部件替换）—— 同一 kind 的不同 variant 可随时互换
// 所有几何以“中心”为原点（hemi 以底面中心、wedge 以中心），与 renderer 约定一致

export const VARIANT_OPTIONS = {
  wheel: {
    title: '车轮样式',
    options: [
      { id: 'classic', name: '经典轮', desc: '橡胶胎 + 银色轮毂' },
      { id: 'sport', name: '五辐运动轮', desc: '细胎 + 五根辐条' },
      { id: 'offroad', name: '越野齿轮胎', desc: '加厚胎 + 防滑齿' },
      { id: 'candy', name: '糖果轮', desc: '马卡龙色 + 糖果钉' },
    ],
  },
  window: {
    title: '窗户样式',
    options: [
      { id: 'rect', name: '方窗', desc: '带窗框和窗棂' },
      { id: 'round', name: '圆窗', desc: '圆圆的舷窗' },
      { id: 'arch', name: '拱形窗', desc: '上圆下方的拱窗' },
    ],
  },
  roof: {
    title: '屋顶样式',
    options: [
      { id: 'gable', name: '人字屋顶', desc: '经典尖屋顶' },
      { id: 'pyramid', name: '金字塔顶', desc: '四角攒尖顶' },
      { id: 'flat', name: '平屋顶', desc: '带女儿墙的平顶' },
      { id: 'dome', name: '圆顶', desc: '圆润的穹顶' },
    ],
  },
  door: {
    title: '门样式',
    options: [
      { id: 'rect', name: '方门', desc: '简单方门 + 门把手' },
      { id: 'arch', name: '拱门', desc: '圆拱造型' },
      { id: 'double', name: '双开门', desc: '两扇门对开' },
    ],
  },
  ears: {
    title: '耳朵样式',
    options: [
      { id: 'pointy', name: '尖耳朵', desc: '像小猫一样' },
      { id: 'round', name: '圆耳朵', desc: '像小熊一样' },
      { id: 'long', name: '长耳朵', desc: '像小兔一样' },
      { id: 'floppy', name: '垂耳朵', desc: '像小狗一样' },
      { id: 'big', name: '大耳朵', desc: '像大象一样' },
    ],
  },
  tail: {
    title: '尾巴样式',
    options: [
      { id: 'long', name: '长尾巴', desc: '翘起来的长尾' },
      { id: 'curl', name: '卷尾巴', desc: '卷成一圈' },
      { id: 'fluffy', name: '蓬松尾', desc: '毛茸茸的大尾巴' },
      { id: 'short', name: '短尾巴', desc: '圆圆的小尾巴' },
      { id: 'fluke', name: '鱼尾', desc: '分叉的尾鳍' },
    ],
  },
  eyes: {
    title: '眼睛样式',
    options: [
      { id: 'round', name: '圆眼睛', desc: '水汪汪的大眼睛' },
      { id: 'sparkle', name: '星星眼', desc: '带两颗高光' },
      { id: 'happy', name: '眯眯眼', desc: '开心地眯起眼' },
    ],
  },
};

export function buildVariantParts(kind, variant, meta) {
  switch (kind) {
    case 'wheel': return wheelParts(variant, meta);
    case 'window': return windowParts(variant, meta);
    case 'roof': return roofParts(variant, meta);
    case 'door': return doorParts(variant, meta);
    case 'ears': return earsParts(variant, meta);
    case 'tail': return tailParts(variant, meta);
    case 'eyes': return eyesParts(variant, meta);
    default: return [];
  }
}

export function putVariant(ctx, kind, variant, meta, group, label) {
  const list = buildVariantParts(kind, variant, meta);
  const start = ctx.parts.length;
  for (const pt of list) {
    ctx.add({ ...pt, group, label: label || pt.label, role: kind });
  }
  const first = ctx.parts[start];
  if (first) first.replace = { kind, variant, meta: JSON.parse(JSON.stringify(meta)) };
  return first;
}

// ---------------- 车轮（轮轴沿 Z） ----------------
function wheelParts(variant, m) {
  const [px, py, pz] = m.p;
  const R = m.radius, W = m.width || R * 0.72;
  const tire = m.color || '#262833';
  const hub = m.hub || '#DADEE7';
  const accent = m.accent || '#F6C231';
  const out = [];
  if (variant === 'sport') {
    out.push({ label: '轮胎', g: { t: 'tor', R: R - W * 0.27, r: W * 0.27 }, p: [px, py, pz], c: tire, m: 'rubber' });
    out.push({ label: '轮圈', g: { t: 'tor', R: R * 0.64, r: W * 0.11 }, p: [px, py, pz - W * 0.12], c: hub, m: 'metal', lc: 1 });
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 + 18) * Math.PI / 180;
      out.push({
        label: '辐条',
        g: { t: 'rbox', w: R * 0.6, h: R * 0.17, d: W * 0.34, r: 0.03 },
        p: [px + Math.cos(a) * R * 0.33, py + Math.sin(a) * R * 0.33, pz - W * 0.14],
        r: [0, 0, (i * 72 + 18)],
        c: hub, m: 'metal', lc: 1,
      });
    }
    out.push({ label: '轮心盖', g: { t: 'cyl', rt: R * 0.2, rb: R * 0.24, h: W * 0.5, seg: 20 }, p: [px, py, pz - W * 0.1], r: [90, 0, 0], c: accent, m: 'gloss' });
    return out;
  }
  if (variant === 'offroad') {
    out.push({ label: '轮胎', g: { t: 'tor', R: R - W * 0.36, r: W * 0.36 }, p: [px, py, pz], c: tire, m: 'rubber' });
    const n = 10;
    for (let i = 0; i < n; i++) {
      const deg = i * (360 / n);
      const a = deg * Math.PI / 180;
      out.push({
        label: '防滑齿',
        g: { t: 'rbox', w: R * 0.2, h: R * 0.36, d: W * 1.06, r: 0.035 },
        p: [px + Math.cos(a) * R * 0.92, py + Math.sin(a) * R * 0.92, pz],
        r: [0, 0, deg],
        c: tire, m: 'rubber',
      });
    }
    out.push({ label: '轮毂', g: { t: 'cyl', rt: R * 0.52, rb: R * 0.52, h: W * 0.86, seg: 24 }, p: [px, py, pz], r: [90, 0, 0], c: hub, m: 'metal', lc: 1 });
    out.push({ label: '轮心盖', g: { t: 'cyl', rt: R * 0.2, rb: R * 0.22, h: W * 0.94, seg: 20 }, p: [px, py, pz], r: [90, 0, 0], c: accent, m: 'gloss' });
    return out;
  }
  if (variant === 'candy') {
    const body = tire === '#262833' ? '#FFF4E4' : tire;
    out.push({ label: '轮胎', g: { t: 'tor', R: R - W * 0.34, r: W * 0.34 }, p: [px, py, pz], c: body, m: 'gloss' });
    out.push({ label: '轮毂', g: { t: 'cyl', rt: R * 0.62, rb: R * 0.62, h: W * 0.86, seg: 24 }, p: [px, py, pz], r: [90, 0, 0], c: '#FFF7EA', m: 'gloss', lc: 1 });
    out.push({ label: '轮心', g: { t: 'sph', r: R * 0.24, ws: 1, hs: 1, ds: 0.55 }, p: [px, py, pz + W * 0.45], c: accent, m: 'gloss' });
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 + 36) * Math.PI / 180;
      out.push({ label: '糖果钉', g: { t: 'sph', r: R * 0.095 }, p: [px + Math.cos(a) * R * 0.39, py + Math.sin(a) * R * 0.39, pz + W * 0.44], c: accent, m: 'gloss' });
    }
    return out;
  }
  // classic
  out.push({ label: '轮胎', g: { t: 'tor', R: R - W * 0.34, r: W * 0.34 }, p: [px, py, pz], c: tire, m: 'rubber' });
  out.push({ label: '轮毂', g: { t: 'cyl', rt: R * 0.6, rb: R * 0.6, h: W * 0.88, seg: 26 }, p: [px, py, pz], r: [90, 0, 0], c: hub, m: 'metal', lc: 1 });
  out.push({ label: '轮心盖', g: { t: 'cyl', rt: R * 0.24, rb: R * 0.27, h: W * 0.96, seg: 20 }, p: [px, py, pz], r: [90, 0, 0], c: accent, m: 'gloss' });
  return out;
}

// ---------------- 窗户 ----------------
function windowParts(variant, m) {
  const p = m.p, w = m.w, h = m.h, f = m.f ?? Math.min(w, h) * 0.14;
  const frame = m.frame || '#FFF9EF';
  const tint = m.tint || '#8FD0F2';
  const out = [];
  const xf = m.facing === 'x';
  const place = (lx, ly, lz) => xf ? [p[0] + lz, p[1] + ly, p[2] - lx] : [p[0] + lx, p[1] + ly, p[2] + lz];
  const boxRotY = xf ? 90 : 0;
  const discRot = xf ? [0, 0, 90] : [90, 0, 0];
  const ringRot = xf ? [0, 90, 0] : [0, 0, 0];

  if (variant === 'round') {
    const d = Math.min(w, h);
    out.push({ label: '窗框', g: { t: 'tor', R: d / 2, r: f * 0.9, seg: 32, rs: 10 }, p: place(0, 0, 0.03), r: ringRot, c: frame, m: 'plastic' });
    out.push({ label: '玻璃', g: { t: 'cyl', rt: d / 2 - f * 0.45, rb: d / 2 - f * 0.45, h: 0.08, seg: 28 }, p: place(0, 0, 0.02), r: discRot, c: tint, m: 'glass' });
    out.push({ label: '窗棂', g: { t: 'rbox', w: d * 0.94, h: f * 0.32, d: 0.07, r: 0.02 }, p: place(0, 0, 0.08), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
    return out;
  }
  if (variant === 'arch') {
    const yTop = h / 2 - w / 2;
    out.push({ label: '拱形窗框', g: { t: 'tor', R: w / 2 + f * 0.35, r: f * 0.75, arc: Math.PI, seg: 24, rs: 10 }, p: place(0, yTop, 0.02), r: ringRot, c: frame, m: 'plastic' });
    const postH = yTop + h / 2;
    for (const s of [-1, 1]) {
      out.push({ label: '窗框', g: { t: 'rbox', w: f * 1.5, h: postH, d: 0.14, r: 0.03 }, p: place(s * (w / 2 + f * 0.1), -h / 2 + postH / 2, 0.01), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
    }
    out.push({ label: '窗台', g: { t: 'rbox', w: w + f * 2.1, h: f * 1.4, d: 0.2, r: 0.04 }, p: place(0, -h / 2 - f * 0.1, 0.04), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
    out.push({ label: '玻璃', g: { t: 'rbox', w, h: postH + 0.02, d: 0.07, r: 0.04 }, p: place(0, -h / 2 + postH / 2, 0.01), r: [0, boxRotY, 0], c: tint, m: 'glass' });
    out.push({ label: '玻璃', g: { t: 'cyl', rt: w / 2 - f * 0.2, rb: w / 2 - f * 0.2, h: 0.07, seg: 28 }, p: place(0, yTop, 0.01), r: discRot, c: tint, m: 'glass' });
    out.push({ label: '窗棂', g: { t: 'rbox', w: f * 0.55, h: h - f, d: 0.06, r: 0.02 }, p: place(0, -f * 0.2, 0.08), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
    return out;
  }
  // rect
  out.push({ label: '窗框', g: { t: 'rbox', w: w + f * 1.8, h: h + f * 1.8, d: 0.14, r: 0.09 }, p: place(0, 0, 0), r: [0, boxRotY, 0], c: frame, m: 'plastic' });
  out.push({ label: '玻璃', g: { t: 'rbox', w, h, d: 0.08, r: 0.05 }, p: place(0, 0, 0.06), r: [0, boxRotY, 0], c: tint, m: 'glass' });
  out.push({ label: '窗棂', g: { t: 'rbox', w: f * 0.45, h, d: 0.07, r: 0.02 }, p: place(0, 0, 0.09), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
  out.push({ label: '窗棂', g: { t: 'rbox', w, h: f * 0.45, d: 0.07, r: 0.02 }, p: place(0, 0, 0.09), r: [0, boxRotY, 0], c: frame, m: 'plastic', lc: 1 });
  return out;
}

// ---------------- 屋顶（meta.p 为屋檐底面中心） ----------------
function roofParts(variant, m) {
  const p = m.p, w = m.w, d = m.d, h = m.h;
  const color = m.color || '#D9613F';
  const out = [];
  if (variant === 'pyramid') {
    out.push({
      label: '屋顶',
      g: { t: 'cone', r: Math.hypot(w, d) / 2 * 1.035, h, seg: 4 },
      p: [p[0], p[1] + h / 2 + 0.02, p[2]], r: [0, 45, 0], c: color, m: m.mat || 'plastic',
    });
    out.push({ label: '屋脊装饰', g: { t: 'sph', r: Math.max(0.12, h * 0.12) }, p: [p[0], p[1] + h + 0.06, p[2]], c: m.finial || m.accent || '#F6C231', m: 'gloss' });
    return out;
  }
  if (variant === 'flat') {
    out.push({ label: '屋顶', g: { t: 'rbox', w: w + 0.28, h: 0.24, d: d + 0.28, r: 0.07 }, p: [p[0], p[1] + 0.12, p[2]], c: color, m: m.mat || 'plastic' });
    out.push({ label: '女儿墙', g: { t: 'rbox', w: w - 0.2, h: 0.16, d: d - 0.2, r: 0.05 }, p: [p[0], p[1] + 0.27, p[2]], c: m.parapet || '#FFF6E8', m: 'matte' });
    return out;
  }
  if (variant === 'dome') {
    const base = Math.min(w, d);
    out.push({ label: '圆顶', g: { t: 'hemi', r: base / 2 * 0.96, ws: (w / base) * 1.02, hs: 0.88, ds: (d / base) * 1.02 }, p: [p[0], p[1] + 0.02, p[2]], c: color, m: m.mat || 'gloss' });
    out.push({ label: '顶饰', g: { t: 'sph', r: Math.max(0.14, h * 0.14) }, p: [p[0], p[1] + h * 0.9 + 0.06, p[2]], c: m.finial || m.accent || '#F6C231', m: 'gloss' });
    return out;
  }
  // gable 人字顶
  const ridge = m.ridge || 'x';
  if (ridge === 'z') {
    out.push({ label: '屋顶', g: { t: 'wedge', w: d, h, d: w }, p: [p[0], p[1] + h / 2, p[2]], r: [0, 90, 0], c: color, m: m.mat || 'plastic' });
  } else {
    out.push({ label: '屋顶', g: { t: 'wedge', w, h, d }, p: [p[0], p[1] + h / 2, p[2]], c: color, m: m.mat || 'plastic' });
  }
  return out;
}

// ---------------- 门（meta.p 为门底中心） ----------------
function doorParts(variant, m) {
  const p = m.p, w = m.w, h = m.h, f = 0.09;
  const color = m.color || '#B9793F';
  const frame = m.frame || '#FFF7EA';
  const knob = m.knob || '#F6C231';
  const xf = m.facing === 'x';
  const place = (lx, ly, lz) => xf ? [p[0] + lz, p[1] + ly, p[2] - lx] : [p[0] + lx, p[1] + ly, p[2] + lz];
  const ry = xf ? 90 : 0;
  const discRot = xf ? [0, 0, 90] : [90, 0, 0];
  const out = [];
  if (variant === 'arch') {
    const yTop = h - w / 2;
    out.push({ label: '门框', g: { t: 'rbox', w: w + f * 2, h: yTop, d: 0.16, r: 0.05 }, p: place(0, yTop / 2, -0.03), r: [0, ry, 0], c: frame, m: 'matte' });
    out.push({ label: '拱形门框', g: { t: 'tor', R: w / 2 + f * 0.55, r: f * 0.8, arc: Math.PI, seg: 24, rs: 10 }, p: place(0, yTop, 0.02), r: xf ? [0, 90, 0] : [0, 0, 0], c: frame, m: 'matte' });
    out.push({ label: '门板', g: { t: 'rbox', w, h: yTop + 0.02, d: 0.13, r: 0.06 }, p: place(0, yTop / 2, 0.05), r: [0, ry, 0], c: color, m: 'plastic' });
    out.push({ label: '门板', g: { t: 'cyl', rt: w / 2, rb: w / 2, h: 0.13, seg: 28 }, p: place(0, yTop, 0.05), r: discRot, c: color, m: 'plastic' });
    out.push({ label: '门把手', g: { t: 'sph', r: 0.075 }, p: place(w * 0.28, h * 0.44, 0.16), c: knob, m: 'gloss' });
    return out;
  }
  if (variant === 'double') {
    out.push({ label: '门框', g: { t: 'rbox', w: w + f * 2.2, h: h + f, d: 0.14, r: 0.05 }, p: place(0, h / 2 + 0.02, -0.03), r: [0, ry, 0], c: frame, m: 'matte' });
    for (const s of [-1, 1]) {
      out.push({ label: '门板', g: { t: 'rbox', w: w / 2 - 0.035, h: h - 0.04, d: 0.13, r: 0.04 }, p: place(s * w / 4, h / 2 + 0.01, 0.05), r: [0, ry, 0], c: color, m: 'plastic' });
      out.push({ label: '门把手', g: { t: 'sph', r: 0.07 }, p: place(s * 0.09, h * 0.46, 0.14), c: knob, m: 'gloss' });
    }
    out.push({ label: '门楣', g: { t: 'rbox', w: w + f * 3.2, h: f * 1.4, d: 0.24, r: 0.04 }, p: place(0, h + f * 0.75, 0.04), r: [0, ry, 0], c: m.roof || '#D9613F', m: 'plastic' });
    return out;
  }
  // rect
  out.push({ label: '门框', g: { t: 'rbox', w: w + f * 2, h: h + f, d: 0.14, r: 0.06 }, p: place(0, h / 2 + 0.02, -0.03), r: [0, ry, 0], c: frame, m: 'matte' });
  out.push({ label: '门板', g: { t: 'rbox', w, h: h - 0.02, d: 0.13, r: 0.07 }, p: place(0, h / 2 + 0.01, 0.05), r: [0, ry, 0], c: color, m: 'plastic' });
  out.push({ label: '门把手', g: { t: 'sph', r: 0.075 }, p: place(w * 0.3, h * 0.46, 0.15), c: knob, m: 'gloss' });
  out.push({ label: '门板线', g: { t: 'rbox', w: w * 0.62, h: 0.05, d: 0.05, r: 0.02 }, p: place(0, h * 0.66, 0.11), r: [0, ry, 0], c: frame, m: 'matte', lc: 1 });
  return out;
}

// ---------------- 耳朵 ----------------
function earsParts(variant, m) {
  const [x, y, z] = m.p, r = m.r, sp = m.spread ?? r * 0.7;
  const color = m.color || '#F2A03D';
  const inner = m.inner || '#F7A8B8';
  const out = [];
  for (const s of [-1, 1]) {
    if (variant === 'round') {
      out.push({ label: '耳朵', g: { t: 'sph', r: r * 0.38, ws: 1, hs: 1.02, ds: 0.5 }, p: [x + s * sp * 1.04, y + r * 0.74, z - 0.02], c: color, m: 'plastic' });
      out.push({ label: '耳蜗', g: { t: 'sph', r: r * 0.22, ws: 1, hs: 1, ds: 0.4 }, p: [x + s * sp * 1.04, y + r * 0.74, z + r * 0.14], c: inner, m: 'plastic', lc: 1 });
    } else if (variant === 'long') {
      out.push({ label: '长耳朵', g: { t: 'cap', r: r * 0.24, len: r * 2.5 }, p: [x + s * sp * 0.6, y + r * 1.16, z], r: [0, 0, -s * 8], c: color, m: 'plastic' });
      out.push({ label: '耳蜗', g: { t: 'cap', r: r * 0.125, len: r * 1.8 }, p: [x + s * sp * 0.6 - s * r * 0.02, y + r * 1.15, z + r * 0.17], r: [0, 0, -s * 8], c: inner, m: 'plastic', lc: 1 });
    } else if (variant === 'floppy') {
      out.push({ label: '垂耳', g: { t: 'cap', r: r * 0.3, len: r * 1.6 }, p: [x + s * sp * 1.2, y + r * 0.3, z - 0.02], r: [0, 0, -s * 68], c: color, m: 'plastic' });
      out.push({ label: '耳蜗', g: { t: 'cap', r: r * 0.16, len: r * 0.95 }, p: [x + s * (sp * 1.2 + r * 0.24), y + r * 0.28, z + r * 0.18], r: [0, 0, -s * 68], c: inner, m: 'plastic', lc: 1 });
    } else if (variant === 'big') {
      out.push({ label: '大耳朵', g: { t: 'sph', r: r * 0.68, ws: 1, hs: 1.08, ds: 0.22 }, p: [x + s * (sp + r * 0.62), y + r * 0.14, z - 0.06], r: [0, -s * 16, 0], c: color, m: 'plastic' });
      out.push({ label: '耳蜗', g: { t: 'sph', r: r * 0.47, ws: 1, hs: 1.08, ds: 0.18 }, p: [x + s * (sp + r * 0.6), y + r * 0.14, z + 0.07], r: [0, -s * 16, 0], c: inner, m: 'plastic', lc: 1 });
    } else {
      out.push({ label: '尖耳朵', g: { t: 'cone', r: r * 0.37, h: r * 0.8, seg: 16 }, p: [x + s * sp, y + r * 0.88, z], r: [0, 0, -s * 16], c: color, m: 'plastic' });
      out.push({ label: '耳蜗', g: { t: 'cone', r: r * 0.2, h: r * 0.46, seg: 14 }, p: [x + s * sp * 0.95, y + r * 0.83, z + r * 0.17], r: [0, 0, -s * 16], c: inner, m: 'plastic', lc: 1 });
    }
  }
  return out;
}

// ---------------- 尾巴 ----------------
function tailParts(variant, m) {
  const [x, y, z] = m.p, len = m.len, r = m.r;
  const color = m.color || '#F2A03D';
  const tip = m.tip || '#FFF3DE';
  const out = [];
  if (variant === 'curl') {
    out.push({ label: '卷尾巴', g: { t: 'tor', R: len * 0.3, r: r * 1.05, arc: 4.3, seg: 26, rs: 10 }, p: [x, y + len * 0.18, z - len * 0.34], r: [0, 90, -30], c: color, m: 'plastic' });
    out.push({ label: '尾尖', g: { t: 'sph', r: r * 1.5 }, p: [x, y + len * 0.44, z - len * 0.32], c: tip, m: 'plastic' });
    return out;
  }
  if (variant === 'fluffy') {
    out.push({ label: '尾巴', g: { t: 'sph', r: len * 0.3, ws: 0.95, hs: 0.95, ds: 0.95 }, p: [x, y + len * 0.08, z - len * 0.14], c: color, m: 'plastic' });
    out.push({ label: '蓬松尾', g: { t: 'sph', r: len * 0.44, ws: 0.95, hs: 0.95, ds: 1.05 }, p: [x, y + len * 0.26, z - len * 0.4], c: color, m: 'plastic' });
    out.push({ label: '尾尖', g: { t: 'sph', r: len * 0.27, ws: 1, hs: 0.95, ds: 1 }, p: [x, y + len * 0.5, z - len * 0.52], c: tip, m: 'plastic' });
    return out;
  }
  if (variant === 'short') {
    out.push({ label: '短尾巴', g: { t: 'sph', r: len * 0.34, ws: 1, hs: 0.9, ds: 1.1 }, p: [x, y + len * 0.08, z - len * 0.22], c: color, m: 'plastic' });
    out.push({ label: '尾尖', g: { t: 'sph', r: len * 0.24, ws: 1, hs: 0.9, ds: 1 }, p: [x, y + len * 0.13, z - len * 0.4], c: tip, m: 'plastic' });
    return out;
  }
  if (variant === 'fluke') {
    const base = m.base || color;
    const lobe = tip;
    out.push({ label: '尾柄', g: { t: 'sph', r: len * 0.2, ws: 1, hs: 0.9, ds: 1.2 }, p: [x, y, z - len * 0.1], c: base, m: 'plastic' });
    if (m.dir === 'h') {
      for (const s of [-1, 1]) {
        out.push({ label: '尾鳍', g: { t: 'sph', r: len * 0.5, ws: 0.85, hs: 0.18, ds: 0.62 }, p: [x + s * len * 0.32, y, z - len * 0.36], r: [0, -s * 24, 0], c: lobe, m: 'plastic' });
      }
    } else {
      for (const s of [-1, 1]) {
        out.push({ label: '尾鳍', g: { t: 'sph', r: len * 0.48, ws: 0.26, hs: 0.82, ds: 0.66 }, p: [x, y + s * len * 0.27, z - len * 0.38], r: [-s * 26, 0, 0], c: lobe, m: 'plastic' });
      }
    }
    return out;
  }
  // long
  const dx = m.dx || 0;
  out.push({ label: '长尾巴', g: { t: 'cap', r, len: len * 0.64 }, p: [x + dx, y + len * 0.16, z - len * 0.23], r: [-56, 0, 0], c: color, m: 'plastic' });
  out.push({ label: '长尾巴', g: { t: 'cap', r: r * 0.92, len: len * 0.5 }, p: [x + dx, y + len * 0.33, z - len * 0.72], r: [-28, 0, 0], c: color, m: 'plastic' });
  out.push({ label: '尾尖', g: { t: 'sph', r: r * 1.4 }, p: [x + dx, y + len * 0.62, z - len * 0.9], c: tip, m: 'plastic' });
  return out;
}

// ---------------- 眼睛（meta.p 为脸部两眼连线中点） ----------------
function eyesParts(variant, m) {
  const [x, y, z] = m.p, r = m.r, gap = m.gap;
  const dark = m.color || '#23242E';
  const white = m.white || '#FFFFFF';
  const out = [];
  if (variant === 'happy') {
    for (const s of [-1, 1]) {
      out.push({ label: '眯眯眼', g: { t: 'sph', r: r * 1.08, ws: 1.08, hs: 0.34, ds: 0.5 }, p: [x + s * gap, y + r * 0.08, z + r * 0.34], r: [0, 0, s * 12], c: dark, m: 'matte', lc: 1 });
    }
    return out;
  }
  const big = variant === 'sparkle';
  for (const s of [-1, 1]) {
    const cx = x + s * gap;
    out.push({ label: '眼白', g: { t: 'sph', r: r * (big ? 1.3 : 1.16), ws: 1, hs: 1.06, ds: 0.58 }, p: [cx, y, z], c: white, m: 'gloss', lc: 1 });
    out.push({ label: '眼珠', g: { t: 'sph', r: r * (big ? 0.7 : 0.6), ws: 1, hs: 1.06, ds: 0.5 }, p: [cx - s * r * 0.03, y - r * 0.02, z + r * 0.5], c: dark, m: 'gloss', lc: 1 });
    out.push({ label: '高光', g: { t: 'sph', r: r * (big ? 0.31 : 0.22) }, p: [cx + r * 0.2, y + r * 0.3, z + r * 0.82], c: white, m: 'gloss', lc: 1 });
    if (big) out.push({ label: '高光', g: { t: 'sph', r: r * 0.14 }, p: [cx - r * 0.2, y - r * 0.2, z + r * 0.86], c: white, m: 'gloss', lc: 1 });
  }
  return out;
}

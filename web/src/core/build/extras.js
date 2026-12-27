// 补充组件（AI 没识别到 / 想额外加的部件）：解析 + 参数化造型 + 挂到已有作品上
// 用法：确认页把学生补充的描述 parseExtrasInput → chips；生成时随 spec 一起 applyExtras
import { box, sph, cyl, cap, tor, cone, newCtx } from './helpers.js';
import { COLORS } from '../lexicon.js';
import { specBounds } from '../specOps.js';

// 目录顺序即“快速添加”的顺序；keys 用于从学生输入里识别
export const EXTRA_CATALOG = [
  { id: 'wings', name: '小翅膀', keys: ['天使翅膀', '蝴蝶翅膀', '小翅膀', '翅膀'], tint: '#FFF7EA' },
  { id: 'bow', name: '蝴蝶结', keys: ['蝴蝶结', '领结'], tint: '#F48FB4' },
  { id: 'scarf', name: '小围巾', keys: ['小围巾', '围巾', '围脖'], tint: '#E8501F' },
  { id: 'backpack', name: '小背包', keys: ['小背包', '双肩包', '背包', '小书包'], tint: '#2C5BD6' },
  { id: 'crown', name: '小皇冠', keys: ['小皇冠', '皇冠', '王冠', '头冠'], tint: '#F6C231' },
  { id: 'glasses', name: '眼镜', keys: ['护目镜', '眼镜', '墨镜'], tint: '#22252E' },
  { id: 'flower', name: '头顶小花', keys: ['头顶小花', '小花', '花朵', '发卡'], tint: '#F48FB4' },
  { id: 'stars', name: '小星星', keys: ['小星星', '星星'], tint: '#F6C231' },
  { id: 'hat', name: '小帽子', keys: ['小帽子', '礼帽', '帽子', '生日帽'], tint: '#E8501F' },
  { id: 'tail', name: '小尾巴', keys: ['小尾巴', '尾巴'], tint: '#E8501F' },
  { id: 'flag', name: '小旗子', keys: ['小旗子', '红旗', '小旗', '旗子', '旗帜'], tint: '#E8501F' },
  { id: 'toyplane', name: '玩具飞机', keys: ['玩具飞机', '小飞机', '飞机'], tint: '#FFF7EA' },
  { id: 'racket', name: '羽毛球拍', keys: ['羽毛球拍', '球拍'], tint: '#2C5BD6' },
];

const BY_ID = new Map(EXTRA_CATALOG.map((d) => [d.id, d]));
const HEX = /^#[0-9a-fA-F]{6}$/;
const SEP = /[，,。；;、\n]+|(?:以及|还要|外加|另外|加上|和|与|再)/;

function pickTint(segment, fallback) {
  let best = null;
  COLORS.forEach((c) => {
    if (!c.keys) return;
    for (const k of c.keys) {
      const i = segment.indexOf(k);
      if (i < 0) continue;
      if (c.avoid && c.avoid.test(segment) && !/色/.test(segment)) continue;
      if (!best || i < best.i) best = { i, hex: c.hex };
    }
  });
  return best ? best.hex : fallback;
}

/**
 * 解析学生在“补充框”里写的一句话
 * 返回 { items:[{id,name,color}], unknown:string }
 * - 支持一次说多个（用逗号 / 顿号 / 和 / 再 分隔）
 * - 每个部件可单独带颜色：例如“粉色小翅膀，再戴一副墨镜”
 * - 一个都没认出来时 unknown 带回原话，前端据此给提示
 */
export function parseExtrasInput(input) {
  const text = String(input || '').trim();
  if (!text) return { items: [], unknown: '' };
  const norm = text.replace(/\s+/g, '');
  const segments = norm.split(SEP).map((x) => x.trim()).filter(Boolean);
  const items = [];
  let firstUnknown = '';
  for (const seg of segments) {
    const hits = [];
    for (const def of EXTRA_CATALOG) {
      let bestI = -1; let bestLen = 0;
      for (const k of def.keys) {
        const i = seg.indexOf(k);
        if (i >= 0 && (bestI < 0 || i < bestI || (i === bestI && k.length > bestLen))) { bestI = i; bestLen = k.length; }
      }
      if (bestI >= 0) hits.push({ def, i: bestI, len: bestLen });
    }
    if (!hits.length) {
      // 去掉“加一对/一副/一个/戴/拿/的”等填充词后如果还有实义字，就记为没认出
      const leftover = seg.replace(/(加|添|添上|加上|再来|再|戴|拿|带|给|它|一对|一个|一副|一条|一顶|一双|只|个|副|条|顶|双|的|吧|呀|哦|小)/g, '');
      if (leftover && !firstUnknown) firstUnknown = seg;
      continue;
    }
    hits.sort((a, b) => a.i - b.i || b.len - a.len);
    for (const h of hits) {
      if (items.some((x) => x.id === h.def.id)) continue;
      items.push({ id: h.def.id, name: h.def.name, color: pickTint(seg, h.def.tint) });
    }
  }
  return { items: items.slice(0, 8), unknown: items.length ? '' : firstUnknown || norm.slice(0, 24) };
}

/** 服务端/队列用的白名单清洗：只接受目录里的 id 和合法色值 */
export function normalizeExtras(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const raw of list) {
    const id = typeof raw === 'string' ? raw : raw?.id;
    const def = BY_ID.get(id);
    if (!def || out.some((x) => x.id === id)) continue;
    const color = typeof raw?.color === 'string' && HEX.test(raw.color) ? raw.color.toLowerCase() : (def.tint || '#E8501F');
    out.push({ id: def.id, name: def.name, color });
    if (out.length >= 8) break;
  }
  return out;
}

export function extrasKey(extras) {
  return normalizeExtras(extras).map((x) => `${x.id}:${x.color}`).sort().join('|');
}

/** 把补充组件挂到已有 spec 上（原地追加部件，最后重排 id 由 generator 负责） */
export function applyExtras(spec, extrasInput) {
  const items = normalizeExtras(extrasInput);
  if (!spec || !Array.isArray(spec.parts) || !items.length) return spec;
  let b;
  try { b = specBounds(spec); } catch { return spec; }
  const [cx, cy, cz] = b.center;
  const [sx, sy, sz] = b.size;
  const top = b.max[1], front = b.max[2], back = b.min[2];
  const k = Math.max(0.5, Math.min(1.35, sy / 3));
  const R = (n) => Math.round(n * 100) / 100;
  const ctx = newCtx();
  const ACC = { role: 'accessory' };

  for (const it of items) {
    const col = it.color || '#E8501F';
    if (it.id === 'wings') {
      const wy = cy + sy * 0.14, wz = back + Math.max(0.02, sz * 0.04);
      // 动物（四足 / 鸟 / 鱼…）的躯干是球体：用躯干而不是整件作品的包围盒来定位，
      // 否则长尾巴会把包围盒的“背面”拉到尾巴尖，翅膀就长到尾巴上去了
      const body = spec.parts.find((p) => p.group === 'body' && p.g && p.g.t === 'sph');
      if (body) {
        const [bx, by, bz] = body.p;
        const brx = body.g.r * (body.g.ws || 1), bry = body.g.r * (body.g.hs || 1), brz = body.g.r * (body.g.ds || 1);
        for (const s of [-1, 1]) {
          // 主羽：从肩背两侧向上、向外展开（-s 的 Z 旋转让羽尖朝外上方翘起）
          box(ctx, 'extra_wings', '小翅膀', { w: R(brx * 0.5), h: R(bry * 1.05), d: R(Math.max(0.12, brz * 0.16)), r: 0.1 },
            [R(bx + s * brx * 0.78), R(by + bry * 0.8), R(bz - brz * 0.3)], col, 'gloss', { ...ACC, rot: [0, s * 18, -s * 42] });
          // 副羽：更靠外、更短，两片叠出羽翼层次
          box(ctx, 'extra_wings', '小翅膀', { w: R(brx * 0.38), h: R(bry * 0.72), d: R(Math.max(0.1, brz * 0.13)), r: 0.09 },
            [R(bx + s * brx * 0.98), R(by + bry * 0.46), R(bz - brz * 0.2)], col, 'gloss', { ...ACC, rot: [0, s * 22, -s * 64] });
        }
        sph(ctx, 'extra_wings', '翅膀结', { r: R(0.08 * k + 0.03) }, [R(bx), R(by + bry * 0.94), R(bz - brz * 0.16)], '#F6C231', 'gloss', { ...ACC, lc: 1 });
      } else {
        for (const s of [-1, 1]) {
          box(ctx, 'extra_wings', '小翅膀', { w: R(Math.max(0.32, sx * 0.3)), h: R(Math.max(0.34, sy * 0.26)), d: R(Math.max(0.08, sz * 0.05)), r: 0.08 }, [R(cx + s * sx * 0.28), R(wy), R(wz)], col, 'gloss', { ...ACC, rot: [0, 0, s * 18] });
          box(ctx, 'extra_wings', '小翅膀', { w: R(Math.max(0.22, sx * 0.22)), h: R(Math.max(0.24, sy * 0.18)), d: R(Math.max(0.06, sz * 0.045)), r: 0.07 }, [R(cx + s * sx * 0.36), R(wy - sy * 0.16), R(wz - 0.02)], col, 'gloss', { ...ACC, rot: [0, 0, s * 30] });
        }
        sph(ctx, 'extra_wings', '翅膀结', { r: R(0.08 * k + 0.03) }, [R(cx), R(wy), R(wz)], '#F6C231', 'gloss', { ...ACC, lc: 1 });
      }
    } else if (it.id === 'bow') {
      const by = top + 0.16 * k, bz = front - sz * 0.12;
      for (const s of [-1, 1]) sph(ctx, 'extra_bow', '蝴蝶结', { r: 0.19 * k + 0.04, ws: 1.5, hs: 0.92, ds: 0.48 }, [R(cx + s * (0.2 * k + 0.04)), R(by), R(bz)], col, 'gloss', { ...ACC, rot: [0, 0, s * 22] });
      sph(ctx, 'extra_bow', '蝴蝶结结心', { r: 0.11 * k + 0.03, ws: 0.9, hs: 0.9, ds: 0.7 }, [R(cx), R(by), R(bz + 0.03)], '#F6C231', 'gloss', { ...ACC, lc: 1 });
    } else if (it.id === 'scarf') {
      const ny = top - sy * 0.28;
      const Rr = Math.max(0.26, Math.max(sx, sz) * 0.28);
      tor(ctx, 'extra_scarf', '小围巾', { R: R(Rr), r: R(0.09 * k + 0.03), seg: 28, rs: 10 }, [R(cx), R(ny), R(cz)], col, 'matte', { ...ACC, rot: [90, 0, 0] });
      box(ctx, 'extra_scarf', '围巾尾巴', { w: R(0.2 * k + 0.06), h: R(0.52 * k + 0.12), d: R(0.09 * k + 0.03), r: 0.04 }, [R(cx + sx * 0.2), R(ny - 0.34 * k - 0.08), R(front - sz * 0.08)], col, 'matte', { ...ACC, rot: [0, 0, -8] });
    } else if (it.id === 'backpack') {
      box(ctx, 'extra_backpack', '小背包', { w: R(Math.max(0.4, sx * 0.32)), h: R(Math.max(0.44, sy * 0.34)), d: R(Math.max(0.24, sz * 0.2)), r: 0.1 }, [R(cx), R(cy + sy * 0.05), R(back - Math.max(0.14, sz * 0.08))], col, 'matte', { ...ACC });
      box(ctx, 'extra_backpack', '背包口袋', { w: R(Math.max(0.24, sx * 0.2)), h: R(Math.max(0.16, sy * 0.13)), d: R(0.09), r: 0.05 }, [R(cx), R(cy + sy * 0.01), R(back - Math.max(0.24, sz * 0.15))], '#FFF7EA', 'matte', { ...ACC, lc: 1 });
    } else if (it.id === 'crown') {
      const crY = top + 0.06 + 0.05 * k;
      const crR = Math.max(0.2, sx * 0.13);
      tor(ctx, 'extra_crown', '小皇冠', { R: R(crR), r: R(0.05 * k + 0.02), seg: 26, rs: 8 }, [R(cx), R(crY), R(cz)], col, 'gloss', { ...ACC, rot: [90, 0, 0] });
      for (let i = 0; i < 5; i++) {
        const a = i * 72 * Math.PI / 180;
        cone(ctx, 'extra_crown', '皇冠尖', { r: R(0.08 * k + 0.025), h: R(0.28 * k + 0.07), seg: 12 }, [R(cx + Math.cos(a) * crR), R(crY + 0.14 * k + 0.05), R(cz + Math.sin(a) * crR)], col, 'gloss', { ...ACC });
      }
      sph(ctx, 'extra_crown', '皇冠宝石', { r: R(0.07 * k + 0.02) }, [R(cx), R(crY + 0.04), R(cz + crR)], '#E8501F', 'gloss', { ...ACC, lc: 1 });
    } else if (it.id === 'glasses') {
      const gy = cy + sy * 0.13;
      const gz = front + Math.max(0.04, sz * 0.03);
      const gr = Math.max(0.12, Math.min(0.3, sy * 0.055));
      for (const s of [-1, 1]) tor(ctx, 'extra_glasses', '眼镜', { R: R(gr), r: R(0.03 * k + 0.014), seg: 22, rs: 8 }, [R(cx + s * gr * 1.15), R(gy), R(gz)], col, 'gloss', ACC);
      box(ctx, 'extra_glasses', '眼镜桥', { w: R(gr * 0.45), h: R(0.045 * k + 0.02), d: R(0.05), r: 0.012 }, [R(cx), R(gy), R(gz)], col, 'gloss', ACC);
    } else if (it.id === 'flower') {
      const fx = cx - sx * 0.2, fy = top + 0.12 * k + 0.04, fz = cz + sz * 0.08;
      cap(ctx, 'extra_flower', '花茎', { r: R(0.035 * k + 0.015), len: R(0.4 * k + 0.14) }, [R(fx), R(top + 0.02), R(fz)], '#4E9A5B', 'matte', ACC);
      for (let i = 0; i < 5; i++) {
        const a = i * 72 * Math.PI / 180;
        sph(ctx, 'extra_flower', '头顶小花', { r: R(0.13 * k + 0.04), ws: 1, hs: 0.55, ds: 1 }, [R(fx + Math.cos(a) * 0.14 * k), R(fy), R(fz + Math.sin(a) * 0.14 * k)], col, 'gloss', ACC);
      }
      sph(ctx, 'extra_flower', '花心', { r: R(0.085 * k + 0.03) }, [R(fx), R(fy + 0.03), R(fz)], '#F6C231', 'gloss', { ...ACC, lc: 1 });
    } else if (it.id === 'stars') {
      const pts = [[-0.34, 0.38, 0.12], [0.35, 0.3, 0.18], [-0.16, 0.5, -0.08], [0.2, 0.52, 0.04], [0.04, 0.26, 0.3]];
      pts.forEach(([dx, dy, dz]) => sph(ctx, 'extra_stars', '小星星', { r: R(0.085 * k + 0.035) }, [R(cx + dx * sx), R(cy + dy * sy), R(cz + dz * sz)], col, 'glow', { ...ACC, lc: 1 }));
    } else if (it.id === 'hat') {
      const hy = top + 0.01;
      cyl(ctx, 'extra_hat', '小帽子', { rt: R(0.42 * k + 0.14), rb: R(0.44 * k + 0.14), h: R(0.07 * k + 0.03), seg: 30 }, [R(cx), R(hy + 0.03), R(cz)], col, 'gloss', ACC);
      cyl(ctx, 'extra_hat', '帽筒', { rt: R(0.27 * k + 0.08), rb: R(0.31 * k + 0.08), h: R(0.42 * k + 0.12), seg: 30 }, [R(cx), R(hy + 0.28 * k + 0.08), R(cz)], col, 'gloss', ACC);
      tor(ctx, 'extra_hat', '帽带', { R: R(0.3 * k + 0.08), r: R(0.03 * k + 0.012), seg: 26, rs: 8 }, [R(cx), R(hy + 0.1 * k + 0.04), R(cz)], '#FFF7EA', 'gloss', { ...ACC, rot: [90, 0, 0], lc: 1 });
    } else if (it.id === 'tail') {
      for (let i = 0; i < 3; i++) {
        sph(ctx, 'extra_tail', '小尾巴', { r: R(Math.max(0.1, 0.16 * k - i * 0.02)) }, [R(cx + sx * (0.2 + i * 0.12)), R(cy + sy * (0.02 + i * 0.07)), R(back - Math.max(0.05, sz * 0.06) - i * 0.02)], col, 'matte', ACC);
      }
    } else if (it.id === 'flag') {
      const px = cx + sx * 0.42, baseY = cy - sy * 0.05, ph = Math.max(0.85, sy * 0.55);
      cyl(ctx, 'extra_flag', '小旗子', { rt: R(0.035 + 0.02 * k), rb: R(0.04 + 0.02 * k), h: R(ph), seg: 12 }, [R(px), R(baseY + ph / 2), R(cz + sz * 0.08)], '#D9D2C3', 'matte', ACC);
      box(ctx, 'extra_flag', '旗面', { w: R(0.5 * k + 0.22), h: R(0.31 * k + 0.14), d: R(0.045), r: 0.02 }, [R(px + 0.27 * k + 0.1), R(baseY + ph * 0.8), R(cz + sz * 0.08)], col, 'matte', { ...ACC, rot: [0, 0, -6] });
    } else if (it.id === 'toyplane') {
      const px = cx - sx * 0.48, py = cy + sy * 0.16, pz = cz + Math.max(0.08, sz * 0.16);
      cap(ctx, 'extra_toyplane', '玩具飞机', { r: R(0.11 * k + 0.045), len: R(0.78 * k + 0.24) }, [R(px), R(py), R(pz)], col === '#FFF7EA' ? '#E8501F' : col, 'gloss', { ...ACC, rot: [0, 0, 90] });
      box(ctx, 'extra_toyplane', '玩具飞机机翼', { w: R(0.2 * k + 0.06), h: R(0.05 * k + 0.02), d: R(0.9 * k + 0.28), r: 0.04 }, [R(px), R(py + 0.02), R(pz)], '#FFF7EA', 'gloss', { ...ACC, lc: 1 });
      box(ctx, 'extra_toyplane', '玩具飞机尾翼', { w: R(0.15 * k + 0.05), h: R(0.25 * k + 0.08), d: R(0.04), r: 0.02 }, [R(px - 0.38 * k - 0.12), R(py + 0.09 * k + 0.03), R(pz)], col === '#FFF7EA' ? '#E8501F' : col, 'gloss', ACC);
      sph(ctx, 'extra_toyplane', '玩具飞机机头', { r: R(0.1 * k + 0.045) }, [R(px + 0.42 * k + 0.14), R(py), R(pz)], '#F6C231', 'gloss', { ...ACC, lc: 1 });
    } else if (it.id === 'racket') {
      const rx = cx + sx * 0.5, ry = cy + sy * 0.22, rz = cz + Math.max(0.08, sz * 0.16);
      tor(ctx, 'extra_racket', '羽毛球拍', { R: R(0.24 * k + 0.09), r: R(0.04 * k + 0.014), seg: 28, rs: 8 }, [R(rx), R(ry), R(rz)], col, 'gloss', ACC);
      cap(ctx, 'extra_racket', '球拍柄', { r: R(0.04 * k + 0.02), len: R(0.5 * k + 0.16) }, [R(rx + 0.03), R(ry - 0.4 * k - 0.13), R(rz)], '#E9D9C2', 'matte', { ...ACC, rot: [0, 0, 8] });
      for (const off of [-0.09, 0.09]) {
        box(ctx, 'extra_racket', '球拍线', { w: R(0.018), h: R(0.45 * k + 0.16), d: R(0.018) }, [R(rx + off * k), R(ry), R(rz)], '#FFF7EA', 'matte', { ...ACC, lc: 1 });
        box(ctx, 'extra_racket', '球拍线', { w: R(0.45 * k + 0.16), h: R(0.018), d: R(0.018) }, [R(rx), R(ry + off * k), R(rz)], '#FFF7EA', 'matte', { ...ACC, lc: 1 });
      }
    }
  }

  for (const p of ctx.parts) spec.parts.push(p);
  spec.extras = items;
  return spec;
}

/**
 * 修复旧版遗留的小翅膀位置：旧算法用整件作品的包围盒找“背面”，动物的长尾巴会把背面拉到尾巴尖，
 * 导致小翅膀长在尾巴上。这里只处理“动物 + 翅膀整体落在躯干后方很远”的作品；已正常或学生手动挪过的不动。
 * 返回原对象（无需修复）或修复后的新对象。
 */
export function repairLegacyWingAnchor(spec) {
  if (!spec || !Array.isArray(spec.parts)) return spec;
  const wings = spec.parts.filter((p) => p.group === 'extra_wings');
  if (!wings.length) return spec;
  const body = spec.parts.find((p) => p.group === 'body' && p.g && p.g.t === 'sph');
  if (!body) return spec;
  const [, , bz] = body.p;
  const brz = body.g.r * (body.g.ds || 1);
  if (!wings.every((p) => p.p[2] < bz - brz * 1.25)) return spec;
  const color = (spec.extras || []).find((x) => x.id === 'wings')?.color || wings[0].c || '#FFF7EA';
  const tmp = { ...spec, parts: spec.parts.filter((p) => p.group !== 'extra_wings') };
  applyExtras(tmp, [{ id: 'wings', color }]);
  return { ...spec, parts: tmp.parts.map((p, i) => ({ ...p, id: 'p' + (i + 1) })) };
}

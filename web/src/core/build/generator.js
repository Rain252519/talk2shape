// 生成器入口：根据解析出的“设计意图”拼出可编辑的 3D 部件清单（spec）
import { newCtx } from './helpers.js';
import { parseIntent } from '../nlu.js';
import { buildVehicle } from './vehicle.js';
import { buildAircraft } from './aircraft.js';
import { buildWater } from './water.js';
import { buildAnimal } from './animal.js';
import { buildBuilding } from './building.js';
import { buildStationery } from './stationery.js';
import { buildFood } from './food.js';
import { buildFurniture } from './furniture.js';
import { buildNature } from './nature.js';
import { buildSpace } from './space.js';
import { buildMiscGeneric, buildAbstract } from './misc.js';
import { buildRobotSafe, buildAstronautSafe } from './character.js';
import { COLORS } from '../lexicon.js';
import { applyExtras } from './extras.js';

function makeTitle(intent) {
  if (intent.arch === 'abstract' || !intent.matched) return '我的创意积木';
  const c = intent.colorNames?.[0] || '';
  let subj = intent.subject || '作品';
  if (c && !subj.includes(c)) subj = c + subj;
  return '我的' + subj;
}

function applySizeMods(parts) { return parts; }

export function generateSpecFromIntent(intent, extras = []) {
  const ctx = newCtx();
  const arch = intent.arch || 'abstract';
  switch (arch) {
    case 'vehicle': buildVehicle(ctx, intent); break;
    case 'aircraft': buildAircraft(ctx, intent); break;
    case 'water': buildWater(ctx, intent); break;
    case 'animal': buildAnimal(ctx, intent); break;
    case 'robot': buildRobotSafe(ctx, intent); break;
    case 'astronaut': buildAstronautSafe(ctx, intent); break;
    case 'building': buildBuilding(ctx, intent); break;
    case 'stationery': buildStationery(ctx, intent); break;
    case 'food': buildFood(ctx, intent); break;
    case 'furniture': buildFurniture(ctx, intent); break;
    case 'nature': buildNature(ctx, intent); break;
    case 'space': buildSpace(ctx, intent); break;
    case 'misc': buildMiscGeneric(ctx, intent); break;
    default: buildAbstract(ctx, intent); break;
  }
  let parts = ctx.parts;
  if (!parts.length) { const c2 = newCtx(); buildAbstract(c2, intent); parts = c2.parts; }
  parts = applySizeMods(parts, intent);
  const spec = {
    v: 1,
    archetype: arch,
    variant: intent.variant || 'blocks',
    subject: intent.subject || '创意积木',
    title: makeTitle(intent),
    prompt: intent.raw || '',
    seed: intent.seed || 0,
    features: intent.features || [],
    parts,
  };
  // 确认页补充的组件（AI 没识别到、学生手动补的）挂到作品上
  if (Array.isArray(extras) && extras.length) applyExtras(spec, extras);
  spec.parts = spec.parts.map((p, i) => ({ ...p, id: 'p' + (i + 1) }));
  spec.palette = computePalette(spec);
  return spec;
}

function computePalette(spec) {
  const counts = {};
  for (const p of spec.parts) {
    if (p.lc) continue;
    counts[p.c] = (counts[p.c] || 0) + 1;
  }
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return {
    primary: sorted[0]?.[0] || '#E4572E',
    secondary: sorted[1]?.[0] || '#FFF4E2',
    accent: sorted[2]?.[0] || '#F6C231',
    colors: sorted.slice(0, 5).map((s) => s[0]),
  };
}

export function generateSpec(promptOrIntent, seedOverride, extras = []) {
  const intent = typeof promptOrIntent === 'string' ? parseIntent(promptOrIntent) : { ...promptOrIntent };
  if (seedOverride !== undefined) intent.seed = seedOverride;
  return generateSpecFromIntent(intent, extras);
}

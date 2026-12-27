// 把 spec 构建成 three.js 模型（按部件组组织，支持选中高亮、拆解、整体变换）
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { partsBounds, specBounds } from '../core/specOps.js';

const D2R = Math.PI / 180;

function prismGeometry(w, h, d) {
  const x = w / 2, z = d / 2, y0 = -h / 2, y1 = h / 2;
  const A = [-x, y0, -z], B = [-x, y0, z], C = [-x, y1, 0];
  const D = [x, y0, -z], E = [x, y0, z], F = [x, y1, 0];
  const tris = [
    // 左侧三角
    A, B, C,
    // 右侧三角
    D, F, E,
    // 前坡
    B, E, F, B, F, C,
    // 后坡
    D, A, C, D, C, F,
    // 底
    A, D, E, A, E, B,
  ];
  const pos = new Float32Array(tris.length * 3);
  tris.forEach((p, i) => { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function makeGeometry(g) {
  switch (g.t) {
    case 'box': return new THREE.BoxGeometry(g.w, g.h, g.d);
    case 'rbox': return new RoundedBoxGeometry(g.w, g.h, g.d, 4, Math.max(0.001, Math.min(g.r ?? 0.05, Math.min(g.w, g.h, g.d) * 0.49)));
    case 'cyl': return new THREE.CylinderGeometry(g.rt, g.rb, g.h, g.seg || 28, 1);
    case 'sph': { const geo = new THREE.SphereGeometry(g.r, 30, 22); geo.scale(g.ws ?? 1, g.hs ?? 1, g.ds ?? 1); return geo; }
    case 'hemi': { const geo = new THREE.SphereGeometry(g.r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(g.ws ?? 1, g.hs ?? 1, g.ds ?? 1); return geo; }
    case 'cone': return new THREE.ConeGeometry(g.r, g.h, g.seg || 24, 1);
    case 'cap': return new THREE.CapsuleGeometry(g.r, Math.max(0.01, g.len - 2 * g.r), 8, 18);
    case 'tor': return new THREE.TorusGeometry(g.R, g.r, g.rs || 12, Math.max(8, g.seg || 28), g.arc ?? Math.PI * 2);
    case 'wedge': return prismGeometry(g.w, g.h, g.d);
    default: return new THREE.BoxGeometry(0.3, 0.3, 0.3);
  }
}

export function makeMaterial(mat, color, isSelected = false) {
  const c = new THREE.Color(color || '#cccccc');
  let m;
  switch (mat) {
    case 'matte': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.4 }); break;
    case 'gloss': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.18, metalness: 0.04, envMapIntensity: 0.9 }); break;
    case 'metal': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.26, metalness: 0.9, envMapIntensity: 1.15 }); break;
    case 'rubber': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.25 }); break;
    case 'glass': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 1.2, depthWrite: false }); break;
    case 'glow': m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.0, emissive: c.clone(), emissiveIntensity: 0.95, envMapIntensity: 0.4 }); break;
    case 'plastic':
    default: m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.02, envMapIntensity: 0.75 }); break;
  }
  if (isSelected) {
    m.emissive = new THREE.Color('#FF7A3D');
    m.emissiveIntensity = 0.34;
  }
  return m;
}

// 构建模型；返回 root(含 xf 变换)、部件组映射、包围盒
export function buildModel(spec, { selectedGroups = [] } = {}) {
  const root = new THREE.Group();
  root.name = 'modelRoot';
  const xf = spec.xf || { s: 1, ry: 0, ox: 0, oy: 0, oz: 0 };
  root.scale.setScalar(xf.s || 1);
  root.rotation.y = (xf.ry || 0) * D2R;
  root.position.set(xf.ox || 0, xf.oy || 0, xf.oz || 0);

  const sel = new Set(selectedGroups);
  const byGroup = new Map();
  for (const part of spec.parts) {
    if (!byGroup.has(part.group)) byGroup.set(part.group, []);
    byGroup.get(part.group).push(part);
  }
  const groupMap = new Map();
  const allGeos = [];
  const allMats = [];
  let centerAll = [0, 0, 0];
  try {
    const b = partsBounds(spec.parts);
    centerAll = b.center;
  } catch { /* ignore */ }

  for (const [gid, parts] of byGroup) {
    const gb = partsBounds(parts);
    const center = gb.center;
    const gObj = new THREE.Group();
    gObj.name = 'g:' + gid;
    gObj.position.set(center[0], center[1], center[2]);
    gObj.userData.groupId = gid;
    const isSel = sel.has(gid);
    for (const part of parts) {
      let geo;
      try { geo = makeGeometry(part.g); } catch { continue; }
      const mat = makeMaterial(part.m, part.c, isSel);
      allGeos.push(geo); allMats.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(part.p[0] - center[0], part.p[1] - center[1], part.p[2] - center[2]);
      mesh.rotation.set((part.r?.[0] || 0) * D2R, (part.r?.[1] || 0) * D2R, (part.r?.[2] || 0) * D2R);
      const sc = part.sc || 1;
      mesh.scale.setScalar(sc);
      mesh.castShadow = !['glass', 'glow'].includes(part.m);
      mesh.receiveShadow = ['matte', 'plastic', 'gloss', 'rubber'].includes(part.m || 'plastic');
      mesh.userData = { groupId: gid, partId: part.id };
      gObj.add(mesh);
    }
    root.add(gObj);
    groupMap.set(gid, {
      groupId: gid, obj: gObj, center, size: gb.size, bounds: gb,
      label: parts[0]?.label || gid, role: parts[0]?.role || gid,
      basePos: new THREE.Vector3(center[0], center[1], center[2]),
      explodeDir: new THREE.Vector3(center[0] - centerAll[0], center[1] - centerAll[1], center[2] - centerAll[2]),
    });
  }
  // 为拆解方向做归一化（中心部件给一点向上的偏移）
  for (const g of groupMap.values()) {
    const d = g.explodeDir;
    if (d.length() < 0.08) d.set(0, 0.9, 0.35);
    g.explodeDir.normalize();
  }

  function dispose() {
    allGeos.forEach((g) => g.dispose());
    allMats.forEach((m) => m.dispose());
  }
  return { root, groupMap, bounds: specBounds(spec), dispose, centerAll };
}

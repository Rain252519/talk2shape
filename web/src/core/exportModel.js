// 作品导出：OBJ / STL（二进制）/ GLB / 3MF（最小可用网格）
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { strToU8, zipSync } from 'fflate';
import { buildModel } from '../three/buildModel.js';

function collectMeshes(spec) {
  const { root } = buildModel(spec);
  root.updateMatrixWorld(true);
  const list = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const color = (o.material && o.material.color && o.material.color.getHexString()) || 'cccccc';
    const opacity = o.material && o.material.transparent ? (o.material.opacity ?? 1) : 1;
    list.push({ g, color, opacity, name: o.parent?.userData?.groupId || 'part' });
  });
  return list;
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function exportOBJ(list) {
  const out = ['# 当堂造 3D 作品导出 (OBJ)', '# 单位：场景单位；可导入 Blender / 3D One / 切片软件'];
  let offset = 1;
  for (const { g, name } of list) {
    const pos = g.attributes.position, nor = g.attributes.normal;
    out.push(`o ${name}`);
    for (let i = 0; i < pos.count; i++) out.push(`v ${pos.getX(i).toFixed(5)} ${pos.getY(i).toFixed(5)} ${pos.getZ(i).toFixed(5)}`);
    for (let i = 0; i < nor.count; i++) out.push(`vn ${nor.getX(i).toFixed(4)} ${nor.getY(i).toFixed(4)} ${nor.getZ(i).toFixed(4)}`);
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const a = offset + i, b = offset + i + 1, c = offset + i + 2;
      out.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
    }
    offset += pos.count;
  }
  return new Blob([out.join('\n')], { type: 'text/plain;charset=utf-8' });
}

function exportSTL(list) {
  let triCount = 0;
  for (const { g } of list) triCount += g.attributes.position.count / 3;
  const buf = new ArrayBuffer(84 + triCount * 50);
  const dv = new DataView(buf);
  const header = 'DangTangZao 3D export (binary STL)';
  for (let i = 0; i < Math.min(80, header.length); i++) dv.setUint8(i, header.charCodeAt(i));
  dv.setUint32(80, triCount, true);
  let off = 84;
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), cb = new THREE.Vector3(), ab = new THREE.Vector3();
  for (const { g } of list) {
    const pos = g.attributes.position;
    for (let i = 0; i + 2 < pos.count; i += 3) {
      vA.fromBufferAttribute(pos, i); vB.fromBufferAttribute(pos, i + 1); vC.fromBufferAttribute(pos, i + 2);
      cb.subVectors(vC, vB); ab.subVectors(vA, vB); cb.cross(ab).normalize();
      dv.setFloat32(off, cb.x, true); dv.setFloat32(off + 4, cb.y, true); dv.setFloat32(off + 8, cb.z, true); off += 12;
      for (const v of [vA, vB, vC]) { dv.setFloat32(off, v.x, true); dv.setFloat32(off + 4, v.y, true); dv.setFloat32(off + 8, v.z, true); off += 12; }
      dv.setUint16(off, 0, true); off += 2;
    }
  }
  return new Blob([buf], { type: 'model/stl' });
}

async function exportGLB(list) {
  const scene = new THREE.Scene();
  scene.name = 'DangTangZao_Work';
  for (const { g, color, opacity, name } of list) {
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#' + color), roughness: 0.5, metalness: 0.05, transparent: opacity < 1, opacity });
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = name;
    scene.add(mesh);
  }
  const exporter = new GLTFExporter();
  const res = await exporter.parseAsync(scene, { binary: true, onlyVisible: true });
  return new Blob([res], { type: 'model/gltf-binary' });
}

function export3MF(list) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="zh-CN" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n <metadata name="Application">当堂造 K12 课堂 AI 3D 创作平台</metadata>\n <resources>\n  <object id="1" type="model">\n   <mesh>\n    <vertices>\n`;
  let vi = 0;
  for (const { g } of list) {
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) xml += `<vertex x="${(pos.getX(i) * 10).toFixed(3)}" y="${(pos.getZ(i) * 10).toFixed(3)}" z="${(pos.getY(i) * 10).toFixed(3)}"/>\n`;
  }
  xml += `    </vertices>\n    <triangles>\n`;
  for (const { g } of list) {
    const count = g.attributes.position.count;
    for (let i = 0; i + 2 < count; i += 3) xml += `<triangle v1="${vi + i}" v2="${vi + i + 2}" v3="${vi + i + 1}"/>\n`;
    vi += count;
  }
  xml += `    </triangles>\n   </mesh>\n  </object>\n </resources>\n <build>\n  <item objectid="1"/>\n </build>\n</model>`;
  const ct = `<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  const zipped = zipSync({ '[Content_Types].xml': strToU8(ct), '_rels/.rels': strToU8(rels), '3D/3dmodel.model': strToU8(xml) }, { level: 6 });
  return new Blob([zipped], { type: 'model/3mf' });
}

export async function exportSpec(format, spec, baseName = 'dangtangzao') {
  const list = collectMeshes(spec);
  if (!list.length) throw new Error('作品里还没有可以导出的部件');
  const safe = String(baseName || 'work').replace(/[\\/:*?"<>|]/g, '_').slice(0, 20) || 'work';
  let blob, ext;
  if (format === 'obj') { blob = exportOBJ(list); ext = 'obj'; }
  else if (format === 'stl') { blob = exportSTL(list); ext = 'stl'; }
  else if (format === 'glb') { blob = await exportGLB(list); ext = 'glb'; }
  else if (format === '3mf') { blob = export3MF(list); ext = '3mf'; }
  else throw new Error('不支持的导出格式');
  const filename = `${safe}-${Date.now().toString(36)}.${ext}`;
  saveBlob(blob, filename);
  return { filename, size: blob.size, meshes: list.length };
}

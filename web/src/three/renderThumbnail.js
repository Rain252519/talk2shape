// 离屏缩略图：用一块共享的 WebGL 画布把 spec 渲染成 PNG（用于没有预存截图的种子作品 / 分享卡片）
import * as THREE from 'three';
import { buildModel } from './buildModel.js';
import { createStudioScene, makePlatform, fitCamera } from './stage.js';

let shared = null;

function getShared() {
  if (shared) return shared;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(512, 512, false);
  const studio = createStudioScene(renderer, { bg: null });
  const scene = studio.scene;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  shared = { renderer, scene, camera };
  return shared;
}

export function renderSpecToDataURL(spec, size = 512) {
  if (typeof document === 'undefined') return null;
  try {
    const sh = getShared();
    const { renderer, scene, camera } = sh;
    renderer.setSize(size, size, false);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    const model = buildModel(spec);
    scene.add(model.root);
    const platform = makePlatform(model.bounds);
    scene.add(platform);
    const info = fitCamera(camera, model.bounds, { aspect: 1, pad: 1.03, az: 34, el: 17 });
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    scene.remove(model.root); scene.remove(platform);
    model.dispose();
    platform.userData.dispose?.();
    return url;
  } catch (e) {
    console.warn('[thumbnail] 渲染失败', e);
    return null;
  }
}

export async function renderManyThumbnails(items, size = 512, onEach) {
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const url = renderSpecToDataURL(items[i], size);
    out.push(url);
    if (onEach) onEach(i, url);
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}

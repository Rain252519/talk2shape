// 3D 舞台基础：灯光、环境反射、展示底座、镜头取景
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createStudioScene(renderer, { bg = null } = {}) {
  const scene = new THREE.Scene();
  if (bg) scene.background = new THREE.Color(bg);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = 0.62;

  const hemi = new THREE.HemisphereLight(0xfff9ee, 0x9c8e7c, 1.05);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff0dc, 2.35);
  key.position.set(5.5, 10, 6.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 32;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.62);
  fill.position.set(-6.5, 4.5, 3.5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffe2bd, 0.85);
  rim.position.set(-2.5, 6.5, -7.5);
  scene.add(rim);

  return { scene, envTex, key, fill, rim, hemi };
}

export function makePlatform(bounds) {
  const g = new THREE.Group();
  const size = bounds.size || [3, 3, 3];
  const radius = Math.max(1.05, Math.max(size[0], size[2]) * 0.62 + 0.42, Math.min(size[1] * 0.5, 2.6));
  const y = bounds.min[1] - 0.09;
  const mat = new THREE.MeshStandardMaterial({ color: 0xf0e2cc, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.035, 0.16, 72), mat);
  base.position.set(bounds.center[0], y, bounds.center[2]);
  base.receiveShadow = true;
  base.castShadow = false;
  g.add(base);
  // 底座描边
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xd8c7ab, roughness: 0.9, metalness: 0.0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 8, 80), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(bounds.center[0], y + 0.082, bounds.center[2]);
  g.add(ring);
  // 柔和的地面投影（大圆片）
  const shadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(radius * 2.6, 48), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(bounds.center[0], y - 0.082, bounds.center[2]);
  shadow.receiveShadow = true;
  g.add(shadow);
  g.userData.dispose = () => { base.geometry.dispose(); mat.dispose(); ring.geometry.dispose(); ringMat.dispose(); shadow.geometry.dispose(); shadowMat.dispose(); };
  return g;
}

export function fitCamera(camera, bounds, { az = 34, el = 17, pad = 1.0, aspect } = {}) {
  const center = new THREE.Vector3(bounds.center[0], bounds.center[1], bounds.center[2]);
  const size = bounds.size;
  const radius = Math.max(0.7, Math.hypot(size[0], size[1], size[2]) / 2);
  const a = aspect || camera.aspect || 1;
  const vfov = (camera.fov * Math.PI) / 180;
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * a);
  const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.94 * pad;
  const azr = az * Math.PI / 180, elr = el * Math.PI / 180;
  const dir = new THREE.Vector3(Math.sin(azr) * Math.cos(elr), Math.sin(elr), Math.cos(azr) * Math.cos(elr));
  camera.position.copy(center).addScaledVector(dir, dist);
  camera.near = Math.max(0.05, dist * 0.05);
  camera.far = dist * 6 + 40;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  return { target: center, dist };
}

export function disposeObject(obj) {
  if (!obj) return;
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { if (m && m.dispose) m.dispose(); });
    }
  });
}

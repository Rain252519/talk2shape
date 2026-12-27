import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildModel } from '../three/buildModel.js';
import { createStudioScene, makePlatform, fitCamera } from '../three/stage.js';
import { groupList } from '../core/specOps.js';

/**
 * 3D 舞台：预览、选择部件、拖动部件（XZ 平面）、拆解视图、自动旋转
 * - editable: 点击选中部件组 + 拖动已选中的部件
 * - selectable: 仅允许点击选中（用于老师范作拆解、家长展厅点击部件）
 */
export default function ModelStage({
  spec,
  selectedGroups = [],
  onSelectGroup,
  onMoveGroup,
  editable = false,
  selectable = false,
  orbit = true,
  autoRotate = false,
  autoRotateSpeed = 1.4,
  decompose = false,
  showLabels = false,
  fitToken,
  pad = 1.0,
  className = '',
  style,
  children,
  onReady,
}) {
  const wrapRef = useRef(null);
  const labelsRef = useRef(null);
  const stRef = useRef(null);
  const cbRef = useRef({});
  const explodeRef = useRef({ cur: 0, target: 0 });
  const dragRef = useRef(null);
  const fitRef = useRef({ token: Symbol('init'), first: true });
  cbRef.current = { onSelectGroup, onMoveGroup, editable, selectable, orbit, onReady, spec };

  // 目标拆解程度
  useEffect(() => { explodeRef.current.target = decompose ? 1 : 0; }, [decompose]);

  // 初始化场景
  useEffect(() => {
    const wrap = wrapRef.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;outline:none;border-radius:inherit;touch-action:none;';
    wrap.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    const studio = createStudioScene(renderer);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.enablePan = false;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.9;
    controls.enabled = cbRef.current.orbit !== false;

    const st = {
      renderer, scene: studio.scene, camera, controls, studio, model: null, platform: null,
      selected: new Set(), selectedKey: '', specXf: { s: 1 }, rootScale: 1,
      explodeScale: 0.6, bounds: null, width: 300, height: 300,
    };
    stRef.current = st;

    const resize = () => {
      const w = wrap.clientWidth || 300, h = wrap.clientHeight || 300;
      if (w === st.width && h === st.height && st.bounds) return;
      st.width = w; st.height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (st.bounds) {
        const info = fitCamera(camera, st.bounds, { aspect: camera.aspect, pad: 1.0 });
        controls.target.copy(info.target);
        controls.minDistance = Math.max(1.2, info.dist * 0.45);
        controls.maxDistance = info.dist * 2.5;
        controls.update();
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const getNdc = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      return rect;
    };
    const pick = (e) => {
      if (!st.model) return null;
      getNdc(e);
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(st.model.root.children, true);
      for (const h of hits) {
        const gid = h.object?.userData?.groupId;
        if (gid) return { groupId: gid, point: h.point };
      }
      return null;
    };
    const planePoint = (e, plane) => {
      getNdc(e);
      raycaster.setFromCamera(ndc, camera);
      const out = new THREE.Vector3();
      return raycaster.ray.intersectPlane(plane, out) ? out : null;
    };
    let down = null;

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      const cb = cbRef.current;
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
      if (!cb.editable || !st.model) return;
      const hit = pick(e);
      if (!hit || !st.selected.has(hit.groupId)) return;
      const g = st.model.groupMap.get(hit.groupId);
      if (!g) return;
      const wp = new THREE.Vector3();
      g.obj.getWorldPosition(wp);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -wp.y);
      const p0 = planePoint(e, plane);
      if (!p0) return;
      const rootQ = new THREE.Quaternion();
      st.model.root.getWorldQuaternion(rootQ);
      dragRef.current = {
        groupId: hit.groupId, base: g.basePos.clone(), plane, start: p0, invQ: rootQ.clone().invert(),
        scale: st.rootScale || 1, moved: false, dx: 0, dz: 0, pointerId: e.pointerId,
      };
      st.controls.enabled = false;
      renderer.domElement.style.cursor = 'grabbing';
      try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    };
    const onPointerMove = (e) => {
      const cb = cbRef.current;
      const d = dragRef.current;
      if (d && st.model) {
        const p = planePoint(e, d.plane);
        if (!p) return;
        const dw = p.clone().sub(d.start);
        const dl = dw.applyQuaternion(d.invQ).divideScalar(d.scale || 1);
        const sdx = Math.round(dl.x / 0.05) * 0.05, sdz = Math.round(dl.z / 0.05) * 0.05;
        d.dx = sdx; d.dz = sdz;
        if (Math.hypot(sdx, sdz) > 0.02) d.moved = true;
        const g = st.model.groupMap.get(d.groupId);
        if (g) {
          g.basePos.copy(d.base).add(new THREE.Vector3(sdx, 0, sdz));
          g.obj.position.copy(g.basePos).addScaledVector(g.explodeDir, explodeRef.current.cur * st.explodeScale);
        }
        return;
      }
      if (cb.editable || cb.selectable) {
        const hit = pick(e);
        renderer.domElement.style.cursor = hit ? (cb.editable && st.selected.has(hit.groupId) ? 'grab' : 'pointer') : 'default';
      } else {
        renderer.domElement.style.cursor = 'grab';
      }
    };
    const onPointerUp = (e) => {
      const cb = cbRef.current;
      const d = dragRef.current;
      if (d) {
        dragRef.current = null;
        st.controls.enabled = cb.orbit !== false;
        try { renderer.domElement.releasePointerCapture(d.pointerId); } catch { /* ignore */ }
        const g = st.model?.groupMap.get(d.groupId);
        if (d.moved && cb.onMoveGroup) {
          cb.onMoveGroup({ groupId: d.groupId, dx: d.dx, dz: d.dz });
        } else if (g) {
          g.basePos.copy(d.base);
          g.obj.position.copy(g.basePos).addScaledVector(g.explodeDir, explodeRef.current.cur * st.explodeScale);
        }
        renderer.domElement.style.cursor = 'default';
        return;
      }
      if (!down) return;
      const isClick = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && performance.now() - down.t < 700;
      down = null;
      if (!isClick) return;
      if (cb.selectable || cb.editable) {
        const hit = pick(e);
        cb.onSelectGroup?.(hit ? hit.groupId : null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    let raf = 0;
    const proj = new THREE.Vector3();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const cur = stRef.current;
      if (!cur) return;
      cur.controls.update();
      const ex = explodeRef.current;
      ex.cur += (ex.target - ex.cur) * 0.12;
      if (Math.abs(ex.target - ex.cur) < 0.002) ex.cur = ex.target;
      if (cur.model) {
        for (const g of cur.model.groupMap.values()) {
          // 拖动中的组由指针事件直接更新，这里只处理其余组
          if (dragRef.current && dragRef.current.groupId === g.groupId) continue;
          g.obj.position.copy(g.basePos).addScaledVector(g.explodeDir, ex.cur * cur.explodeScale);
        }
        const labelEl = labelsRef.current;
        if (labelEl && ex.cur > 0.015) {
          const els = labelEl.children;
          const list = groupList(cbRef.current.spec || { parts: [] });
          for (let i = 0; i < els.length; i++) {
            const gid = els[i].dataset.group;
            const g = cur.model.groupMap.get(gid);
            if (!g) continue;
            g.obj.getWorldPosition(proj);
            proj.project(cur.camera);
            const x = (proj.x * 0.5 + 0.5) * cur.width;
            const y = (-proj.y * 0.5 + 0.5) * cur.height;
            els[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
            els[i].style.opacity = proj.z < 1 ? String(Math.min(1, ex.cur * 1.6)) : '0';
          }
        }
      }
      cur.renderer.render(cur.scene, cur.camera);
    };
    raf = requestAnimationFrame(loop);
    if (cbRef.current.onReady) cbRef.current.onReady(st);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      if (st.model) { st.scene.remove(st.model.root); st.model.dispose(); }
      if (st.platform) { st.scene.remove(st.platform); st.platform.userData.dispose?.(); }
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === wrap) wrap.removeChild(renderer.domElement);
      stRef.current = null;
    };
  }, []);

  // 自动旋转 / 轨道开关
  useEffect(() => {
    const st = stRef.current; if (!st) return;
    st.controls.autoRotate = !!autoRotate;
    st.controls.autoRotateSpeed = autoRotateSpeed;
  }, [autoRotate, autoRotateSpeed]);
  useEffect(() => {
    const st = stRef.current; if (!st) return;
    if (!dragRef.current) st.controls.enabled = orbit !== false;
  }, [orbit]);

  // 构建 / 更新模型
  const selKey = selectedGroups.join('|');
  useEffect(() => {
    const st = stRef.current;
    if (!st || !spec) return;
    dragRef.current = null;
    st.controls.enabled = cbRef.current.orbit !== false;
    if (st.model) { st.scene.remove(st.model.root); st.model.dispose(); st.model = null; }
    if (st.platform) { st.scene.remove(st.platform); st.platform.userData.dispose?.(); st.platform = null; }
    const selected = selectedGroups || [];
    const model = buildModel(spec, { selectedGroups: selected });
    st.model = model;
    st.selected = new Set(selected);
    st.specXf = spec.xf || { s: 1 };
    st.rootScale = (spec.xf && spec.xf.s) || 1;
    st.scene.add(model.root);
    const platform = makePlatform(model.bounds);
    st.platform = platform;
    st.scene.add(platform);
    st.bounds = model.bounds;
    const radius = Math.hypot(model.bounds.size[0], model.bounds.size[1], model.bounds.size[2]) / 2;
    st.explodeScale = Math.max(0.35, radius * 0.42);

    const token = fitToken === undefined ? '__default' : fitToken;
    const needFit = fitRef.current.first || fitRef.current.token !== token;
    if (needFit) {
      const info = fitCamera(st.camera, model.bounds, { aspect: st.camera.aspect || 1, pad });
      st.controls.target.copy(info.target);
      st.controls.minDistance = Math.max(1.2, info.dist * 0.45);
      st.controls.maxDistance = info.dist * 2.5;
      st.controls.update();
      fitRef.current = { first: false, token };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, selKey, fitToken, pad]);

  const allGroups = decompose || showLabels ? groupList(spec || { parts: [] }) : [];
  const maxDim = allGroups.reduce((m, g) => Math.max(m, g.size[0], g.size[1], g.size[2]), 0.01);
  const SKIP_ROLES = new Set(['bumper', 'grille', 'mirror', 'skirt', 'deco', 'headlight', 'taillight', 'mouth', 'cheek', 'nose', 'shine', 'whisker', 'frame', 'sprinkle', 'sprinkles', 'bubble', 'bubbles', 'cloud', 'clouds', 'crumb', 'crumbs', 'stem']);
  const labels = allGroups.filter((g) => !SKIP_ROLES.has(g.role) && Math.max(g.size[0], g.size[1], g.size[2]) >= maxDim * 0.17);

  return (
    <div className={`stage ${className}`} style={style}>
      <div className="stage-canvas" ref={wrapRef} />
      {labels.length > 0 && (
        <div className="stage-labels" ref={labelsRef}>
          {labels.map((g) => (
            <div className="stage-label" key={g.group} data-group={g.group}>{g.label}</div>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

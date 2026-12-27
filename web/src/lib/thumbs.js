// 缩略图队列：用一块共享离屏 WebGL 画布顺序渲染 spec → PNG，并缓存在内存
import { renderSpecToDataURL } from '../three/renderThumbnail.js';

const cache = new Map();
const queue = [];
let running = false;

export function getCachedThumb(key) { return cache.get(key) || null; }

export function requestThumb(key, spec, size, cb) {
  if (cache.has(key)) { cb(cache.get(key)); return () => {}; }
  const item = { key, spec, size, cb, active: true };
  queue.push(item);
  pump();
  return () => { item.active = false; };
}

function pump() {
  if (running) return;
  const next = queue.shift();
  if (!next) { running = false; return; }
  if (!next.active) { pump(); return; }
  running = true;
  const run = () => {
    let url = null;
    try { url = renderSpecToDataURL(next.spec, next.size); } catch { /* ignore */ }
    if (url) {
      cache.set(next.key, url);
      if (cache.size > 500) { const k = cache.keys().next().value; cache.delete(k); }
      if (next.active) next.cb(url);
    }
    running = false;
    pump();
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(run, 0)); else setTimeout(run, 0);
}

export function specCacheKey(prefix, spec, extra = '') {
  if (!spec) return '';
  return `${prefix}:${spec.archetype || ''}:${spec.variant || ''}:${spec.parts?.length || 0}:${spec.palette?.primary || ''}:${extra}`;
}

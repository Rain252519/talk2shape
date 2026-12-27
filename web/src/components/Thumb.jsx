import React, { useEffect, useState } from 'react';
import { getCachedThumb, requestThumb } from '../lib/thumbs.js';

// 3D 作品缩略图：优先用服务端预存截图（src），否则用共享离屏渲染器生成并缓存
export default function Thumb({ spec, cacheKey, size = 180, src = null, className = '', alt = '', fallback = null }) {
  const [url, setUrl] = useState(() => src || getCachedThumb(cacheKey) || null);
  useEffect(() => {
    if (src) { setUrl(src); return undefined; }
    if (!spec || !cacheKey) { setUrl(null); return undefined; }
    const c = getCachedThumb(cacheKey);
    if (c) { setUrl(c); return undefined; }
    setUrl(null);
    return requestThumb(cacheKey, spec, size, (u) => setUrl(u));
  }, [src, cacheKey, size, spec]);
  if (url) return <img className={`thumb-img ${className}`} src={url} alt={alt} draggable={false} />;
  return <div className={`thumb-ph ${className}`}>{fallback || <span className="thumb-ph-dot" />}</div>;
}

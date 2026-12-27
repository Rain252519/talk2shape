import { useEffect, useMemo, useRef, useState } from 'react';

// 课堂倒计时：以服务端 remainingMs 为锚点本地走表，暂停时停住
export function useCountdown(assignment) {
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [endsAt, setEndsAt] = useState(0);
  const key = assignment ? `${assignment.id}:${assignment.phase}:${assignment.status}:${assignment.paused ? 'p' : 'r'}:${assignment.remainingMs}` : '';
  useEffect(() => {
    if (assignment?.status === 'active') {
      setEndsAt(Date.now() + Math.max(0, assignment.remainingMs || 0));
      setNowTs(Date.now());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (assignment?.status !== 'active' || assignment.paused) return undefined;
    const t = setInterval(() => setNowTs(Date.now()), 500);
    return () => clearInterval(t);
  }, [assignment?.status, assignment?.paused]);
  if (!assignment) return { ms: 0, text: '00:00', urgent: false, active: false };
  if (assignment.status !== 'active') return { ms: assignment.remainingMs || 0, text: formatMs(assignment.remainingMs || 0), urgent: false, active: false };
  const ms = assignment.paused ? assignment.remainingMs : Math.max(0, endsAt - nowTs);
  return { ms, text: formatMs(ms), urgent: ms <= 60000 && !assignment.paused, active: true };
}

export function formatMs(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60), s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// 防抖值
export function useDebounced(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

// 本地/服务端存储的草稿状态（带时间戳）
export function useNow(interval = 1000) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setT(Date.now()), interval); return () => clearInterval(id); }, [interval]);
  return t;
}

export function useClickOutside(ref, handler) {
  useEffect(() => {
    const fn = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(e); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [ref, handler]);
}

// 文件/图片压缩成 dataURL（作品截图用）
export function fileToDataURL(file, maxW = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
    img.src = url;
  });
}

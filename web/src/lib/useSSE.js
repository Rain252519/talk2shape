import { useEffect, useRef, useState } from 'react';
import { apiUrl } from './api.js';

const EVENTS = ['hello', 'assignment', 'board', 'phase', 'student', 'job', 'nudge', 'fallback', 'review', 'help', 'submit', 'provider_event', 'queue'];

// 订阅 SSE 频道；返回连接状态（connecting / online / reconnecting / offline）
export function useSSE(channels, onEvent, enabled = true) {
  const cbRef = useRef(onEvent);
  cbRef.current = onEvent;
  const key = (channels || []).filter(Boolean).join(',');
  const [status, setStatus] = useState('connecting');
  useEffect(() => {
    if (!enabled || !key) return undefined;
    let es = null;
    let closed = false;
    let retry = null;
    const connect = () => {
      if (closed) return;
      try { es = new EventSource(`${apiUrl('/stream')}?channels=${encodeURIComponent(key)}`, { withCredentials: Boolean(import.meta.env.VITE_API_BASE_URL) }); } catch { setStatus('reconnecting'); return; }
      es.onopen = () => setStatus('online');
      es.onerror = () => {
        setStatus(navigator.onLine === false ? 'offline' : 'reconnecting');
        if (es && es.readyState === 2) { es.close(); retry = setTimeout(connect, 1600); }
      };
      for (const name of EVENTS) {
        es.addEventListener(name, (e) => {
          try { cbRef.current?.(name, JSON.parse(e.data)); } catch { /* ignore */ }
        });
      }
    };
    connect();
    const onOnline = () => setStatus('online');
    const onOffline = () => setStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => { closed = true; clearTimeout(retry); if (es) es.close(); window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, [key, enabled]);
  return status;
}

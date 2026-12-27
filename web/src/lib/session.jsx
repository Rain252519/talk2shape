import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiUrl, getSession, setSession } from './api.js';

const Ctx = createContext(null);
export function SessionProvider({ children }) {
  const [session, setState] = useState(() => getSession());
  const login = useCallback((s) => { setSession(s); setState(s); }, []);
  const logout = useCallback(() => {
    setSession(null); setState(null);
    // 同时清掉服务端的 HttpOnly 会话 Cookie
    try { fetch(apiUrl('/auth/logout'), { method: 'POST', credentials: import.meta.env.VITE_API_BASE_URL ? 'include' : 'same-origin' }); } catch { /* ignore */ }
  }, []);
  // 会话过期时 api() 会广播 dtz-unauthorized，这里同步清空页面状态
  useEffect(() => {
    const onExpired = () => setState(null);
    window.addEventListener('dtz-unauthorized', onExpired);
    return () => window.removeEventListener('dtz-unauthorized', onExpired);
  }, []);
  const update = useCallback((patch) => { setState((prev) => { const next = { ...prev, ...patch }; setSession(next); return next; }); }, []);
  return <Ctx.Provider value={{ session, login, logout, update }}>{children}</Ctx.Provider>;
}
export function useSession() { return useContext(Ctx); }

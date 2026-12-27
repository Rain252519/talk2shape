import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CircleAlert, Info, X, TriangleAlert } from 'lucide-react';

// ---------------- 品牌标识 ----------------
export function BrandMark({ size = 40, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect x="1.5" y="1.5" width="45" height="45" rx="13.5" fill="#1C1B29" />
      <path d="M24 7.6 40 16.6 24 25.6 8 16.6Z" fill="#F25A2B" stroke="#F25A2B" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M8 17.6 23 26 23 41 8 32.6Z" fill="#F7EFE2" stroke="#F7EFE2" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M40 17.6 25 26 25 41 40 32.6Z" fill="#F5B82E" stroke="#F5B82E" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M31.5 33.2 31.5 39.2 34.2 37.4Z" fill="#F25A2B" />
      <circle cx="37.2" cy="10.6" r="2.3" fill="#F7EFE2" />
    </svg>
  );
}

export function BrandLockup({ size = 38, light = false, sub = true, compact = false }) {
  return (
    <div className={`brand-lockup ${light ? 'light' : ''}`}>
      <BrandMark size={size} />
      <div className="brand-words">
        <div className="brand-name" style={{ fontSize: size * 0.52 }}>当堂造</div>
        {sub && !compact && <div className="brand-sub">K12 课堂 AI 3D 创作平台</div>}
      </div>
    </div>
  );
}

// ---------------- 轻量组件 ----------------
export function Spinner({ size = 18, light = false }) {
  return <span className={`spinner ${light ? 'light' : ''}`} style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Avatar({ name = '?', color = '#F25A2B', size = 36, ring = false, className = '' }) {
  return (
    <span className={`avatar ${ring ? 'ring' : ''} ${className}`} style={{ width: size, height: size, background: color, fontSize: Math.max(11, size * 0.42) }} aria-hidden="true">
      {String(name).slice(0, 1)}
    </span>
  );
}

export function Stars({ value = 0, max = 3, size = 15, onChange, className = '' }) {
  return (
    <span className={`stars ${onChange ? 'editable' : ''} ${className}`}>
      {Array.from({ length: max }).map((_, i) => {
        const on = i < value;
        return onChange
          ? <button type="button" key={i} className={`star-btn ${on ? 'on' : ''}`} onClick={() => onChange(i + 1)} title={`${i + 1} 分`}>
              <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M12 2.5 15 8.8 22 9.8 17 14.6 18.2 21.6 12 18.2 5.8 21.6 7 14.6 2 9.8 9 8.8Z" /></svg>
            </button>
          : <span key={i} className={`star ${on ? 'on' : ''}`}>
              <svg width={size} height={size} viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 2.5 15 8.8 22 9.8 17 14.6 18.2 21.6 12 18.2 5.8 21.6 7 14.6 2 9.8 9 8.8Z" /></svg>
            </span>;
      })}
    </span>
  );
}

export function Seg({ value, onChange, options, size = 'md', className = '' }) {
  return (
    <div className={`seg seg-${size} ${className}`}>
      {options.map((o) => (
        <button type="button" key={o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.icon}{o.label}{o.count !== undefined && <span className="seg-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, text, action }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <div className="empty-title">{title}</div>
      {text && <div className="empty-text">{text}</div>}
      {action}
    </div>
  );
}

// ---------------- Modal ----------------
// 弹窗层级栈：只让最上层响应 Esc / Tab，避免“确认框打开时按 Esc 把下层弹窗一起关掉”
const modalLayers = [];
const FOCUSABLE_SEL = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ open, onClose, title, subtitle, children, footer, width = 560, className = '', closeOnBackdrop = true, bodyClass = '' }) {
  const boxRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const layer = Symbol('modal');
    modalLayers.push(layer);
    const node = boxRef.current;
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusables = () => (node ? Array.from(node.querySelectorAll(FOCUSABLE_SEL)).filter((el) => el.offsetParent !== null) : []);
    // 若内部已有 autoFocus 元素就保留，否则把焦点移到弹窗内第一个可交互元素
    if (node && !node.contains(document.activeElement)) (focusables()[0] || node).focus?.();
    const onKey = (e) => {
      if (modalLayers[modalLayers.length - 1] !== layer) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCloseRef.current?.(); return; }
      if (e.key === 'Tab' && node) {
        const list = focusables();
        if (!list.length) { e.preventDefault(); node.focus(); return; }
        const first = list[0], last = list[list.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !node.contains(document.activeElement)) { e.preventDefault(); last.focus(); }
        } else if (document.activeElement === last || !node.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      const i = modalLayers.indexOf(layer);
      if (i >= 0) modalLayers.splice(i, 1);
      document.body.style.overflow = prevOverflow;
      if (prevFocus && typeof prevFocus.focus === 'function' && document.contains(prevFocus)) { try { prevFocus.focus(); } catch { /* ignore */ } }
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className={`modal-backdrop ${className}`} onMouseDown={(e) => { if (e.target === e.currentTarget && closeOnBackdrop) onCloseRef.current?.(); }}>
      <div className="modal" style={{ width }} role="dialog" aria-modal="true" aria-label={typeof title === 'string' && title ? title : '对话框'} tabIndex={-1} ref={boxRef}>
        {(title || onClose) && (
          <div className="modal-head">
            <div>
              {title && <div className="modal-title">{title}</div>}
              {subtitle && <div className="modal-sub">{subtitle}</div>}
            </div>
            {onClose && <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭"><X size={18} /></button>}
          </div>
        )}
        <div className={`modal-body ${bodyClass}`}>{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

// ---------------- Toast & Confirm ----------------
const ToastCtx = createContext(null);
const ConfirmCtx = createContext(null);
export const useToast = () => useContext(ToastCtx) || (() => {});
export const useConfirm = () => useContext(ConfirmCtx) || (async () => true);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const idRef = useRef(1);
  const dismiss = useCallback((id) => setToasts((l) => l.filter((t) => t.id !== id)), []);
  const toast = useCallback((message, opts = {}) => {
    const id = idRef.current++;
    const item = { id, message: String(message), type: opts.type || 'info', duration: opts.duration ?? 3200, title: opts.title };
    setToasts((l) => [...l.slice(-3), item]);
    if (item.duration > 0) setTimeout(() => dismiss(id), item.duration);
    return id;
  }, [dismiss]);
  const confirm = useCallback((opts) => new Promise((resolve) => {
    setConfirmState({ ...opts, resolve });
  }), []);
  const closeConfirm = (val) => {
    if (confirmState?.resolve) confirmState.resolve(val);
    setConfirmState(null);
  };
  // 确认框：作为最上层弹窗响应 Esc（取消），不连带关闭下层 Modal
  useEffect(() => {
    if (!confirmState) return undefined;
    const layer = Symbol('confirm');
    modalLayers.push(layer);
    const onKey = (e) => {
      if (modalLayers[modalLayers.length - 1] !== layer) return;
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (confirmState.resolve) confirmState.resolve(false);
        setConfirmState(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      const i = modalLayers.indexOf(layer);
      if (i >= 0) modalLayers.splice(i, 1);
    };
  }, [confirmState]);
  const icons = { info: <Info size={18} />, success: <Check size={18} />, error: <CircleAlert size={18} />, warn: <TriangleAlert size={18} /> };
  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        {createPortal(
          <div className="toast-stack" aria-live="polite">
            {toasts.map((t) => (
              <div key={t.id} className={`toast toast-${t.type}`}>
                <span className="toast-icon">{icons[t.type] || icons.info}</span>
                <div className="toast-body">
                  {t.title && <div className="toast-title">{t.title}</div>}
                  <div className="toast-msg">{t.message}</div>
                </div>
                <button type="button" className="toast-x" onClick={() => dismiss(t.id)} aria-label="关闭"><X size={14} /></button>
              </div>
            ))}
          </div>,
          document.body
        )}
        {confirmState && createPortal(
          <div className="modal-backdrop confirm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closeConfirm(false); }}>
            <div className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-label={confirmState.title || '确认操作'}>
              <div className="confirm-title">{confirmState.title || '确认操作'}</div>
              <div className="confirm-text">{confirmState.text || ''}</div>
              <div className="confirm-actions">
                <button type="button" className="btn ghost" onClick={() => closeConfirm(false)}>{confirmState.cancelText || '再想想'}</button>
                <button type="button" className={`btn ${confirmState.danger ? 'danger' : 'primary'}`} onClick={() => closeConfirm(true)} autoFocus>{confirmState.okText || '确认'}</button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}

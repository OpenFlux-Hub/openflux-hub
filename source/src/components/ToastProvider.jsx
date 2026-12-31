import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import ThemeContext from '../theme/ThemeContext.jsx';

const ToastContext = createContext(null);

function isToastConcise(themeCtx) {
  if (themeCtx?.performanceMode === 'concise') return true;
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.documentElement.getAttribute('data-performance-mode') === 'concise') return true;
  }
  return false;
}

export function ToastProvider({ children }) {
  const themeCtx = useContext(ThemeContext);
  const isConcise = isToastConcise(themeCtx);
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const clearTimerFor = useCallback((key) => {
    const handle = timersRef.current.get(key);
    if (handle) {
      clearTimeout(handle);
      timersRef.current.delete(key);
    }
  }, []);

  useEffect(() => {
    if (!isConcise) return;
    for (const [key, handle] of [...timersRef.current.entries()]) {
      if (key.startsWith('collapse:')) {
        clearTimeout(handle);
        timersRef.current.delete(key);
      }
    }
    setToasts((prev) => (prev.some((t) => t.closing) ? prev.filter((t) => !t.closing) : prev));
  }, [isConcise]);

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const handle of map.values()) {
        clearTimeout(handle);
      }
      map.clear();
    };
  }, []);

  const dismissToast = useCallback(
    (id) => {
      clearTimerFor(`auto:${id}`);
      if (isToastConcise(themeCtx)) {
        clearTimerFor(`collapse:${id}`);
        setToasts((prev) => prev.filter((t) => t.id !== id));
        return;
      }
      setToasts((prev) =>
        prev.map((t) => (t.id === id ? { ...t, shown: false, closing: true } : t))
      );
      clearTimerFor(`collapse:${id}`);
      const removeHandle = setTimeout(() => {
        timersRef.current.delete(`collapse:${id}`);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 280);
      timersRef.current.set(`collapse:${id}`, removeHandle);
    },
    [clearTimerFor, themeCtx]
  );

  const addToast = useCallback(
    (arg, legacyType = 'success', legacyDuration = 2000) => {
      let message = '';
      let type = 'success';
      let duration = 2000;

      if (typeof arg === 'string') {
        message = arg;
        type = legacyType || 'success';
        duration = legacyDuration !== undefined ? legacyDuration : 2000;
      } else if (arg && typeof arg === 'object') {
        let cur = arg;
        type = arg.type || 'success';
        duration = arg.duration !== undefined ? arg.duration : 2000;
        let depth = 0;
        while (cur && typeof cur === 'object' && depth < 4) {
          depth += 1;
          if (cur.type) type = cur.type;
          if (cur.duration !== undefined) duration = cur.duration;
          const inner = cur.message ?? cur.text ?? cur.body ?? '';
          if (typeof inner === 'string') {
            message = inner;
            break;
          }
          if (inner && typeof inner === 'object') {
            cur = inner;
          } else {
            message = inner == null ? '' : String(inner);
            break;
          }
        }
      }

      if (typeof message !== 'string') {
        message = message == null ? '' : String(message);
      }
      if (!message) return;

      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const concise = isToastConcise(themeCtx);

      setToasts((prev) => {
        const filtered = prev.filter((t) => t.message !== message);
        const next = [...filtered, { id, message, type, shown: concise, closing: false }];
        return next.slice(-3);
      });

      if (!concise) {
        const rafOrTick =
          typeof requestAnimationFrame === 'function'
            ? requestAnimationFrame
            : (fn) => setTimeout(fn, 0);
        rafOrTick(() => {
          setToasts((prev) =>
            prev.map((t) => (t.id === id && !t.closing ? { ...t, shown: true } : t))
          );
        });
      }

      if (duration > 0) {
        const autoHandle = setTimeout(() => {
          timersRef.current.delete(`auto:${id}`);
          dismissToast(id);
        }, duration);
        timersRef.current.set(`auto:${id}`, autoHandle);
      }
    },
    [dismissToast, themeCtx]
  );

  const removeToast = useCallback(
    (id) => {
      dismissToast(id);
    },
    [dismissToast]
  );

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {/* 顶部中央堆叠液态玻璃气泡通知容器 */}
      <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[9999] w-max max-w-[calc(100vw-2rem)] flex flex-col items-center space-y-2 pointer-events-none select-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            data-closing={toast.closing ? 'true' : 'false'}
            className={`af-lg-capsule af-popover-enter af-toast-item pointer-events-auto max-w-[calc(100vw-2rem)] flex items-center space-x-2.5 px-4 py-2 shadow-lg text-[var(--text-primary)] ${
              toast.closing ? 'is-collapsing' : toast.shown ? 'is-shown' : ''
            }`}
            style={{
              borderRadius: 'var(--radius-pill, 9999px)',
            }}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" strokeWidth={1.75} />}
            {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={1.75} />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-[var(--accent-color)] shrink-0" strokeWidth={1.75} />}
            {toast.type === 'error' && <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" strokeWidth={1.75} />}

            <span className="text-xs font-semibold font-sans min-w-0 break-words">
              {toast.message}
            </span>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Close"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-1 p-1 hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-color)]/40"
              style={{ borderRadius: 'var(--radius-pill, 9999px)' }}
            >
              <X className="w-3 h-3" strokeWidth={1.75} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      addToast: (arg) => console.log(typeof arg === 'string' ? arg : arg?.message),
      removeToast: () => {},
    };
  }
  return context;
}

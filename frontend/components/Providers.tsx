'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';

/* ---------- Thème clair / sombre ---------- */
type Theme = 'light' | 'dark';
const ThemeCtx = createContext<{ theme: Theme; toggle: () => void }>({ theme: 'light', toggle: () => {} });
export const useTheme = () => useContext(ThemeCtx);

/* ---------- Notifications (toasts) ---------- */
type ToastKind = 'success' | 'error' | 'info';
interface Toast { id: number; kind: ToastKind; text: string }
const ToastCtx = createContext<{ push: (kind: ToastKind, text: string) => void }>({ push: () => {} });
export const useToast = () => useContext(ToastCtx);

const toastStyle: Record<ToastKind, string> = {
  success: 'from-emerald-500 to-teal-500',
  error: 'from-rose-500 to-orange-500',
  info: 'from-brand-500 to-violet-500',
};

export default function Providers({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  }, []);

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next: Theme = t === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      localStorage.setItem('theme', next);
      return next;
    });
  }, []);

  const push = useCallback((kind: ToastKind, text: string) => {
    const id = Date.now() + Math.random();
    setToasts((l) => [...l, { id, kind, text }]);
    setTimeout(() => setToasts((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);

  const themeValue = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  const toastValue = useMemo(() => ({ push }), [push]);

  return (
    <ThemeCtx.Provider value={themeValue}>
      <ToastCtx.Provider value={toastValue}>
        {children}
        <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className="pointer-events-auto animate-slide-in overflow-hidden rounded-xl text-sm font-medium text-white shadow-xl">
              <div className={`flex items-start gap-3 bg-gradient-to-r px-4 py-3 ${toastStyle[t.kind]}`}>
                <Icon name={t.kind === 'error' ? 'x' : t.kind === 'success' ? 'check' : 'sparkles'} size={18} className="mt-0.5 shrink-0" />
                <span>{t.text}</span>
              </div>
            </div>
          ))}
        </div>
      </ToastCtx.Provider>
    </ThemeCtx.Provider>
  );
}

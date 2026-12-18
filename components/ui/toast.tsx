'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, Info, X } from 'lucide-react';
import * as React from 'react';

import { cn } from '@/lib/utils';

type ToastTone = 'success' | 'error' | 'info';

export type ToastAction = { label: string; onClick: () => void };

type ToastItem = {
  id: string;
  tone: ToastTone;
  message: string;
  action?: ToastAction;
};

type ToastApi = {
  success: (message: string, action?: ToastAction) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

const ToastContext = React.createContext<ToastApi | null>(null);

const DURATION = 4000;
/** A toast with an Undo button stays a little longer, so there is time to use it. */
const DURATION_WITH_ACTION = 8000;

/** Quiet confirmations, top right, gone in a few seconds, dismissible. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const timers = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = React.useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = React.useCallback(
    (tone: ToastTone, message: string, action?: ToastAction) => {
      const id = Math.random().toString(36).slice(2, 9);
      setItems((current) => [...current.slice(-2), { id, tone, message, action }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), action ? DURATION_WITH_ACTION : DURATION),
      );
    },
    [dismiss],
  );

  React.useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  const api = React.useMemo<ToastApi>(
    () => ({
      success: (message, action) => push('success', message, action),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-4 sm:items-end"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <ToastRow key={item.id} item={item} onDismiss={() => dismiss(item.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

function ToastRow({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      layout={!reduced}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-[10px] border bg-surface px-3.5 py-2.5 shadow-pop',
        item.tone === 'error' ? 'border-danger/30' : 'border-border',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full',
          item.tone === 'success' && 'bg-success-soft text-success',
          item.tone === 'error' && 'bg-danger-soft text-danger',
          item.tone === 'info' && 'bg-info-soft text-info',
        )}
        aria-hidden
      >
        {item.tone === 'info' ? <Info className="size-3" /> : <Check className="size-3" />}
      </span>
      <p className="flex-1 text-[13px] leading-5 text-foreground">{item.message}</p>
      {item.action ? (
        <button
          type="button"
          onClick={() => {
            item.action?.onClick();
            onDismiss();
          }}
          className="shrink-0 rounded-[6px] px-1.5 py-0.5 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          {item.action.label}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onDismiss}
        className="-mr-1 -mt-1 rounded-[6px] p-1 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        aria-label="Dismiss message"
      >
        <X className="size-3.5" />
      </button>
    </motion.div>
  );
}

export function useToast(): ToastApi {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside ToastProvider. Wrap the app in providers.');
  }
  return context;
}

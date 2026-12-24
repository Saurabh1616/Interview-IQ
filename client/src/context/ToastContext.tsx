import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { errorMessage } from '@/services/api';

interface Toast {
  id: number;
  tone: 'success' | 'error';
  text: string;
}
const ToastContext = createContext<{ success: (text: string) => void; error: (e: unknown) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (tone: Toast['tone'], text: string) => {
      const id = ++nextId.current;
      setToasts((t) => [...t.filter((x) => x.text !== text), { id, tone, text }].slice(-3));
      setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 4000);
    },
    [dismiss],
  );
  const value = useMemo(() => ({ success: (t: string) => push('success', t), error: (e: unknown) => push('error', errorMessage(e)) }), [push]);
  return (
    <ToastContext value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:bottom-6 sm:items-end">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              role={t.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex max-w-sm items-start gap-3 rounded-lg border border-line-strong bg-raised py-3 pr-2 pl-4 text-sm shadow-pop"
            >
              {t.tone === 'error' ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-bad" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-good" />}
              <span className="py-px">{t.text}</span>
              <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="rounded p-1 text-mute hover:text-fg">
                <X className="size-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}
export function useToast() {
  const value = use(ToastContext);
  if (!value) throw new Error('useToast needs ToastProvider');
  return value;
}

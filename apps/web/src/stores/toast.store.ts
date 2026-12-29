import { create } from 'zustand';

export type ToastVariant = 'info' | 'warning' | 'success' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  message: string;
  action?: ToastAction;
  dedupeKey?: string;
}

interface ToastStore {
  toasts: ToastItem[];
  lastShownAt: Record<string, number>;
  show: (opts: {
    message: string;
    variant?: ToastVariant;
    action?: ToastAction;
    dedupeKey?: string;
    durationMs?: number;
  }) => void;
  dismiss: (id: string) => void;
}

const COOLDOWN_MS = 2200;

export const useToastStore = create<ToastStore>((set, get) => ({
  toasts: [],
  lastShownAt: {},

  show: ({ message, variant = 'info', action, dedupeKey, durationMs = 3600 }) => {
    const key = dedupeKey || `${variant}:${message}`;
    const now = Date.now();
    const prevTime = get().lastShownAt[key] || 0;
    const alreadyVisible = get().toasts.some((t) => (t.dedupeKey || `${t.variant}:${t.message}`) === key);

    // Prevent toast spam on repeated drag attempts
    if (alreadyVisible && now - prevTime < COOLDOWN_MS) {
      return;
    }

    const id = `toast_${now}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      // Keep max 2 clean toasts at a time; replace same dedupeKey
      toasts: [
        ...s.toasts.filter((t) => (t.dedupeKey || `${t.variant}:${t.message}`) !== key).slice(-1),
        { id, variant, message, action, dedupeKey: key },
      ],
      lastShownAt: { ...s.lastShownAt, [key]: now },
    }));

    window.setTimeout(() => {
      get().dismiss(id);
    }, durationMs);
  },

  dismiss: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),
}));

if (import.meta.hot) {
  import.meta.hot.accept(() => import.meta.hot?.invalidate());
}

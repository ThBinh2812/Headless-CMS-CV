import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastVariant, useToastStore } from '../stores/toast.store';

function ToastIcon({ variant }: { variant: ToastVariant }) {
  switch (variant) {
    case 'warning':
      return <AlertCircle size={15} className="shrink-0 text-[#D97706]" />;
    case 'error':
      return <AlertCircle size={15} className="shrink-0 text-[#DC2626]" />;
    case 'success':
      return <CheckCircle2 size={15} className="shrink-0 text-[#16A34A]" />;
    default:
      return <Info size={15} className="shrink-0 text-[#2563EB]" />;
  }
}

export const ToastContainer: React.FC = () => {
  const { toasts, dismiss } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="no-print pointer-events-none fixed bottom-5 left-1/2 z-[10000] flex -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex max-w-lg items-center gap-2.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs text-[#0F172A] shadow-lg"
        >
          <ToastIcon variant={t.variant} />
          <span className="leading-snug">{t.message}</span>
          {t.action && (
            <button
              onClick={() => {
                t.action?.onClick();
                dismiss(t.id);
              }}
              className="ml-1 shrink-0 rounded-md bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#1D4ED8]"
            >
              {t.action.label}
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            className="ml-0.5 shrink-0 text-[#94A3B8] hover:text-[#0F172A]"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
};

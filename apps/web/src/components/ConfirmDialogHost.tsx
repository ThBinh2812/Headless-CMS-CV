import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useConfirmStore } from '../stores/confirm.store';
import { Modal } from './Modal';

/**
 * Global reusable Confirm & Prompt Dialog host (mounted once in App.tsx).
 * Eliminates browser native confirm()/alert()/prompt() across all pages and future features.
 */
export const ConfirmDialogHost: React.FC = () => {
  const { dialog, closeDialog } = useConfirmStore();
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (dialog?.kind === 'prompt') {
      setInputValue(dialog.defaultValue || '');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [dialog]);

  if (!dialog) return null;

  const handleCancel = () => {
    if (dialog.kind === 'confirm') {
      dialog.resolve(false);
    } else {
      dialog.resolve(null);
    }
    closeDialog();
  };

  const handleConfirm = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (dialog.kind === 'confirm') {
      dialog.resolve(true);
      closeDialog();
    } else {
      const trimmed = inputValue.trim();
      if (!trimmed) return;
      dialog.resolve(trimmed);
      closeDialog();
    }
  };

  const isDanger = dialog.kind === 'confirm' && dialog.variant === 'danger';

  return (
    <Modal
      open={Boolean(dialog)}
      onClose={handleCancel}
      title={dialog.title}
      maxWidth="sm"
      bodyClassName="p-5"
      footer={
        <div className="flex w-full justify-end gap-2">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded-md border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-medium text-[#475569] transition hover:border-[#94A3B8] hover:text-[#0F172A]"
          >
            {dialog.cancelLabel || 'Hủy'}
          </button>
          <button
            type="button"
            disabled={dialog.kind === 'prompt' && !inputValue.trim()}
            onClick={() => handleConfirm()}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white transition disabled:opacity-40 ${
              isDanger
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
            }`}
          >
            {dialog.confirmLabel || 'Xác nhận'}
          </button>
        </div>
      }
    >
      {dialog.kind === 'confirm' ? (
        <div className="flex items-start gap-3 text-xs leading-relaxed text-[#475569]">
          {isDanger && (
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626]">
              <AlertTriangle size={16} />
            </span>
          )}
          <p className="pt-0.5">{dialog.description}</p>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-2.5 text-xs">
          {dialog.description && (
            <p className="leading-relaxed text-[#64748B]">{dialog.description}</p>
          )}
          <div>
            {dialog.label && (
              <label className="mb-1.5 block font-medium text-[#334155]">{dialog.label}</label>
            )}
            <input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={dialog.placeholder}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </form>
      )}
    </Modal>
  );
};

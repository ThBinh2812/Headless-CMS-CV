import React from 'react';
import { AlertCircle, Loader2, RotateCcw, Save } from 'lucide-react';

export interface UnsavedChangesBarProps {
  visible: boolean;
  saving?: boolean;
  message?: string;
  saveLabel?: string;
  discardLabel?: string;
  onSave: () => void;
  onDiscard?: () => void;
}

/**
 * Reusable sticky bottom notification bar (matching ToastContainer's visual style)
 * that alerts users to unsaved edits and lets them Save or Discard from anywhere on the page.
 */
export const UnsavedChangesBar: React.FC<UnsavedChangesBarProps> = ({
  visible,
  saving = false,
  message = 'Bạn có thay đổi chưa được lưu',
  saveLabel = 'Lưu thay đổi',
  discardLabel = 'Hoàn tác',
  onSave,
  onDiscard,
}) => {
  if (!visible) return null;

  return (
    <div className="no-print pointer-events-none fixed right-0 bottom-5 left-0 z-40 flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="unsaved-bar-enter pointer-events-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCD34D] bg-white/95 px-4 py-2.5 text-xs text-[#0F172A] shadow-[0_10px_30px_rgba(15,23,42,0.16)] backdrop-blur-md"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#F59E0B] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
          </span>
          <AlertCircle size={15} className="hidden shrink-0 text-[#D97706] sm:block" />
          <span className="font-medium text-[#1E293B]">{message}</span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onDiscard && (
            <button
              type="button"
              disabled={saving}
              onClick={onDiscard}
              className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#475569] transition hover:border-[#94A3B8] hover:text-[#0F172A] disabled:opacity-40"
            >
              <RotateCcw size={12} />
              <span>{discardLabel}</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-xs transition hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <Save size={12} />
                <span>{saveLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | '5xl';
  closeDisabled?: boolean;
  bodyClassName?: string;
  children: React.ReactNode;
}

const MAX_WIDTH_CLASS: Record<NonNullable<ModalProps['maxWidth']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '4xl': 'max-w-4xl',
  '5xl': 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  headerRight,
  footer,
  maxWidth = 'lg',
  closeDisabled = false,
  bodyClassName = 'p-5',
  children,
}) => {
  useEffect(() => {
    if (!open || closeDisabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeDisabled, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={() => !closeDisabled && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88vh] w-full ${MAX_WIDTH_CLASS[maxWidth]} flex-col overflow-hidden rounded-xl border border-[#CBD5E1] bg-white shadow-2xl`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-semibold text-[#0F172A]">{title}</h3>
            {subtitle && <p className="truncate text-[11px] text-[#64748B]">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerRight}
            <button
              type="button"
              disabled={closeDisabled}
              onClick={onClose}
              title="Đóng"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] disabled:opacity-40"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={`studio-scroll flex-1 overflow-y-auto ${bodyClassName}`}>{children}</div>

        {footer && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-white px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

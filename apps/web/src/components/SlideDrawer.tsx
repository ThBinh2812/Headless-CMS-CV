import React, { useEffect } from 'react';
import { Check, X } from 'lucide-react';

export interface DrawerStepItem {
  id: string;
  label: string;
  description?: string;
}

export interface SlideDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
  closeDisabled?: boolean;
  steps?: DrawerStepItem[];
  currentStep?: number;
  onStepClick?: (stepIndex: number) => void;
  footer?: React.ReactNode;
  bodyClassName?: string;
  children: React.ReactNode;
}

const DRAWER_SIZE_CLASS: Record<NonNullable<SlideDrawerProps['size']>, string> = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
};

/**
 * Reusable right-edge Slide-over Drawer with optional multi-step progress bar.
 * Designed for rich forms, nested workflows, and secondary inspectors without breaking page context.
 */
export const SlideDrawer: React.FC<SlideDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'lg',
  closeDisabled = false,
  steps,
  currentStep = 0,
  onStepClick,
  footer,
  bodyClassName = 'p-6',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !closeDisabled) onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, closeDisabled, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={() => !closeDisabled && onClose()}
      className="drawer-backdrop-fade fixed inset-0 z-50 flex justify-end bg-[#0F172A]/35 backdrop-blur-[1.5px]"
    >
      <aside
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`drawer-slide-in-right flex h-full w-full ${DRAWER_SIZE_CLASS[size]} flex-col border-l border-[#CBD5E1] bg-white shadow-2xl`}
      >
        {/* Top Drawer Header */}
        <div className="shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              {icon && (
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] ring-1 ring-[#BFDBFE]/60">
                  {icon}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[#0F172A]">{title}</h3>
                {subtitle && (
                  <p className="mt-0.5 text-[11.5px] leading-snug text-[#64748B]">{subtitle}</p>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={closeDisabled}
              onClick={onClose}
              title="Đóng (Esc)"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#64748B] transition hover:bg-[#E2E8F0]/70 hover:text-[#0F172A] disabled:opacity-40"
            >
              <X size={16} />
            </button>
          </div>

          {/* Optional Guided Stepper */}
          {steps && steps.length > 1 && (
            <div className="mt-4 flex items-center gap-2">
              {steps.map((step, idx) => {
                const isDone = idx < currentStep;
                const isCurrent = idx === currentStep;
                const clickable = Boolean(onStepClick && !closeDisabled);
                return (
                  <React.Fragment key={step.id}>
                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => clickable && onStepClick?.(idx)}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                        isCurrent
                          ? 'border-[#2563EB] bg-white shadow-2xs ring-1 ring-[#2563EB]/20'
                          : isDone
                            ? 'border-[#BBF7D0] bg-[#F0FDF4] hover:border-[#86EFAC]'
                            : 'border-[#E2E8F0] bg-white/60 text-[#64748B] hover:border-[#CBD5E1] hover:bg-white'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
                          isCurrent
                            ? 'bg-[#2563EB] text-white'
                            : isDone
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {isDone ? <Check size={11} /> : idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-[11px] font-semibold ${
                            isCurrent
                              ? 'text-[#0F172A]'
                              : isDone
                                ? 'text-[#15803D]'
                                : 'text-[#475569]'
                          }`}
                        >
                          {step.label}
                        </div>
                        {step.description && (
                          <div className="truncate text-[10px] text-[#64748B]">
                            {step.description}
                          </div>
                        )}
                      </div>
                    </button>
                    {idx < steps.length - 1 && (
                      <div
                        className={`h-0.5 w-4 shrink-0 rounded-full ${
                          idx < currentStep ? 'bg-[#22C55E]' : 'bg-[#CBD5E1]'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Drawer Body */}
        <div className={`studio-scroll flex-1 overflow-y-auto bg-white ${bodyClassName}`}>
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3.5">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
};

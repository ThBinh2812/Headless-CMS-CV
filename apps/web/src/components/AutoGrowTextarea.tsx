import React, { useLayoutEffect, useRef } from 'react';

interface AutoGrowTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  minHeight?: number;
  className?: string;
}

/**
 * Reusable auto-growing textarea that expands to exact rendered scrollHeight
 * (including soft-wrapped lines) so long text is never cut off by an internal scrollbar.
 */
export const AutoGrowTextarea: React.FC<AutoGrowTextareaProps> = ({
  value,
  onChange,
  onFocus,
  onBlur,
  placeholder,
  minHeight = 68,
  className = '',
}) => {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(minHeight, el.scrollHeight + 2)}px`;
  }, [value, minHeight]);

  return (
    <textarea
      ref={ref}
      rows={2}
      value={value}
      placeholder={placeholder}
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full resize-none overflow-hidden rounded-md border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs leading-relaxed text-[#0F172A] focus:border-[#2563EB] focus:outline-none ${className}`}
    />
  );
};

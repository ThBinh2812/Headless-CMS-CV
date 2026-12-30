import React from 'react';
import { Check } from 'lucide-react';

interface QuickPickChipsProps {
  options: string[];
  value: string;
  onSelect: (option: string) => void;
  label?: string;
}

/**
 * Reusable single-select quick-pick chip bar paired with a free-text input
 * (e.g. headline/role, location, language). Clicking a chip fills the input;
 * users can still edit the text freely afterward.
 */
export const QuickPickChips: React.FC<QuickPickChipsProps> = ({
  options,
  value,
  onSelect,
  label = 'Chọn nhanh',
}) => {
  const normalizedValue = value.trim().toLowerCase();

  return (
    <div className="mt-2">
      {label && (
        <div className="mb-1.5 text-[10.5px] font-medium text-[#64748B]">{label}:</div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = normalizedValue === opt.toLowerCase();
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onSelect(opt)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                active
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#94A3B8] hover:bg-white hover:text-[#0F172A]'
              }`}
            >
              {active && <Check size={10} className="shrink-0" />}
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

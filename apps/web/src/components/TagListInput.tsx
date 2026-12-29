import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';

interface TagListInputProps {
  values: string[];
  onChange: (nextValues: string[]) => void;
  placeholder?: string;
}

/**
 * Reusable chip/tag editor for array fields (skills, languages).
 * Fixes the controlled-textarea comma-swallowing bug and provides
 * intuitive Enter / comma / paste / remove UX for all users.
 */
export const TagListInput: React.FC<TagListInputProps> = ({
  values,
  onChange,
  placeholder = 'Nhập rồi nhấn Enter hoặc dấu phẩy...',
}) => {
  const [draft, setDraft] = useState('');

  const commitRaw = (raw: string) => {
    const incoming = raw
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) {
      setDraft('');
      return;
    }
    const existingLower = new Set(values.map((v) => v.toLowerCase()));
    const merged = [...values];
    for (const item of incoming) {
      if (!existingLower.has(item.toLowerCase())) {
        merged.push(item);
        existingLower.add(item.toLowerCase());
      }
    }
    onChange(merged);
    setDraft('');
  };

  const removeAt = (idx: number) => {
    onChange(values.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2 rounded-md border border-[#CBD5E1] bg-white p-2 focus-within:border-[#2563EB]">
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {values.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                title={`Xóa "${item}"`}
                className="rounded text-[#60A5FA] hover:text-[#1D4ED8]"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <input
          value={draft}
          onChange={(e) => {
            const val = e.target.value;
            if (val.includes(',') || val.includes('\n')) {
              commitRaw(val);
            } else {
              setDraft(val);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitRaw(draft);
            } else if (e.key === 'Backspace' && draft === '' && values.length > 0) {
              removeAt(values.length - 1);
            }
          }}
          onBlur={() => {
            if (draft.trim()) commitRaw(draft);
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent px-1 py-0.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => commitRaw(draft)}
          disabled={!draft.trim()}
          title="Thêm mục"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]"
        >
          <Plus size={12} />
        </button>
      </div>
    </div>
  );
};

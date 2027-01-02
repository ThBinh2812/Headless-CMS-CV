import React, { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';

export interface TagSuggestionGroup {
  id: string;
  label: string;
  items: string[];
}

interface TagListInputProps {
  values: string[];
  onChange: (nextValues: string[]) => void;
  placeholder?: string;
  suggestionGroups?: TagSuggestionGroup[];
  suggestionHeading?: string;
}

/**
 * Reusable chip/tag editor for array fields (skills, languages).
 * Supports free-text entry (Enter / comma / paste) and optional categorized
 * quick-pick suggestion chips with 1-click toggle.
 */
export const TagListInput: React.FC<TagListInputProps> = ({
  values,
  onChange,
  placeholder = 'Nhập rồi nhấn Enter hoặc dấu phẩy...',
  suggestionGroups,
  suggestionHeading = 'Chọn nhanh thẻ gợi ý',
}) => {
  const [draft, setDraft] = useState('');
  const firstGroupId = suggestionGroups?.[0]?.id || '';
  const [activeGroupId, setActiveGroupId] = useState<string>(firstGroupId);

  useEffect(() => {
    if (firstGroupId) {
      setActiveGroupId(firstGroupId);
    }
  }, [firstGroupId]);

  const normalizedSet = new Set(values.map((v) => v.toLowerCase()));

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

  const toggleSuggestion = (item: string) => {
    const lower = item.toLowerCase();
    if (normalizedSet.has(lower)) {
      onChange(values.filter((v) => v.toLowerCase() !== lower));
    } else {
      onChange([...values, item]);
    }
  };

  const currentGroup =
    suggestionGroups?.find((g) => g.id === activeGroupId) || suggestionGroups?.[0];

  return (
    <div className="space-y-3">
      <div className="space-y-2 rounded-md border border-[#CBD5E1] bg-white p-2.5 focus-within:border-[#2563EB]">
        {values.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {values.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]"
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

      {suggestionGroups && suggestionGroups.length > 0 && currentGroup && (
        <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#334155]">{suggestionHeading}</span>
            {suggestionGroups.length > 1 && (
              <div className="flex flex-wrap gap-1">
                {suggestionGroups.map((group) => {
                  const isCurrent = group.id === currentGroup.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() => setActiveGroupId(group.id)}
                      className={`rounded-md px-2 py-1 text-[10.5px] font-medium transition ${
                        isCurrent
                          ? 'bg-[#131B36] text-white'
                          : 'bg-white text-[#475569] hover:bg-[#E2E8F0]/70 hover:text-[#0F172A]'
                      }`}
                    >
                      {group.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {currentGroup.items.map((item) => {
              const selected = normalizedSet.has(item.toLowerCase());
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleSuggestion(item)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    selected
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#2563EB]/60 hover:text-[#1D4ED8]'
                  }`}
                >
                  {selected ? (
                    <Check size={11} className="shrink-0" />
                  ) : (
                    <Plus size={11} className="shrink-0 text-[#94A3B8]" />
                  )}
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

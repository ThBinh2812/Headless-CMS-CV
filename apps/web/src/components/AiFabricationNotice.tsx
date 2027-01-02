import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AiFabricatedItem } from '@cv-cms/shared';
import { AlertTriangle, ChevronDown, ChevronUp, Database, ExternalLink, X } from 'lucide-react';

interface AiFabricationNoticeProps {
  items: AiFabricatedItem[];
  variant?: 'card' | 'banner' | 'compact';
  defaultExpanded?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
}

export const AiFabricationNotice: React.FC<AiFabricationNoticeProps> = ({
  items,
  variant = 'card',
  defaultExpanded = false,
  onDismiss,
  dismissLabel = 'Đã kiểm tra',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!items || items.length === 0) return null;

  const hasInventedContact = items.some((i) => i.kind === 'invented_contact');
  const summaryLabels = items.map((i) => i.label);

  if (variant === 'banner') {
    return (
      <div className="border-b border-[#FDE68A] bg-[#FFFBEB] text-xs text-[#92400E]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <AlertTriangle size={14} className="shrink-0 text-[#D97706]" />
            <span className="truncate leading-snug">
              AI đã tự điền/tạo mẫu <strong>{items.length} mục</strong> (
              {summaryLabels.slice(0, 4).join(', ')}
              {summaryLabels.length > 4 ? ` +${summaryLabels.length - 4}` : ''}) — hãy kiểm tra &
              sửa lại theo thông tin thật.
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-[#FCD34D] bg-white px-2 py-0.5 text-[11px] font-medium text-[#92400E] hover:bg-[#FEF3C7]"
            >
              <span>{expanded ? 'Thu gọn' : 'Xem chi tiết'}</span>
              {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
            </button>
            <Link
              to="/vault"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded border border-[#FCD34D] bg-white px-2 py-0.5 text-[11px] font-medium text-[#92400E] hover:bg-[#FEF3C7]"
            >
              <Database size={11} />
              <span>Hồ sơ gốc</span>
              <ExternalLink size={10} />
            </Link>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                title="Đánh dấu đã rà soát và ẩn thông báo này"
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#B45309] hover:bg-[#FEF3C7]"
              >
                <span>{dismissLabel}</span>
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {expanded && (
          <div className="border-t border-[#FDE68A]/70 bg-[#FFFDF5] px-4 py-2.5">
            <div className="mx-auto max-w-5xl space-y-1.5">
              {items.map((item, idx) => (
                <div
                  key={`${item.path}-${idx}`}
                  className="flex items-start gap-2 text-[11.5px] leading-relaxed text-[#78350F]"
                >
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                      item.kind === 'invented_contact'
                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                        : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span>{item.note}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-[11px] text-[#92400E]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle size={13} className="mt-0.5 shrink-0 text-[#D97706]" />
            <span>
              Lưu ý: CV vẫn còn <strong>{items.length} mục</strong> dùng nội dung AI tự điền/tạo
              mẫu (<strong>{summaryLabels.join(', ')}</strong>).
              {hasInventedContact
                ? ' Có thông tin liên hệ điền tạm — nên kiểm tra kỹ trước khi xuất PDF.'
                : ' Bạn có thể xuất thử hoặc quay lại chỉnh sửa trước.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 font-semibold underline hover:opacity-80"
          >
            {expanded ? 'Ẩn' : 'Chi tiết'}
          </button>
        </div>

        {expanded && (
          <ul className="mt-2 space-y-1 border-t border-[#FDE68A]/70 pt-2 text-[10.5px] text-[#78350F]">
            {items.map((item, idx) => (
              <li key={`${item.path}-${idx}`} className="flex items-start gap-1.5">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#D97706]" />
                <span>
                  <strong>{item.label}:</strong> {item.note}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // Default: 'card' inside CopilotPanel AI responses
  const visibleItems = expanded ? items : items.slice(0, 3);
  const hiddenCount = items.length - visibleItems.length;

  return (
    <div className="mt-2.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-2 text-[10.5px] leading-snug text-[#92400E]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-[#92400E]">
          <AlertTriangle size={12} className="shrink-0 text-[#D97706]" />
          <span>Lưu ý dữ liệu AI tự điền / tạo mẫu ({items.length})</span>
        </div>
        <Link
          to="/vault"
          target="_blank"
          rel="noreferrer"
          title="Mở Hồ sơ gốc trong tab mới để bổ sung thông tin thật"
          className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-[#B45309] underline hover:text-[#78350F]"
        >
          Hồ sơ gốc <ExternalLink size={9} />
        </Link>
      </div>

      <ul className="mt-1.5 space-y-1 text-[#78350F]">
        {visibleItems.map((item, idx) => (
          <li key={`${item.path}-${idx}`} className="flex items-start gap-1.5">
            <span
              className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                item.kind === 'invented_contact' ? 'bg-[#DC2626]' : 'bg-[#D97706]'
              }`}
            />
            <span>
              <strong className="text-[#92400E]">{item.label}:</strong> {item.note}
            </span>
          </li>
        ))}
      </ul>

      {items.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1.5 inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#B45309] hover:underline"
        >
          {expanded ? (
            <>
              Thu gọn <ChevronUp size={10} />
            </>
          ) : (
            <>
              Xem thêm {hiddenCount} mục cần rà soát <ChevronDown size={10} />
            </>
          )}
        </button>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  isSampleCollectionData,
  REPEATER_SOURCE_META,
  RepeaterDataSource,
} from '@cv-cms/shared';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { CollectionEntryForm } from '../../components/CollectionEntryForm';
import { Modal } from '../../components/Modal';
import { api } from '../../lib/api';
import { useCanvasStore } from '../../stores/canvas.store';
import { useToastStore } from '../../stores/toast.store';

interface CollectionListEditorProps {
  source: RepeaterDataSource;
}

/**
 * Clean 2-level UX for editing CV list collections (`experiences` | `projects` | `educations`):
 * - Inside the narrow Right Sidebar: crisp scannable summary + smart sample notice + "Chỉnh sửa danh sách" trigger.
 * - On click: opens a spacious centered Modal Dialog (`max-w-2xl`) reusing CollectionEntryForm.
 */
export const CollectionListEditor: React.FC<CollectionListEditorProps> = ({ source }) => {
  const { doc, updateCollectionItems } = useCanvasStore();
  const showToast = useToastStore((s) => s.show);

  const [modalOpen, setModalOpen] = useState(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  if (!doc) return null;

  const meta = REPEATER_SOURCE_META[source];
  const items: Record<string, any>[] = Array.isArray(doc.dataStore?.[source])
    ? doc.dataStore[source]
    : [];
  const isSample = isSampleCollectionData(doc.dataStore, source);

  const getItemKey = (item: Record<string, any>, idx: number) => item.id || `${source}_${idx}`;

  const getItemSummary = (item: Record<string, any>, idx: number) => {
    if (source === 'experiences') {
      return {
        title: item.role || item.company || `Kinh nghiệm #${idx + 1}`,
        sub: [item.company, item.period].filter(Boolean).join(' · '),
      };
    }
    if (source === 'projects') {
      return {
        title: item.name || `Dự án #${idx + 1}`,
        sub: [item.techStack, item.period].filter(Boolean).join(' · '),
      };
    }
    return {
      title: item.degree || item.school || `Học vấn #${idx + 1}`,
      sub: [item.school, item.period].filter(Boolean).join(' · '),
    };
  };

  const updateItemField = (index: number, field: string, value: any) => {
    const next = items.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item,
    );
    updateCollectionItems(source, next);
  };

  const addItem = () => {
    const newId = `${source.slice(0, 3)}_${Date.now().toString(36)}`;
    const blank =
      source === 'experiences'
        ? {
            id: newId,
            role: 'Vị trí mới',
            company: 'Tên công ty',
            period: '2025 – Hiện tại',
            bullets: ['Mô tả thành tích nổi bật của bạn tại đây.'],
          }
        : source === 'projects'
          ? {
              id: newId,
              name: 'Tên dự án mới',
              techStack: 'React · Node.js',
              period: '2026',
              bullets: ['Mô tả tính năng chính và kết quả đạt được.'],
            }
          : {
              id: newId,
              degree: 'Chuyên ngành / Bằng cấp',
              school: 'Tên trường',
              period: '2020 – 2024',
              details: 'GPA hoặc thành tích nổi bật',
            };

    updateCollectionItems(source, [...items, blank]);
    setExpandedItemId(newId);
    setModalOpen(true);
  };

  const removeItem = (index: number) => {
    const removedKey = getItemKey(items[index], index);
    const next = items.filter((_, idx) => idx !== index);
    updateCollectionItems(source, next);
    if (expandedItemId === removedKey) {
      const fallback = next[Math.max(0, index - 1)];
      setExpandedItemId(fallback ? getItemKey(fallback, Math.max(0, index - 1)) : null);
    }
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateCollectionItems(source, next);
  };

  const syncFromMasterProfile = async () => {
    setSyncing(true);
    try {
      const { data: profile } = await api.get('/profile');
      const col = (profile?.collections || []).find((c: any) => c.key === source);
      const mapped = (col?.entries || []).map((e: any) => ({
        id: e.id,
        tags: e.tags,
        sourceRef: e.sourceRef,
        ...(e.fields || {}),
      }));

      if (mapped.length === 0) {
        showToast({
          variant: 'info',
          message: `Hồ sơ gốc chưa có mục "${meta.label}" nào. Hãy mở Hồ sơ gốc để nhập hoặc bấm "Chỉnh sửa danh sách" để thêm trực tiếp.`,
        });
        return;
      }

      updateCollectionItems(source, mapped);
      setExpandedItemId(mapped[0] ? getItemKey(mapped[0], 0) : null);
      showToast({
        variant: 'success',
        message: `Đã nạp ${mapped.length} mục "${meta.label}" từ Hồ sơ gốc vào CV.`,
      });
    } catch (err: any) {
      showToast({
        variant: 'warning',
        message: `Không thể tải từ Hồ sơ gốc: ${err?.response?.data?.message || err.message}`,
      });
    } finally {
      setSyncing(false);
    }
  };

  const openModalAt = (itemKey?: string) => {
    if (itemKey) {
      setExpandedItemId(itemKey);
    } else if (items.length > 0) {
      setExpandedItemId(getItemKey(items[0], 0));
    } else {
      setExpandedItemId(null);
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-2">
      {isSample && (
        <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-[11px] leading-relaxed text-[#92400E]">
          <div className="flex items-start gap-1.5">
            <Info size={13} className="mt-0.5 shrink-0 text-[#D97706]" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[#78350F]">Đang hiển thị nội dung mẫu</div>
              <p className="mt-0.5 text-[10.5px] text-[#92400E]">
                Bạn có thể sửa trực tiếp hoặc cập nhật tại Hồ sơ gốc để dùng chung cho mọi CV.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={syncFromMasterProfile}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#F59E0B]/50 bg-white px-2 py-1 text-[10.5px] font-medium text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-50"
                >
                  <RefreshCw size={10} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'Đang tải...' : 'Lấy từ Hồ sơ gốc'}
                </button>
                <a
                  href="/vault"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-1 py-1 text-[10.5px] font-medium text-[#1D4ED8] hover:underline"
                >
                  Hồ sơ gốc <ExternalLink size={10} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-1">
        {items.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 text-center text-[11px] text-[#64748B]">
            Chưa có mục nào trong danh sách này.
          </div>
        ) : (
          items.map((item, idx) => {
            const itemKey = getItemKey(item, idx);
            const summary = getItemSummary(item, idx);
            return (
              <button
                key={itemKey}
                type="button"
                onClick={() => openModalAt(itemKey)}
                className="group flex w-full items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-medium text-[#0F172A]">
                    {summary.title}
                  </div>
                  {summary.sub && (
                    <div className="truncate text-[10px] text-[#64748B]">{summary.sub}</div>
                  )}
                </div>
                <Pencil
                  size={11}
                  className="shrink-0 text-[#94A3B8] transition group-hover:text-[#2563EB]"
                />
              </button>
            );
          })
        )}
      </div>

      <div className="flex gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => openModalAt()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-[#2563EB] bg-[#EFF6FF] py-1.5 text-[11px] font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
        >
          <Pencil size={11} /> Chỉnh sửa danh sách ({items.length})
        </button>
        {!isSample && (
          <button
            type="button"
            disabled={syncing}
            onClick={syncFromMasterProfile}
            title="Lấy dữ liệu mới nhất từ Hồ sơ gốc"
            className="flex items-center justify-center rounded-md border border-[#E2E8F0] bg-white px-2 text-[#475569] transition hover:border-[#CBD5E1] hover:bg-[#F8FAFC] hover:text-[#0F172A] disabled:opacity-50"
          >
            <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Chỉnh sửa ${meta.label}`}
        subtitle="Cập nhật trực tiếp lên trang CV và giữ nguyên định dạng trình bày."
        maxWidth="2xl"
        bodyClassName="space-y-3 bg-[#F8FAFC] p-5"
        headerRight={
          <>
            <button
              type="button"
              disabled={syncing}
              onClick={syncFromMasterProfile}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-2.5 text-[11.5px] font-medium text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-50"
            >
              <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
              <span>{syncing ? 'Đang tải...' : 'Lấy từ Hồ sơ gốc'}</span>
            </button>
            <a
              href="/vault"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#E2E8F0] bg-white px-2.5 text-[11.5px] font-medium text-[#2563EB] hover:bg-[#EFF6FF]"
            >
              <span>Hồ sơ gốc</span>
              <ExternalLink size={12} />
            </a>
          </>
        }
        footer={
          <>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              <Plus size={13} /> Thêm mục mới
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="whitespace-nowrap rounded-md bg-[#131B36] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              Xong
            </button>
          </>
        }
      >
        {isSample && (
          <div className="flex items-center gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
            <Info size={14} className="shrink-0 text-[#D97706]" />
            <span>
              Đây là <strong>nội dung mẫu</strong>. Chỉnh sửa trực tiếp bên dưới hoặc bấm{' '}
              <strong>Lấy từ Hồ sơ gốc</strong> để thay bằng thông tin thật của bạn.
            </span>
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-white py-10 text-center text-xs text-[#64748B]">
            Chưa có mục nào. Nhấn <strong>+ Thêm mục mới</strong> bên dưới để bắt đầu nhập.
          </div>
        ) : (
          items.map((item, idx) => {
            const itemKey = getItemKey(item, idx);
            const isOpen = expandedItemId === itemKey;
            const summary = getItemSummary(item, idx);

            return (
              <div
                key={itemKey}
                className={`overflow-hidden rounded-lg border bg-white transition ${
                  isOpen
                    ? 'border-[#2563EB] shadow-sm ring-2 ring-[#2563EB]/10'
                    : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
                }`}
              >
                <div
                  onClick={() => setExpandedItemId(isOpen ? null : itemKey)}
                  className={`flex cursor-pointer items-center justify-between gap-2 px-4 py-3 ${
                    isOpen ? 'border-b border-[#F1F5F9] bg-white' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="text-[#64748B]">
                      {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold ${
                        isOpen ? 'bg-[#2563EB] text-white' : 'bg-[#EFF6FF] text-[#1D4ED8]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-[#0F172A]">
                        {summary.title}
                      </div>
                      {!isOpen && summary.sub && (
                        <div className="truncate text-[11px] text-[#64748B]">{summary.sub}</div>
                      )}
                    </div>
                  </div>

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex shrink-0 items-center gap-1"
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      title="Đưa lên"
                      className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] disabled:opacity-30"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      title="Đưa xuống"
                      className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] disabled:opacity-30"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      title="Xóa mục này"
                      className="rounded p-1 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="p-4">
                    <CollectionEntryForm
                      source={source}
                      fields={item}
                      onChangeField={(field, val) => updateItemField(idx, field, val)}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </Modal>
    </div>
  );
};

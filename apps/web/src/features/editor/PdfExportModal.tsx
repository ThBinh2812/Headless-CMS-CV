import React, { useEffect, useMemo, useState } from 'react';
import { isSampleCollectionData, PAGE_DIMENSIONS } from '@cv-cms/shared';
import { AlertTriangle, Download, FileText, Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { Modal } from '../../components/Modal';
import { api } from '../../lib/api';
import { LoadedCvDocument } from '../../stores/canvas.store';
import { useToastStore } from '../../stores/toast.store';
import { StaticCvPages } from '../render/StaticCvPages';

interface PdfExportModalProps {
  open: boolean;
  onClose: () => void;
  doc: LoadedCvDocument;
  dirty: boolean;
  onEnsureSaved: (commitMessage: string) => Promise<void>;
}

function defaultFilenameFromTitle(title: string): string {
  const cleaned = (title || 'CV')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s_-]+/g, '')
    .trim()
    .replace(/\s+/g, '-');
  return cleaned || 'ModuCV-Resume';
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  onClose,
  doc,
  dirty,
  onEnsureSaved,
}) => {
  const showToast = useToastStore((s) => s.show);

  const [filename, setFilename] = useState('');
  const [pageSize, setPageSize] = useState<'A4' | 'LETTER'>('A4');
  const [scale, setScale] = useState<number>(1);
  const [printBackground, setPrintBackground] = useState(true);
  const [maskSensitive, setMaskSensitive] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(0.58);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFilename(defaultFilenameFromTitle(doc.title));
    setPageSize(doc.theme.pageSize === 'LETTER' ? 'LETTER' : 'A4');
    setScale(1);
    setPrintBackground(true);
    setMaskSensitive(false);
  }, [open, doc.title, doc.theme.pageSize]);

  const sampleSections = useMemo(() => {
    const names: string[] = [];
    if (isSampleCollectionData(doc.dataStore, 'experiences')) names.push('Kinh nghiệm');
    if (isSampleCollectionData(doc.dataStore, 'projects')) names.push('Dự án');
    if (isSampleCollectionData(doc.dataStore, 'educations')) names.push('Học vấn');
    return names;
  }, [doc.dataStore]);

  const dims = PAGE_DIMENSIONS[pageSize];

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      if (dirty) {
        await onEnsureSaved('Tự động lưu trước khi xuất PDF');
      }
      const cleanName = (filename.trim() || defaultFilenameFromTitle(doc.title)).replace(/\.pdf$/i, '');
      const res = await api.post(
        `/cvs/${doc._id}/export/pdf`,
        {
          filename: cleanName,
          pageSize,
          scale,
          printBackground,
          maskSensitive,
        },
        { responseType: 'blob' },
      );

      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanName}.pdf`;
      a.click();
      URL.revokeObjectURL(url);

      showToast({
        variant: 'success',
        message: `Đã xuất file "${cleanName}.pdf" (${pageSize}) thành công.`,
      });
      onClose();
    } catch (err: any) {
      let msg = 'Không thể xuất PDF. Vui lòng thử lại.';
      if (err?.response?.data instanceof Blob) {
        try {
          msg = JSON.parse(await err.response.data.text()).message || msg;
        } catch {
          // ignore
        }
      } else if (err?.response?.data?.message) {
        msg = err.response.data.message;
      }
      showToast({ variant: 'error', message: msg, durationMs: 5000 });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={exporting}
      title="Xem trước & Xuất PDF"
      subtitle="Bản xem trước khớp chính xác với file PDF chuẩn vector xuất ra (tự ẩn các ô trống & viền chọn)."
      maxWidth="5xl"
      bodyClassName="p-0"
    >
      <div className="grid max-h-[76vh] grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Live WYSIWYG Print Preview */}
        <div className="flex flex-col border-b border-[#E2E8F0] bg-[#E8EEF5] lg:col-span-8 lg:border-r lg:border-b-0">
          {/* Preview Mini Toolbar */}
          <div className="flex items-center justify-between border-b border-[#CBD5E1]/70 bg-[#F8FAFC] px-4 py-2 text-[11px] text-[#475569]">
            <div className="flex items-center gap-2">
              <FileText size={13} className="text-[#2563EB]" />
              <span className="font-semibold text-[#0F172A]">
                {doc.pages.length} trang · {pageSize}
              </span>
              <span className="text-[#94A3B8]">
                ({dims.width}×{dims.height}px)
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-1 py-0.5">
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                title="Thu nhỏ xem trước"
              >
                <ZoomOut size={12} />
              </button>
              <span className="w-9 text-center font-mono text-[10.5px] font-medium text-[#0F172A]">
                {Math.round(previewZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setPreviewZoom((z) => Math.min(0.95, Number((z + 0.1).toFixed(2))))}
                className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                title="Phóng to xem trước"
              >
                <ZoomIn size={12} />
              </button>
            </div>
          </div>

          {sampleSections.length > 0 && (
            <div className="flex items-center gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-[11px] text-[#92400E]">
              <AlertTriangle size={13} className="shrink-0 text-[#D97706]" />
              <span>
                Lưu ý: Các mục <strong>{sampleSections.join(', ')}</strong> vẫn đang dùng dữ liệu
                mẫu. Bạn vẫn có thể xuất thử hoặc quay lại chỉnh sửa trước.
              </span>
            </div>
          )}

          {/* Scaled Clean Static Pages */}
          <div className="studio-scroll flex-1 overflow-auto p-6">
            <div className="mx-auto flex flex-col items-center gap-6">
              {doc.pages.map((page, idx) => (
                <div key={page.id} className="flex flex-col items-center">
                  <div
                    style={{
                      width: `${Math.round(dims.width * previewZoom)}px`,
                      height: `${Math.round(dims.height * previewZoom)}px`,
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        transform: `scale(${previewZoom})`,
                        transformOrigin: 'top left',
                        width: `${dims.width}px`,
                        height: `${dims.height}px`,
                      }}
                    >
                      <StaticCvPages
                        doc={{ ...doc, pages: [page] }}
                        maskSensitive={maskSensitive}
                        inkSaver={!printBackground}
                        pageSizeOverride={pageSize}
                        contentScale={scale}
                        pageClassName="shadow-[0_6px_24px_rgba(15,23,42,0.16)]"
                      />
                    </div>
                  </div>
                  {doc.pages.length > 1 && (
                    <span className="mt-2 text-[10.5px] font-medium text-[#64748B]">
                      Trang {idx + 1} / {doc.pages.length}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT: Export Settings & Action */}
        <div className="flex flex-col justify-between bg-white p-5 text-xs lg:col-span-4">
          <div className="space-y-4">
            {/* Filename */}
            <div>
              <label className="mb-1.5 block font-semibold text-[#334155]">Tên file tải về</label>
              <div className="flex items-center overflow-hidden rounded-md border border-[#CBD5E1] focus-within:border-[#2563EB]">
                <input
                  value={filename}
                  disabled={exporting}
                  onChange={(e) => setFilename(e.target.value)}
                  placeholder="CV-Nguyen-Van-A"
                  className="h-9 min-w-0 flex-1 px-3 text-xs text-[#0F172A] focus:outline-none disabled:bg-[#F8FAFC]"
                />
                <span className="flex h-9 items-center border-l border-[#E2E8F0] bg-[#F8FAFC] px-2.5 font-mono text-[11px] text-[#64748B]">
                  .pdf
                </span>
              </div>
            </div>

            {/* Page Size */}
            <div>
              <label className="mb-1.5 block font-semibold text-[#334155]">Khổ giấy</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'A4', label: 'A4', sub: '210 × 297 mm' },
                    { id: 'LETTER', label: 'Letter', sub: '216 × 279 mm' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={exporting}
                    onClick={() => setPageSize(opt.id)}
                    className={`rounded-md border px-3 py-2 text-left transition ${
                      pageSize === opt.id
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div className="text-[10px] opacity-75">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Print Scale */}
            <div>
              <label className="mb-1.5 block font-semibold text-[#334155]">
                Tỷ lệ nội dung trên trang
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: 1, label: '100% (Chuẩn)' },
                  { value: 0.95, label: '95% (Gọn)' },
                  { value: 0.9, label: '90% (Vừa khít)' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={exporting}
                    onClick={() => setScale(opt.value)}
                    className={`rounded-md border px-2 py-1.5 text-center text-[11px] font-medium transition ${
                      scale === opt.value
                        ? 'border-[#131B36] bg-[#131B36] text-white'
                        : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Display Toggles */}
            <div className="space-y-2 border-t border-[#F1F5F9] pt-3">
              <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                Tùy chọn bản in
              </div>
              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <div>
                  <div className="font-medium text-[#0F172A]">Giữ màu nền & cột Sidebar</div>
                  <div className="mt-0.5 text-[10.5px] text-[#64748B]">
                    Tắt để chuyển sang chế độ nền trắng tiết kiệm mực in.
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={exporting}
                  checked={printBackground}
                  onChange={(e) => setPrintBackground(e.target.checked)}
                  className="mt-0.5 rounded border-[#CBD5E1]"
                />
              </label>

              <label className="flex cursor-pointer items-start justify-between gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <div>
                  <div className="font-medium text-[#0F172A]">Ẩn Email & SĐT nhạy cảm</div>
                  <div className="mt-0.5 text-[10.5px] text-[#64748B]">
                    Hữu ích khi đăng bản PDF công khai hoặc gửi mẫu ẩn danh.
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={exporting}
                  checked={maskSensitive}
                  onChange={(e) => setMaskSensitive(e.target.checked)}
                  className="mt-0.5 rounded border-[#CBD5E1]"
                />
              </label>
            </div>

            {/* Clear live progress while Playwright renders */}
            <AgentProgressCard
              active={exporting}
              label={
                dirty
                  ? 'Đang lưu CV & kết xuất PDF chuẩn vector...'
                  : 'Đang kết xuất PDF chuẩn vector bằng Playwright...'
              }
            />
          </div>

          {/* Action Footer */}
          <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#2563EB] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              <span>{exporting ? 'Đang tạo file PDF...' : 'Xuất file PDF'}</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={onClose}
              className="w-full rounded-md border border-[#CBD5E1] bg-white py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] disabled:opacity-40"
            >
              Quay lại chỉnh sửa
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

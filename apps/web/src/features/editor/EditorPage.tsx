import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { detectCvLanguage, getCvFabricatedItems, getCvLanguageMeta } from '@cv-cms/shared';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Download,
  FilePlus2,
  Grid,
  History,
  Loader2,
  PanelLeftOpen,
  PanelRightOpen,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AiFabricationNotice } from '../../components/AiFabricationNotice';
import { BrandLogo } from '../../components/AppNavbar';
import { LanguageFlagIcon } from '../../components/LanguageFlagIcon';
import { Modal } from '../../components/Modal';
import { api } from '../../lib/api';
import { LoadedCvDocument, useCanvasStore } from '../../stores/canvas.store';
import { confirmAction } from '../../stores/confirm.store';
import { useToastStore } from '../../stores/toast.store';
import { AddBlockModal } from './AddBlockModal';
import { EditorRightPanel } from './EditorRightPanel';
import { FreeformCanvas } from './FreeformCanvas';
import { LayerTreePanel } from './LayerTreePanel';
import { PdfExportModal } from './PdfExportModal';

export const EditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const {
    doc,
    selectedNodeId,
    leftSidebarCollapsed,
    rightSidebarCollapsed,
    zoom,
    showGrid,
    dirty,
    saving,
    saveError,
    translatingScope,
    past,
    future,
    loadDocument,
    saveDocument,
    swapCvLanguage,
    undo,
    redo,
    setZoom,
    toggleGrid,
    toggleLeftSidebar,
    toggleRightSidebar,
    dismissFabricatedNotices,
    triggerAiEntranceAnimation,
    updateMeta,
    updateNodeFrame,
    duplicateNode,
    deleteNode,
    addPage,
    deletePage,
  } = useCanvasStore();

  const showToast = useToastStore((s) => s.show);
  const [loading, setLoading] = useState(true);
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);

  const fabricatedItems = useMemo(
    () => (doc ? getCvFabricatedItems(doc.dataStore) : []),
    [doc],
  );
  const currentCvLang = useMemo(() => detectCvLanguage(doc), [doc]);
  const currentLangMeta = getCvLanguageMeta(currentCvLang);
  const nextSwapLang: 'vi' | 'en' = currentCvLang === 'vi' ? 'en' : 'vi';
  const nextSwapLabel = nextSwapLang === 'en' ? 'Tiếng Anh' : 'Tiếng Việt';

  const handleHeaderLanguageSwap = async () => {
    const res = await swapCvLanguage(nextSwapLang);
    if (res.ok) {
      showToast({
        variant: 'success',
        message: res.cached
          ? `Đã chuyển tức thì CV sang ${nextSwapLabel}.`
          : `AI đã dịch toàn bộ CV sang ${nextSwapLabel}. Bạn có thể nhấn Ctrl+Z nếu muốn hoàn tác.`,
      });
    } else if (res.error) {
      showToast({ variant: 'warning', message: res.error });
    }
  };

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get<LoadedCvDocument>(`/cvs/${id}`)
      .then(({ data }) => {
        loadDocument(data);
        if (searchParams.get('aiGenerated') === '1') {
          setTimeout(() => triggerAiEntranceAnimation(), 120);
          setSearchParams({}, { replace: true });
        }
      })
      .catch(() => navigate('/'))
      .finally(() => setLoading(false));
  }, [id, loadDocument, navigate]);

  const handleSave = async (commitMessage?: string) => {
    await saveDocument(commitMessage);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirty) {
          handleSave('Lưu chỉnh sửa thủ công');
        }
        return;
      }
      if (!selectedNodeId || !doc?.nodes[selectedNodeId]) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateNode(selectedNodeId);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteNode(selectedNodeId);
        return;
      }

      const sel = doc.nodes[selectedNodeId];
      if (sel.parentId !== null || sel.frame.locked) return;
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateNodeFrame(selectedNodeId, { x: sel.frame.x - step }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateNodeFrame(selectedNodeId, { x: sel.frame.x + step }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateNodeFrame(selectedNodeId, { y: sel.frame.y - step }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateNodeFrame(selectedNodeId, { y: sel.frame.y + step }, true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const openVersions = async () => {
    if (!doc) return;
    setShowVersions(true);
    const { data } = await api.get(`/cvs/${doc._id}/versions`);
    setVersions(data);
  };

  const restoreVersion = async (versionId: string) => {
    if (!doc) return;
    const { data } = await api.post(`/cvs/${doc._id}/versions/${versionId}/restore`);
    loadDocument(data);
    setShowVersions(false);
  };

  if (loading || !doc) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F5F7FB] text-xs text-[#64748B]">
        <Loader2 size={14} className="mr-2 animate-spin text-[#2563EB]" /> Đang tải...
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/public/${doc.visibility === 'public' ? doc.slug : doc.shareToken}`;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F1F5F9] text-[#0F172A]">
      {/* Deep Navy Professional Toolbar */}
      <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#1E294B] bg-[#131B36] px-4 text-white">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 text-xs font-semibold text-white/90 hover:text-white"
          >
            <ArrowLeft size={14} className="text-[#94A3B8]" />
            <BrandLogo size="sm" />
          </Link>
          <div className="h-4 w-px shrink-0 bg-white/15" />
          <div className="relative inline-grid min-w-[120px] max-w-[200px] items-center overflow-hidden lg:max-w-[260px] xl:max-w-[320px]">
            <span
              aria-hidden="true"
              className="invisible col-start-1 row-start-1 truncate whitespace-pre px-2.5 py-1 text-xs font-medium"
            >
              {doc.title || 'Tiêu đề CV'}
            </span>
            <input
              title={doc.title}
              value={doc.title}
              onChange={(e) => updateMeta({ title: e.target.value })}
              className="col-start-1 row-start-1 w-full min-w-0 truncate rounded border border-transparent bg-transparent px-2.5 py-1 text-xs font-medium text-white hover:border-white/20 focus:border-[#2563EB] focus:bg-[#0D1328] focus:outline-none"
            />
          </div>
          {saving ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#60A5FA]/35 bg-[#2563EB]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#BFDBFE]">
              <Loader2 size={10} className="animate-spin" />
              Đang lưu
            </span>
          ) : saveError ? (
            <span
              title={saveError}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#F87171]/40 bg-[#DC2626]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#FECACA]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" />
              Lỗi lưu
            </span>
          ) : dirty ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#FBBF24]/40 bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#FDE68A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
              Chưa lưu
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#34D399]/35 bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#6EE7B7]">
              <Check size={11} />
              Đã lưu
            </span>
          )}
        </div>

        {/* Center Canvas Controls */}
        <div className="flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-[#0E152B] px-1.5 py-0.5 text-white/80">
          <button
            onClick={undo}
            disabled={past.length === 0}
            title="Hoàn tác (Ctrl+Z)"
            className="rounded p-1.5 hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            <Undo2 size={13} />
          </button>
          <button
            onClick={redo}
            disabled={future.length === 0}
            title="Làm lại (Ctrl+Shift+Z)"
            className="rounded p-1.5 hover:bg-white/10 hover:text-white disabled:opacity-30"
          >
            <Redo2 size={13} />
          </button>
          <div className="mx-1 h-3.5 w-px bg-white/15" />
          <button
            onClick={() => setZoom(zoom - 0.1)}
            className="rounded p-1.5 hover:bg-white/10 hover:text-white"
          >
            <ZoomOut size={13} />
          </button>
          <span className="w-10 text-center font-mono text-[11px] text-white">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => setZoom(zoom + 0.1)}
            className="rounded p-1.5 hover:bg-white/10 hover:text-white"
          >
            <ZoomIn size={13} />
          </button>
          <div className="mx-1 h-3.5 w-px bg-white/15" />
          <button
            onClick={toggleGrid}
            title="Bật/tắt lưới căn chỉnh"
            className={`rounded p-1.5 ${showGrid ? 'bg-[#2563EB] text-white' : 'hover:bg-white/10 hover:text-white'}`}
          >
            <Grid size={13} />
          </button>
          <button
            onClick={addPage}
            title="Thêm trang A4"
            className="flex items-center gap-1 rounded px-2 py-1 text-[11px] hover:bg-white/10 hover:text-white"
          >
            <FilePlus2 size={13} /> Trang
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={openVersions}
            title="Lịch sử phiên bản"
            className="rounded-md border border-white/15 p-1.5 text-white/80 hover:border-white/30 hover:text-white"
          >
            <History size={14} />
          </button>
          <button
            onClick={() => setShowShareModal(true)}
            title="Chia sẻ"
            className="rounded-md border border-white/15 p-1.5 text-white/80 hover:border-white/30 hover:text-white"
          >
            <Share2 size={14} />
          </button>
          <button
            type="button"
            onClick={handleHeaderLanguageSwap}
            disabled={Boolean(translatingScope)}
            title={`Đang hiển thị ${currentLangMeta.label} — Bấm để chuyển nhanh CV sang ${nextSwapLabel}`}
            className={`flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
              translatingScope === 'full'
                ? 'border-[#60A5FA]/50 bg-[#2563EB]/25 text-[#BFDBFE]'
                : 'border-white/15 bg-white/5 text-white/90 hover:border-[#60A5FA]/60 hover:bg-white/10 hover:text-white'
            } disabled:opacity-60`}
          >
            {translatingScope === 'full' ? (
              <>
                <Loader2 size={12} className="animate-spin text-[#93C5FD]" />
                <span>Đang dịch...</span>
              </>
            ) : (
              <>
                <LanguageFlagIcon code={currentCvLang} size={15} />
                <span>{currentLangMeta.shortLabel}</span>
                <ArrowLeftRight size={11} className="text-[#94A3B8]" />
              </>
            )}
          </button>
          <button
            onClick={() => handleSave('Lưu chỉnh sửa thủ công')}
            disabled={saving || !dirty}
            title={dirty ? 'Lưu thay đổi (Ctrl+S)' : 'Tất cả thay đổi đã được lưu'}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              saving
                ? 'border-[#60A5FA]/40 bg-[#2563EB]/20 text-[#BFDBFE]'
                : dirty
                  ? 'border-[#60A5FA]/60 bg-[#2563EB]/25 text-white hover:bg-[#2563EB]/40'
                  : 'border-[#34D399]/30 bg-[#10B981]/10 text-[#6EE7B7] opacity-90'
            }`}
          >
            {saving ? (
              <>
                <Loader2 size={12} className="animate-spin" />
                Đang lưu...
              </>
            ) : dirty ? (
              <>
                <Save size={12} />
                Lưu
              </>
            ) : (
              <>
                <Check size={12} />
                Đã lưu
              </>
            )}
          </button>
          <button
            onClick={() => setShowPdfModal(true)}
            className="flex items-center gap-1.5 rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <Download size={13} />
            Xuất PDF
          </button>
        </div>
      </header>

      {/* Studio Workspace */}
      <div className="relative flex flex-1 overflow-hidden">
        {leftSidebarCollapsed ? (
          <button
            type="button"
            onClick={toggleLeftSidebar}
            title="Mở thanh Layers"
            className="absolute top-3 left-3 z-30 flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] shadow-sm hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <PanelLeftOpen size={14} /> Layers
          </button>
        ) : (
          <LayerTreePanel />
        )}

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#EDF1F7]">
          <AiFabricationNotice
            items={fabricatedItems}
            variant="banner"
            onDismiss={dismissFabricatedNotices}
          />
          <div className="flex-1 overflow-auto p-10">
            <div className="mx-auto flex flex-col items-center gap-10 pb-20">
              {doc.pages.map((page) => (
                <div key={page.id}>
                  <FreeformCanvas page={page} />
                  {doc.pages.length > 1 && (
                    <button
                      onClick={async () => {
                        const ok = await confirmAction({
                          title: `Xóa ${page.name}?`,
                          description:
                            'Toàn bộ khối nằm trên trang A4 này sẽ bị xóa khỏi bản CV hiện tại (bạn vẫn có thể nhấn Ctrl+Z để hoàn tác).',
                          confirmLabel: 'Xóa trang',
                          variant: 'danger',
                        });
                        if (ok) deletePage(page.id);
                      }}
                      className="mt-2 flex items-center gap-1 text-[11px] text-[#64748B] hover:text-[#DC2626]"
                    >
                      <Trash2 size={11} /> Xóa {page.name}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </main>

        {rightSidebarCollapsed ? (
          <button
            type="button"
            onClick={toggleRightSidebar}
            title="Mở bảng Thuộc tính & Trợ lý AI"
            className="absolute top-3 right-3 z-30 flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] shadow-sm hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <PanelRightOpen size={14} /> Thuộc tính
          </button>
        ) : (
          <EditorRightPanel />
        )}
      </div>

      {/* VERSIONS MODAL (using shared Modal) */}
      <Modal
        open={showVersions}
        onClose={() => setShowVersions(false)}
        title="Lịch sử phiên bản"
        maxWidth="md"
      >
        <button
          onClick={async () => {
            const nextVer = (versions[0]?.versionNumber ?? doc.version) + 1;
            await handleSave(`Lưu mốc v${nextVer}`);
            const { data } = await api.get(`/cvs/${doc._id}/versions`);
            setVersions(data);
          }}
          className="mb-3 w-full rounded-md bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
        >
          + Lưu bản ghi hiện tại
        </button>
        <div className="max-h-72 divide-y divide-[#F1F5F9] overflow-y-auto rounded-md border border-[#E2E8F0]">
          {versions.map((v) => (
            <div key={v._id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <div className="font-medium leading-snug text-[#0F172A]">
                  v{v.versionNumber} · {v.commitMessage}
                </div>
                <div className="mt-0.5 text-[11px] text-[#64748B]">
                  {new Date(v.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
              <button
                onClick={() => restoreVersion(v._id)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#CBD5E1] px-2.5 py-1 text-[11px] font-medium text-[#0F172A] hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
              >
                <RotateCcw size={11} className="shrink-0" /> Khôi phục
              </button>
            </div>
          ))}
        </div>
      </Modal>

      {/* SHARE MODAL (using shared Modal) */}
      <Modal
        open={showShareModal}
        onClose={() => setShowShareModal(false)}
        title="Chia sẻ CV"
        maxWidth="md"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[#334155]">Chế độ hiển thị</label>
            <select
              value={doc.visibility}
              onChange={(e) => updateMeta({ visibility: e.target.value as any })}
              className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-2 text-[#0F172A]"
            >
              <option value="private">Riêng tư</option>
              <option value="unlisted">Không công khai (chỉ người có link)</option>
              <option value="public">Công khai</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-[#334155]">
            <input
              type="checkbox"
              checked={doc.hideSensitiveOnPublic}
              onChange={(e) => updateMeta({ hideSensitiveOnPublic: e.target.checked })}
            />
            <span>Ẩn thông tin nhạy cảm (Email, SĐT) khi chia sẻ</span>
          </label>
          <div className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
            <div className="mb-1 text-[10px] text-[#64748B] uppercase">Đường dẫn chia sẻ</div>
            <div className="break-all font-mono text-[11px] text-[#0F172A]">{publicUrl}</div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-[#CBD5E1] px-3 py-1.5 text-[#334155] hover:border-[#0F172A]"
            >
              Xem trước
            </a>
            <button
              onClick={async () => {
                await handleSave();
                setShowShareModal(false);
              }}
              className="rounded-md bg-[#2563EB] px-4 py-1.5 font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Lưu
            </button>
          </div>
        </div>
      </Modal>
      {/* ADD BLOCK MODAL (mounted at root so '+' works even when left Layers sidebar is collapsed) */}
      <AddBlockModal />

      {/* PDF PREVIEW & EXPORT MODAL */}
      <PdfExportModal
        open={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        doc={doc}
        dirty={dirty}
        onEnsureSaved={handleSave}
      />
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  AiFabricatedItem,
  BLOCK_PRESETS,
  CanvasNode,
  getBindingDisplayLabel,
  PatchOperation,
  REPEATER_SOURCE_META,
  RepeaterDataSource,
} from '@cv-cms/shared';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { AiFabricationNotice } from '../../components/AiFabricationNotice';
import { FormattedMessage } from '../../components/FormattedMessage';
import { API_BASE_URL, getAccessToken } from '../../lib/api';
import { useCanvasStore } from '../../stores/canvas.store';
import { useToastStore } from '../../stores/toast.store';

const STARTER_PROMPTS = [
  'Tạo 1 CV Full-Stack Developer từ hồ sơ hiện có',
  'Chuyển CV sang bố cục 2 cột chuyên nghiệp',
  'Viết gọn và nổi bật hơn phần giới thiệu',
  'Đổi sang bảng màu Xanh Ngọc hiện đại',
];

function getProposalCardTitle(ops: PatchOperation[]): string {
  const hasBlueprint = ops.some((o) => o.op === 'apply_layout_blueprint');
  const dataCount = ops.filter(
    (o) =>
      o.op === 'update_data_store' &&
      o.path !== '_sampleCollections' &&
      o.path !== '_aiFabricatedFields',
  ).length;
  const hasTheme = ops.some((o) => o.op === 'update_theme');
  const hasAdd = ops.some((o) => o.op === 'add_node' || o.op === 'add_block_preset');
  const hasDelete = ops.some((o) => o.op === 'delete_node');
  const hasNodeEdit = ops.some(
    (o) => o.op === 'update_node' || o.op === 'move_resize_node' || o.op === 'reparent_node',
  );

  if (hasBlueprint && dataCount >= 2) return 'Dựng CV';
  if (hasBlueprint) return 'Đổi bố cục';
  if (hasTheme && !dataCount && !hasNodeEdit && !hasAdd && !hasDelete) return 'Đổi giao diện';
  if (dataCount > 0 && !hasNodeEdit && !hasAdd && !hasDelete && !hasTheme) return 'Cập nhật nội dung';
  if (hasAdd && !hasDelete && !hasNodeEdit) return 'Thêm khối';
  if (hasDelete && !hasAdd && !hasNodeEdit) return 'Xóa khối';
  return 'Chỉnh sửa CV';
}

function formatOpLabel(op: PatchOperation, nodes: Record<string, CanvasNode>): string | null {
  const getNodeName = (id: string | null | undefined) =>
    id && nodes[id]?.name ? `“${nodes[id].name}”` : 'khối nội dung';

  switch (op.op) {
    case 'apply_layout_blueprint':
      return `Bố cục: ${
        op.blueprint === 'two-column-sidebar'
          ? '2 cột Sidebar'
          : op.blueprint === 'two-column-balanced'
            ? '2 cột sáng cân bằng'
            : '1 cột cổ điển'
      }`;
    case 'add_block_preset': {
      const preset = BLOCK_PRESETS.find((p) => p.id === op.presetId);
      return `Thêm cụm “${preset?.label || 'Mục nội dung'}”`;
    }
    case 'reparent_node':
      return `Di chuyển ${getNodeName(op.nodeId)} vào ${
        op.targetParentId ? getNodeName(op.targetParentId) : 'Trang chính'
      }`;
    case 'update_data_store':
      if (op.path === '_sampleCollections' || op.path === '_aiFabricatedFields') return null;
      return `Cập nhật ${getBindingDisplayLabel(op.path)}`;
    case 'update_theme':
      return 'Đổi bảng màu / phông chữ';
    case 'update_target_job':
      return 'Lưu ngữ cảnh mô tả công việc (JD)';
    case 'update_node':
      return `Chỉnh sửa ${getNodeName(op.nodeId)}`;
    case 'move_resize_node':
      return `Đổi vị trí/kích thước ${getNodeName(op.nodeId)}`;
    case 'add_node':
      return `Thêm khối “${op.node.name}”`;
    case 'delete_node':
      return `Xóa ${getNodeName(op.nodeId)}`;
    default:
      return 'Cập nhật bố cục CV';
  }
}

interface CopilotMessage {
  role: 'user' | 'assistant';
  text: string;
  durationSec?: string;
  aborted?: boolean;
  versionSummary?: string;
  operations?: PatchOperation[];
  sampleCollections?: string[];
  fabricatedFields?: AiFabricatedItem[];
  savedVersion?: number;
  status?: 'pending' | 'applying' | 'accepted' | 'rejected';
}

export const CopilotPanel: React.FC = () => {
  const {
    doc,
    selectedNodeId,
    copilotFocusTick,
    applyAgentPatches,
    saveDocument,
    syncSavedMeta,
  } = useCanvasStore();
  const showToast = useToastStore((s) => s.show);

  const copilotInputRef = useRef<HTMLTextAreaElement | null>(null);
  const copilotAbortRef = useRef<AbortController | null>(null);
  const copilotStartRef = useRef<number>(0);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Agent đang phân tích yêu cầu...');
  const [liveSteps, setLiveSteps] = useState<string[]>([]);
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      role: 'assistant',
      text: 'Nhập yêu cầu tạo mới CV, chỉnh sửa nội dung, đổi bố cục hoặc dán link JD/GitHub. Trợ lý sẽ kết hợp Hồ sơ gốc và tự tạo mẫu cho các mục còn trống.',
    },
  ]);

  useEffect(() => {
    if (copilotFocusTick > 0) {
      copilotInputRef.current?.focus();
    }
  }, [copilotFocusTick]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, liveSteps, loading]);

  useEffect(() => {
    return () => {
      copilotAbortRef.current?.abort();
    };
  }, []);

  if (!doc) return null;

  const selectedNode = selectedNodeId ? doc.nodes[selectedNodeId] : null;

  const stopCopilot = (silent = false) => {
    if (copilotAbortRef.current) {
      copilotAbortRef.current.abort();
      copilotAbortRef.current = null;
    }
    setLoading(false);
    setLiveSteps([]);
    if (!silent) {
      const sec = ((Date.now() - copilotStartRef.current) / 1000).toFixed(1);
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: `Đã dừng xử lý theo yêu cầu của bạn (${sec}s). Bạn có thể nhập yêu cầu mới ngay.`,
          aborted: true,
        },
      ]);
    }
  };

  const handleApplyAndSave = async (idx: number, msg: CopilotMessage) => {
    if (!msg.operations?.length) return;
    setMessages((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, status: 'applying' } : item)),
    );

    applyAgentPatches(msg.operations);
    const commitMsg = msg.versionSummary || 'Cập nhật CV từ Trợ lý AI';
    const saveRes = await saveDocument(commitMsg);

    setMessages((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              status: 'accepted',
              savedVersion: saveRes.ok ? saveRes.version : undefined,
            }
          : item,
      ),
    );

    if (saveRes.ok) {
      showToast({
        variant: 'success',
        message: `Đã áp dụng & lưu phiên bản: ${commitMsg}`,
      });
    } else if (saveRes.error) {
      showToast({
        variant: 'warning',
        message: `Đã áp dụng lên Canvas nhưng chưa lưu được: ${saveRes.error}`,
      });
    }
  };

  const sendCopilot = async (overrideText?: string) => {
    const text = (overrideText ?? instruction).trim();
    if (!text) return;
    if (!overrideText) setInstruction('');

    if (loading && copilotAbortRef.current) {
      copilotAbortRef.current.abort();
      copilotAbortRef.current = null;
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: 'Đã dừng yêu cầu trước để xử lý yêu cầu mới.',
          aborted: true,
        },
      ]);
    }

    const controller = new AbortController();
    copilotAbortRef.current = controller;
    const startedAt = Date.now();
    copilotStartRef.current = startedAt;

    const history = messages
      .slice(1)
      .filter((m) => !m.aborted)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((m) => [...m, { role: 'user', text }]);
    setLoading(true);
    setLiveStatus('Khởi chạy LangChain Agent...');
    setLiveSteps([]);

    try {
      const res = await fetch(`${API_BASE_URL}/agent/cvs/${doc._id}/copilot/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getAccessToken()}`,
        },
        credentials: 'include',
        signal: controller.signal,
        body: JSON.stringify({
          instruction: text,
          selectedNodeId: selectedNodeId || undefined,
          autoApply: false,
          history,
          currentState: {
            title: doc.title,
            templateSlug: doc.templateSlug,
            theme: doc.theme,
            dataStore: doc.dataStore,
            pages: doc.pages,
            nodes: doc.nodes,
          },
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`Máy chủ trả về lỗi (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedResult = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (copilotAbortRef.current !== controller) return;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() || '';

        for (const chunk of chunks) {
          const eventMatch = /^event:\s*(.+)$/m.exec(chunk);
          const dataMatch = /^data:\s*(.+)$/m.exec(chunk);
          if (!dataMatch) continue;

          const eventName = eventMatch?.[1]?.trim() || 'message';
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === 'progress') {
            if (payload.detail) {
              setLiveStatus(payload.detail);
              setLiveSteps((prev) =>
                prev[prev.length - 1] === payload.detail ? prev : [...prev, payload.detail],
              );
            }
          } else if (eventName === 'error') {
            receivedResult = true;
            setMessages((m) => [
              ...m,
              {
                role: 'assistant',
                text: `Lỗi: ${payload.message || 'Không thể xử lý yêu cầu.'}`,
              },
            ]);
          } else if (eventName === 'result') {
            receivedResult = true;
            const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
            const ops: PatchOperation[] = Array.isArray(payload.operations)
              ? payload.operations
              : [];

            // Sync Header Saved badge immediately if Agent executed save_cv tool directly
            if (payload.saved && typeof payload.saved.version === 'number') {
              syncSavedMeta(payload.saved.version, payload.saved.title);
            }

            setMessages((m) => [
              ...m,
              {
                role: 'assistant',
                text: payload.explanation || 'Đã hoàn tất.',
                durationSec,
                versionSummary: payload.versionSummary || undefined,
                operations: ops,
                sampleCollections: Array.isArray(payload.sampleCollections)
                  ? payload.sampleCollections
                  : [],
                fabricatedFields: Array.isArray(payload.fabricatedFields)
                  ? payload.fabricatedFields
                  : [],
                savedVersion: payload.saved?.version,
                status: ops.length > 0 ? 'pending' : undefined,
              },
            ]);
          }
        }
      }

      if (!receivedResult && !controller.signal.aborted) {
        setMessages((m) => [
          ...m,
          {
            role: 'assistant',
            text: 'Kết nối luồng kết thúc sớm, vui lòng thử lại yêu cầu.',
          },
        ]);
      }
    } catch (err: any) {
      if (
        controller.signal.aborted ||
        err?.code === 'ERR_CANCELED' ||
        err?.name === 'CanceledError' ||
        err?.name === 'AbortError'
      ) {
        return;
      }
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: `Lỗi: ${err?.message || 'Không thể kết nối máy chủ AI.'}`,
        },
      ]);
    } finally {
      if (copilotAbortRef.current === controller) {
        copilotAbortRef.current = null;
        setLoading(false);
        setLiveSteps([]);
      }
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden text-xs">
      {selectedNode && (
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] text-[#475569]">
          Đang chọn: <span className="font-semibold text-[#0F172A]">{selectedNode.name}</span>
        </div>
      )}

      <div className="studio-scroll flex-1 space-y-3 overflow-y-auto p-3">
        {messages.map((m, idx) => {
          const visibleOpLabels = (m.operations || [])
            .map((op) => formatOpLabel(op, doc.nodes))
            .filter((label): label is string => Boolean(label));
          const isExpanded = Boolean(expandedCards[idx]);
          const shownLabels = isExpanded ? visibleOpLabels : visibleOpLabels.slice(0, 3);
          const hiddenCount = visibleOpLabels.length - shownLabels.length;

          if (m.role === 'user') {
            return (
              <div
                key={idx}
                className="ml-6 rounded-lg bg-[#131B36] px-3 py-2 text-white shadow-xs"
              >
                <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
              </div>
            );
          }

          return (
            <div
              key={idx}
              className={`rounded-lg border p-3 ${
                m.aborted
                  ? 'border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B]'
              }`}
            >
              <FormattedMessage text={m.text} className="text-[11.5px]" />

              {m.durationSec && (
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#94A3B8]">
                  <span className="font-mono">Hoàn tất trong {m.durationSec}s</span>
                  {m.savedVersion && !m.operations?.length && (
                    <span className="font-medium text-[#16A34A]">Đã lưu v{m.savedVersion}</span>
                  )}
                </div>
              )}

              {(() => {
                const noticeItems: AiFabricatedItem[] =
                  m.fabricatedFields && m.fabricatedFields.length > 0
                    ? m.fabricatedFields
                    : (m.sampleCollections || []).map((c) => ({
                        path: c,
                        label: REPEATER_SOURCE_META[c as RepeaterDataSource]?.label || c,
                        kind: 'sample_list' as const,
                        note: 'Đã điền nội dung mẫu sẵn vì Hồ sơ gốc đang trống — bấm trực tiếp trên CV để sửa.',
                      }));
                return <AiFabricationNotice items={noticeItems} variant="card" />;
              })()}

              {/* Clean Proposal Preview Card */}
              {m.operations && m.operations.length > 0 && (
                <div className="mt-2.5 overflow-hidden rounded-md border border-[#DBEAFE] bg-white shadow-2xs">
                  <div
                    title={m.versionSummary || undefined}
                    className="flex items-center justify-between gap-2 border-b border-[#EFF6FF] bg-[#F8FAFC] px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Sparkles size={12} className="shrink-0 text-[#2563EB]" />
                      <span className="whitespace-nowrap text-[11px] font-semibold text-[#0F172A]">
                        {getProposalCardTitle(m.operations)}
                      </span>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
                      {visibleOpLabels.length || m.operations.length} thay đổi
                    </span>
                  </div>

                  <div className="p-2.5">
                    {shownLabels.length > 0 && (
                      <ul className="space-y-1 text-[11px] text-[#475569]">
                        {shownLabels.map((label, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#2563EB]" />
                            <span>{label}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {visibleOpLabels.length > 3 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCards((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="mt-1.5 inline-flex items-center gap-0.5 text-[10.5px] font-medium text-[#2563EB] hover:underline focus:outline-none"
                      >
                        {isExpanded ? (
                          <>
                            Thu gọn <ChevronUp size={11} />
                          </>
                        ) : (
                          <>
                            Xem thêm {hiddenCount} thay đổi <ChevronDown size={11} />
                          </>
                        )}
                      </button>
                    )}

                    <div className="mt-2.5 border-t border-[#F1F5F9] pt-2">
                      {m.status === 'pending' && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleApplyAndSave(idx, m)}
                            className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#2563EB] py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#1D4ED8]"
                          >
                            <Check size={12} /> Áp dụng & Lưu
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMessages((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, status: 'rejected' } : item,
                                ),
                              )
                            }
                            className="flex items-center justify-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] text-[#475569] hover:text-[#0F172A]"
                          >
                            <X size={12} /> Bỏ
                          </button>
                        </div>
                      )}
                      {m.status === 'applying' && (
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#2563EB]">
                          <Loader2 size={12} className="animate-spin" />
                          Đang áp dụng & lưu phiên bản...
                        </div>
                      )}
                      {m.status === 'accepted' && (
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#16A34A]">
                          <span className="inline-flex items-center gap-1">
                            <Check size={12} /> Đã áp dụng & lưu
                          </span>
                          {m.savedVersion && (
                            <span className="font-mono text-[10px] text-[#64748B]">
                              v{m.savedVersion}
                            </span>
                          )}
                        </div>
                      )}
                      {m.status === 'rejected' && (
                        <div className="text-[11px] text-[#94A3B8]">Đã bỏ qua đề xuất này.</div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {messages.length === 1 && !loading && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Gợi ý nhanh
            </div>
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendCopilot(prompt)}
                className="block w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left text-[11px] text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
              >
                “{prompt}”
              </button>
            ))}
          </div>
        )}

        <AgentProgressCard
          active={loading}
          label={liveStatus}
          hint="Nhập yêu cầu mới để thay thế ngay"
          onStop={() => stopCopilot(false)}
        />

        {loading && liveSteps.length > 1 && (
          <div className="space-y-0.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2 text-[10.5px] text-[#64748B]">
            {liveSteps.slice(0, -1).map((step, i) => (
              <div key={i} className="truncate">
                ✓ {step}
              </div>
            ))}
          </div>
        )}

        <div ref={scrollBottomRef} />
      </div>

      <div className="border-t border-[#E2E8F0] p-2.5">
        <div className="flex gap-1.5">
          <textarea
            ref={copilotInputRef}
            rows={2}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendCopilot();
              }
            }}
            placeholder={
              loading
                ? 'Nhập yêu cầu mới để dừng lệnh cũ và chạy ngay...'
                : 'VD: Tạo 1 CV Full-Stack Developer, đổi bố cục, hoặc lưu CV...'
            }
            className="flex-1 resize-none rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
          {loading && !instruction.trim() ? (
            <button
              type="button"
              onClick={() => stopCopilot(false)}
              title="Dừng Agent"
              className="flex items-center justify-center rounded-md bg-[#DC2626] px-3 text-white hover:bg-[#B91C1C]"
            >
              <Square size={12} fill="currentColor" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => sendCopilot()}
              disabled={!instruction.trim()}
              title={loading ? 'Hủy lệnh cũ và gửi lệnh mới' : 'Gửi yêu cầu'}
              className="flex items-center justify-center rounded-md bg-[#2563EB] px-3 text-white hover:bg-[#1D4ED8] disabled:opacity-40"
            >
              <Send size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

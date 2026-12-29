import React, { useEffect, useRef, useState } from 'react';
import { CanvasNode, getBindingDisplayLabel, PatchOperation } from '@cv-cms/shared';
import { Check, Send, Square, X } from 'lucide-react';
import { AgentProgressCard } from '../../components/AgentProgressCard';
import { api } from '../../lib/api';
import { useCanvasStore } from '../../stores/canvas.store';

const STARTER_PROMPTS = [
  'Chuyển CV sang bố cục 2 cột chuyên nghiệp',
  'Viết gọn và nổi bật hơn phần giới thiệu',
  'Đổi sang bảng màu Xanh Ngọc hiện đại',
];

function formatOpLabel(op: PatchOperation, nodes: Record<string, CanvasNode>): string {
  const getNodeName = (id: string | null | undefined) =>
    (id && nodes[id]?.name) ? `“${nodes[id].name}”` : 'khối nội dung';

  switch (op.op) {
    case 'apply_layout_blueprint':
      return `Đổi bố cục: ${
        op.blueprint === 'two-column-sidebar'
          ? '2 cột Sidebar'
          : op.blueprint === 'two-column-balanced'
            ? '2 cột sáng cân bằng'
            : '1 cột chuẩn ATS'
      }`;
    case 'reparent_node':
      return `Di chuyển ${getNodeName(op.nodeId)} vào ${
        op.targetParentId ? getNodeName(op.targetParentId) : 'Trang chính'
      }`;
    case 'update_data_store':
      return `Cập nhật ${getBindingDisplayLabel(op.path)}`;
    case 'update_theme':
      return 'Cập nhật bảng màu / phông chữ';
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

export const CopilotPanel: React.FC = () => {
  const { doc, selectedNodeId, copilotFocusTick, applyAgentPatches } = useCanvasStore();

  const copilotInputRef = useRef<HTMLTextAreaElement | null>(null);
  const copilotAbortRef = useRef<AbortController | null>(null);
  const copilotStartRef = useRef<number>(0);

  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      text: string;
      durationSec?: string;
      aborted?: boolean;
      operations?: PatchOperation[];
      status?: 'pending' | 'accepted' | 'rejected';
    }>
  >([
    {
      role: 'assistant',
      text: 'Nhập yêu cầu chỉnh sửa nội dung, màu sắc hoặc đổi bố cục CV. Mọi thay đổi sẽ hiển thị để bạn xem và bấm Áp dụng.',
    },
  ]);

  useEffect(() => {
    if (copilotFocusTick > 0) {
      copilotInputRef.current?.focus();
    }
  }, [copilotFocusTick]);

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

    setMessages((m) => [...m, { role: 'user', text }]);
    setLoading(true);

    try {
      const { data } = await api.post(
        `/agent/cvs/${doc._id}/copilot`,
        {
          instruction: text,
          selectedNodeId: selectedNodeId || undefined,
          autoApply: false,
        },
        { signal: controller.signal },
      );

      if (copilotAbortRef.current !== controller) return;

      const durationSec = ((Date.now() - startedAt) / 1000).toFixed(1);
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: data.explanation || 'Đã hoàn tất.',
          durationSec,
          operations: data.operations || [],
          status: data.operations?.length ? 'pending' : undefined,
        },
      ]);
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
          text: `Lỗi: ${err?.response?.data?.message || err.message}`,
        },
      ]);
    } finally {
      if (copilotAbortRef.current === controller) {
        copilotAbortRef.current = null;
        setLoading(false);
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

      <div className="studio-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-md border p-2.5 ${
              m.role === 'user'
                ? 'ml-5 border-[#131B36] bg-[#131B36] text-white'
                : m.aborted
                  ? 'border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                  : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
            }`}
          >
            <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
            {m.durationSec && (
              <div className="mt-1 font-mono text-[10px] text-[#94A3B8]">
                Hoàn tất trong {m.durationSec}s
              </div>
            )}

            {m.operations && m.operations.length > 0 && (
              <div className="mt-2 border-t border-[#E2E8F0] pt-2">
                <ul className="mb-2 space-y-0.5 text-[10.5px] text-[#475569]">
                  {m.operations.map((op, i) => (
                    <li key={i}>• {formatOpLabel(op, doc.nodes)}</li>
                  ))}
                </ul>
                {m.status === 'pending' && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        applyAgentPatches(m.operations!);
                        setMessages((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, status: 'accepted' } : item,
                          ),
                        );
                      }}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md bg-[#2563EB] py-1 font-medium text-white hover:bg-[#1D4ED8]"
                    >
                      <Check size={12} /> Áp dụng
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
                      className="flex items-center justify-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[#475569] hover:text-[#0F172A]"
                    >
                      <X size={12} /> Bỏ
                    </button>
                  </div>
                )}
                {m.status === 'accepted' && (
                  <div className="text-[11px] font-medium text-[#16A34A]">Đã áp dụng.</div>
                )}
                {m.status === 'rejected' && (
                  <div className="text-[11px] text-[#94A3B8]">Đã bỏ qua.</div>
                )}
              </div>
            )}
          </div>
        ))}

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
          label="Agent đang phân tích & thiết kế..."
          hint="Nhập yêu cầu mới để thay thế ngay"
          onStop={() => stopCopilot(false)}
        />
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
                : 'VD: Đổi CV sang bố cục 2 cột đẹp mắt...'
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

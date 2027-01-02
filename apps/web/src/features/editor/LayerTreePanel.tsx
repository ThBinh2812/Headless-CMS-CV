import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CanvasNode, getNodeDragPolicy, isInsideRepeater } from '@cv-cms/shared';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Database,
  Eye,
  EyeOff,
  Layers,
  Lock,
  PanelLeftClose,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useCanvasStore } from '../../stores/canvas.store';
import { AddBlockModal } from './AddBlockModal';
import { NodeTypeIcon, SHORT_TYPE_LABELS } from './NodeTypeIcon';

export const LayerTreePanel: React.FC = () => {
  const {
    doc,
    activePageId,
    addBlockOpen,
    setAddBlockOpen,
    toggleLeftSidebar,
    selectedNodeId,
    hoveredNodeId,
    setSelectedNode,
    setHoveredNode,
    updateNodeFrame,
    reorderNodeZ,
    duplicateNode,
    deleteNode,
  } = useCanvasStore();

  const [panelWidth, setPanelWidth] = useState(268);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});

  const startPanelResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = panelWidth;
    const onMove = (evt: MouseEvent) => {
      setPanelWidth(Math.max(232, Math.min(420, startW + (evt.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const activePage = doc?.pages.find((p) => p.id === activePageId) || doc?.pages[0];

  const rootLayerIds = useMemo(() => {
    if (!doc || !activePage) return [];
    return activePage.rootNodeIds.filter((id) => Boolean(doc.nodes[id]));
  }, [doc, activePage]);

  if (!doc) return null;

  const toggleCollapse = (id: string) =>
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const renderLayerNode = (nodeId: string, depth: number): React.ReactNode => {
    const node: CanvasNode | undefined = doc.nodes[nodeId];
    if (!node) return null;

    const childIds = [
      ...(node.childrenIds || []).filter((cid) => Boolean(doc.nodes[cid])),
      ...(node.itemTemplateRootId && doc.nodes[node.itemTemplateRootId]
        ? [node.itemTemplateRootId]
        : []),
    ];
    const hasChildren = childIds.length > 0;
    const isCollapsed =
      collapsedIds[node.id] !== undefined ? collapsedIds[node.id] : node.type === 'Repeater';
    const isSelected = selectedNodeId === node.id;
    const isHovered = hoveredNodeId === node.id;
    const isHidden = node.frame.visible === false;
    const inRepeater = isInsideRepeater(doc.nodes, node.id);
    const canReorder = getNodeDragPolicy(doc.nodes, node.id).draggable;

    return (
      <div key={node.id}>
        <div
          title={`${node.name} (${SHORT_TYPE_LABELS[node.type]})`}
          onClick={() => setSelectedNode(node.id)}
          onMouseEnter={() => setHoveredNode(node.id)}
          onMouseLeave={() => {
            if (hoveredNodeId === node.id) setHoveredNode(null);
          }}
          style={{ paddingLeft: `${10 + depth * 13}px` }}
          className={`group relative flex h-7 cursor-pointer items-stretch text-[12px] transition-colors ${
            isSelected
              ? 'bg-[#EFF6FF] font-medium text-[#1D4ED8]'
              : isHovered
                ? 'bg-[#F8FAFC] text-[#0F172A]'
                : 'text-[#334155] hover:bg-[#F8FAFC]'
          } ${isHidden ? 'opacity-45' : ''}`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(node.id);
                }}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
              >
                {isCollapsed ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
              </button>
            ) : (
              <span className="w-3 shrink-0" />
            )}

            <NodeTypeIcon
              type={node.type}
              className={
                isSelected
                  ? 'text-[#2563EB]'
                  : node.type === 'Container'
                    ? 'text-[#64748B]'
                    : node.type === 'Repeater'
                      ? 'text-[#0284C7]'
                      : 'text-[#94A3B8]'
              }
            />
            <span className="truncate">{node.name}</span>
          </div>

          <div
            className={`flex w-[78px] shrink-0 items-center justify-end border-l px-2 text-[10.5px] font-normal ${
              isSelected
                ? 'border-[#DBEAFE] text-[#3B82F6]'
                : 'border-[#F1F5F9] text-[#94A3B8]'
            }`}
          >
            <span className="truncate group-hover:hidden">{SHORT_TYPE_LABELS[node.type]}</span>
          </div>

          <div
            className={`absolute right-1.5 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded px-1 py-0.5 shadow-xs group-hover:flex ${
              isSelected ? 'bg-[#EFF6FF]' : 'bg-white/95'
            }`}
          >
            {canReorder && (
              <>
                <button
                  type="button"
                  title="Đưa lên"
                  onClick={(e) => {
                    e.stopPropagation();
                    reorderNodeZ(node.id, 'up');
                  }}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  title="Đưa xuống"
                  onClick={(e) => {
                    e.stopPropagation();
                    reorderNodeZ(node.id, 'down');
                  }}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                >
                  <ArrowDown size={11} />
                </button>
              </>
            )}
            {!inRepeater && (
              <button
                type="button"
                title={node.frame.locked ? 'Mở khóa' : 'Khóa'}
                onClick={(e) => {
                  e.stopPropagation();
                  updateNodeFrame(node.id, { locked: !node.frame.locked }, true);
                }}
                className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
              >
                {node.frame.locked ? <Lock size={11} /> : <Unlock size={11} />}
              </button>
            )}
            <button
              type="button"
              title={isHidden ? 'Hiện' : 'Ẩn'}
              onClick={(e) => {
                e.stopPropagation();
                updateNodeFrame(node.id, { visible: isHidden }, true);
              }}
              className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
            >
              {isHidden ? <EyeOff size={11} /> : <Eye size={11} />}
            </button>
            {!inRepeater && (
              <>
                <button
                  type="button"
                  title="Nhân bản"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicateNode(node.id);
                  }}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                >
                  <Copy size={11} />
                </button>
                <button
                  type="button"
                  title="Xóa"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNode(node.id);
                  }}
                  className="rounded p-0.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                >
                  <Trash2 size={11} />
                </button>
              </>
            )}
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div>{childIds.map((cid) => renderLayerNode(cid, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <aside
      style={{ width: `${panelWidth}px` }}
      className="relative flex h-full shrink-0 flex-col border-r border-[#E2E8F0] bg-white"
    >
      <div
        onMouseDown={startPanelResize}
        title="Kéo để thay đổi độ rộng thanh Layers"
        className="absolute top-0 right-0 bottom-0 z-20 w-1 cursor-col-resize hover:bg-[#2563EB]/40"
      />

      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#0F172A] uppercase">
          <Layers size={13} className="text-[#475569]" />
          <span>Layers</span>
        </div>

        <div className="flex items-center gap-1">
          <Link
            to="/vault"
            target="_blank"
            rel="noreferrer"
            title="Mở Hồ sơ gốc (tab mới)"
            aria-label="Mở Hồ sơ gốc"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#475569] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
          >
            <Database size={13} />
          </Link>

          <button
            type="button"
            onClick={() => setAddBlockOpen(!addBlockOpen)}
            title="Thêm khối, cột hoặc mục CV mới"
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              addBlockOpen
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            <Plus size={12} />
            <span>Thêm</span>
          </button>

          <button
            type="button"
            onClick={toggleLeftSidebar}
            title="Thu gọn thanh Layers"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <PanelLeftClose size={14} />
          </button>
        </div>
      </div>

      <AddBlockModal />

      <div className="studio-scroll flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-stretch border-b border-[#E2E8F0] bg-white text-[10px] font-semibold tracking-wider text-[#94A3B8] uppercase">
          <span className="flex-1 px-3 py-1.5">Layer</span>
          <span className="w-[78px] shrink-0 border-l border-[#F1F5F9] px-2 py-1.5 text-right">
            Loại
          </span>
        </div>

        <div
          onClick={() => setSelectedNode(null)}
          className={`flex h-7 cursor-pointer items-stretch pl-2.5 text-[12px] transition-colors ${
            selectedNodeId === null
              ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
              : 'font-medium text-[#0F172A] hover:bg-[#F8FAFC]'
          }`}
        >
          <span className="flex min-w-0 flex-1 items-center gap-1.5 pr-2">
            <ChevronDown size={11} className="shrink-0 text-[#64748B]" />
            <span className="truncate">{activePage?.name || 'Trang A4'}</span>
          </span>
          <span
            className={`flex w-[78px] shrink-0 items-center justify-end border-l px-2 text-[10.5px] font-normal ${
              selectedNodeId === null
                ? 'border-[#DBEAFE] text-[#3B82F6]'
                : 'border-[#F1F5F9] text-[#94A3B8]'
            }`}
          >
            Trang
          </span>
        </div>

        <div className="pb-4">{rootLayerIds.map((id) => renderLayerNode(id, 1))}</div>
      </div>
    </aside>
  );
};

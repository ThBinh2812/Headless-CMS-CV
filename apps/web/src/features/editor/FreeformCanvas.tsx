import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  canDropIntoContainer,
  CanvasNode,
  CanvasPage,
  extractSingleDataPath,
  getNodeDragPolicy,
  NodeDragPolicy,
  PAGE_DIMENSIONS,
} from '@cv-cms/shared';
import { Copy, GripVertical, Lock, MessageSquare, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { FlowDropInstruction, useCanvasStore } from '../../stores/canvas.store';
import { useToastStore } from '../../stores/toast.store';
import { CvNodeRenderer, InteractiveCanvasHandlers } from '../render/CvNodeRenderer';

interface SnapGuide {
  orientation: 'v' | 'h';
  pos: number;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const SNAP_THRESHOLD = 5;
const MIN_VISIBLE_PX = 48;

export const FreeformCanvas: React.FC<{ page: CanvasPage }> = ({ page }) => {
  const {
    doc,
    selectedNodeId,
    hoveredNodeId,
    activePageId,
    zoom,
    showGrid,
    flowDrag,
    aiHighlightedNodeIds,
    aiHighlightedPaths,
    aiRenderOrderMap,
    aiRenderActive,
    aiLayoutTransitionTick,
    setSelectedNode,
    setHoveredNode,
    setActivePage,
    setRightPanelTab,
    toggleCopilotForNode,
    setFlowDrag,
    updateNodeFrame,
    updateNodeFields,
    updateBoundDataValue,
    dropFlowNode,
    duplicateNode,
    deleteNode,
    commitHistory,
  } = useCanvasStore();

  const showToast = useToastStore((s) => s.show);
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [isFreeformDragging, setIsFreeformDragging] = useState(false);
  const [freeformGhost, setFreeformGhost] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [selectedRootHeight, setSelectedRootHeight] = useState<number>(80);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const rootDomMap = useRef<Record<string, HTMLDivElement | null>>({});

  const dims = PAGE_DIMENSIONS[doc?.theme.pageSize || 'A4'];

  const sortedNodes = useMemo(() => {
    if (!doc) return [];
    return page.rootNodeIds
      .map((id) => doc.nodes[id])
      .filter((n): n is CanvasNode => Boolean(n && n.frame?.visible !== false))
      .sort((a, b) => (a.frame.zIndex ?? 1) - (b.frame.zIndex ?? 1));
  }, [doc, page.rootNodeIds]);

  const selectedRootNode = useMemo(() => {
    if (!doc || !selectedNodeId) return null;
    const n = doc.nodes[selectedNodeId];
    if (!n || n.parentId !== null || n.pageId !== page.id) return null;
    return n;
  }, [doc, selectedNodeId, page.id]);

  // Measure actual rendered height of selected root node when frame.height === 'auto'
  useLayoutEffect(() => {
    if (!selectedRootNode) return;
    if (typeof selectedRootNode.frame.height === 'number') {
      setSelectedRootHeight(selectedRootNode.frame.height);
      return;
    }
    const el = rootDomMap.current[selectedRootNode.id];
    if (el) {
      setSelectedRootHeight(Math.max(24, Math.round(el.offsetHeight)));
    }
  }, [selectedRootNode, doc]);

  if (!doc) return null;

  const getSnapTargets = (excludeId: string) => {
    const xs = [0, 24, 48, dims.width / 2, dims.width - 48, dims.width - 24, dims.width];
    const ys = [0, 24, 36, 48, dims.height / 2, dims.height - 48, dims.height];

    for (const n of sortedNodes) {
      if (n.id === excludeId) continue;
      xs.push(n.frame.x, n.frame.x + n.frame.width, n.frame.x + n.frame.width / 2);
      ys.push(n.frame.y);
      if (typeof n.frame.height === 'number') {
        ys.push(n.frame.y + n.frame.height);
      }
    }
    return { xs, ys };
  };

  const handleBlockedDrag = (
    node: CanvasNode,
    policy: Extract<NodeDragPolicy, { draggable: false }>,
  ) => {
    if (policy.code === 'locked') {
      showToast({
        variant: 'warning',
        message: policy.reason,
        dedupeKey: `blocked:${node.id}`,
        action: {
          label: 'Mở khóa',
          onClick: () => updateNodeFrame(node.id, { locked: false }, true),
        },
      });
      return;
    }

    showToast({
      variant: 'info',
      message: policy.reason,
      dedupeKey: `blocked:${node.id}`,
      action: policy.suggestParentId
        ? {
            label: 'Chọn cụm cha',
            onClick: () => setSelectedNode(policy.suggestParentId!),
          }
        : undefined,
    });
  };

  const handleQuickEditNode = (node: CanvasNode) => {
    if (node.type === 'Heading' || node.type === 'Text') {
      if (!node.frame.locked) {
        setEditingNodeId(node.id);
      }
    } else {
      setSelectedNode(node.id);
      setRightPanelTab('inspector');
    }
  };

  /**
   * Smooth 4-Way Flow Dragging (Vertical Reorder + Horizontal Side-by-Side Row Placement)
   */
  const startFlowDrag = (
    e: React.MouseEvent | MouseEvent,
    node: CanvasNode,
    element: HTMLElement | null,
  ) => {
    const policy = getNodeDragPolicy(doc.nodes, node.id);
    if (policy.mode !== 'flow_item' || !node.parentId) return;
    const rect = element?.getBoundingClientRect();
    const draggedHeight = rect ? Math.round(rect.height / zoom) : 54;
    const sourceParent = doc.nodes[node.parentId];
    const initialIdx = sourceParent ? Math.max(0, sourceParent.childrenIds.indexOf(node.id)) : 0;

    let latestDrop: FlowDropInstruction = {
      kind: 'reorder',
      targetParentId: node.parentId,
      targetIndex: initialIdx,
    };

    setFlowDrag({
      draggedNodeId: node.id,
      sourceParentId: node.parentId,
      draggedName: node.name,
      draggedHeight,
      targetParentId: node.parentId,
      targetIndex: initialIdx,
      sideTargetNodeId: null,
      sidePlacement: null,
      pointerX: e.clientX,
      pointerY: e.clientY,
    });

    const allowHorizontalDrop = policy.scope === 'child' && node.type !== 'Repeater';

    const computeDropTarget = (
      clientX: number,
      clientY: number,
    ): {
      instruction: FlowDropInstruction;
      targetParentId: string | null;
      targetIndex: number;
      sideTargetNodeId: string | null;
      sidePlacement: 'left' | 'right' | null;
    } => {
      const containerEls = Array.from(
        document.querySelectorAll<HTMLElement>('[data-flow-container-id]'),
      );

      const candidates = containerEls
        .map((el) => ({
          id: el.dataset.flowContainerId || '',
          direction: el.dataset.flowDirection === 'row' ? ('row' as const) : ('column' as const),
          el,
          rect: el.getBoundingClientRect(),
        }))
        .filter((c) => {
          if (!c.id || !canDropIntoContainer(doc.nodes, node.id, c.id)) return false;
          return (
            clientX >= c.rect.left - 24 &&
            clientX <= c.rect.right + 24 &&
            clientY >= c.rect.top - 28 &&
            clientY <= c.rect.bottom + 48
          );
        });

      const chosen =
        candidates.sort((a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height)[0] ||
        null;

      if (!chosen) {
        return {
          instruction: latestDrop,
          targetParentId: latestDrop.kind === 'reorder' ? latestDrop.targetParentId : null,
          targetIndex: latestDrop.kind === 'reorder' ? latestDrop.targetIndex : 0,
          sideTargetNodeId: latestDrop.kind === 'beside' ? latestDrop.targetNodeId : null,
          sidePlacement: latestDrop.kind === 'beside' ? latestDrop.side : null,
        };
      }

      const childEls = Array.from(
        chosen.el.querySelectorAll<HTMLElement>(`:scope > [data-flow-item-id]`),
      ).filter((el) => el.dataset.flowItemId !== node.id);

      if (chosen.direction === 'row') {
        let insertIdx = childEls.length;
        for (let i = 0; i < childEls.length; i++) {
          const r = childEls[i].getBoundingClientRect();
          if (clientX < r.left + r.width / 2) {
            insertIdx = i;
            break;
          }
        }
        return {
          instruction: { kind: 'reorder', targetParentId: chosen.id, targetIndex: insertIdx },
          targetParentId: chosen.id,
          targetIndex: insertIdx,
          sideTargetNodeId: null,
          sidePlacement: null,
        };
      }

      if (allowHorizontalDrop) {
        for (const childEl of childEls) {
          const cid = childEl.dataset.flowItemId || '';
          const sibNode = doc.nodes[cid];
          if (!sibNode || sibNode.type === 'Container' || sibNode.type === 'Repeater') continue;

          const r = childEl.getBoundingClientRect();
          if (clientY >= r.top + 4 && clientY <= r.bottom - 4 && r.width > 40) {
            const relX = (clientX - r.left) / r.width;
            if (relX >= 0 && relX < 0.25) {
              return {
                instruction: { kind: 'beside', targetNodeId: cid, side: 'left' },
                targetParentId: chosen.id,
                targetIndex: 0,
                sideTargetNodeId: cid,
                sidePlacement: 'left',
              };
            }
            if (relX > 0.75 && relX <= 1) {
              return {
                instruction: { kind: 'beside', targetNodeId: cid, side: 'right' },
                targetParentId: chosen.id,
                targetIndex: 0,
                sideTargetNodeId: cid,
                sidePlacement: 'right',
              };
            }
          }
        }
      }

      let insertIdx = childEls.length;
      for (let i = 0; i < childEls.length; i++) {
        const r = childEls[i].getBoundingClientRect();
        if (clientY < r.top + r.height / 2) {
          insertIdx = i;
          break;
        }
      }

      return {
        instruction: { kind: 'reorder', targetParentId: chosen.id, targetIndex: insertIdx },
        targetParentId: chosen.id,
        targetIndex: insertIdx,
        sideTargetNodeId: null,
        sidePlacement: null,
      };
    };

    const onMove = (moveEvt: MouseEvent) => {
      const target = computeDropTarget(moveEvt.clientX, moveEvt.clientY);
      latestDrop = target.instruction;

      setFlowDrag({
        draggedNodeId: node.id,
        sourceParentId: node.parentId!,
        draggedName: node.name,
        draggedHeight,
        targetParentId: target.targetParentId,
        targetIndex: target.targetIndex,
        sideTargetNodeId: target.sideTargetNodeId,
        sidePlacement: target.sidePlacement,
        pointerX: moveEvt.clientX,
        pointerY: moveEvt.clientY,
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      dropFlowNode(node.id, latestDrop);
      setFlowDrag(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  /**
   * Free-form (x, y) Dragging for top-level Canvas elements (Columns, Shapes, Images, etc.)
   * Clamps safely so the block always stays reachable on the A4 sheet.
   */
  const startFreeformDrag = (
    e: React.MouseEvent,
    node: CanvasNode,
    domEl: HTMLDivElement | null,
  ) => {
    if (e.button !== 0 || editingNodeId === node.id) return;
    e.stopPropagation();
    setActivePage(page.id);
    setSelectedNode(node.id);

    if (node.frame.locked) {
      const startX = e.clientX;
      const startY = e.clientY;
      let warned = false;
      const onLockedMove = (mv: MouseEvent) => {
        if (!warned && Math.hypot(mv.clientX - startX, mv.clientY - startY) >= 8) {
          warned = true;
          cleanupLocked();
          const policy = getNodeDragPolicy(doc.nodes, node.id);
          if (!policy.draggable) handleBlockedDrag(node, policy);
        }
      };
      const cleanupLocked = () => {
        window.removeEventListener('mousemove', onLockedMove);
        window.removeEventListener('mouseup', cleanupLocked);
      };
      window.addEventListener('mousemove', onLockedMove);
      window.addEventListener('mouseup', cleanupLocked);
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const originX = node.frame.x;
    const originY = node.frame.y;
    const nodeW = node.frame.width;
    const measuredH =
      typeof node.frame.height === 'number'
        ? node.frame.height
        : Math.max(48, Math.round((domEl?.getBoundingClientRect().height || 80) / zoom));
    const targets = getSnapTargets(node.id);
    let hasMoved = false;

    const onMove = (moveEvt: MouseEvent) => {
      const dx = (moveEvt.clientX - startX) / zoom;
      const dy = (moveEvt.clientY - startY) / zoom;
      if (!hasMoved && Math.hypot(dx, dy) > 3) {
        hasMoved = true;
        commitHistory();
        setIsFreeformDragging(true);
        setFreeformGhost({ x: originX, y: originY, width: nodeW, height: measuredH });
      }
      if (!hasMoved) return;

      let nextX = Math.round(originX + dx);
      let nextY = Math.round(originY + dy);
      const activeGuides: SnapGuide[] = [];

      if (!moveEvt.altKey) {
        for (const tx of targets.xs) {
          if (Math.abs(nextX - tx) <= SNAP_THRESHOLD) {
            nextX = Math.round(tx);
            activeGuides.push({ orientation: 'v', pos: tx });
            break;
          }
          if (Math.abs(nextX + nodeW - tx) <= SNAP_THRESHOLD) {
            nextX = Math.round(tx - nodeW);
            activeGuides.push({ orientation: 'v', pos: tx });
            break;
          }
          if (Math.abs(nextX + nodeW / 2 - tx) <= SNAP_THRESHOLD) {
            nextX = Math.round(tx - nodeW / 2);
            activeGuides.push({ orientation: 'v', pos: tx });
            break;
          }
        }

        for (const ty of targets.ys) {
          if (Math.abs(nextY - ty) <= SNAP_THRESHOLD) {
            nextY = Math.round(ty);
            activeGuides.push({ orientation: 'h', pos: ty });
            break;
          }
        }
      }

      // Safe clamping so a block can never be dragged completely off-paper and become unreachable
      nextX = Math.max(-nodeW + MIN_VISIBLE_PX, Math.min(dims.width - MIN_VISIBLE_PX, nextX));
      nextY = Math.max(
        node.frame.height === 'auto' ? 0 : -measuredH + MIN_VISIBLE_PX,
        Math.min(dims.height - MIN_VISIBLE_PX, nextY),
      );

      setGuides(activeGuides);
      updateNodeFrame(node.id, { x: nextX, y: nextY }, false);
    };

    const onUp = () => {
      setGuides([]);
      setFreeformGhost(null);
      setIsFreeformDragging(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResize = (
    e: React.MouseEvent,
    node: CanvasNode,
    handle: ResizeHandle,
    domEl: HTMLDivElement | null,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    if (node.frame.locked) return;

    commitHistory();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = node.frame.x;
    const origY = node.frame.y;
    const origW = node.frame.width;
    const origH =
      typeof node.frame.height === 'number'
        ? node.frame.height
        : Math.round((domEl?.getBoundingClientRect().height || 60) / zoom);

    const onMove = (moveEvt: MouseEvent) => {
      const dx = (moveEvt.clientX - startX) / zoom;
      const dy = (moveEvt.clientY - startY) / zoom;

      let x = origX;
      let y = origY;
      let width = origW;
      let height: number | 'auto' = node.frame.height;

      if (handle.includes('e')) {
        width = Math.max(40, Math.round(origW + dx));
      }
      if (handle.includes('w')) {
        const nextW = Math.max(40, Math.round(origW - dx));
        x = Math.round(origX + (origW - nextW));
        width = nextW;
      }
      if (handle.includes('s')) {
        height = Math.max(24, Math.round(origH + dy));
      }
      if (handle.includes('n')) {
        const nextH = Math.max(24, Math.round(origH - dy));
        y = Math.round(origY + (origH - nextH));
        height = nextH;
      }

      updateNodeFrame(node.id, { x, y, width, height }, false);
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const interactiveHandlers: InteractiveCanvasHandlers = {
    selectedNodeId,
    hoveredNodeId,
    editingNodeId,
    flowDrag,
    aiHighlightedNodeIds,
    aiHighlightedPaths,
    aiRenderOrderMap,
    onSelectNode: (nid) => {
      setActivePage(page.id);
      setSelectedNode(nid);
    },
    onHoverNode: (nid) => setHoveredNode(nid),
    onDoubleClickNode: (nid) => {
      const n = doc.nodes[nid];
      if (n && (n.type === 'Heading' || n.type === 'Text') && !n.frame.locked) {
        setEditingNodeId(nid);
      }
    },
    onQuickEditNode: handleQuickEditNode,
    onToggleCopilot: (nid) => toggleCopilotForNode(nid),
    onDuplicateNode: (nid) => duplicateNode(nid),
    onDeleteNode: (nid) => deleteNode(nid),
    onInlineTextChange: (node, newValue) => {
      const singlePath = extractSingleDataPath(node.binding || node.content);
      if (singlePath) {
        updateBoundDataValue(singlePath, newValue, false);
      } else {
        updateNodeFields(node.id, { content: newValue });
      }
    },
    onInlineBlur: () => setEditingNodeId(null),
    onStartFlowDrag: startFlowDrag,
    onBlockedDrag: handleBlockedDrag,
  };

  const isPageActive = activePageId === page.id;

  return (
    <div className="flex flex-col items-center gap-2 pt-3">
      <div className="flex w-full items-center justify-between px-0.5 text-[11px] text-[#64748B]">
        <div className="flex items-center gap-2">
          <span className={isPageActive ? 'font-semibold text-[#0F172A]' : ''}>
            {page.name} · {doc.theme.pageSize}
          </span>
          {aiRenderActive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-medium text-[#1D4ED8] ring-1 ring-[#BFDBFE]">
              <Sparkles size={10} className="animate-pulse" />
              Đang render bố cục AI...
            </span>
          )}
        </div>
        <span className="font-mono text-[10px]">
          {dims.width}×{dims.height}px
        </span>
      </div>

      {/* Scaled wrapper */}
      <div
        style={{
          width: `${dims.width * zoom}px`,
          height: `${dims.height * zoom}px`,
          position: 'relative',
        }}
      >
        <div
          style={{
            width: `${dims.width}px`,
            height: `${dims.height}px`,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            position: 'relative',
          }}
        >
          {/* LAYER 1: Clipped A4 Paper Content (matches PDF print output 1:1) */}
          <div
            key={`paper-anim-${aiLayoutTransitionTick}`}
            ref={pageRef}
            data-a4-paper="true"
            onMouseDown={() => {
              setActivePage(page.id);
              setSelectedNode(null);
              setEditingNodeId(null);
            }}
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: page.background || '#FFFFFF',
              position: 'relative',
              overflow: 'hidden',
            }}
            className={`${aiLayoutTransitionTick > 0 ? 'ai-page-reveal ' : ''}shadow-[0_4px_20px_rgba(15,23,42,0.10)] ${
              isPageActive ? 'ring-1 ring-[#2563EB]/60' : 'ring-1 ring-[#CBD5E1]'
            }`}
          >
            {showGrid && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(37,99,235,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.06) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                  zIndex: 0,
                }}
              />
            )}

            {freeformGhost && (
              <div
                className="pointer-events-none absolute"
                style={{
                  left: `${freeformGhost.x}px`,
                  top: `${freeformGhost.y}px`,
                  width: `${freeformGhost.width}px`,
                  height: `${freeformGhost.height}px`,
                  border: '1.5px dashed #94A3B8',
                  backgroundColor: 'rgba(148, 163, 184, 0.08)',
                  zIndex: 2,
                }}
              />
            )}

            {aiRenderActive && (
              <div
                key={`scanline-${aiLayoutTransitionTick}`}
                className="ai-render-scanline"
                aria-hidden="true"
              />
            )}

            {sortedNodes.map((node) => {
              const rootRenderOrder = aiRenderOrderMap[node.id];
              const animateRootBlock = rootRenderOrder !== undefined;
              return (
                <div
                  key={node.id}
                  ref={(el) => {
                    rootDomMap.current[node.id] = el;
                  }}
                  onMouseDown={(e) => startFreeformDrag(e, node, rootDomMap.current[node.id])}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    interactiveHandlers.onDoubleClickNode(node.id);
                  }}
                  style={{
                    ...(animateRootBlock
                      ? ({
                          '--ai-delay': `${Math.min(rootRenderOrder * 44, 960)}ms`,
                        } as React.CSSProperties)
                      : undefined),
                    position: 'absolute',
                    left: `${node.frame.x}px`,
                    top: `${node.frame.y}px`,
                    width: `${node.frame.width}px`,
                    height: node.frame.height === 'auto' ? 'auto' : `${node.frame.height}px`,
                    transform: node.frame.rotation ? `rotate(${node.frame.rotation}deg)` : undefined,
                    zIndex: node.frame.zIndex ?? 1,
                    cursor: node.frame.locked ? 'not-allowed' : 'default',
                  }}
                  className={`select-none ${animateRootBlock ? 'ai-block-render ' : ''}${
                    selectedNodeId !== node.id
                      ? 'hover:outline hover:outline-1 hover:outline-[#2563EB]/45'
                      : ''
                  }`}
                >
                  <CvNodeRenderer nodeId={node.id} doc={doc} interactive={interactiveHandlers} />
                </div>
              );
            })}

            {/* Smart alignment snap guides */}
            {guides.map((g, idx) =>
              g.orientation === 'v' ? (
                <div
                  key={`v-${idx}`}
                  className="pointer-events-none absolute top-0 bottom-0"
                  style={{ left: `${g.pos}px`, width: '1px', backgroundColor: '#E11D48', zIndex: 9999 }}
                />
              ) : (
                <div
                  key={`h-${idx}`}
                  className="pointer-events-none absolute left-0 right-0"
                  style={{ top: `${g.pos}px`, height: '1px', backgroundColor: '#E11D48', zIndex: 9999 }}
                />
              ),
            )}
          </div>

          {/* LAYER 2: Unclipped Root Selection Overlay (Border Drag + 8 Resize Handles + Floating Toolbar)
              Sits ABOVE overflow:hidden so handles and toolbar NEVER get clipped at y=0 or page edges! */}
          {selectedRootNode && !flowDrag && editingNodeId !== selectedRootNode.id && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                overflow: 'visible',
                pointerEvents: 'none',
                zIndex: 2000,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: `${selectedRootNode.frame.x}px`,
                  top: `${selectedRootNode.frame.y}px`,
                  width: `${selectedRootNode.frame.width}px`,
                  height: `${selectedRootHeight}px`,
                  transform: selectedRootNode.frame.rotation
                    ? `rotate(${selectedRootNode.frame.rotation}deg)`
                    : undefined,
                  outline: '1.5px solid #2563EB',
                  pointerEvents: 'none',
                }}
              >
                {/* 4 Interactive Border Drag Strips — grab any edge to drag smoothly even when children fill the box */}
                {!selectedRootNode.frame.locked && (
                  <>
                    <div
                      onMouseDown={(e) =>
                        startFreeformDrag(e, selectedRootNode, rootDomMap.current[selectedRootNode.id])
                      }
                      title="Nắm viền để kéo"
                      style={{
                        position: 'absolute',
                        top: -5,
                        left: 10,
                        right: 10,
                        height: 10,
                        cursor: 'grab',
                        pointerEvents: 'auto',
                      }}
                    />
                    <div
                      onMouseDown={(e) =>
                        startFreeformDrag(e, selectedRootNode, rootDomMap.current[selectedRootNode.id])
                      }
                      title="Nắm viền để kéo"
                      style={{
                        position: 'absolute',
                        bottom: -5,
                        left: 10,
                        right: 10,
                        height: 10,
                        cursor: 'grab',
                        pointerEvents: 'auto',
                      }}
                    />
                    <div
                      onMouseDown={(e) =>
                        startFreeformDrag(e, selectedRootNode, rootDomMap.current[selectedRootNode.id])
                      }
                      title="Nắm viền để kéo"
                      style={{
                        position: 'absolute',
                        top: 10,
                        bottom: 10,
                        left: -5,
                        width: 10,
                        cursor: 'grab',
                        pointerEvents: 'auto',
                      }}
                    />
                    <div
                      onMouseDown={(e) =>
                        startFreeformDrag(e, selectedRootNode, rootDomMap.current[selectedRootNode.id])
                      }
                      title="Nắm viền để kéo"
                      style={{
                        position: 'absolute',
                        top: 10,
                        bottom: 10,
                        right: -5,
                        width: 10,
                        cursor: 'grab',
                        pointerEvents: 'auto',
                      }}
                    />
                  </>
                )}

                {/* Contextual Floating Toolbar — always visible above the block even at y = 0 */}
                {!isFreeformDragging && (
                  <div
                    onMouseDown={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      top: '-30px',
                      left: '0px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '3px 7px',
                      borderRadius: '4px',
                      backgroundColor: '#131B36',
                      color: '#FFFFFF',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.25)',
                      pointerEvents: 'auto',
                    }}
                  >
                    <span
                      onMouseDown={(e) =>
                        startFreeformDrag(e, selectedRootNode, rootDomMap.current[selectedRootNode.id])
                      }
                      title="Nắm kéo di chuyển"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        cursor: selectedRootNode.frame.locked ? 'not-allowed' : 'grab',
                      }}
                    >
                      {selectedRootNode.frame.locked ? (
                        <Lock size={10} color="#FBBF24" />
                      ) : (
                        <GripVertical size={11} color="#60A5FA" />
                      )}
                      <span>{selectedRootNode.name}</span>
                    </span>

                    <span style={{ width: 1, height: 12, background: 'rgba(255,255,255,0.2)' }} />

                    <button
                      type="button"
                      onClick={() => handleQuickEditNode(selectedRootNode)}
                      title="Chỉnh sửa nhanh"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: '#E2E8F0',
                        padding: '2px',
                        cursor: 'pointer',
                      }}
                    >
                      <Pencil size={11} />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCopilotForNode(selectedRootNode.id)}
                      title="Bật/tắt Trợ lý AI cho khối này"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        background: '#2563EB',
                        border: 'none',
                        color: '#FFFFFF',
                        padding: '1px 6px',
                        borderRadius: '3px',
                        fontSize: '10px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <MessageSquare size={10} /> AI
                    </button>

                    <button
                      type="button"
                      onClick={() => duplicateNode(selectedRootNode.id)}
                      title="Nhân bản"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: '#CBD5E1',
                        padding: '2px',
                        cursor: 'pointer',
                      }}
                    >
                      <Copy size={11} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteNode(selectedRootNode.id)}
                      title="Xóa khối"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: 'transparent',
                        border: 'none',
                        color: '#FDA4AF',
                        padding: '2px',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}

                {/* 8 Unclipped Resize Handles */}
                {!selectedRootNode.frame.locked &&
                  HANDLES.map((h) => (
                    <div
                      key={h.key}
                      onMouseDown={(e) =>
                        startResize(e, selectedRootNode, h.key, rootDomMap.current[selectedRootNode.id])
                      }
                      style={{
                        position: 'absolute',
                        width: 9,
                        height: 9,
                        borderRadius: 1,
                        backgroundColor: '#FFFFFF',
                        border: '1.5px solid #2563EB',
                        cursor: h.cursor,
                        pointerEvents: 'auto',
                        ...h.style,
                      }}
                    />
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Drag Ghost following cursor during smooth Flow drag */}
      {flowDrag && (
        <div
          className="pointer-events-none fixed z-[9999] flex items-center gap-2 rounded-md border border-[#2563EB] bg-[#131B36] px-3 py-2 text-xs font-semibold text-white shadow-xl"
          style={{
            left: `${flowDrag.pointerX + 14}px`,
            top: `${flowDrag.pointerY + 12}px`,
          }}
        >
          <GripVertical size={13} className="text-[#60A5FA]" />
          <span>{flowDrag.draggedName}</span>
        </div>
      )}
    </div>
  );
};

const HANDLES: Array<{ key: ResizeHandle; style: React.CSSProperties; cursor: string }> = [
  { key: 'nw', style: { top: -5, left: -5 }, cursor: 'nwse-resize' },
  { key: 'n', style: { top: -5, left: 'calc(50% - 4.5px)' }, cursor: 'ns-resize' },
  { key: 'ne', style: { top: -5, right: -5 }, cursor: 'nesw-resize' },
  { key: 'e', style: { top: 'calc(50% - 4.5px)', right: -5 }, cursor: 'ew-resize' },
  { key: 'se', style: { bottom: -5, right: -5 }, cursor: 'nwse-resize' },
  { key: 's', style: { bottom: -5, left: 'calc(50% - 4.5px)' }, cursor: 'ns-resize' },
  { key: 'sw', style: { bottom: -5, left: -5 }, cursor: 'nesw-resize' },
  { key: 'w', style: { top: 'calc(50% - 4.5px)', left: -5 }, cursor: 'ew-resize' },
];

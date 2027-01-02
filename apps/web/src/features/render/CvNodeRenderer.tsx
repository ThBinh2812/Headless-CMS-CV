import React from 'react';
import {
  CanvasNode,
  CvDocumentState,
  extractSingleDataPath,
  getBindingPlaceholder,
  getNodeDragPolicy,
  getValueByPath,
  NodeDragPolicy,
  resolveBindingValue,
  resolveColorToken,
} from '@cv-cms/shared';
import {
  ChevronRight,
  Copy,
  Github,
  Globe,
  GripVertical,
  Linkedin,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Trash2,
} from 'lucide-react';
import { FlowDragState } from '../../stores/canvas.store';

export interface InteractiveCanvasHandlers {
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  editingNodeId: string | null;
  flowDrag: FlowDragState | null;
  aiHighlightedNodeIds: string[];
  aiHighlightedPaths: string[];
  aiRenderOrderMap: Record<string, number>;
  onSelectNode: (nodeId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
  onDoubleClickNode: (nodeId: string) => void;
  onQuickEditNode: (node: CanvasNode) => void;
  onToggleCopilot: (nodeId: string) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onInlineTextChange: (node: CanvasNode, newValue: string) => void;
  onInlineBlur: () => void;
  onStartFlowDrag: (e: React.MouseEvent | MouseEvent, node: CanvasNode, element: HTMLElement | null) => void;
  onBlockedDrag: (node: CanvasNode, policy: Extract<NodeDragPolicy, { draggable: false }>) => void;
}

interface CvNodeRendererProps {
  nodeId: string;
  doc: CvDocumentState;
  itemContext?: Record<string, any>;
  maskSensitive?: boolean;
  interactive?: InteractiveCanvasHandlers;
}

function ContactIcon({ icon, color, size }: { icon: string; color: string; size: number }) {
  const props = { size, color, strokeWidth: 2, className: 'shrink-0' };
  switch (icon) {
    case 'mail':
      return <Mail {...props} />;
    case 'phone':
      return <Phone {...props} />;
    case 'map-pin':
      return <MapPin {...props} />;
    case 'github':
      return <Github {...props} />;
    case 'linkedin':
      return <Linkedin {...props} />;
    default:
      return <Globe {...props} />;
  }
}

export const CvNodeRenderer: React.FC<CvNodeRendererProps> = ({
  nodeId,
  doc,
  itemContext,
  maskSensitive = false,
  interactive,
}) => {
  const node: CanvasNode | undefined = doc.nodes[nodeId];
  if (!node || node.frame?.visible === false) return null;

  const { theme, dataStore } = doc;
  const props = node.props || {};
  const resolveOpts = { maskSensitive, itemContext };

  const rawExpr = node.binding || node.content || '';
  const singlePath = extractSingleDataPath(rawExpr);
  const resolved = resolveBindingValue(rawExpr, dataStore, resolveOpts);
  const isEditorMode = Boolean(interactive && !itemContext);
  const isInlineEditing = Boolean(interactive && interactive.editingNodeId === node.id && !itemContext);

  switch (node.type) {
    case 'Shape': {
      const bg = resolveColorToken(props.background, theme, theme.tokens.colors.primary);
      const borderColor = resolveColorToken(props.borderColor, theme, 'transparent');
      const borderWidth = Number(props.borderWidth || 0);
      const radius = props.shape === 'ellipse' ? '50%' : `${Number(props.radius || 0)}px`;
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            backgroundColor: bg,
            border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderRadius: radius,
            opacity: props.opacity ?? 1,
          }}
        />
      );
    }

    case 'Divider': {
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.accent);
      const thickness = Number(props.thickness || 2);
      const style = String(props.style || 'solid');
      return (
        <div
          style={{
            width: '100%',
            borderTop: `${thickness}px ${style} ${color}`,
            height: 0,
          }}
        />
      );
    }

    case 'Heading': {
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.primary);
      const textStyle: React.CSSProperties = {
        fontFamily: theme.tokens.fonts.heading,
        fontSize: `${Number(props.fontSize || 18)}px`,
        fontWeight: Number(props.fontWeight || 700),
        color,
        textAlign: (props.align as any) || 'left',
        letterSpacing: props.letterSpacing ? `${props.letterSpacing}px` : undefined,
        textTransform: props.uppercase ? 'uppercase' : 'none',
        lineHeight: Number(props.lineHeight || 1.25),
        wordBreak: 'break-word',
      };

      if (isInlineEditing && interactive) {
        const singlePath = extractSingleDataPath(node.binding || node.content);
        const displayVal = singlePath ? String(resolved ?? '') : (node.content ?? '');
        return (
          <textarea
            autoFocus
            value={displayVal}
            onChange={(e) => interactive.onInlineTextChange(node, e.target.value)}
            onBlur={interactive.onInlineBlur}
            onMouseDown={(e) => e.stopPropagation()}
            rows={2}
            style={{
              ...textStyle,
              width: '100%',
              background: 'rgba(37, 99, 235, 0.08)',
              outline: '1.5px solid #2563EB',
              resize: 'none',
            }}
          />
        );
      }

      const textVal = String(resolved ?? '').trim();
      if (!textVal) {
        if (!isEditorMode) return null;
        return (
          <div style={{ ...textStyle, opacity: 0.45, fontStyle: 'italic', fontWeight: 500 }}>
            {getBindingPlaceholder(singlePath, node.name)}
          </div>
        );
      }
      return <div style={textStyle}>{String(resolved ?? '')}</div>;
    }

    case 'Text': {
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.text);
      const textStyle: React.CSSProperties = {
        fontFamily: theme.tokens.fonts.body,
        fontSize: `${Number(props.fontSize || 12)}px`,
        fontWeight: Number(props.fontWeight || 400),
        color,
        textAlign: (props.align as any) || 'left',
        lineHeight: Number(props.lineHeight || 1.5),
        fontStyle: props.italic ? 'italic' : 'normal',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      };

      if (isInlineEditing && interactive) {
        const displayVal = singlePath ? String(resolved ?? '') : (node.content ?? '');
        return (
          <textarea
            autoFocus
            value={displayVal}
            onChange={(e) => interactive.onInlineTextChange(node, e.target.value)}
            onBlur={interactive.onInlineBlur}
            onMouseDown={(e) => e.stopPropagation()}
            rows={4}
            style={{
              ...textStyle,
              width: '100%',
              background: 'rgba(37, 99, 235, 0.08)',
              outline: '1.5px solid #2563EB',
              resize: 'vertical',
            }}
          />
        );
      }

      const textVal = String(resolved ?? '').trim();
      if (!textVal) {
        if (!isEditorMode) return null;
        return (
          <div style={{ ...textStyle, opacity: 0.48, fontStyle: 'italic' }}>
            {getBindingPlaceholder(singlePath, node.name)}
          </div>
        );
      }
      return <div style={textStyle}>{String(resolved ?? '')}</div>;
    }

    case 'RichText': {
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.text);
      const bulletColor = resolveColorToken(props.bulletColor, theme, theme.tokens.colors.accent);
      const lines: string[] = Array.isArray(resolved)
        ? resolved.map((v) => String(v)).filter(Boolean)
        : String(resolved ?? '')
            .split('\n')
            .map((l) => l.replace(/^[-•*]\s*/, '').trim())
            .filter(Boolean);

      if (lines.length === 0) {
        if (!isEditorMode) return null;
        return (
          <div
            style={{
              fontFamily: theme.tokens.fonts.body,
              fontSize: `${Number(props.fontSize || 11)}px`,
              lineHeight: Number(props.lineHeight || 1.48),
              color,
              opacity: 0.48,
              fontStyle: 'italic',
            }}
          >
            {getBindingPlaceholder(singlePath, node.name)}
          </div>
        );
      }

      return (
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: `${Number(props.gap ?? 4)}px`,
            fontFamily: theme.tokens.fonts.body,
            fontSize: `${Number(props.fontSize || 11)}px`,
            lineHeight: Number(props.lineHeight || 1.48),
            color,
          }}
        >
          {lines.map((line, i) => (
            <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
              <span
                style={{
                  color: bulletColor,
                  fontWeight: 800,
                  lineHeight: Number(props.lineHeight || 1.48),
                  userSelect: 'none',
                }}
              >
                •
              </span>
              <span style={{ flex: 1, wordBreak: 'break-word' }}>{line}</span>
            </li>
          ))}
        </ul>
      );
    }

    case 'ContactItem': {
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.text);
      const iconColor = resolveColorToken(props.iconColor, theme, theme.tokens.colors.accent);
      const fontSize = Number(props.fontSize || 11);
      const label = String(resolved ?? '').trim();

      // On Public view & PDF print: hide empty contact items completely.
      // In Editor mode: show a subtle muted placeholder so the user can see, fill, or delete it!
      if (!label) {
        if (!isEditorMode) return null;
        const placeholderText = getBindingPlaceholder(singlePath, node.name);
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: `${Number(props.gap ?? 8)}px`,
              fontFamily: theme.tokens.fonts.body,
              fontSize: `${fontSize}px`,
              color,
              opacity: 0.48,
              fontStyle: 'italic',
              lineHeight: 1.35,
            }}
          >
            <ContactIcon
              icon={String(props.icon || 'globe')}
              color={iconColor}
              size={fontSize + 2}
            />
            <span>{placeholderText}</span>
          </span>
        );
      }

      const rawHref = props.href ? String(resolveBindingValue(props.href, dataStore, resolveOpts)) : '';
      const validHref =
        !interactive && rawHref && !rawHref.includes('[Hidden') && !rawHref.includes('***')
          ? rawHref
          : '';

      const inner = (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: `${Number(props.gap ?? 8)}px`,
            fontFamily: theme.tokens.fonts.body,
            fontSize: `${fontSize}px`,
            color,
            lineHeight: 1.35,
            wordBreak: 'break-all',
          }}
        >
          <ContactIcon icon={String(props.icon || 'globe')} color={iconColor} size={fontSize + 2} />
          <span>{label}</span>
        </span>
      );

      if (validHref) {
        return (
          <a
            href={validHref}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: 'none', color: 'inherit' }}
          >
            {inner}
          </a>
        );
      }
      return inner;
    }

    case 'BadgeList': {
      const bg = resolveColorToken(props.background, theme, theme.tokens.colors.accent);
      const color = resolveColorToken(props.color, theme, theme.tokens.colors.onPrimary);
      const borderColor = resolveColorToken(props.borderColor, theme, 'transparent');
      const items: string[] = Array.isArray(resolved)
        ? resolved.map((x) => (typeof x === 'object' ? x.name || x.label || '' : String(x))).filter(Boolean)
        : String(resolved ?? '')
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean);

      if (items.length === 0) {
        if (!isEditorMode) return null;
        return (
          <span
            style={{
              display: 'inline-block',
              fontFamily: theme.tokens.fonts.body,
              fontSize: `${Number(props.fontSize || 10.5)}px`,
              color,
              opacity: 0.5,
              fontStyle: 'italic',
              border: `1px dashed ${borderColor !== 'transparent' ? borderColor : 'currentColor'}`,
              borderRadius: `${Number(props.radius ?? 4)}px`,
              padding: `${Number(props.paddingY ?? 3)}px ${Number(props.paddingX ?? 8)}px`,
            }}
          >
            {getBindingPlaceholder(singlePath, node.name)}
          </span>
        );
      }

      return (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: `${Number(props.gap ?? 6)}px`,
            fontFamily: theme.tokens.fonts.body,
          }}
        >
          {items.map((item, idx) => (
            <span
              key={idx}
              style={{
                fontSize: `${Number(props.fontSize || 10.5)}px`,
                fontWeight: 500,
                backgroundColor: bg,
                color,
                border: borderColor !== 'transparent' ? `1px solid ${borderColor}` : 'none',
                borderRadius: `${Number(props.radius ?? 4)}px`,
                padding: `${Number(props.paddingY ?? 3)}px ${Number(props.paddingX ?? 8)}px`,
                lineHeight: 1.3,
              }}
            >
              {item}
            </span>
          ))}
        </div>
      );
    }

    case 'Image': {
      const rawSrc = resolveBindingValue(String(props.src || node.binding || ''), dataStore, resolveOpts);
      const borderColor = resolveColorToken(props.borderColor, theme, 'transparent');
      const borderWidth = Number(props.borderWidth || 0);
      const radius = Number(props.radius ?? 9999);
      return rawSrc ? (
        <img
          src={String(rawSrc)}
          alt={node.name}
          style={{
            width: '100%',
            height: '100%',
            objectFit: (props.fit as any) || 'cover',
            borderRadius: `${radius}px`,
            border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : 'none',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: `${radius}px`,
            background: '#e2e8f0',
            color: '#64748b',
            fontSize: '11px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : '1px dashed #94a3b8',
          }}
        >
          Ảnh / Avatar
        </div>
      );
    }

    case 'Container':
    case 'Group': {
      const bg = resolveColorToken(props.background, theme, 'transparent');
      const borderColor = resolveColorToken(props.borderColor, theme, 'transparent');
      const borderWidth = Number(props.borderWidth || 0);
      const isGrid = node.type === 'Container' && props.layoutStyle === 'grid';
      const isRow = !isGrid && props.direction === 'row';
      const isHorizontal = isGrid || isRow;
      const isContainerAiUpdated = Boolean(
        interactive && !itemContext && interactive.aiHighlightedNodeIds.includes(node.id),
      );

      const flowDrag = !itemContext ? interactive?.flowDrag : null;
      const isVerticalDropTarget = Boolean(
        flowDrag &&
          !flowDrag.sideTargetNodeId &&
          node.type === 'Container' &&
          flowDrag.targetParentId === node.id,
      );

      // Visible children list excluding currently dragged item so sibling blocks smoothly collapse/reflow
      const visibleChildren = (node.childrenIds || []).filter(
        (cid) => !(flowDrag && flowDrag.draggedNodeId === cid),
      );

      const renderVerticalPlaceholder = (key: string) => (
        <div
          key={key}
          style={{
            minHeight: isHorizontal ? '48px' : `${Math.max(40, Math.min(96, flowDrag?.draggedHeight || 48))}px`,
            width: isHorizontal ? 'auto' : '100%',
            flex: isRow ? '1 1 0%' : undefined,
            minWidth: isHorizontal ? 0 : undefined,
            border: '2px dashed #2563EB',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#1D4ED8',
            fontSize: '11px',
            fontWeight: 600,
            padding: '4px 8px',
            textAlign: 'center',
            transition: 'all 140ms ease',
            pointerEvents: 'none',
          }}
        >
          Thả “{flowDrag?.draggedName}” tại đây
        </div>
      );

      const renderSidePlaceholder = (side: 'left' | 'right') => (
        <div
          style={{
            flex: '1 1 0%',
            minWidth: 0,
            minHeight: '40px',
            border: '2px dashed #2563EB',
            backgroundColor: 'rgba(37, 99, 235, 0.09)',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#1D4ED8',
            fontSize: '10.5px',
            fontWeight: 600,
            padding: '6px',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {side === 'left' ? '← Thả bên trái' : 'Thả bên phải →'}
        </div>
      );

      const renderedItems: React.ReactNode[] = [];
      visibleChildren.forEach((childId, visualIdx) => {
        if (isVerticalDropTarget && flowDrag && flowDrag.targetIndex === visualIdx) {
          renderedItems.push(renderVerticalPlaceholder(`ph-${visualIdx}`));
        }
        const childNode = doc.nodes[childId];
        if (!childNode || childNode.frame?.visible === false) return;

        const childFlexWeight = Number(childNode.props?.flexWeight || 1);
        const childItemStyle: React.CSSProperties = isGrid
          ? { minWidth: 0, width: '100%' }
          : isRow
            ? { flex: `${childFlexWeight} 1 0%`, minWidth: 0 }
            : { width: '100%' };

        const isSideTarget = Boolean(
          flowDrag && flowDrag.sideTargetNodeId === childId && flowDrag.sidePlacement,
        );

        if (interactive && !itemContext) {
          const childEl = (
            <InteractiveFlowChild
              key={childId}
              node={childNode}
              doc={doc}
              interactive={interactive}
              maskSensitive={maskSensitive}
              containerIsRow={isRow}
              containerIsGrid={isGrid}
              flexWeight={childFlexWeight}
            />
          );

          if (isSideTarget && flowDrag?.sidePlacement) {
            renderedItems.push(
              <div
                key={`side-wrap-${childId}`}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  gap: '10px',
                  alignItems: 'stretch',
                  ...childItemStyle,
                }}
              >
                {flowDrag.sidePlacement === 'left' && renderSidePlaceholder('left')}
                <div style={{ flex: '1 1 0%', minWidth: 0 }}>{childEl}</div>
                {flowDrag.sidePlacement === 'right' && renderSidePlaceholder('right')}
              </div>,
            );
          } else {
            renderedItems.push(childEl);
          }
        } else {
          renderedItems.push(
            <div key={childId} style={childItemStyle}>
              <CvNodeRenderer
                nodeId={childId}
                doc={doc}
                itemContext={itemContext}
                maskSensitive={maskSensitive}
              />
            </div>,
          );
        }
      });

      if (
        isVerticalDropTarget &&
        flowDrag &&
        flowDrag.targetIndex >= visibleChildren.length
      ) {
        renderedItems.push(renderVerticalPlaceholder('ph-end'));
      }

      // Show a clean drop-hint box for empty columns/containers in Editor mode only (never on Print/Public)
      if (
        interactive &&
        !itemContext &&
        node.type === 'Container' &&
        renderedItems.length === 0
      ) {
        renderedItems.push(
          <div
            key="empty-col-hint"
            style={{
              width: '100%',
              minHeight: '52px',
              border: '1px dashed #CBD5E1',
              borderRadius: '4px',
              backgroundColor: 'rgba(248, 250, 252, 0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '8px',
              textAlign: 'center',
              fontSize: '10.5px',
              color: '#94A3B8',
            }}
          >
            Cột trống — chọn để thêm hoặc kéo khối vào đây
          </div>,
        );
      }

      return (
        <div
          className={isContainerAiUpdated ? 'ai-node-updated' : undefined}
          data-flow-container-id={!itemContext && interactive && node.type === 'Container' ? node.id : undefined}
          data-flow-direction={isHorizontal ? 'row' : 'column'}
          style={{
            display: isGrid ? 'grid' : 'flex',
            flexDirection: isGrid ? undefined : isRow ? 'row' : 'column',
            gridTemplateColumns: isGrid ? String(props.gridTemplate || '1fr 1fr') : undefined,
            gap: `${Number(props.gap ?? 8)}px`,
            padding: `${Number(props.padding ?? 0)}px`,
            alignItems: (props.align as any) || (isGrid ? 'stretch' : isRow ? 'flex-start' : 'stretch'),
            justifyContent: isGrid ? undefined : (props.justify as any) || 'flex-start',
            backgroundColor: bg,
            border: borderWidth > 0 ? `${borderWidth}px solid ${borderColor}` : 'none',
            borderRadius: `${Number(props.radius ?? 0)}px`,
            width: '100%',
            height: node.frame.height === 'auto' ? 'auto' : '100%',
            boxSizing: 'border-box',
          }}
        >
          {renderedItems}
        </div>
      );
    }

    case 'Repeater': {
      const sourcePath = node.dataSource || '';
      const list = sourcePath ? getValueByPath(dataStore, sourcePath) : [];
      const items: any[] = Array.isArray(list) ? list : [];

      if (items.length === 0) {
        return props.emptyText ? (
          <div style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>
            {String(props.emptyText)}
          </div>
        ) : null;
      }

      const templateRootId = node.itemTemplateRootId || node.childrenIds[0];
      const repeaterBaseOrder =
        interactive && !itemContext ? interactive.aiRenderOrderMap[node.id] : undefined;

      return (
        <div
          style={{
            display: 'flex',
            flexDirection: (props.direction as any) || 'column',
            gap: `${Number(props.gap ?? 12)}px`,
            width: '100%',
          }}
        >
          {items.map((item, idx) => (
            <div
              key={item?.id || idx}
              className={repeaterBaseOrder !== undefined ? 'ai-block-render' : undefined}
              style={
                repeaterBaseOrder !== undefined
                  ? ({
                      width: '100%',
                      '--ai-delay': `${Math.min(Math.round((repeaterBaseOrder + idx * 1.4) * 44), 1080)}ms`,
                    } as React.CSSProperties)
                  : { width: '100%' }
              }
            >
              {templateRootId && doc.nodes[templateRootId] ? (
                <CvNodeRenderer
                  nodeId={templateRootId}
                  doc={doc}
                  itemContext={typeof item === 'object' ? item : { value: item }}
                  maskSensitive={maskSensitive}
                />
              ) : (
                <div style={{ fontSize: '11px', color: resolveColorToken('text', theme, '#1e293b') }}>
                  {typeof item === 'object' ? JSON.stringify(item) : String(item)}
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
};

/**
 * Interactive wrapper for child blocks & grouped Sections inside a Flow Container.
 *
 * Guarantees:
 * 1. Zero Badge Overlap: hover only shows a clean dashed outline; ONLY the single
 *    selected node displays its breadcrumb/drag control bar.
 * 2. Unified Drag Policy: reads getNodeDragPolicy() from @cv-cms/shared.
 * 3. Drag-Intent Threshold: dragging > 6px on a draggable section starts smooth reflow drag;
 *    dragging > 8px on a non-draggable block triggers an actionable Toast warning (never on normal click).
 */
const InteractiveFlowChild: React.FC<{
  node: CanvasNode;
  doc: CvDocumentState;
  interactive: InteractiveCanvasHandlers;
  maskSensitive?: boolean;
  containerIsRow?: boolean;
  containerIsGrid?: boolean;
  flexWeight?: number;
}> = ({
  node,
  doc,
  interactive,
  maskSensitive,
  containerIsRow = false,
  containerIsGrid = false,
  flexWeight = 1,
}) => {
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  const [flipToolbarInside, setFlipToolbarInside] = React.useState(false);

  const isSelected = interactive.selectedNodeId === node.id;
  const isHovered = interactive.hoveredNodeId === node.id && !interactive.flowDrag && !isSelected;
  const isInlineEditing = interactive.editingNodeId === node.id;
  const policy = getNodeDragPolicy(doc.nodes, node.id);
  const isDraggableFlow = policy.mode === 'flow_item';
  const isSectionLevel = policy.mode === 'flow_item' && policy.scope === 'section';
  const canMutate = !(!policy.draggable && policy.code === 'inside_repeater');

  const nodeExpr = node.binding ?? node.content ?? '';
  const boundPath = extractSingleDataPath(nodeExpr);
  const aiRenderOrder = interactive.aiRenderOrderMap[node.id];
  const isAiCascade = aiRenderOrder !== undefined && node.type !== 'Repeater';
  const isAiUpdated = Boolean(
    !isAiCascade &&
      (interactive.aiHighlightedNodeIds.includes(node.id) ||
        (boundPath &&
          interactive.aiHighlightedPaths.some(
            (p) => boundPath === p || boundPath.startsWith(`${p}.`) || p.startsWith(`${boundPath}.`),
          )) ||
        (node.dataSource &&
          interactive.aiHighlightedPaths.some(
            (p) => node.dataSource === p || p.startsWith(`${node.dataSource}.`),
          ))),
  );

  // Keep toolbar visible if the selected flow block sits right against the top edge of the A4 paper
  React.useLayoutEffect(() => {
    if (!isSelected || !wrapperRef.current) return;
    const paperEl = wrapperRef.current.closest('[data-a4-paper="true"]');
    if (!paperEl) return;
    const nodeTop = wrapperRef.current.getBoundingClientRect().top;
    const paperTop = paperEl.getBoundingClientRect().top;
    setFlipToolbarInside(nodeTop - paperTop < 28);
  }, [isSelected, node.parentId]);

  const parentNode = node.parentId ? doc.nodes[node.parentId] : null;
  const breadcrumbParent = parentNode && parentNode.parentId !== null ? parentNode : null;

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 || isInlineEditing) return;
    e.stopPropagation();
    interactive.onSelectNode(node.id);

    const startX = e.clientX;
    const startY = e.clientY;
    let triggered = false;

    const onMove = (moveEvt: MouseEvent) => {
      if (triggered) return;
      const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
      if (policy.mode === 'flow_item' && dist >= 6) {
        triggered = true;
        cleanup();
        interactive.onStartFlowDrag(moveEvt, node, wrapperRef.current);
      } else if (!policy.draggable && dist >= 8) {
        triggered = true;
        cleanup();
        interactive.onBlockedDrag(node, policy);
      }
    };

    const cleanup = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', cleanup);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', cleanup);
  };

  const startDirectBorderDrag = (e: React.MouseEvent) => {
    if (e.button !== 0 || !isDraggableFlow) return;
    e.stopPropagation();
    e.preventDefault();
    interactive.onStartFlowDrag(e, node, wrapperRef.current);
  };

  return (
    <div
      ref={wrapperRef}
      className={isAiCascade ? 'ai-block-render' : isAiUpdated ? 'ai-node-updated' : undefined}
      data-flow-item-id={isDraggableFlow ? node.id : undefined}
      data-flow-parent-id={isDraggableFlow ? node.parentId || '' : undefined}
      onMouseDown={handleMouseDown}
      onDoubleClick={(e) => {
        e.stopPropagation();
        interactive.onDoubleClickNode(node.id);
      }}
      onMouseEnter={(e) => {
        e.stopPropagation();
        interactive.onHoverNode(node.id);
      }}
      onMouseLeave={(e) => {
        e.stopPropagation();
        if (interactive.hoveredNodeId === node.id) {
          interactive.onHoverNode(null);
        }
      }}
      style={{
        ...(isAiCascade
          ? ({ '--ai-delay': `${Math.min(aiRenderOrder * 44, 960)}ms` } as React.CSSProperties)
          : undefined),
        position: 'relative',
        width: containerIsRow ? undefined : '100%',
        flex: containerIsRow ? `${flexWeight} 1 0%` : undefined,
        minWidth: containerIsRow || containerIsGrid ? 0 : undefined,
        borderRadius: '3px',
        transition: 'outline-color 120ms ease',
        cursor: isInlineEditing ? 'text' : isDraggableFlow ? 'grab' : 'default',
        outline: isSelected
          ? '1.5px solid #2563EB'
          : isHovered
            ? '1px dashed rgba(37, 99, 235, 0.55)'
            : '1px solid transparent',
        outlineOffset: isSectionLevel ? '3px' : '1px',
      }}
    >
      {/* 4 Border Drag Strips on selected flow block — grab anywhere along the border to drag immediately */}
      {isSelected && isDraggableFlow && !interactive.flowDrag && !isInlineEditing && (
        <>
          <div
            onMouseDown={startDirectBorderDrag}
            title="Nắm viền để kéo"
            style={{ position: 'absolute', top: -5, left: 0, right: 0, height: 8, cursor: 'grab', zIndex: 450 }}
          />
          <div
            onMouseDown={startDirectBorderDrag}
            title="Nắm viền để kéo"
            style={{ position: 'absolute', bottom: -5, left: 0, right: 0, height: 8, cursor: 'grab', zIndex: 450 }}
          />
          <div
            onMouseDown={startDirectBorderDrag}
            title="Nắm viền để kéo"
            style={{ position: 'absolute', top: 0, bottom: 0, left: -5, width: 8, cursor: 'grab', zIndex: 450 }}
          />
          <div
            onMouseDown={startDirectBorderDrag}
            title="Nắm viền để kéo"
            style={{ position: 'absolute', top: 0, bottom: 0, right: -5, width: 8, cursor: 'grab', zIndex: 450 }}
          />
        </>
      )}

      {/* Single Active Contextual Floating Toolbar — zero overlap & auto-flips if near top edge */}
      {isSelected && !interactive.flowDrag && !isInlineEditing && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: flipToolbarInside ? '4px' : isSectionLevel ? '-27px' : '-25px',
            left: '0px',
            zIndex: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 6px',
            borderRadius: '4px',
            backgroundColor: '#131B36',
            color: '#FFFFFF',
            fontSize: '10px',
            fontWeight: 600,
            userSelect: 'none',
            boxShadow: '0 4px 12px rgba(15,23,42,0.24)',
            whiteSpace: 'nowrap',
          }}
        >
          {breadcrumbParent && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  interactive.onSelectNode(breadcrumbParent.id);
                }}
                title={`Chọn nhóm cha “${breadcrumbParent.name}”`}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: 'none',
                  borderRadius: '2px',
                  color: '#93C5FD',
                  padding: '1px 5px',
                  fontSize: '9.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {breadcrumbParent.name}
              </button>
              <ChevronRight size={10} style={{ opacity: 0.6 }} />
            </>
          )}

          {isDraggableFlow ? (
            <span
              onMouseDown={startDirectBorderDrag}
              title={`Kéo dọc hoặc ngang để sắp xếp “${node.name}”`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', cursor: 'grab', paddingRight: '2px' }}
            >
              <GripVertical size={10} color="#60A5FA" />
              <span>{node.name}</span>
            </span>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', paddingRight: '2px' }}>
              {!policy.draggable && policy.code === 'locked' && <Lock size={9} />}
              <span>{node.name}</span>
            </span>
          )}

          {/* Quick Contextual Tools */}
          <span style={{ width: 1, height: 12, background: 'rgba(255,255,255,0.18)', margin: '0 1px' }} />

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              interactive.onQuickEditNode(node);
            }}
            title="Chỉnh sửa nhanh"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'transparent',
              border: 'none',
              color: '#E2E8F0',
              padding: '2px 3px',
              borderRadius: '2px',
              cursor: 'pointer',
            }}
          >
            <Pencil size={10} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              interactive.onToggleCopilot(node.id);
            }}
            title="Bật/tắt Trợ lý AI cho khối này"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              background: '#2563EB',
              border: 'none',
              color: '#FFFFFF',
              padding: '1px 5px',
              borderRadius: '3px',
              fontSize: '9.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <MessageSquare size={9} /> AI
          </button>

          {canMutate && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  interactive.onDuplicateNode(node.id);
                }}
                title="Nhân bản"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'transparent',
                  border: 'none',
                  color: '#CBD5E1',
                  padding: '2px 3px',
                  borderRadius: '2px',
                  cursor: 'pointer',
                }}
              >
                <Copy size={10} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  interactive.onDeleteNode(node.id);
                }}
                title="Xóa khối"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: 'transparent',
                  border: 'none',
                  color: '#FDA4AF',
                  padding: '2px 3px',
                  borderRadius: '2px',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={10} />
              </button>
            </>
          )}
        </div>
      )}

      <CvNodeRenderer
        nodeId={node.id}
        doc={doc}
        maskSensitive={maskSensitive}
        interactive={interactive}
      />
    </div>
  );
};

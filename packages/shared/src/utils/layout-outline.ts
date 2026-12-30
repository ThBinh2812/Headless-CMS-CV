import { CanvasNode, CvDocumentState } from '../schemas/canvas.schema';

export interface LayoutOutlineNode {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  layoutStyle?: 'column' | 'row' | 'grid';
  gridTemplate?: string;
  binding?: string;
  dataSource?: string;
  childrenIds?: string[];
}

export interface LayoutOutline {
  pageSize: string;
  isEmptyCanvas: boolean;
  nodeCount: number;
  pages: Array<{ id: string; name: string; rootNodeIds: string[] }>;
  nodes: LayoutOutlineNode[];
}

/**
 * Produces a token-efficient structural map of the entire CV layout
 * (~75-80% smaller than full nodes dump) so the AI Agent understands
 * every page, column, grid split, section, and data binding without
 * re-reading verbose frame geometry and visual styling props on every turn.
 */
export function buildLayoutOutline(
  doc: Pick<CvDocumentState, 'theme' | 'pages' | 'nodes'>,
): LayoutOutline {
  const allNodes = Object.values(doc.nodes || {});
  const nodes: LayoutOutlineNode[] = allNodes.map((n: CanvasNode) => {
    const entry: LayoutOutlineNode = {
      id: n.id,
      name: n.name,
      type: n.type,
      parentId: n.parentId,
    };
    if (n.type === 'Container') {
      if (n.props?.layoutStyle === 'grid') {
        entry.layoutStyle = 'grid';
        if (n.props?.gridTemplate) entry.gridTemplate = String(n.props.gridTemplate);
      } else if (n.props?.direction === 'row') {
        entry.layoutStyle = 'row';
      } else {
        entry.layoutStyle = 'column';
      }
    }
    if (n.binding) entry.binding = n.binding;
    else if (n.content && n.content.includes('{{')) entry.binding = n.content;
    if (n.dataSource) entry.dataSource = n.dataSource;
    if (n.childrenIds && n.childrenIds.length > 0) entry.childrenIds = n.childrenIds;
    return entry;
  });

  const pages = (doc.pages || []).map((p) => ({
    id: p.id,
    name: p.name,
    rootNodeIds: p.rootNodeIds || [],
  }));

  const hasAnyRootNode = pages.some((p) => p.rootNodeIds.length > 0);

  return {
    pageSize: doc.theme?.pageSize || 'A4',
    isEmptyCanvas: !hasAnyRootNode || allNodes.length === 0,
    nodeCount: allNodes.length,
    pages,
    nodes,
  };
}

/**
 * Collects full node details ONLY for the active working scope
 * (selected node + its parent + immediate siblings + direct children)
 * to avoid dumping unrelated nodes into LLM prompts.
 */
export function collectScopedNodeDetails(
  nodes: Record<string, CanvasNode>,
  selectedNodeId?: string | null,
): CanvasNode[] {
  if (!selectedNodeId || !nodes[selectedNodeId]) {
    return Object.values(nodes).filter((n) => n.parentId === null);
  }

  const ids = new Set<string>();
  const sel = nodes[selectedNodeId];
  ids.add(sel.id);

  if (sel.parentId && nodes[sel.parentId]) {
    const parent = nodes[sel.parentId];
    ids.add(parent.id);
    for (const sibId of parent.childrenIds || []) {
      ids.add(sibId);
    }
  }
  for (const childId of sel.childrenIds || []) {
    ids.add(childId);
  }

  return Array.from(ids)
    .map((id) => nodes[id])
    .filter((n): n is CanvasNode => Boolean(n));
}

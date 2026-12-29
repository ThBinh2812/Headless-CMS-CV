import { CanvasNode } from '../schemas/canvas.schema';

export type NodeDragPolicy =
  | {
      mode: 'freeform';
      draggable: true;
    }
  | {
      mode: 'flow_item';
      draggable: true;
      parentId: string;
      scope: 'section' | 'child';
      lockToParent?: boolean;
    }
  | {
      mode: 'non_draggable';
      draggable: false;
      code: 'locked' | 'inside_repeater' | 'single_child';
      reason: string;
      suggestParentId?: string;
      suggestParentName?: string;
    };

export function isInsideRepeater(
  nodes: Record<string, CanvasNode>,
  nodeId: string,
): boolean {
  let cur = nodes[nodeId];
  while (cur?.parentId) {
    const parent = nodes[cur.parentId];
    if (!parent) break;
    if (parent.type === 'Repeater') return true;
    cur = parent;
  }
  return false;
}

export function isNodeDescendantOf(
  nodes: Record<string, CanvasNode>,
  candidateId: string,
  ancestorId: string,
): boolean {
  let cur: CanvasNode | undefined = nodes[candidateId];
  while (cur) {
    if (cur.id === ancestorId) return true;
    cur = cur.parentId ? nodes[cur.parentId] : undefined;
  }
  return false;
}

/**
 * Finds the nearest ancestor container/section that IS draggable so the UI
 * can show a breadcrumb or 1-click "Chọn cụm cha" action.
 */
export function findNearestDraggableAncestor(
  nodes: Record<string, CanvasNode>,
  nodeId: string,
): CanvasNode | null {
  let cur = nodes[nodeId];
  while (cur?.parentId) {
    const parent = nodes[cur.parentId];
    if (!parent) break;
    if (parent.type !== 'Repeater') {
      const parentPolicy = getNodeDragPolicy(nodes, parent.id);
      if (parentPolicy.draggable) return parent;
    }
    cur = parent;
  }
  return null;
}

/**
 * Single Source of Truth for drag-and-drop capabilities across Canvas, Layer Tree,
 * Toast guidance, and AI Agent.
 *
 * Rules grounded in actual data integrity:
 * - Root nodes on Page (parentId === null): free-form (x, y) + resize + snap.
 * - Nodes inside a Repeater template: non-draggable (moving them out breaks {{item.*}} data context).
 * - Section Containers (direct children of a root Column): flow_item (scope: 'section')
 *   -> reorder vertically across columns/sections with live placeholder.
 * - Sibling blocks inside any regular Container (Paragraphs, Headings, Images, Dividers, Rows):
 *   flow_item (scope: 'child') -> reorder vertically OR drop side-by-side horizontally (auto row wrap + unwrap).
 * - Repeaters themselves: reorderable vertically within their own Section parent (lockToParent: true)
 *   if the section has multiple children; never detached into another section.
 */
export function getNodeDragPolicy(
  nodes: Record<string, CanvasNode>,
  nodeId: string,
): NodeDragPolicy {
  const node = nodes[nodeId];
  if (!node) {
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'locked',
      reason: 'Không tìm thấy khối này.',
    };
  }

  if (node.frame?.locked) {
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'locked',
      reason: `“${node.name}” đang bị khóa vị trí. Mở khóa trong cây Layers nếu muốn di chuyển.`,
    };
  }

  // Root-level node directly on A4 page -> Free-form
  if (node.parentId === null) {
    return { mode: 'freeform', draggable: true };
  }

  // Anything inside a Repeater template -> strictly non-draggable to prevent breaking {{item.*}}
  if (isInsideRepeater(nodes, node.id)) {
    const ancestor = findNearestDraggableAncestor(nodes, node.id);
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'inside_repeater',
      reason: `“${node.name}” là mẫu lặp dữ liệu trong danh sách — không thể kéo ra ngoài để tránh sai dữ liệu. Hãy sửa thứ tự trong tab Dữ liệu hoặc kéo cụm cha.`,
      suggestParentId: ancestor?.id,
      suggestParentName: ancestor?.name,
    };
  }

  const parent = nodes[node.parentId];
  if (!parent || parent.type !== 'Container') {
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'single_child',
      reason: `“${node.name}” không thể di chuyển độc lập trong khung chứa hiện tại.`,
    };
  }

  const siblingCount = (parent.childrenIds || []).length;

  // Repeater node itself: keep inside its own Section parent so it doesn't detach from its heading
  if (node.type === 'Repeater') {
    if (siblingCount > 1) {
      return {
        mode: 'flow_item',
        draggable: true,
        parentId: parent.id,
        scope: 'child',
        lockToParent: true,
      };
    }
    const ancestor = findNearestDraggableAncestor(nodes, node.id);
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'single_child',
      reason: ancestor
        ? `“${node.name}” gắn với “${ancestor.name}”. Hãy kéo nguyên cụm cha để đổi vị trí.`
        : `“${node.name}” không có khối anh em để đổi vị trí.`,
      suggestParentId: ancestor?.id,
      suggestParentName: ancestor?.name,
    };
  }

  // Direct child of a top-level Column Container (parent.parentId === null) -> Section level
  if (parent.parentId === null) {
    const topLevelContainers = Object.values(nodes).filter(
      (n) => n.parentId === null && n.type === 'Container' && n.pageId === node.pageId,
    );
    if (siblingCount > 1 || (node.type === 'Container' && topLevelContainers.length > 1)) {
      return {
        mode: 'flow_item',
        draggable: true,
        parentId: parent.id,
        scope: 'section',
      };
    }
    return {
      mode: 'non_draggable',
      draggable: false,
      code: 'single_child',
      reason: `“${node.name}” đang là khối duy nhất trong “${parent.name}”. Hãy kéo khung cha để đổi vị trí.`,
      suggestParentId: parent.id,
      suggestParentName: parent.name,
    };
  }

  // Regular child inside a Section or Row Container -> Draggable both vertically & horizontally!
  return {
    mode: 'flow_item',
    draggable: true,
    parentId: parent.id,
    scope: 'child',
  };
}

/**
 * Validates whether `draggedId` is allowed to drop into `targetContainerId`.
 */
export function canDropIntoContainer(
  nodes: Record<string, CanvasNode>,
  draggedId: string,
  targetContainerId: string,
): boolean {
  const dragged = nodes[draggedId];
  const target = nodes[targetContainerId];
  if (!dragged || !target || target.type !== 'Container') return false;
  if (isNodeDescendantOf(nodes, targetContainerId, draggedId)) return false;
  if (isInsideRepeater(nodes, targetContainerId)) return false;

  const policy = getNodeDragPolicy(nodes, draggedId);
  if (policy.mode !== 'flow_item') return false;

  if (policy.lockToParent && targetContainerId !== policy.parentId) {
    return false;
  }

  // Top-level sections drop into top-level column containers (parentId === null)
  if (policy.scope === 'section') {
    return target.parentId === null;
  }

  // Child blocks inside sections can reorder within sections/rows (not become top-level column sections accidentally)
  return target.parentId !== null;
}

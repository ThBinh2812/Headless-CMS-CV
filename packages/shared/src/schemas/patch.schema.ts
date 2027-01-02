import { z } from 'zod';
import { BlockPresetId, instantiateBlockPreset } from '../templates/block-presets';
import { BUILT_IN_TEMPLATES } from '../templates/built-in-templates';
import {
  CanvasNode,
  CanvasNodeSchema,
  CanvasPageSchema,
  CvDocumentState,
  TargetJobSchema,
} from './canvas.schema';

export const BlockPresetIdSchema = z.enum([
  'cols-50-50',
  'cols-35-65',
  'cols-33-33-33',
  'section-empty',
  'sec-text',
  'sec-bullets',
  'sec-skills',
  'sec-experiences',
  'sec-projects',
  'sec-educations',
]);

export const LayoutBlueprintSchema = z.enum([
  'two-column-sidebar',
  'two-column-balanced',
  'single-column-ats',
]);
export type LayoutBlueprintId = z.infer<typeof LayoutBlueprintSchema>;

const BLUEPRINT_TO_TEMPLATE_SLUG: Record<LayoutBlueprintId, string> = {
  'two-column-sidebar': 'modern-sidebar',
  'two-column-balanced': 'two-column-balanced',
  'single-column-ats': 'ats-clean-executive',
};

export const PatchOperationSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('apply_layout_blueprint'),
    blueprint: LayoutBlueprintSchema,
    palette: z.record(z.string()).optional(),
    keepCurrentColors: z.boolean().optional(),
  }),
  z.object({
    op: z.literal('reparent_node'),
    nodeId: z.string(),
    targetParentId: z.string().nullable(),
    targetPageId: z.string().optional(),
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('add_block_preset'),
    presetId: BlockPresetIdSchema,
    targetParentId: z.string().nullable().default(null),
    targetPageId: z.string().optional(),
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('add_node'),
    node: CanvasNodeSchema,
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal('update_node'),
    nodeId: z.string(),
    patch: z.object({
      name: z.string().optional(),
      content: z.string().optional(),
      binding: z.string().optional(),
      dataSource: z.string().optional(),
      props: z.record(z.any()).optional(),
      frame: z.record(z.any()).optional(),
      layoutMode: z.enum(['absolute', 'flow']).optional(),
    }),
  }),
  z.object({
    op: z.literal('move_resize_node'),
    nodeId: z.string(),
    frame: z.object({
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().min(4).optional(),
      height: z.union([z.number().min(2), z.literal('auto')]).optional(),
      rotation: z.number().optional(),
      zIndex: z.number().optional(),
    }),
  }),
  z.object({
    op: z.literal('delete_node'),
    nodeId: z.string(),
  }),
  z.object({
    op: z.literal('update_data_store'),
    path: z.string(),
    value: z.any(),
  }),
  z.object({
    op: z.literal('update_theme'),
    tokens: z.record(z.any()),
  }),
  z.object({
    op: z.literal('update_target_job'),
    targetJob: TargetJobSchema.partial(),
  }),
  z.object({
    op: z.literal('add_page'),
    page: CanvasPageSchema,
  }),
  z.object({
    op: z.literal('delete_page'),
    pageId: z.string(),
  }),
]);

export type PatchOperation = z.infer<typeof PatchOperationSchema>;

export interface LayoutSanityIssue {
  code: 'duplicate_parent_reference' | 'excessive_row_columns';
  nodeId: string;
  message: string;
}

/**
 * Validates structural & visual sanity of a CV layout tree on A4:
 * 1. Ensures no node ID is referenced by multiple parents/pages (prevents duplicate rendering).
 * 2. Ensures no horizontal flex-row Container exceeds 3 columns on A4 (prevents unreadable narrow text wrapping).
 */
export function validateLayoutSanity(
  doc: Pick<CvDocumentState, 'pages' | 'nodes'>,
): { valid: boolean; issues: LayoutSanityIssue[] } {
  const issues: LayoutSanityIssue[] = [];
  const seenRefs = new Map<string, string>();

  const registerRef = (childId: string, ownerLabel: string) => {
    if (!doc.nodes[childId]) return;
    const prev = seenRefs.get(childId);
    if (prev) {
      issues.push({
        code: 'duplicate_parent_reference',
        nodeId: childId,
        message: `Node "${childId}" xuất hiện trùng lặp ở cả "${prev}" và "${ownerLabel}".`,
      });
    } else {
      seenRefs.set(childId, ownerLabel);
    }
  };

  for (const page of doc.pages || []) {
    for (const rootId of page.rootNodeIds || []) {
      registerRef(rootId, `page:${page.id}`);
    }
  }

  for (const node of Object.values(doc.nodes || {})) {
    const children = node.childrenIds || [];
    for (const cid of children) {
      registerRef(cid, `node:${node.id}`);
    }

    if (
      node.type === 'Container' &&
      node.props?.direction === 'row' &&
      children.length > 3
    ) {
      issues.push({
        code: 'excessive_row_columns',
        nodeId: node.id,
        message: `Container hàng ngang "${node.name}" có ${children.length} cột (> 3 cột trên khổ A4 sẽ gây gãy chữ).`,
      });
    }
  }

  return { valid: issues.length === 0, issues };
}

function setByPath(target: Record<string, any>, path: string, value: any): void {
  const parts = path.split('.').filter(Boolean);
  if (parts.length === 0) return;
  let current: any = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (current[key] === undefined || current[key] === null || typeof current[key] !== 'object') {
      current[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    }
    current = current[key];
  }
  current[parts[parts.length - 1]] = value;
}

function deleteNodeRecursive(doc: CvDocumentState, nodeId: string): void {
  const node = doc.nodes[nodeId];
  if (!node) return;
  for (const childId of node.childrenIds || []) {
    deleteNodeRecursive(doc, childId);
  }
  if (node.itemTemplateRootId && doc.nodes[node.itemTemplateRootId]) {
    deleteNodeRecursive(doc, node.itemTemplateRootId);
  }
  if (node.parentId && doc.nodes[node.parentId]) {
    doc.nodes[node.parentId].childrenIds = doc.nodes[node.parentId].childrenIds.filter(
      (id) => id !== nodeId,
    );
  } else {
    const page = doc.pages.find((p) => p.id === node.pageId);
    if (page) {
      page.rootNodeIds = page.rootNodeIds.filter((id) => id !== nodeId);
    }
  }
  delete doc.nodes[nodeId];
}

function isDescendantOf(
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

function detachNodeFromCurrentOwner(doc: CvDocumentState, nodeId: string): void {
  for (const page of doc.pages) {
    if (page.rootNodeIds.includes(nodeId)) {
      page.rootNodeIds = page.rootNodeIds.filter((id) => id !== nodeId);
    }
  }
  for (const n of Object.values(doc.nodes)) {
    if (n.childrenIds?.includes(nodeId)) {
      n.childrenIds = n.childrenIds.filter((id) => id !== nodeId);
    }
  }
}

/**
 * Pure helper applying atomic patches to a cloned CvDocumentState.
 * Used identically on Backend (AI Agent) and Frontend (Co-pilot preview / apply).
 */
export function applyPatchOperations(
  doc: CvDocumentState,
  operations: PatchOperation[],
): CvDocumentState {
  const next: CvDocumentState = JSON.parse(JSON.stringify(doc));

  for (const operation of operations) {
    switch (operation.op) {
      case 'apply_layout_blueprint': {
        const slug = BLUEPRINT_TO_TEMPLATE_SLUG[operation.blueprint];
        const template = BUILT_IN_TEMPLATES.find((t) => t.slug === slug);
        if (!template) break;

        // Swap layout pages & nodes cleanly while PRESERVING 100% of user's dataStore
        next.templateSlug = template.slug;
        next.pages = JSON.parse(JSON.stringify(template.document.pages));
        next.nodes = JSON.parse(JSON.stringify(template.document.nodes));

        const baseColors = operation.keepCurrentColors
          ? { ...template.document.theme.tokens.colors, ...(next.theme?.tokens?.colors || {}) }
          : { ...template.document.theme.tokens.colors };

        next.theme = {
          pageSize: next.theme?.pageSize || template.document.theme.pageSize,
          tokens: {
            ...template.document.theme.tokens,
            fonts: next.theme?.tokens?.fonts || template.document.theme.tokens.fonts,
            colors: operation.palette ? { ...baseColors, ...operation.palette } : baseColors,
          },
        };
        break;
      }

      case 'reparent_node': {
        const moving = next.nodes[operation.nodeId];
        if (!moving) break;
        if (operation.targetParentId) {
          if (isDescendantOf(next.nodes, operation.targetParentId, moving.id)) break;
          const dest = next.nodes[operation.targetParentId];
          if (!dest) break;
          detachNodeFromCurrentOwner(next, moving.id);
          moving.parentId = dest.id;
          moving.pageId = dest.pageId;
          moving.layoutMode = 'flow';
          const idx =
            typeof operation.index === 'number'
              ? Math.max(0, Math.min(operation.index, dest.childrenIds.length))
              : dest.childrenIds.length;
          dest.childrenIds.splice(idx, 0, moving.id);
        } else {
          const targetPage =
            next.pages.find((p) => p.id === (operation.targetPageId || moving.pageId)) ??
            next.pages[0];
          if (!targetPage) break;
          detachNodeFromCurrentOwner(next, moving.id);
          moving.parentId = null;
          moving.pageId = targetPage.id;
          moving.layoutMode = 'absolute';
          const idx =
            typeof operation.index === 'number'
              ? Math.max(0, Math.min(operation.index, targetPage.rootNodeIds.length))
              : targetPage.rootNodeIds.length;
          targetPage.rootNodeIds.splice(idx, 0, moving.id);
        }
        break;
      }

      case 'add_block_preset': {
        const parentNode = operation.targetParentId ? next.nodes[operation.targetParentId] : null;
        const targetPage =
          (parentNode && next.pages.find((p) => p.id === parentNode.pageId)) ||
          next.pages.find((p) => p.id === operation.targetPageId) ||
          next.pages[0];
        if (!targetPage) break;

        const containerWidth = parentNode ? Math.max(180, parentNode.frame.width - 16) : 698;
        const { rootNodeId, nodes: generated } = instantiateBlockPreset(
          operation.presetId as BlockPresetId,
          targetPage.id,
          parentNode ? parentNode.id : null,
          containerWidth,
        );

        for (const n of generated) {
          next.nodes[n.id] = n;
        }
        if (parentNode) {
          const idx =
            typeof operation.index === 'number'
              ? Math.max(0, Math.min(operation.index, parentNode.childrenIds.length))
              : parentNode.childrenIds.length;
          parentNode.childrenIds.splice(idx, 0, rootNodeId);
        } else {
          const idx =
            typeof operation.index === 'number'
              ? Math.max(0, Math.min(operation.index, targetPage.rootNodeIds.length))
              : targetPage.rootNodeIds.length;
          targetPage.rootNodeIds.splice(idx, 0, rootNodeId);
        }
        break;
      }

      case 'add_node': {
        const node: CanvasNode = operation.node;
        // Prevent duplicate references if AI puts existing node IDs inside new node's childrenIds
        if (node.childrenIds?.length) {
          for (const cid of node.childrenIds) {
            if (next.nodes[cid]) {
              detachNodeFromCurrentOwner(next, cid);
              next.nodes[cid].parentId = node.id;
              next.nodes[cid].pageId = node.pageId;
              next.nodes[cid].layoutMode = 'flow';
            }
          }
        }
        next.nodes[node.id] = node;
        if (node.parentId && next.nodes[node.parentId]) {
          const parent = next.nodes[node.parentId];
          if (!parent.childrenIds.includes(node.id)) {
            if (typeof operation.index === 'number') {
              parent.childrenIds.splice(operation.index, 0, node.id);
            } else {
              parent.childrenIds.push(node.id);
            }
          }
        } else {
          const page = next.pages.find((p) => p.id === node.pageId) ?? next.pages[0];
          if (page && !page.rootNodeIds.includes(node.id)) {
            if (typeof operation.index === 'number') {
              page.rootNodeIds.splice(operation.index, 0, node.id);
            } else {
              page.rootNodeIds.push(node.id);
            }
          }
        }
        break;
      }

      case 'update_node': {
        const node = next.nodes[operation.nodeId];
        if (!node) break;
        if (operation.patch.name !== undefined) node.name = operation.patch.name;
        if (operation.patch.content !== undefined) node.content = operation.patch.content;
        if (operation.patch.binding !== undefined) node.binding = operation.patch.binding;
        if (operation.patch.dataSource !== undefined) node.dataSource = operation.patch.dataSource;
        if (operation.patch.layoutMode !== undefined) node.layoutMode = operation.patch.layoutMode;
        if (operation.patch.props) {
          node.props = { ...node.props, ...operation.patch.props };
        }
        if (operation.patch.frame) {
          node.frame = { ...node.frame, ...operation.patch.frame };
        }
        break;
      }

      case 'move_resize_node': {
        const node = next.nodes[operation.nodeId];
        if (!node) break;
        node.frame = { ...node.frame, ...operation.frame };
        break;
      }

      case 'delete_node': {
        deleteNodeRecursive(next, operation.nodeId);
        break;
      }

      case 'update_data_store': {
        setByPath(next.dataStore, operation.path, operation.value);
        break;
      }

      case 'update_theme': {
        const tokens = operation.tokens as any;
        if (tokens.colors) {
          next.theme.tokens.colors = { ...next.theme.tokens.colors, ...tokens.colors };
        }
        if (tokens.fonts) {
          next.theme.tokens.fonts = { ...next.theme.tokens.fonts, ...tokens.fonts };
        }
        if (tokens.spacing) {
          next.theme.tokens.spacing = { ...next.theme.tokens.spacing, ...tokens.spacing };
        }
        break;
      }

      case 'update_target_job': {
        const prev = (next.targetJob || {}) as Record<string, any>;
        next.targetJob = {
          title: operation.targetJob.title ?? prev.title ?? '',
          company: operation.targetJob.company ?? prev.company ?? '',
          rawJd: operation.targetJob.rawJd ?? prev.rawJd ?? '',
          extractedKeywords:
            operation.targetJob.extractedKeywords ?? prev.extractedKeywords ?? [],
          matchedKeywords: operation.targetJob.matchedKeywords ?? prev.matchedKeywords ?? [],
          missingKeywords: operation.targetJob.missingKeywords ?? prev.missingKeywords ?? [],
          atsScore: operation.targetJob.atsScore ?? prev.atsScore,
          notes: operation.targetJob.notes ?? prev.notes,
        };
        break;
      }

      case 'add_page': {
        if (!next.pages.some((p) => p.id === operation.page.id)) {
          next.pages.push(operation.page);
        }
        break;
      }

      case 'delete_page': {
        if (next.pages.length <= 1) break;
        const page = next.pages.find((p) => p.id === operation.pageId);
        if (page) {
          for (const rootId of [...page.rootNodeIds]) {
            deleteNodeRecursive(next, rootId);
          }
          next.pages = next.pages.filter((p) => p.id !== operation.pageId);
        }
        break;
      }
    }
  }

  return next;
}

import {
  applyPatchOperations,
  BilingualSnapshot,
  BlockPresetId,
  buildRepeaterTemplateNodes,
  canDropIntoContainer,
  CanvasNode,
  COMPONENT_REGISTRY,
  computeTranslatableFingerprint,
  CvDocumentState,
  CvLanguageCode,
  detectCvLanguage,
  extractBilingualSnapshot,
  instantiateBlockPreset,
  isInsideRepeater,
  NodeType,
  PatchOperation,
  removeFabricatedItemByPath,
  REPEATER_SOURCE_META,
  RepeaterDataSource,
  setValueByPath,
} from '@cv-cms/shared';
import { produce } from 'immer';
import { create } from 'zustand';
import { api } from '../lib/api';

export interface LoadedCvDocument extends CvDocumentState {
  _id: string;
  shareToken: string;
  version: number;
}

export interface FlowDragState {
  draggedNodeId: string;
  sourceParentId: string;
  draggedName: string;
  draggedHeight: number;
  targetParentId: string | null;
  targetIndex: number;
  /** Optional horizontal side-drop target (Notion-style row creation) */
  sideTargetNodeId?: string | null;
  sidePlacement?: 'left' | 'right' | null;
  pointerX: number;
  pointerY: number;
}

export type FlowDropInstruction =
  | {
      kind: 'reorder';
      targetParentId: string;
      targetIndex: number;
    }
  | {
      kind: 'beside';
      targetNodeId: string;
      side: 'left' | 'right';
    };

interface CanvasStore {
  doc: LoadedCvDocument | null;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  activePageId: string;
  addBlockOpen: boolean;
  rightPanelTab: 'inspector' | 'copilot';
  leftSidebarCollapsed: boolean;
  rightSidebarCollapsed: boolean;
  copilotFocusTick: number;
  aiHighlightedNodeIds: string[];
  aiHighlightedPaths: string[];
  aiRenderOrderMap: Record<string, number>;
  aiRenderActive: boolean;
  aiLayoutTransitionTick: number;
  translatingScope: 'full' | string | null;
  zoom: number;
  showGrid: boolean;
  dirty: boolean;
  savedFingerprint: string;
  saving: boolean;
  saveError: string | null;
  past: LoadedCvDocument[];
  future: LoadedCvDocument[];
  flowDrag: FlowDragState | null;

  loadDocument: (doc: LoadedCvDocument) => void;
  setSelectedNode: (nodeId: string | null) => void;
  setHoveredNode: (nodeId: string | null) => void;
  setActivePage: (pageId: string) => void;
  setAddBlockOpen: (open: boolean) => void;
  openAddBlockForNode: (nodeId: string) => void;
  setRightPanelTab: (tab: 'inspector' | 'copilot') => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleCopilotForNode: (nodeId?: string | null) => void;
  dismissFabricatedNotices: () => void;
  triggerAiEntranceAnimation: () => void;
  swapCvLanguage: (
    targetLang?: 'vi' | 'en',
  ) => Promise<{ ok: boolean; targetLanguage?: CvLanguageCode; cached?: boolean; error?: string }>;
  translateNode: (
    nodeId: string,
    targetLang: CvLanguageCode,
  ) => Promise<{ ok: boolean; translatedCount?: number; error?: string }>;
  setZoom: (zoom: number) => void;
  toggleGrid: () => void;
  markClean: (updatedVersion?: number) => void;
  syncSavedMeta: (version: number, title?: string) => void;
  saveDocument: (
    commitMessage?: string,
  ) => Promise<{ ok: boolean; version?: number; error?: string }>;
  setFlowDrag: (state: FlowDragState | null) => void;

  commitHistory: () => void;
  undo: () => void;
  redo: () => void;

  updateMeta: (
    patch: Partial<Pick<LoadedCvDocument, 'title' | 'visibility' | 'hideSensitiveOnPublic'>>,
  ) => void;
  updateNodeFrame: (
    nodeId: string,
    framePatch: Partial<CanvasNode['frame']>,
    recordHistory?: boolean,
  ) => void;
  updateNodeProps: (nodeId: string, propsPatch: Record<string, unknown>) => void;
  updateNodeFields: (
    nodeId: string,
    patch: Partial<Pick<CanvasNode, 'name' | 'content' | 'binding' | 'dataSource'>>,
  ) => void;
  updateBoundDataValue: (path: string, value: any, recordHistory?: boolean) => void;
  toggleSensitiveBasicField: (field: 'email' | 'phone') => void;
  moveFlowNode: (nodeId: string, targetParentId: string, targetIndex: number) => void;
  dropFlowNode: (nodeId: string, instruction: FlowDropInstruction) => void;
  setContainerGridLayout: (
    nodeId: string,
    layoutStyle: 'flex' | 'grid',
    gridTemplate?: string,
    columnCount?: number,
    preferSelectedNodeId?: string,
  ) => void;
  wrapNodeIntoTwoColumns: (nodeId: string) => void;
  addNodeFromRegistry: (type: NodeType, pageId?: string, parentId?: string | null) => void;
  addBlockPreset: (presetId: BlockPresetId) => void;
  duplicateNode: (nodeId: string) => void;
  deleteNode: (nodeId: string) => void;
  reorderNodeZ: (nodeId: string, direction: 'up' | 'down' | 'front' | 'back') => void;
  switchRepeaterDataSource: (repeaterId: string, source: RepeaterDataSource) => void;
  updateCollectionItems: (source: RepeaterDataSource, items: Record<string, any>[]) => void;
  updateDataStore: (dataStore: Record<string, any>) => void;
  updateThemeColor: (tokenKey: string, value: string) => void;
  applyThemeColors: (colors: Record<string, string>) => void;
  updateThemeFont: (target: 'heading' | 'body', fontFamily: string) => void;
  addPage: () => void;
  deletePage: (pageId: string) => void;
  applyAgentPatches: (ops: PatchOperation[]) => void;
}

function cloneDoc(doc: LoadedCvDocument): LoadedCvDocument {
  return JSON.parse(JSON.stringify(doc));
}

let aiRenderClearTimer: number | null = null;

/**
 * Computes natural top-to-bottom reading-order stagger indices for an AI render cascade.
 * Root decorative backgrounds get index 0; leaf content blocks & repeaters materialize
 * sequentially so the A4 CV visibly "renders" block by block.
 */
function buildAiRenderOrderMap(doc: Pick<CvDocumentState, 'pages' | 'nodes'>): Record<string, number> {
  const orderMap: Record<string, number> = {};
  let cursor = 1;

  const visit = (nodeId: string, isRoot: boolean) => {
    const node = doc.nodes[nodeId];
    if (!node || node.frame.visible === false) return;

    if (node.type === 'Shape' && isRoot) {
      orderMap[nodeId] = 0;
      return;
    }

    if (node.type === 'Container' || node.type === 'Group') {
      const children = node.childrenIds || [];
      if (children.length === 0) {
        orderMap[nodeId] = cursor++;
        return;
      }
      for (const cid of children) {
        visit(cid, false);
      }
      return;
    }

    // Visual content leaf or Repeater (Repeater items stagger internally from this base order)
    orderMap[nodeId] = cursor++;
  };

  for (const page of doc.pages || []) {
    const sortedRoots = [...(page.rootNodeIds || [])]
      .filter((id) => Boolean(doc.nodes[id]))
      .sort((a, b) => {
        const na = doc.nodes[a];
        const nb = doc.nodes[b];
        if (na.type === 'Shape' && nb.type !== 'Shape') return -1;
        if (nb.type === 'Shape' && na.type !== 'Shape') return 1;
        return (na.frame.y ?? 0) - (nb.frame.y ?? 0) || (na.frame.x ?? 0) - (nb.frame.x ?? 0);
      });
    for (const rootId of sortedRoots) {
      visit(rootId, true);
    }
  }

  return orderMap;
}

/**
 * Deterministic fingerprint of editable CV content & layout fields so Undo / Redo
 * accurately restores `dirty = false` whenever the canvas matches the last saved snapshot.
 */
function computeSavedFingerprint(doc: LoadedCvDocument | null): string {
  if (!doc) return '';
  return JSON.stringify(
    {
      title: doc.title,
      visibility: doc.visibility,
      hideSensitiveOnPublic: doc.hideSensitiveOnPublic,
      theme: doc.theme,
      dataStore: doc.dataStore,
      pages: doc.pages,
      nodes: doc.nodes,
    },
    (_key, value) => (value === '' ? undefined : value),
  );
}

function isStyledContainer(node: CanvasNode): boolean {
  const bg = String(node.props?.background ?? 'transparent');
  const hasBg = Boolean(bg && bg !== 'transparent');
  const hasBorder = Number(node.props?.borderWidth ?? 0) > 0;
  const hasPadding = Number(node.props?.padding ?? 0) > 0;
  return hasBg || hasBorder || hasPadding;
}

/**
 * Recognizes transparent layout-only wrappers auto-inserted by side-by-side drag
 * or 1-click "Đặt thành 2 cột". Never matches root page columns, semantic sections,
 * or containers with deliberate background/border/padding styling.
 */
function isAutoLayoutWrapper(node: CanvasNode | undefined): boolean {
  if (!node || node.type !== 'Container' || !node.parentId) return false;
  if (isStyledContainer(node)) return false;
  return Boolean(
    node.props?._autoWrapper ||
      node.props?._autoRow ||
      node.id.startsWith('grid_') ||
      node.id.startsWith('row_'),
  );
}

/** Recognizes empty placeholder columns auto-generated when splitting into N grid columns */
function isEmptyAutoColumn(node: CanvasNode | undefined): boolean {
  if (!node || node.type !== 'Container') return false;
  if ((node.childrenIds || []).length > 0) return false;
  if (isStyledContainer(node)) return false;
  return Boolean(
    node.props?._autoCol || (node.id.startsWith('col_') && /^Cột \d+$/.test(node.name)),
  );
}

/**
 * Removes trailing empty auto-created placeholder columns from a Container down to `keepMinCount`.
 * Never deletes any column that contains user content or custom styling.
 */
function pruneEmptyAutoColumns(
  draft: LoadedCvDocument,
  containerId: string,
  keepMinCount = 0,
): void {
  const container = draft.nodes[containerId];
  if (!container || container.type !== 'Container') return;
  for (let i = container.childrenIds.length - 1; i >= 0; i--) {
    if (container.childrenIds.length <= keepMinCount) break;
    const cid = container.childrenIds[i];
    if (isEmptyAutoColumn(draft.nodes[cid])) {
      container.childrenIds.splice(i, 1);
      delete draft.nodes[cid];
    }
  }
}

/**
 * Single Source of Truth tree normalizer for auto-created layout wrappers:
 * - Prunes empty auto-columns when leaving horizontal/grid mode
 * - Unwraps (hoists children back to parent) when an auto-wrapper drops to <= 1 child
 *   OR is switched back to vertical flow inside a vertical parent
 * - Recurses upward to flatten any double-nested legacy wrappers cleanly.
 */
function normalizeAutoWrapper(
  draft: LoadedCvDocument,
  containerId: string | null,
): { unwrapped: boolean; focusNodeId: string | null } {
  if (!containerId) return { unwrapped: false, focusNodeId: null };
  const container = draft.nodes[containerId];
  if (!container || !isAutoLayoutWrapper(container)) {
    return { unwrapped: false, focusNodeId: null };
  }
  if (!container.parentId || !draft.nodes[container.parentId]) {
    return { unwrapped: false, focusNodeId: null };
  }

  const parent = draft.nodes[container.parentId];
  if (parent.type !== 'Container') return { unwrapped: false, focusNodeId: null };

  const isHorizontal =
    container.props?.layoutStyle === 'grid' || container.props?.direction === 'row';

  if (!isHorizontal) {
    pruneEmptyAutoColumns(draft, containerId, 0);
  }

  const realChildren = container.childrenIds.filter((cid) => Boolean(draft.nodes[cid]));
  const parentIsVertical =
    parent.props?.layoutStyle !== 'grid' && parent.props?.direction !== 'row';

  const shouldUnwrap =
    realChildren.length <= 1 || (!isHorizontal && parentIsVertical);

  if (!shouldUnwrap) {
    return { unwrapped: false, focusNodeId: null };
  }

  const idx = parent.childrenIds.indexOf(containerId);
  if (idx < 0) return { unwrapped: false, focusNodeId: null };

  // Also clean up any trailing empty auto-column if only 1 real child remains
  const keptChildren = realChildren.filter((cid) => !isEmptyAutoColumn(draft.nodes[cid]));
  for (const cid of realChildren) {
    if (!keptChildren.includes(cid)) {
      delete draft.nodes[cid];
    }
  }

  for (const cid of keptChildren) {
    const child = draft.nodes[cid];
    if (child) {
      child.parentId = parent.id;
      child.pageId = parent.pageId;
      child.layoutMode = 'flow';
    }
  }

  parent.childrenIds.splice(idx, 1, ...keptChildren);
  delete draft.nodes[containerId];

  const preferredFocus = keptChildren[0] || parent.id;

  // Recurse upward in case parent itself is a redundant legacy auto-wrapper
  const upper = normalizeAutoWrapper(draft, parent.id);
  return {
    unwrapped: true,
    focusNodeId: upper.unwrapped ? keptChildren[0] || upper.focusNodeId : preferredFocus,
  };
}

/**
 * Resolves the cleanest container & insertion index for newly added blocks/presets:
 * 1. Selected Container (outside Repeater) -> append inside it.
 * 2. Selected child inside Container (outside Repeater) -> insert right below it.
 * 3. Otherwise -> append to the primary column Container of the active page (never scatter randomly).
 */
function resolveSmartInsertionTarget(
  doc: LoadedCvDocument,
  pageId: string,
  selectedNodeId: string | null,
): { parentId: string | null; insertIndex?: number } {
  if (selectedNodeId && doc.nodes[selectedNodeId] && !isInsideRepeater(doc.nodes, selectedNodeId)) {
    const sel = doc.nodes[selectedNodeId];
    if (sel.type === 'Container') {
      return { parentId: sel.id };
    }
    if (sel.parentId && doc.nodes[sel.parentId]?.type === 'Container') {
      const siblings = doc.nodes[sel.parentId].childrenIds || [];
      const idx = siblings.indexOf(sel.id);
      return { parentId: sel.parentId, insertIndex: idx >= 0 ? idx + 1 : undefined };
    }
  }

  // Default: find main content column Container on the active page
  const page = doc.pages.find((p) => p.id === pageId) || doc.pages[0];
  const rootContainers = (page?.rootNodeIds || [])
    .map((id) => doc.nodes[id])
    .filter((n): n is CanvasNode => Boolean(n && n.type === 'Container'));

  if (rootContainers.length > 0) {
    // Prefer widest root container (e.g. col_main or ats_flow_root) over narrow sidebar
    const mainCol = [...rootContainers].sort((a, b) => b.frame.width - a.frame.width)[0];
    return { parentId: mainCol.id };
  }

  return { parentId: null };
}

export const useCanvasStore = create<CanvasStore>((rawSet, get) => {
  // Single Source of Truth for `dirty`: whenever any edit/undo/redo updates `doc`,
  // compare it against `savedFingerprint` so reverting to the saved state (via Ctrl+Z,
  // Backspace, native textarea undo, or Undo button) automatically clears `dirty`.
  const set: typeof rawSet = (partial, replace) => {
    rawSet((state) => {
      const patch = typeof partial === 'function' ? partial(state) : partial;
      if (!patch || typeof patch !== 'object') return patch;
      const next = patch as Partial<CanvasStore>;
      if (next.doc && next.dirty === true && state.savedFingerprint) {
        return {
          ...next,
          dirty: computeSavedFingerprint(next.doc) !== state.savedFingerprint,
        };
      }
      return next;
    }, replace as any);
  };

  return {
  doc: null,
  selectedNodeId: null,
  hoveredNodeId: null,
  activePageId: 'page_1',
  addBlockOpen: false,
  rightPanelTab: 'inspector',
  leftSidebarCollapsed: false,
  rightSidebarCollapsed: false,
  copilotFocusTick: 0,
  aiHighlightedNodeIds: [],
  aiHighlightedPaths: [],
  aiRenderOrderMap: {},
  aiRenderActive: false,
  aiLayoutTransitionTick: 0,
  translatingScope: null,
  zoom: 0.85,
  showGrid: false,
  dirty: false,
  savedFingerprint: '',
  saving: false,
  saveError: null,
  past: [],
  future: [],
  flowDrag: null,

  loadDocument: (doc) => {
    const cloned = cloneDoc(doc);
    set({
      doc: cloned,
      selectedNodeId: null,
      hoveredNodeId: null,
      activePageId: doc.pages?.[0]?.id || 'page_1',
      addBlockOpen: false,
      aiHighlightedNodeIds: [],
      aiHighlightedPaths: [],
      aiRenderOrderMap: {},
      aiRenderActive: false,
      translatingScope: null,
      dirty: false,
      savedFingerprint: computeSavedFingerprint(cloned),
      saving: false,
      saveError: null,
      past: [],
      future: [],
      flowDrag: null,
    });
  },

  setSelectedNode: (nodeId) => set({ selectedNodeId: nodeId }),
  setHoveredNode: (nodeId) => set({ hoveredNodeId: nodeId }),
  setActivePage: (pageId) => set({ activePageId: pageId }),
  setAddBlockOpen: (addBlockOpen) => set({ addBlockOpen }),
  openAddBlockForNode: (nodeId) => set({ selectedNodeId: nodeId, addBlockOpen: true }),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab, rightSidebarCollapsed: false }),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarCollapsed: !s.leftSidebarCollapsed, addBlockOpen: false })),
  toggleRightSidebar: () => set((s) => ({ rightSidebarCollapsed: !s.rightSidebarCollapsed })),
  toggleCopilotForNode: (nodeId) =>
    set((s) => {
      const targetId = nodeId ?? s.selectedNodeId;
      if (!s.rightSidebarCollapsed && s.rightPanelTab === 'copilot' && targetId === s.selectedNodeId) {
        return { rightPanelTab: 'inspector' };
      }
      return {
        selectedNodeId: targetId ?? s.selectedNodeId,
        rightPanelTab: 'copilot',
        rightSidebarCollapsed: false,
        copilotFocusTick: s.copilotFocusTick + 1,
      };
    }),
  dismissFabricatedNotices: () => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.dataStore = draft.dataStore || {};
      draft.dataStore._aiFabricatedFields = [];
      draft.dataStore._sampleCollections = [];
    });
    set({ doc: nextDoc, dirty: true });
  },
  triggerAiEntranceAnimation: () => {
    const doc = get().doc;
    if (!doc) return;
    if (aiRenderClearTimer !== null) {
      window.clearTimeout(aiRenderClearTimer);
      aiRenderClearTimer = null;
    }
    const orderMap = buildAiRenderOrderMap(doc);
    set((s) => ({
      aiLayoutTransitionTick: s.aiLayoutTransitionTick + 1,
      aiRenderOrderMap: orderMap,
      aiRenderActive: true,
      aiHighlightedNodeIds: [],
      aiHighlightedPaths: [],
    }));
    aiRenderClearTimer = window.setTimeout(() => {
      aiRenderClearTimer = null;
      set({
        aiRenderOrderMap: {},
        aiRenderActive: false,
        aiHighlightedNodeIds: [],
        aiHighlightedPaths: [],
      });
    }, 2200);
  },
  swapCvLanguage: async (explicitTarget) => {
    const state = get();
    if (!state.doc || state.translatingScope) return { ok: false };

    const doc = state.doc;
    const currentLang = detectCvLanguage(doc);
    const nextLang: 'vi' | 'en' = explicitTarget || (currentLang === 'vi' ? 'en' : 'vi');
    if (nextLang === currentLang) {
      return { ok: true, targetLanguage: nextLang, cached: true };
    }

    const currentSnapshot = extractBilingualSnapshot(doc);
    const currentFp = computeTranslatableFingerprint(doc);
    const cache = doc.dataStore?._bilingualCache as
      | (Partial<Record<CvLanguageCode, BilingualSnapshot>> & { _pairFp?: string })
      | undefined;

    // 0-token instant swap when opposite-language snapshot is cached & user hasn't edited since last swap
    const cachedTarget = cache?.[nextLang];
    if (cachedTarget && cache?._pairFp === currentFp) {
      state.commitHistory();
      const restoredDoc = produce(doc, (draft) => {
        for (const [nid, content] of Object.entries(cachedTarget.staticNodes || {})) {
          if (draft.nodes[nid] && !String(draft.nodes[nid].content || '').includes('{{')) {
            draft.nodes[nid].content = content;
          }
        }
        draft.dataStore = draft.dataStore || {};
        draft.dataStore.basics = {
          ...(draft.dataStore.basics || {}),
          ...(cachedTarget.dataSlice.headline !== undefined
            ? { headline: cachedTarget.dataSlice.headline }
            : {}),
          ...(cachedTarget.dataSlice.summary !== undefined
            ? { summary: cachedTarget.dataSlice.summary }
            : {}),
          ...(cachedTarget.dataSlice.location !== undefined
            ? { location: cachedTarget.dataSlice.location }
            : {}),
        };
        if (cachedTarget.dataSlice.skills) draft.dataStore.skills = cachedTarget.dataSlice.skills;
        if (cachedTarget.dataSlice.languages)
          draft.dataStore.languages = cachedTarget.dataSlice.languages;
        if (cachedTarget.dataSlice.experiences)
          draft.dataStore.experiences = cachedTarget.dataSlice.experiences;
        if (cachedTarget.dataSlice.projects)
          draft.dataStore.projects = cachedTarget.dataSlice.projects;
        if (cachedTarget.dataSlice.educations)
          draft.dataStore.educations = cachedTarget.dataSlice.educations;
        draft.dataStore._cvLanguage = nextLang;
      });

      const nextFp = computeTranslatableFingerprint(restoredDoc);
      const finalDoc = produce(restoredDoc, (draft) => {
        draft.dataStore._bilingualCache = {
          ...(draft.dataStore._bilingualCache || {}),
          [currentLang]: currentSnapshot,
          [nextLang]: extractBilingualSnapshot(restoredDoc),
          _pairFp: nextFp,
        };
      });

      const orderMap = buildAiRenderOrderMap(finalDoc);
      if (aiRenderClearTimer !== null) window.clearTimeout(aiRenderClearTimer);
      set((s) => ({
        doc: finalDoc,
        dirty: true,
        aiRenderOrderMap: orderMap,
        aiRenderActive: true,
        aiHighlightedNodeIds: [],
        aiHighlightedPaths: [],
        aiLayoutTransitionTick: s.aiLayoutTransitionTick + 1,
      }));
      aiRenderClearTimer = window.setTimeout(() => {
        aiRenderClearTimer = null;
        set({ aiRenderOrderMap: {}, aiRenderActive: false });
      }, 1900);
      return { ok: true, targetLanguage: nextLang, cached: true };
    }

    // Cache miss or edited content -> call fast single-shot translation endpoint
    set({ translatingScope: 'full' });
    try {
      const { data } = await api.post(`/agent/cvs/${doc._id}/translate`, {
        targetLanguage: nextLang,
        scope: 'full',
        currentState: {
          title: doc.title,
          templateSlug: doc.templateSlug,
          theme: doc.theme,
          dataStore: doc.dataStore,
          pages: doc.pages,
          nodes: doc.nodes,
        },
      });

      const ops: PatchOperation[] = Array.isArray(data?.operations) ? data.operations : [];
      const latestDoc = get().doc;
      if (!latestDoc || ops.length === 0) {
        set({ translatingScope: null });
        return { ok: false, error: data?.message || 'Không có nội dung cần dịch.' };
      }

      get().commitHistory();
      const translatedState = applyPatchOperations(latestDoc, ops);
      const translatedDoc: LoadedCvDocument = { ...latestDoc, ...translatedState };
      const translatedSnapshot = extractBilingualSnapshot(translatedDoc);
      const translatedFp = computeTranslatableFingerprint(translatedDoc);

      const finalDoc = produce(translatedDoc, (draft) => {
        draft.dataStore = draft.dataStore || {};
        draft.dataStore._cvLanguage = nextLang;
        draft.dataStore._bilingualCache = {
          ...(draft.dataStore._bilingualCache || {}),
          [currentLang]: currentSnapshot,
          [nextLang]: translatedSnapshot,
          _pairFp: translatedFp,
        };
      });

      const orderMap = buildAiRenderOrderMap(finalDoc);
      if (aiRenderClearTimer !== null) window.clearTimeout(aiRenderClearTimer);
      set((s) => ({
        doc: finalDoc,
        dirty: true,
        translatingScope: null,
        aiRenderOrderMap: orderMap,
        aiRenderActive: true,
        aiHighlightedNodeIds: [],
        aiHighlightedPaths: [],
        aiLayoutTransitionTick: s.aiLayoutTransitionTick + 1,
      }));
      aiRenderClearTimer = window.setTimeout(() => {
        aiRenderClearTimer = null;
        set({ aiRenderOrderMap: {}, aiRenderActive: false });
      }, 2100);

      return { ok: true, targetLanguage: nextLang, cached: false };
    } catch (err: any) {
      set({ translatingScope: null });
      return {
        ok: false,
        error: err?.response?.data?.message || err?.message || 'Không thể dịch CV lúc này.',
      };
    }
  },
  translateNode: async (nodeId, targetLang) => {
    const state = get();
    if (!state.doc || state.translatingScope) return { ok: false };
    const doc = state.doc;
    if (!doc.nodes[nodeId]) return { ok: false, error: 'Không tìm thấy khối.' };

    set({ translatingScope: nodeId });
    try {
      const { data } = await api.post(`/agent/cvs/${doc._id}/translate`, {
        targetLanguage: targetLang,
        scope: 'node',
        nodeId,
        currentState: {
          title: doc.title,
          templateSlug: doc.templateSlug,
          theme: doc.theme,
          dataStore: doc.dataStore,
          pages: doc.pages,
          nodes: doc.nodes,
        },
      });

      const ops: PatchOperation[] = Array.isArray(data?.operations) ? data.operations : [];
      const latestDoc = get().doc;
      if (!latestDoc || ops.length === 0) {
        set({ translatingScope: null });
        return {
          ok: false,
          translatedCount: 0,
          error: data?.message || 'Khối này không có nội dung mới cần dịch.',
        };
      }

      get().commitHistory();
      const nextState = applyPatchOperations(latestDoc, ops);
      const nextDoc = produce({ ...latestDoc, ...nextState } as LoadedCvDocument, (draft) => {
        // Invalidate full-CV pair fingerprint so next header swap reflects this partial edit
        if (draft.dataStore?._bilingualCache) {
          draft.dataStore._bilingualCache = {
            ...draft.dataStore._bilingualCache,
            _pairFp: '',
          };
        }
      });

      const touchedNodes = new Set<string>([nodeId]);
      const touchedPaths = new Set<string>();
      for (const op of ops) {
        if (op.op === 'update_node') touchedNodes.add(op.nodeId);
        if (op.op === 'update_data_store') touchedPaths.add(op.path);
      }

      if (aiRenderClearTimer !== null) window.clearTimeout(aiRenderClearTimer);
      set({
        doc: nextDoc,
        dirty: true,
        translatingScope: null,
        aiRenderOrderMap: {},
        aiRenderActive: false,
        aiHighlightedNodeIds: Array.from(touchedNodes),
        aiHighlightedPaths: Array.from(touchedPaths),
      });
      aiRenderClearTimer = window.setTimeout(() => {
        aiRenderClearTimer = null;
        set({ aiHighlightedNodeIds: [], aiHighlightedPaths: [] });
      }, 1700);

      return { ok: true, translatedCount: data?.translatedCount ?? ops.length };
    } catch (err: any) {
      set({ translatingScope: null });
      return {
        ok: false,
        error: err?.response?.data?.message || err?.message || 'Không thể dịch khối lúc này.',
      };
    }
  },
  setZoom: (zoom) => set({ zoom: Math.max(0.35, Math.min(2, Number(zoom.toFixed(2)))) }),
  toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  setFlowDrag: (flowDrag) => set({ flowDrag }),
  markClean: (updatedVersion) =>
    set((s) => {
      const nextDoc =
        s.doc && updatedVersion !== undefined ? { ...s.doc, version: updatedVersion } : s.doc;
      return {
        dirty: false,
        savedFingerprint: computeSavedFingerprint(nextDoc),
        saveError: null,
        doc: nextDoc,
      };
    }),

  syncSavedMeta: (version, title) =>
    set((s) => {
      const nextDoc = s.doc
        ? {
            ...s.doc,
            version,
            title: title !== undefined ? title : s.doc.title,
          }
        : s.doc;
      return {
        dirty: false,
        savedFingerprint: computeSavedFingerprint(nextDoc),
        saveError: null,
        doc: nextDoc,
      };
    }),

  saveDocument: async (commitMessage) => {
    const { doc, saving } = get();
    if (!doc || saving) return { ok: false };
    set({ saving: true, saveError: null });
    try {
      const { data } = await api.patch(`/cvs/${doc._id}`, {
        title: doc.title,
        visibility: doc.visibility,
        hideSensitiveOnPublic: doc.hideSensitiveOnPublic,
        targetJob: doc.targetJob,
        theme: doc.theme,
        dataStore: doc.dataStore,
        pages: doc.pages,
        nodes: doc.nodes,
        commitMessage,
      });
      set((s) => {
        const nextDoc = s.doc
          ? {
              ...s.doc,
              version: data.version,
              targetJob: data.targetJob ?? s.doc.targetJob,
            }
          : s.doc;
        return {
          saving: false,
          dirty: false,
          savedFingerprint: computeSavedFingerprint(nextDoc),
          saveError: null,
          doc: nextDoc,
        };
      });
      return { ok: true, version: data.version };
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể lưu CV';
      set({ saving: false, saveError: msg });
      return { ok: false, error: msg };
    }
  },

  commitHistory: () => {
    const { doc, past } = get();
    if (!doc) return;
    set({
      past: [...past.slice(-39), cloneDoc(doc)],
      future: [],
    });
  },

  undo: () => {
    const { past, doc, future, savedFingerprint } = get();
    if (!doc || past.length === 0) return;
    const previous = past[past.length - 1];
    const isDirty = computeSavedFingerprint(previous) !== savedFingerprint;
    set({
      doc: previous,
      past: past.slice(0, -1),
      future: [cloneDoc(doc), ...future.slice(0, 39)],
      dirty: isDirty,
    });
  },

  redo: () => {
    const { past, doc, future, savedFingerprint } = get();
    if (!doc || future.length === 0) return;
    const next = future[0];
    const isDirty = computeSavedFingerprint(next) !== savedFingerprint;
    set({
      doc: next,
      past: [...past.slice(-39), cloneDoc(doc)],
      future: future.slice(1),
      dirty: isDirty,
    });
  },

  updateMeta: (patch) => {
    const { doc } = get();
    if (!doc) return;
    set({ doc: { ...doc, ...patch }, dirty: true });
  },

  updateNodeFrame: (nodeId, framePatch, recordHistory = false) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    if (recordHistory) state.commitHistory();

    const nextDoc = produce(state.doc, (draft) => {
      const node = draft.nodes[nodeId];
      if (!node) return;
      node.frame = { ...node.frame, ...framePatch };
    });
    set({ doc: nextDoc, dirty: true });
  },

  updateNodeProps: (nodeId, propsPatch) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    state.commitHistory();
    let nextSelected = state.selectedNodeId;
    const nextDoc = produce(state.doc, (draft) => {
      const node = draft.nodes[nodeId];
      if (!node) return;
      node.props = { ...node.props, ...propsPatch };

      // If user deliberately adds visual styling, promote auto-wrapper/col to a permanent container
      if (node.type === 'Container' && isStyledContainer(node)) {
        delete node.props._autoWrapper;
        delete node.props._autoRow;
        delete node.props._autoCol;
      }

      // If switching an auto-wrapper back to vertical column flow, auto-unwrap it cleanly
      if (
        node.type === 'Container' &&
        propsPatch.direction === 'column' &&
        node.props.layoutStyle !== 'grid'
      ) {
        const res = normalizeAutoWrapper(draft, nodeId);
        if (res.unwrapped && nextSelected === nodeId) {
          nextSelected = res.focusNodeId;
        }
      }
    });
    set({ doc: nextDoc, selectedNodeId: nextSelected, dirty: true });
  },

  updateNodeFields: (nodeId, patch) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      const node = draft.nodes[nodeId];
      if (!node) return;
      if (patch.name !== undefined) node.name = patch.name;
      if (patch.content !== undefined) node.content = patch.content;
      if (patch.binding !== undefined) node.binding = patch.binding;
      if (patch.dataSource !== undefined) node.dataSource = patch.dataSource;
    });
    set({ doc: nextDoc, dirty: true });
  },

  updateBoundDataValue: (path, value, recordHistory = false) => {
    const state = get();
    if (!state.doc) return;
    if (recordHistory) state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.dataStore = draft.dataStore || {};
      setValueByPath(draft.dataStore, path, value);
      if (Array.isArray(draft.dataStore._aiFabricatedFields)) {
        draft.dataStore._aiFabricatedFields = removeFabricatedItemByPath(
          draft.dataStore._aiFabricatedFields,
          path,
        );
      }
    });
    set({ doc: nextDoc, dirty: true });
  },

  moveFlowNode: (nodeId, targetParentId, targetIndex) => {
    get().dropFlowNode(nodeId, { kind: 'reorder', targetParentId, targetIndex });
  },

  /**
   * Switches a Container between Flex Flow and CSS Grid Columns (e.g. "1fr 2fr").
   * - Going to Grid: auto-fills missing empty auto-columns OR prunes trailing empty auto-columns when shrinking column count.
   * - Returning to Flex: defaults to vertical column, prunes empty auto-columns, and auto-unwraps redundant transparent wrappers.
   */
  setContainerGridLayout: (nodeId, layoutStyle, gridTemplate, columnCount, preferSelectedNodeId) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    const target = state.doc.nodes[nodeId];
    if (target.type !== 'Container') return;

    state.commitHistory();
    let nextSelected = preferSelectedNodeId ?? state.selectedNodeId;
    const nextDoc = produce(state.doc, (draft) => {
      const node = draft.nodes[nodeId];
      if (!node) return;
      node.props = {
        ...node.props,
        layoutStyle,
        ...(layoutStyle === 'grid'
          ? {
              gridTemplate: gridTemplate || node.props?.gridTemplate || '1fr 1fr',
              gap: node.props?.gap ?? 14,
            }
          : {
              direction: 'column',
            }),
      };

      if (layoutStyle === 'grid' && columnCount) {
        if (node.childrenIds.length < columnCount) {
          const missing = columnCount - node.childrenIds.length;
          for (let i = 0; i < missing; i++) {
            const colId = `col_${Math.random().toString(36).slice(2, 8)}`;
            draft.nodes[colId] = {
              id: colId,
              pageId: node.pageId,
              parentId: node.id,
              name: `Cột ${node.childrenIds.length + 1}`,
              type: 'Container',
              layoutMode: 'flow',
              frame: {
                x: 0,
                y: 0,
                width: Math.round(node.frame.width / columnCount),
                height: 'auto',
                rotation: 0,
                zIndex: 10,
                locked: false,
                visible: true,
              },
              props: {
                direction: 'column',
                gap: 8,
                padding: 0,
                align: 'stretch',
                justify: 'flex-start',
                background: 'transparent',
                borderColor: 'transparent',
                borderWidth: 0,
                radius: 0,
                _autoCol: true,
              },
              childrenIds: [],
            };
            node.childrenIds.push(colId);
          }
        } else if (node.childrenIds.length > columnCount) {
          pruneEmptyAutoColumns(draft, node.id, columnCount);
        }
      } else if (layoutStyle === 'flex') {
        pruneEmptyAutoColumns(draft, node.id, 0);
        const res = normalizeAutoWrapper(draft, node.id);
        if (res.unwrapped) {
          if (preferSelectedNodeId && draft.nodes[preferSelectedNodeId]) {
            nextSelected = preferSelectedNodeId;
          } else if (nextSelected === nodeId || !nextSelected || !draft.nodes[nextSelected]) {
            nextSelected = res.focusNodeId;
          }
        }
      }
    });
    set({ doc: nextDoc, selectedNodeId: nextSelected, dirty: true });
  },

  /**
   * Wraps a selected leaf block + an empty sibling column into a 2-column Grid Container in 1 click.
   * Guard: if the parent is ALREADY an auto-wrapper or horizontal/grid container, reuse it instead of nesting wrappers.
   */
  wrapNodeIntoTwoColumns: (nodeId) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    const node = state.doc.nodes[nodeId];
    if (!node.parentId || !state.doc.nodes[node.parentId]) return;

    const existingParent = state.doc.nodes[node.parentId];
    if (
      existingParent.type === 'Container' &&
      (existingParent.props?.layoutStyle === 'grid' ||
        existingParent.props?.direction === 'row' ||
        isAutoLayoutWrapper(existingParent))
    ) {
      // Reuse existing layout wrapper instead of double-nesting "Bố cục 2 cột > Bố cục 2 cột"
      state.setContainerGridLayout(existingParent.id, 'grid', '1fr 1fr', 2, existingParent.id);
      return;
    }

    state.commitHistory();
    let newGridId = '';
    const nextDoc = produce(state.doc, (draft) => {
      const target = draft.nodes[nodeId];
      const parent = draft.nodes[target.parentId!];
      if (!parent || parent.type !== 'Container') return;
      const idx = parent.childrenIds.indexOf(nodeId);
      if (idx < 0) return;

      const gridId = `grid_${Math.random().toString(36).slice(2, 8)}`;
      const emptyColId = `col_${Math.random().toString(36).slice(2, 8)}`;
      newGridId = gridId;

      draft.nodes[emptyColId] = {
        id: emptyColId,
        pageId: target.pageId,
        parentId: gridId,
        name: 'Cột 2',
        type: 'Container',
        layoutMode: 'flow',
        frame: {
          x: 0,
          y: 0,
          width: Math.round(parent.frame.width / 2),
          height: 'auto',
          rotation: 0,
          zIndex: 10,
          locked: false,
          visible: true,
        },
        props: {
          direction: 'column',
          gap: 8,
          padding: 0,
          align: 'stretch',
          justify: 'flex-start',
          background: 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
          radius: 0,
          _autoCol: true,
        },
        childrenIds: [],
      };

      draft.nodes[gridId] = {
        id: gridId,
        pageId: target.pageId,
        parentId: parent.id,
        name: 'Bố cục 2 cột',
        type: 'Container',
        layoutMode: 'flow',
        frame: {
          x: 0,
          y: 0,
          width: parent.frame.width,
          height: 'auto',
          rotation: 0,
          zIndex: 10,
          locked: false,
          visible: true,
        },
        props: {
          layoutStyle: 'grid',
          gridTemplate: '1fr 1fr',
          direction: 'row',
          gap: 14,
          padding: 0,
          align: 'start',
          justify: 'flex-start',
          background: 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
          radius: 0,
          _autoWrapper: true,
        },
        childrenIds: [nodeId, emptyColId],
      };

      target.parentId = gridId;
      parent.childrenIds.splice(idx, 1, gridId);
    });

    set({ doc: nextDoc, selectedNodeId: newGridId || nodeId, dirty: true });
  },

  /**
   * Unified flow drop handler:
   * - kind === 'reorder': vertical/flow insertion into targetParentId at targetIndex + auto-unwrap empty rows.
   * - kind === 'beside': horizontal side-by-side placement (inserts into existing row up to 3 columns,
   *   or auto-wraps target + dragged into a clean flex-row Container) + auto-unwrap source row if left with 1 child.
   */
  dropFlowNode: (nodeId, instruction) => {
    const state = get();
    if (!state.doc) return;
    const movingOrig = state.doc.nodes[nodeId];
    if (!movingOrig) return;

    if (instruction.kind === 'reorder') {
      if (!canDropIntoContainer(state.doc.nodes, nodeId, instruction.targetParentId)) return;

      state.commitHistory();
      const nextDoc = produce(state.doc, (draft) => {
        const moving = draft.nodes[nodeId];
        const oldParentId = moving.parentId;

        if (oldParentId && draft.nodes[oldParentId]) {
          draft.nodes[oldParentId].childrenIds = draft.nodes[oldParentId].childrenIds.filter(
            (id) => id !== nodeId,
          );
        } else {
          const page = draft.pages.find((p) => p.id === moving.pageId);
          if (page) {
            page.rootNodeIds = page.rootNodeIds.filter((id) => id !== nodeId);
          }
        }

        const dest = draft.nodes[instruction.targetParentId];
        if (!dest) return;
        const clampedIdx = Math.max(0, Math.min(instruction.targetIndex, dest.childrenIds.length));
        dest.childrenIds.splice(clampedIdx, 0, nodeId);
        moving.parentId = dest.id;
        moving.pageId = dest.pageId;
        moving.layoutMode = 'flow';

        if (oldParentId && oldParentId !== dest.id) {
          normalizeAutoWrapper(draft, oldParentId);
        }
      });
      set({ doc: nextDoc, selectedNodeId: nodeId, dirty: true });
      return;
    }

    // Horizontal side-by-side placement (left / right of targetNodeId)
    const { targetNodeId, side } = instruction;
    if (targetNodeId === nodeId) return;
    const targetOrig = state.doc.nodes[targetNodeId];
    if (!targetOrig || !targetOrig.parentId) return;
    if (!canDropIntoContainer(state.doc.nodes, nodeId, targetOrig.parentId)) return;

    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      const moving = draft.nodes[nodeId];
      const target = draft.nodes[targetNodeId];
      if (!moving || !target || !target.parentId) return;

      const oldParentId = moving.parentId;
      const targetParent = draft.nodes[target.parentId];
      if (!targetParent || targetParent.type !== 'Container') return;

      // Remove moving node from old parent first
      if (oldParentId && draft.nodes[oldParentId]) {
        draft.nodes[oldParentId].childrenIds = draft.nodes[oldParentId].childrenIds.filter(
          (id) => id !== nodeId,
        );
      }

      const isAlreadyRow = targetParent.props?.direction === 'row';

      if (isAlreadyRow) {
        // Max 3 columns per row on A4 for crisp typography; if already >= 3, append right below row instead
        if (targetParent.childrenIds.length >= 3 && targetParent.parentId && draft.nodes[targetParent.parentId]) {
          const gp = draft.nodes[targetParent.parentId];
          const rowIdx = gp.childrenIds.indexOf(targetParent.id);
          gp.childrenIds.splice(rowIdx + 1, 0, nodeId);
          moving.parentId = gp.id;
          moving.pageId = gp.pageId;
          moving.layoutMode = 'flow';
        } else {
          const tIdx = targetParent.childrenIds.indexOf(targetNodeId);
          const insertAt = side === 'left' ? Math.max(0, tIdx) : tIdx + 1;
          targetParent.childrenIds.splice(insertAt, 0, nodeId);
          moving.parentId = targetParent.id;
          moving.pageId = targetParent.pageId;
          moving.layoutMode = 'flow';
        }
      } else {
        // Wrap target + moving into a clean auto-managed flex-row Container
        const tIdx = targetParent.childrenIds.indexOf(targetNodeId);
        if (tIdx < 0) return;
        const rowId = `row_${Math.random().toString(36).slice(2, 8)}`;
        const rowNode: CanvasNode = {
          id: rowId,
          pageId: targetParent.pageId,
          parentId: targetParent.id,
          name: 'Hàng ngang',
          type: 'Container',
          layoutMode: 'flow',
          frame: {
            x: 0,
            y: 0,
            width: targetParent.frame.width,
            height: 'auto',
            rotation: 0,
            zIndex: 10,
            locked: false,
            visible: true,
          },
          props: {
            direction: 'row',
            gap: 12,
            padding: 0,
            align: 'flex-start',
            justify: 'flex-start',
            background: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            radius: 0,
            _autoRow: true,
          },
          childrenIds: side === 'left' ? [nodeId, targetNodeId] : [targetNodeId, nodeId],
        };

        draft.nodes[rowId] = rowNode;
        targetParent.childrenIds.splice(tIdx, 1, rowId);
        target.parentId = rowId;
        moving.parentId = rowId;
        moving.pageId = rowNode.pageId;
        moving.layoutMode = 'flow';
      }

      if (oldParentId && oldParentId !== moving.parentId) {
        normalizeAutoWrapper(draft, oldParentId);
      }
    });

    set({ doc: nextDoc, selectedNodeId: nodeId, dirty: true });
  },

  addNodeFromRegistry: (type, pageIdOverride, parentIdOverride) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();

    const def = COMPONENT_REGISTRY[type];
    const pageId = pageIdOverride || state.activePageId || state.doc.pages[0].id;
    const id = `node_${type.toLowerCase()}_${Math.random().toString(36).slice(2, 7)}`;

    // Shapes belong on the page background layer so they don't push text around
    const preferFreeformRoot = type === 'Shape';
    let targetParentId: string | null = parentIdOverride ?? null;
    let insertIndex: number | undefined;

    if (parentIdOverride === undefined && !preferFreeformRoot) {
      const resolved = resolveSmartInsertionTarget(state.doc, pageId, state.selectedNodeId);
      targetParentId = resolved.parentId;
      insertIndex = resolved.insertIndex;
    }

    const existingZ = Object.values(state.doc.nodes).map((n) => n.frame?.zIndex ?? 1);
    const topZ = existingZ.length > 0 ? Math.max(...existingZ) + 1 : 10;

    const newNode: CanvasNode = {
      id,
      pageId,
      parentId: targetParentId,
      name: def.label,
      type,
      layoutMode: targetParentId ? 'flow' : 'absolute',
      frame: {
        x: targetParentId ? 0 : preferFreeformRoot ? 40 : 48,
        y: targetParentId ? 0 : preferFreeformRoot ? 40 : 48,
        width: def.defaultFrame.width ?? 260,
        height: preferFreeformRoot ? 180 : (def.defaultFrame.height ?? 'auto'),
        rotation: 0,
        zIndex: preferFreeformRoot ? 1 : topZ,
        locked: false,
        visible: true,
      },
      props: JSON.parse(JSON.stringify(def.defaultProps)),
      content: def.defaultContent,
      dataSource: type === 'Repeater' ? 'experiences' : undefined,
      childrenIds: [],
    };

    const nextDoc = produce(state.doc, (draft) => {
      draft.nodes[id] = newNode;
      if (targetParentId && draft.nodes[targetParentId]) {
        const children = draft.nodes[targetParentId].childrenIds;
        if (typeof insertIndex === 'number') {
          children.splice(insertIndex, 0, id);
        } else {
          children.push(id);
        }
      } else {
        const page = draft.pages.find((p) => p.id === pageId) || draft.pages[0];
        page.rootNodeIds.push(id);
      }
    });

    set({ doc: nextDoc, selectedNodeId: id, dirty: true });
  },

  addBlockPreset: (presetId) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();

    const pageId = state.activePageId || state.doc.pages[0].id;
    const resolved = resolveSmartInsertionTarget(state.doc, pageId, state.selectedNodeId);
    const parentWidth =
      resolved.parentId && state.doc.nodes[resolved.parentId]
        ? state.doc.nodes[resolved.parentId].frame.width
        : 698;

    const { rootNodeId, nodes } = instantiateBlockPreset(
      presetId,
      pageId,
      resolved.parentId,
      parentWidth,
    );

    const nextDoc = produce(state.doc, (draft) => {
      for (const n of nodes) {
        draft.nodes[n.id] = n;
      }
      if (resolved.parentId && draft.nodes[resolved.parentId]) {
        const children = draft.nodes[resolved.parentId].childrenIds;
        if (typeof resolved.insertIndex === 'number') {
          children.splice(resolved.insertIndex, 0, rootNodeId);
        } else {
          children.push(rootNodeId);
        }
      } else {
        const page = draft.pages.find((p) => p.id === pageId) || draft.pages[0];
        page.rootNodeIds.push(rootNodeId);
      }
    });

    set({ doc: nextDoc, selectedNodeId: rootNodeId, dirty: true });
  },

  duplicateNode: (nodeId) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    state.commitHistory();

    let createdId: string | null = null;
    const nextDoc = produce(state.doc, (draft) => {
      const cloneSubtree = (srcId: string, newParentId: string | null): string => {
        const src = draft.nodes[srcId];
        const copyId = `${src.type.toLowerCase()}_${Math.random().toString(36).slice(2, 8)}`;
        const copy: CanvasNode = JSON.parse(JSON.stringify(src));
        copy.id = copyId;
        copy.parentId = newParentId;
        copy.name = newParentId === src.parentId ? `${src.name} (Bản sao)` : src.name;
        if (!newParentId) {
          copy.frame.x = Math.min(720, src.frame.x + 20);
          copy.frame.y = Math.min(1060, src.frame.y + 20);
          copy.frame.zIndex = (src.frame.zIndex || 10) + 1;
        }
        copy.childrenIds = [];
        draft.nodes[copyId] = copy;

        for (const cid of src.childrenIds) {
          if (draft.nodes[cid]) {
            const clonedCid = cloneSubtree(cid, copyId);
            draft.nodes[copyId].childrenIds.push(clonedCid);
          }
        }
        if (src.itemTemplateRootId && draft.nodes[src.itemTemplateRootId]) {
          draft.nodes[copyId].itemTemplateRootId = cloneSubtree(src.itemTemplateRootId, copyId);
        }
        return copyId;
      };

      const original = draft.nodes[nodeId];
      const newRootId = cloneSubtree(nodeId, original.parentId);
      createdId = newRootId;

      if (original.parentId && draft.nodes[original.parentId]) {
        const siblings = draft.nodes[original.parentId].childrenIds;
        const idx = siblings.indexOf(nodeId);
        siblings.splice(idx >= 0 ? idx + 1 : siblings.length, 0, newRootId);
      } else {
        const page = draft.pages.find((p) => p.id === original.pageId);
        if (page) page.rootNodeIds.push(newRootId);
      }
    });

    set({ doc: nextDoc, selectedNodeId: createdId ?? state.selectedNodeId, dirty: true });
  },

  deleteNode: (nodeId) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    const oldParentId = state.doc.nodes[nodeId].parentId;
    state.commitHistory();
    const afterDelete = applyPatchOperations(state.doc, [{ op: 'delete_node', nodeId }]);
    const cleaned = produce({ ...state.doc, ...afterDelete }, (draft) => {
      normalizeAutoWrapper(draft, oldParentId);
    });
    set({
      doc: cleaned,
      selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
      dirty: true,
    });
  },

  reorderNodeZ: (nodeId, direction) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[nodeId]) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      const node = draft.nodes[nodeId];
      if (node.parentId && draft.nodes[node.parentId]) {
        const arr = draft.nodes[node.parentId].childrenIds;
        const idx = arr.indexOf(nodeId);
        if (idx < 0) return;
        const target =
          direction === 'up'
            ? Math.max(0, idx - 1)
            : direction === 'down'
              ? Math.min(arr.length - 1, idx + 1)
              : direction === 'front'
                ? 0
                : arr.length - 1;
        arr.splice(idx, 1);
        arr.splice(target, 0, nodeId);
      } else {
        const allZ = Object.values(draft.nodes).map((n) => n.frame?.zIndex ?? 1);
        const maxZ = Math.max(1, ...allZ);
        const minZ = Math.min(1, ...allZ);
        if (direction === 'up') node.frame.zIndex = (node.frame.zIndex || 1) + 1;
        if (direction === 'down') node.frame.zIndex = Math.max(0, (node.frame.zIndex || 1) - 1);
        if (direction === 'front') node.frame.zIndex = maxZ + 1;
        if (direction === 'back') node.frame.zIndex = Math.max(0, minZ - 1);
      }
    });
    set({ doc: nextDoc, dirty: true });
  },

  switchRepeaterDataSource: (repeaterId, source) => {
    const state = get();
    if (!state.doc || !state.doc.nodes[repeaterId]) return;
    const repeater = state.doc.nodes[repeaterId];
    if (repeater.type !== 'Repeater' || repeater.dataSource === source) return;

    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      const rep = draft.nodes[repeaterId];
      if (!rep) return;

      // Remove old template subtree cleanly so no orphan nodes remain
      const deleteSubtree = (id: string) => {
        const target = draft.nodes[id];
        if (!target) return;
        for (const cid of target.childrenIds || []) {
          deleteSubtree(cid);
        }
        if (target.itemTemplateRootId) {
          deleteSubtree(target.itemTemplateRootId);
        }
        delete draft.nodes[id];
      };
      if (rep.itemTemplateRootId) {
        deleteSubtree(rep.itemTemplateRootId);
      }

      const meta = REPEATER_SOURCE_META[source];
      const { templateRootId, nodes: templateNodes } = buildRepeaterTemplateNodes(
        source,
        rep.pageId,
        rep.id,
        Number(rep.frame.width || 480),
      );
      for (const n of templateNodes) {
        draft.nodes[n.id] = n;
      }

      rep.dataSource = source;
      rep.itemTemplateRootId = templateRootId;
      rep.name = meta.repeaterName;
      rep.props = { ...(rep.props || {}), emptyText: meta.emptyText };
    });

    set({ doc: nextDoc, dirty: true });
  },

  updateCollectionItems: (source, items) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.dataStore = draft.dataStore || {};
      draft.dataStore[source] = items;
      // Clear sample & AI-fabricated flags for this collection now that user edited or synced real entries
      if (Array.isArray(draft.dataStore._aiFabricatedFields)) {
        draft.dataStore._aiFabricatedFields = removeFabricatedItemByPath(
          draft.dataStore._aiFabricatedFields,
          source,
        );
      }
      if (Array.isArray(draft.dataStore._sampleCollections)) {
        draft.dataStore._sampleCollections = draft.dataStore._sampleCollections.filter(
          (k: string) => k !== source,
        );
      } else {
        // Legacy docs without _sampleCollections: initialize remaining sample collections explicitly
        const remaining: string[] = [];
        for (const k of ['experiences', 'projects', 'educations'] as RepeaterDataSource[]) {
          if (k === source) continue;
          const list = Array.isArray(draft.dataStore[k]) ? draft.dataStore[k] : [];
          const sampleIds = REPEATER_SOURCE_META[k].sampleIds;
          if (
            list.length > 0 &&
            list.every((it: any) => it && typeof it.id === 'string' && sampleIds.includes(it.id))
          ) {
            remaining.push(k);
          }
        }
        draft.dataStore._sampleCollections = remaining;
      }
    });
    set({ doc: nextDoc, dirty: true });
  },

  updateDataStore: (dataStore) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    set({ doc: { ...state.doc, dataStore }, dirty: true });
  },

  toggleSensitiveBasicField: (field) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.dataStore = draft.dataStore || {};
      draft.dataStore.basics = draft.dataStore.basics || {};
      const cur = draft.dataStore.basics[field];
      if (cur && typeof cur === 'object' && 'value' in cur) {
        cur.sensitive = !cur.sensitive;
      } else {
        draft.dataStore.basics[field] = {
          value: String(cur || ''),
          sensitive: true,
          maskMode: field === 'email' ? 'partial' : 'hide',
        };
      }
    });
    set({ doc: nextDoc, dirty: true });
  },

  updateThemeColor: (tokenKey, value) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.theme.tokens.colors[tokenKey] = value;
    });
    set({ doc: nextDoc, dirty: true });
  },

  applyThemeColors: (colors) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.theme.tokens.colors = { ...draft.theme.tokens.colors, ...colors };
    });
    set({ doc: nextDoc, dirty: true });
  },

  updateThemeFont: (target, fontFamily) => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextDoc = produce(state.doc, (draft) => {
      draft.theme.tokens.fonts[target] = fontFamily;
    });
    set({ doc: nextDoc, dirty: true });
  },

  addPage: () => {
    const state = get();
    if (!state.doc) return;
    state.commitHistory();
    const nextNum = state.doc.pages.length + 1;
    const newPageId = `page_${Date.now().toString(36)}`;
    const nextDoc = produce(state.doc, (draft) => {
      draft.pages.push({
        id: newPageId,
        name: `Trang ${nextNum}`,
        background: '#FFFFFF',
        rootNodeIds: [],
      });
    });
    set({ doc: nextDoc, activePageId: newPageId, dirty: true });
  },

  deletePage: (pageId) => {
    const state = get();
    if (!state.doc || state.doc.pages.length <= 1) return;
    state.commitHistory();
    const nextState = applyPatchOperations(state.doc, [{ op: 'delete_page', pageId }]);
    set({
      doc: { ...state.doc, ...nextState },
      activePageId: nextState.pages[0].id,
      selectedNodeId: null,
      dirty: true,
    });
  },

  applyAgentPatches: (ops) => {
    const state = get();
    if (!state.doc || ops.length === 0) return;
    state.commitHistory();
    const nextState = applyPatchOperations(state.doc, ops);
    const keepSelected =
      state.selectedNodeId && nextState.nodes[state.selectedNodeId] ? state.selectedNodeId : null;

    // Collect affected nodes and data paths to animate sleek AI fill shimmer
    const highlightedNodes = new Set<string>();
    const highlightedPaths = new Set<string>();
    let wholeLayoutChanged = false;

    for (const op of ops) {
      if (op.op === 'apply_layout_blueprint' || op.op === 'add_block_preset') {
        wholeLayoutChanged = true;
      } else if (op.op === 'add_node') {
        highlightedNodes.add(op.node.id);
      } else if (op.op === 'update_node' || op.op === 'move_resize_node' || op.op === 'reparent_node') {
        highlightedNodes.add(op.nodeId);
      } else if (
        op.op === 'update_data_store' &&
        op.path !== '_sampleCollections' &&
        op.path !== '_aiFabricatedFields'
      ) {
        highlightedPaths.add(op.path);
      } else if (op.op === 'update_theme') {
        wholeLayoutChanged = true;
      }
    }

    const useFullCascade = wholeLayoutChanged || highlightedNodes.size + highlightedPaths.size >= 3;
    const orderMap = useFullCascade ? buildAiRenderOrderMap(nextState) : {};

    if (aiRenderClearTimer !== null) {
      window.clearTimeout(aiRenderClearTimer);
      aiRenderClearTimer = null;
    }

    set((s) => ({
      doc: { ...state.doc!, ...nextState },
      selectedNodeId: keepSelected,
      activePageId: nextState.pages?.[0]?.id || state.activePageId,
      dirty: true,
      aiHighlightedNodeIds: useFullCascade ? [] : Array.from(highlightedNodes),
      aiHighlightedPaths: useFullCascade ? [] : Array.from(highlightedPaths),
      aiRenderOrderMap: orderMap,
      aiRenderActive: useFullCascade,
      aiLayoutTransitionTick: useFullCascade
        ? s.aiLayoutTransitionTick + 1
        : s.aiLayoutTransitionTick,
    }));

    aiRenderClearTimer = window.setTimeout(() => {
      aiRenderClearTimer = null;
      set({
        aiHighlightedNodeIds: [],
        aiHighlightedPaths: [],
        aiRenderOrderMap: {},
        aiRenderActive: false,
      });
    }, useFullCascade ? 2200 : 1700);
  },
};
});

// Prevent Vite HMR from creating dual timestamped Zustand store instances across components
if (import.meta.hot) {
  import.meta.hot.accept(() => import.meta.hot?.invalidate());
}

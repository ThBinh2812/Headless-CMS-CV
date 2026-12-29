import { CanvasNode } from '../schemas/canvas.schema';

export interface GridColumnPreset {
  id: string;
  label: string;
  template: string;
  ratios: number[];
  compactWarning?: boolean;
}

export const GRID_COLUMN_PRESETS: GridColumnPreset[] = [
  { id: '1-1', label: '1:1', template: '1fr 1fr', ratios: [1, 1] },
  { id: '1-2', label: '1:2', template: '1fr 2fr', ratios: [1, 2] },
  { id: '2-1', label: '2:1', template: '2fr 1fr', ratios: [2, 1] },
  { id: '1-3', label: '1:3', template: '1fr 3fr', ratios: [1, 3] },
  { id: '3-1', label: '3:1', template: '3fr 1fr', ratios: [3, 1] },
  { id: '1-1-1', label: '1:1:1', template: '1fr 1fr 1fr', ratios: [1, 1, 1] },
  { id: '1-2-1', label: '1:2:1', template: '1fr 2fr 1fr', ratios: [1, 2, 1], compactWarning: true },
  { id: '1-1-1-1', label: '1:1:1:1', template: '1fr 1fr 1fr 1fr', ratios: [1, 1, 1, 1], compactWarning: true },
];

export type RepeaterDataSource = 'experiences' | 'projects' | 'educations';

export const REPEATER_SOURCE_META: Record<
  RepeaterDataSource,
  {
    label: string;
    repeaterName: string;
    sectionName: string;
    sectionHeading: string;
    emptyText: string;
    sampleIds: string[];
  }
> = {
  experiences: {
    label: 'Kinh nghiệm làm việc',
    repeaterName: 'Danh sách Kinh nghiệm',
    sectionName: 'Mục Kinh nghiệm làm việc',
    sectionHeading: 'KINH NGHIỆM LÀM VIỆC',
    emptyText: 'Chưa có kinh nghiệm — bấm Chỉnh sửa danh sách hoặc lấy từ Hồ sơ gốc',
    sampleIds: ['exp-1', 'exp-2', 'exp_1', 'exp_2'],
  },
  projects: {
    label: 'Dự án nổi bật',
    repeaterName: 'Danh sách Dự án',
    sectionName: 'Mục Dự án nổi bật',
    sectionHeading: 'DỰ ÁN NỔI BẬT',
    emptyText: 'Chưa có dự án — bấm Chỉnh sửa danh sách hoặc đồng bộ từ GitHub MCP',
    sampleIds: ['proj-1', 'proj_1'],
  },
  educations: {
    label: 'Học vấn',
    repeaterName: 'Danh sách Học vấn',
    sectionName: 'Mục Học vấn',
    sectionHeading: 'HỌC VẤN',
    emptyText: 'Chưa có học vấn — bấm Chỉnh sửa danh sách hoặc lấy từ Hồ sơ gốc',
    sampleIds: ['edu-1', 'edu_1'],
  },
};

/**
 * Single Source of Truth: detects whether a collection in CV dataStore is still
 * using built-in template sample entries (either via explicit `_sampleCollections` flag
 * or legacy template sample entry IDs like exp_1 / proj_1 / edu_1).
 */
export function isSampleCollectionData(
  dataStore: Record<string, any> | undefined,
  source: RepeaterDataSource,
): boolean {
  if (!dataStore) return false;
  const flagged = Array.isArray(dataStore._sampleCollections)
    ? (dataStore._sampleCollections as string[])
    : null;
  if (flagged) {
    return flagged.includes(source);
  }
  const items = Array.isArray(dataStore[source]) ? dataStore[source] : [];
  if (items.length === 0) return false;
  const sampleIds = REPEATER_SOURCE_META[source].sampleIds;
  return items.every((item: any) => item && typeof item.id === 'string' && sampleIds.includes(item.id));
}

/**
 * Single Source of Truth: builds the itemTemplate subtree for a Repeater matching
 * a specific dataSource (`experiences` | `projects` | `educations`).
 * Used identically when adding preset sections AND when switching a Repeater's dataSource.
 */
export function buildRepeaterTemplateNodes(
  source: RepeaterDataSource,
  pageId: string,
  repeaterId: string,
  containerWidth = 480,
): { templateRootId: string; nodes: CanvasNode[] } {
  const tplId = uid('tpl');
  const hId = uid('item_h');
  const subId = uid('item_sub');
  const bodyId = uid('item_b');

  if (source === 'experiences') {
    return {
      templateRootId: tplId,
      nodes: [
        {
          id: tplId,
          pageId,
          parentId: repeaterId,
          name: 'Mẫu 1 Kinh nghiệm',
          type: 'Container',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          props: {
            direction: 'column',
            gap: 3,
            padding: 0,
            background: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            radius: 0,
          },
          childrenIds: [hId, subId, bodyId],
        },
        {
          id: hId,
          pageId,
          parentId: tplId,
          name: 'Vị trí & Công ty',
          type: 'Heading',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          content: '{{item.role}} — {{item.company}}',
          props: {
            fontSize: 12,
            fontWeight: 700,
            color: 'primary',
            align: 'left',
            letterSpacing: 0,
            uppercase: false,
            lineHeight: 1.3,
          },
          childrenIds: [],
        },
        {
          id: subId,
          pageId,
          parentId: tplId,
          name: 'Thời gian',
          type: 'Text',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          content: '{{item.period}}',
          props: {
            fontSize: 10.5,
            fontWeight: 600,
            color: 'textMuted',
            align: 'left',
            lineHeight: 1.3,
            italic: false,
          },
          childrenIds: [],
        },
        {
          id: bodyId,
          pageId,
          parentId: tplId,
          name: 'Thành tích',
          type: 'RichText',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          binding: '{{item.bullets}}',
          props: { fontSize: 11, color: 'text', bulletColor: 'accent', lineHeight: 1.48, gap: 3 },
          childrenIds: [],
        },
      ],
    };
  }

  if (source === 'projects') {
    return {
      templateRootId: tplId,
      nodes: [
        {
          id: tplId,
          pageId,
          parentId: repeaterId,
          name: 'Mẫu 1 Dự án',
          type: 'Container',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          props: {
            direction: 'column',
            gap: 3,
            padding: 0,
            background: 'transparent',
            borderColor: 'transparent',
            borderWidth: 0,
            radius: 0,
          },
          childrenIds: [hId, subId, bodyId],
        },
        {
          id: hId,
          pageId,
          parentId: tplId,
          name: 'Tên dự án',
          type: 'Heading',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          content: '{{item.name}} ({{item.period}})',
          props: {
            fontSize: 12,
            fontWeight: 700,
            color: 'primary',
            align: 'left',
            letterSpacing: 0,
            uppercase: false,
            lineHeight: 1.3,
          },
          childrenIds: [],
        },
        {
          id: subId,
          pageId,
          parentId: tplId,
          name: 'Công nghệ',
          type: 'Text',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          content: '{{item.techStack}}',
          props: {
            fontSize: 10.5,
            fontWeight: 600,
            color: 'accent',
            align: 'left',
            lineHeight: 1.35,
            italic: false,
          },
          childrenIds: [],
        },
        {
          id: bodyId,
          pageId,
          parentId: tplId,
          name: 'Mô tả dự án',
          type: 'RichText',
          layoutMode: 'flow',
          frame: makeFlowFrame(containerWidth),
          binding: '{{item.bullets}}',
          props: { fontSize: 11, color: 'text', bulletColor: 'accent', lineHeight: 1.48, gap: 3 },
          childrenIds: [],
        },
      ],
    };
  }

  // educations
  return {
    templateRootId: tplId,
    nodes: [
      {
        id: tplId,
        pageId,
        parentId: repeaterId,
        name: 'Mẫu 1 Học vấn',
        type: 'Container',
        layoutMode: 'flow',
        frame: makeFlowFrame(containerWidth),
        props: {
          direction: 'column',
          gap: 2,
          padding: 0,
          background: 'transparent',
          borderColor: 'transparent',
          borderWidth: 0,
          radius: 0,
        },
        childrenIds: [hId, subId, bodyId],
      },
      {
        id: hId,
        pageId,
        parentId: tplId,
        name: 'Bằng cấp',
        type: 'Heading',
        layoutMode: 'flow',
        frame: makeFlowFrame(containerWidth),
        content: '{{item.degree}} · {{item.period}}',
        props: {
          fontSize: 12,
          fontWeight: 700,
          color: 'primary',
          align: 'left',
          letterSpacing: 0,
          uppercase: false,
          lineHeight: 1.3,
        },
        childrenIds: [],
      },
      {
        id: subId,
        pageId,
        parentId: tplId,
        name: 'Trường',
        type: 'Text',
        layoutMode: 'flow',
        frame: makeFlowFrame(containerWidth),
        content: '{{item.school}}',
        props: {
          fontSize: 11,
          fontWeight: 600,
          color: 'textMuted',
          align: 'left',
          lineHeight: 1.35,
          italic: false,
        },
        childrenIds: [],
      },
      {
        id: bodyId,
        pageId,
        parentId: tplId,
        name: 'Chi tiết',
        type: 'Text',
        layoutMode: 'flow',
        frame: makeFlowFrame(containerWidth),
        content: '{{item.details}}',
        props: {
          fontSize: 10.5,
          fontWeight: 400,
          color: 'text',
          align: 'left',
          lineHeight: 1.45,
          italic: false,
        },
        childrenIds: [],
      },
    ],
  };
}

export type BlockPresetId =
  | 'cols-50-50'
  | 'cols-35-65'
  | 'cols-33-33-33'
  | 'section-empty'
  | 'sec-text'
  | 'sec-bullets'
  | 'sec-skills'
  | 'sec-experiences'
  | 'sec-projects'
  | 'sec-educations';

export interface BlockPresetMeta {
  id: BlockPresetId;
  group: 'layout' | 'section';
  label: string;
  description: string;
  columnsPreview?: number[];
}

export const BLOCK_PRESETS: BlockPresetMeta[] = [
  {
    id: 'cols-50-50',
    group: 'layout',
    label: 'Chia 2 cột đều',
    description: '50% / 50%',
    columnsPreview: [50, 50],
  },
  {
    id: 'cols-35-65',
    group: 'layout',
    label: 'Chia 2 cột lệch',
    description: '35% / 65%',
    columnsPreview: [35, 65],
  },
  {
    id: 'cols-33-33-33',
    group: 'layout',
    label: 'Chia 3 cột',
    description: '33% / 33% / 33%',
    columnsPreview: [33, 33, 33],
  },
  {
    id: 'section-empty',
    group: 'layout',
    label: 'Khung mục trống',
    description: '1 cột dọc',
    columnsPreview: [100],
  },
  {
    id: 'sec-text',
    group: 'section',
    label: 'Mục Văn bản',
    description: 'Tiêu đề + Đường kẻ + Đoạn văn',
  },
  {
    id: 'sec-bullets',
    group: 'section',
    label: 'Mục Gạch đầu dòng',
    description: 'Chứng chỉ, Giải thưởng, Hoạt động',
  },
  {
    id: 'sec-skills',
    group: 'section',
    label: 'Mục Kỹ năng',
    description: 'Tiêu đề + Thẻ kỹ năng liên kết',
  },
  {
    id: 'sec-experiences',
    group: 'section',
    label: 'Mục Kinh nghiệm',
    description: 'Danh sách kinh nghiệm tự động',
  },
  {
    id: 'sec-projects',
    group: 'section',
    label: 'Mục Dự án',
    description: 'Danh sách dự án tự động',
  },
  {
    id: 'sec-educations',
    group: 'section',
    label: 'Mục Học vấn',
    description: 'Danh sách học vấn tự động',
  },
];

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeFlowFrame(width = 480, height: number | 'auto' = 'auto', zIndex = 10) {
  return {
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    zIndex,
    locked: false,
    visible: true,
  };
}

/**
 * Generates a clean normalized subtree (rootId + flat nodes array) for any layout or CV section preset.
 * 100% compatible with CanvasNodeSchema, PDF Export, and AI Agent Layout Outline.
 */
export function instantiateBlockPreset(
  presetId: BlockPresetId,
  pageId: string,
  parentId: string | null,
  containerWidth = 480,
): { rootNodeId: string; nodes: CanvasNode[] } {
  const layoutMode = parentId ? ('flow' as const) : ('absolute' as const);
  const rootFrame = parentId
    ? makeFlowFrame(containerWidth, 'auto', 10)
    : { x: 48, y: 48, width: 698, height: 'auto' as const, rotation: 0, zIndex: 10, locked: false, visible: true };

  // === LAYOUT COLUMN PRESETS ===
  if (presetId === 'cols-50-50' || presetId === 'cols-35-65' || presetId === 'cols-33-33-33') {
    const weights =
      presetId === 'cols-50-50' ? [50, 50] : presetId === 'cols-35-65' ? [35, 65] : [33, 33, 33];
    const rowId = uid('cols');
    const colNodes: CanvasNode[] = weights.map((w, idx) => ({
      id: uid(`col${idx + 1}`),
      pageId,
      parentId: rowId,
      name: `Cột ${idx + 1} (${w}%)`,
      type: 'Container',
      layoutMode: 'flow',
      frame: makeFlowFrame(Math.round((containerWidth * w) / 100), 'auto', 10),
      props: {
        direction: 'column',
        gap: 8,
        padding: 4,
        align: 'stretch',
        justify: 'flex-start',
        background: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        radius: 0,
        flexWeight: w,
      },
      childrenIds: [],
    }));

    const rowNode: CanvasNode = {
      id: rowId,
      pageId,
      parentId,
      name:
        presetId === 'cols-50-50'
          ? 'Bố cục 2 cột (50/50)'
          : presetId === 'cols-35-65'
            ? 'Bố cục 2 cột (35/65)'
            : 'Bố cục 3 cột',
      type: 'Container',
      layoutMode,
      frame: rootFrame,
      props: {
        direction: 'row',
        gap: 16,
        padding: 0,
        align: 'flex-start',
        justify: 'flex-start',
        background: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        radius: 0,
      },
      childrenIds: colNodes.map((c) => c.id),
    };

    return { rootNodeId: rowId, nodes: [rowNode, ...colNodes] };
  }

  if (presetId === 'section-empty') {
    const secId = uid('sec');
    const secNode: CanvasNode = {
      id: secId,
      pageId,
      parentId,
      name: 'Khung mục mới',
      type: 'Container',
      layoutMode,
      frame: rootFrame,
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
      },
      childrenIds: [],
    };
    return { rootNodeId: secId, nodes: [secNode] };
  }

  // === SMART CV SECTION PRESETS ===
  const secId = uid('sec');
  const titleId = uid('hdg');
  const divId = uid('div');

  const makeSectionShell = (name: string, titleText: string, bodyId: string): CanvasNode[] => [
    {
      id: secId,
      pageId,
      parentId,
      name,
      type: 'Container',
      layoutMode,
      frame: rootFrame,
      props: {
        direction: 'column',
        gap: 7,
        padding: 0,
        align: 'stretch',
        justify: 'flex-start',
        background: 'transparent',
        borderColor: 'transparent',
        borderWidth: 0,
        radius: 0,
      },
      childrenIds: [titleId, divId, bodyId],
    },
    {
      id: titleId,
      pageId,
      parentId: secId,
      name: `Tiêu đề ${name.replace(/^Mục\s+/i, '')}`,
      type: 'Heading',
      layoutMode: 'flow',
      frame: makeFlowFrame(containerWidth),
      content: titleText,
      props: {
        fontSize: 13,
        fontWeight: 800,
        color: 'primary',
        align: 'left',
        letterSpacing: 1.1,
        uppercase: true,
        lineHeight: 1.2,
      },
      childrenIds: [],
    },
    {
      id: divId,
      pageId,
      parentId: secId,
      name: 'Đường phân cách',
      type: 'Divider',
      layoutMode: 'flow',
      frame: makeFlowFrame(containerWidth, 2),
      props: { color: 'accent', thickness: 2, style: 'solid' },
      childrenIds: [],
    },
  ];

  if (presetId === 'sec-text') {
    const bodyId = uid('txt');
    const body: CanvasNode = {
      id: bodyId,
      pageId,
      parentId: secId,
      name: 'Nội dung văn bản',
      type: 'Text',
      layoutMode: 'flow',
      frame: makeFlowFrame(containerWidth),
      content: 'Nhập nội dung giới thiệu hoặc mục tiêu nghề nghiệp của bạn tại đây.',
      props: { fontSize: 11.2, fontWeight: 400, color: 'text', align: 'justify', lineHeight: 1.55, italic: false },
      childrenIds: [],
    };
    return { rootNodeId: secId, nodes: [...makeSectionShell('Mục Văn bản', 'MỤC TIÊU NGHỀ NGHIỆP', bodyId), body] };
  }

  if (presetId === 'sec-bullets') {
    const bodyId = uid('list');
    const body: CanvasNode = {
      id: bodyId,
      pageId,
      parentId: secId,
      name: 'Danh sách ý',
      type: 'RichText',
      layoutMode: 'flow',
      frame: makeFlowFrame(containerWidth),
      content: '- AWS Certified Solutions Architect – Associate (2025)\n- Giải Nhất Hackathon Đổi mới sáng tạo (2024)',
      props: { fontSize: 11, color: 'text', bulletColor: 'accent', lineHeight: 1.5, gap: 4 },
      childrenIds: [],
    };
    return {
      rootNodeId: secId,
      nodes: [...makeSectionShell('Mục Chứng chỉ & Giải thưởng', 'CHỨNG CHỈ & GIẢI THƯỞNG', bodyId), body],
    };
  }

  if (presetId === 'sec-skills') {
    const bodyId = uid('skills');
    const body: CanvasNode = {
      id: bodyId,
      pageId,
      parentId: secId,
      name: 'Thẻ Kỹ năng',
      type: 'BadgeList',
      layoutMode: 'flow',
      frame: makeFlowFrame(containerWidth),
      binding: '{{skills}}',
      props: {
        fontSize: 10.5,
        background: 'mutedSurface',
        color: 'primary',
        borderColor: 'border',
        radius: 4,
        gap: 6,
        paddingX: 9,
        paddingY: 3,
      },
      childrenIds: [],
    };
    return { rootNodeId: secId, nodes: [...makeSectionShell('Mục Kỹ năng', 'KỸ NĂNG CHUYÊN MÔN', bodyId), body] };
  }

  // Repeater-backed CV sections (complete with valid itemTemplateRootId!)
  const repId = uid('rep');
  const source: RepeaterDataSource =
    presetId === 'sec-experiences'
      ? 'experiences'
      : presetId === 'sec-projects'
        ? 'projects'
        : 'educations';
  const meta = REPEATER_SOURCE_META[source];
  const { templateRootId, nodes: templateNodes } = buildRepeaterTemplateNodes(
    source,
    pageId,
    repId,
    containerWidth,
  );

  const repeaterNode: CanvasNode = {
    id: repId,
    pageId,
    parentId: secId,
    name: meta.repeaterName,
    type: 'Repeater',
    layoutMode: 'flow',
    frame: makeFlowFrame(containerWidth),
    dataSource: source,
    itemTemplateRootId: templateRootId,
    props: { gap: source === 'experiences' ? 12 : 10, direction: 'column', emptyText: meta.emptyText },
    childrenIds: [],
  };

  return {
    rootNodeId: secId,
    nodes: [...makeSectionShell(meta.sectionName, meta.sectionHeading, repId), repeaterNode, ...templateNodes],
  };
}

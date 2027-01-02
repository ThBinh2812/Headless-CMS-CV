import { z } from 'zod';

export const PAGE_DIMENSIONS = {
  A4: { width: 794, height: 1123, widthMm: 210, heightMm: 297 },
  LETTER: { width: 816, height: 1056, widthMm: 215.9, heightMm: 279.4 },
} as const;

export const PageSizeSchema = z.enum(['A4', 'LETTER']);
export type PageSize = z.infer<typeof PageSizeSchema>;

export const MaskModeSchema = z.enum(['hide', 'partial']);
export type MaskMode = z.infer<typeof MaskModeSchema>;

export const SensitiveValueSchema = z.object({
  value: z.string(),
  sensitive: z.boolean().default(false),
  maskMode: MaskModeSchema.default('partial'),
});
export type SensitiveValue = z.infer<typeof SensitiveValueSchema>;

export const NodeTypeSchema = z.enum([
  'Heading',
  'Text',
  'RichText',
  'Shape',
  'Image',
  'Divider',
  'BadgeList',
  'ContactItem',
  'Group',
  'Container',
  'Repeater',
]);
export type NodeType = z.infer<typeof NodeTypeSchema>;

export const LayoutModeSchema = z.enum(['absolute', 'flow']);
export type LayoutMode = z.infer<typeof LayoutModeSchema>;

export const NodeFrameSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  width: z.number().min(4).default(200),
  height: z.union([z.number().min(2), z.literal('auto')]).default('auto'),
  rotation: z.number().default(0),
  zIndex: z.number().default(1),
  locked: z.boolean().optional().default(false),
  visible: z.boolean().optional().default(true),
});
export type NodeFrame = z.infer<typeof NodeFrameSchema>;

export const CanvasNodeSchema = z.object({
  id: z.string().min(1),
  pageId: z.string().min(1),
  parentId: z.string().nullable().default(null),
  name: z.string().default('Layer'),
  type: NodeTypeSchema,
  layoutMode: LayoutModeSchema.default('absolute'),
  frame: NodeFrameSchema,
  props: z.record(z.any()).default({}),
  content: z.string().optional(),
  binding: z.string().optional(),
  dataSource: z.string().optional(),
  itemTemplateRootId: z.string().optional(),
  childrenIds: z.array(z.string()).default([]),
});
export type CanvasNode = z.infer<typeof CanvasNodeSchema>;

export const CanvasPageSchema = z.object({
  id: z.string().min(1),
  name: z.string().default('Page 1'),
  background: z.string().default('#FFFFFF'),
  rootNodeIds: z.array(z.string()).default([]),
});
export type CanvasPage = z.infer<typeof CanvasPageSchema>;

export const CvThemeSchema = z.object({
  pageSize: PageSizeSchema.default('A4'),
  tokens: z.object({
    colors: z.record(z.string()).default({
      primary: '#0F172A',
      accent: '#2563EB',
      surface: '#FFFFFF',
      mutedSurface: '#F8FAFC',
      text: '#1E293B',
      textMuted: '#64748B',
      onPrimary: '#F8FAFC',
      border: '#E2E8F0',
    }),
    fonts: z
      .object({
        heading: z.string().default('Inter, system-ui, sans-serif'),
        body: z.string().default('Inter, system-ui, sans-serif'),
      })
      .default({
        heading: 'Inter, system-ui, sans-serif',
        body: 'Inter, system-ui, sans-serif',
      }),
    spacing: z.record(z.number()).default({
      none: 0,
      xs: 4,
      sm: 8,
      md: 14,
      lg: 20,
      xl: 28,
    }),
    radii: z.record(z.number()).default({
      none: 0,
      sm: 4,
      md: 8,
      lg: 14,
      full: 9999,
    }),
  }),
});
export type CvTheme = z.infer<typeof CvThemeSchema>;

export const CvVisibilitySchema = z.enum(['private', 'unlisted', 'public']);
export type CvVisibility = z.infer<typeof CvVisibilitySchema>;

export const TargetJobSchema = z.object({
  title: z.string().default(''),
  company: z.string().optional(),
  rawJd: z.string().default(''),
  extractedKeywords: z.array(z.string()).default([]),
  matchedKeywords: z.array(z.string()).default([]),
  missingKeywords: z.array(z.string()).default([]),
  atsScore: z.number().min(0).max(100).optional(),
  notes: z.string().optional(),
});
export type TargetJob = z.infer<typeof TargetJobSchema>;

export const CvDocumentStateSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  visibility: CvVisibilitySchema.default('private'),
  hideSensitiveOnPublic: z.boolean().default(true),
  templateSlug: z.string().optional(),
  targetJob: TargetJobSchema.optional(),
  theme: CvThemeSchema,
  dataStore: z.record(z.any()).default({}),
  pages: z.array(CanvasPageSchema).min(1),
  nodes: z.record(CanvasNodeSchema).default({}),
});
export type CvDocumentState = z.infer<typeof CvDocumentStateSchema>;

export const MasterCollectionEntrySourceSchema = z.preprocess(
  (val) => (val === 'github_mcp' || val === 'github_web' ? 'github' : val),
  z.enum(['manual', 'github', 'import']).default('manual'),
);
export type MasterCollectionEntrySource = z.infer<typeof MasterCollectionEntrySourceSchema>;

export const MasterCollectionEntrySchema = z.object({
  id: z.string().min(1),
  tags: z.array(z.string()).default([]),
  source: MasterCollectionEntrySourceSchema,
  sourceRef: z.string().optional(),
  fields: z.record(z.any()).default({}),
});
export type MasterCollectionEntry = z.infer<typeof MasterCollectionEntrySchema>;

export const MasterCollectionSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  entries: z.array(MasterCollectionEntrySchema).default([]),
});
export type MasterCollection = z.infer<typeof MasterCollectionSchema>;

export const MasterProfileSchema = z.object({
  basics: z
    .object({
      industry: z.string().default('general'),
      fullName: z.string().default(''),
      headline: z.string().default(''),
      summary: z.string().default(''),
      avatarUrl: z.string().default(''),
      location: z.string().default(''),
      email: SensitiveValueSchema.default({ value: '', sensitive: true, maskMode: 'partial' }),
      phone: SensitiveValueSchema.default({ value: '', sensitive: true, maskMode: 'hide' }),
      website: z.string().default(''),
      github: z.string().default(''),
      linkedin: z.string().default(''),
    })
    .default({}),
  collections: z.array(MasterCollectionSchema).default([]),
});
export type MasterProfileData = z.infer<typeof MasterProfileSchema>;

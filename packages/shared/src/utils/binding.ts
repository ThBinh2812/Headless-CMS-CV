import { CvTheme } from '../schemas/canvas.schema';

export interface ResolveOptions {
  maskSensitive?: boolean;
  itemContext?: Record<string, any>;
}

function maskString(value: string, mode: 'hide' | 'partial'): string {
  if (!value) return '';
  if (mode === 'hide') return '[Hidden on Public View]';
  if (value.includes('@')) {
    const [local, domain] = value.split('@');
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***@${domain}`;
  }
  if (value.length <= 4) return '****';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

export function getValueByPath(source: Record<string, any>, path: string): any {
  const parts = path.split('.').filter(Boolean);
  let cur: any = source;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
}

export function setValueByPath(source: Record<string, any>, path: string, value: any): void {
  const parts = path.split('.').filter(Boolean);
  if (parts.length === 0) return;
  let cur: any = source;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    if (cur[k] === undefined || cur[k] === null || typeof cur[k] !== 'object') {
      cur[k] = {};
    }
    cur = cur[k];
  }
  const leafKey = parts[parts.length - 1];
  const existing = cur[leafKey];
  if (
    existing &&
    typeof existing === 'object' &&
    !Array.isArray(existing) &&
    'value' in existing &&
    'sensitive' in existing
  ) {
    cur[leafKey] = { ...existing, value };
  } else {
    cur[leafKey] = value;
  }
}

/**
 * Extracts single binding path if expression is purely "{{some.path}}" (not repeater item.*).
 */
export function extractSingleDataPath(expr: string | undefined): string | null {
  if (!expr) return null;
  const match = /^\{\{\s*([^}]+?)\s*\}\}$/.exec(expr.trim());
  if (!match) return null;
  const path = match[1].trim();
  if (path.startsWith('item.') || path === 'item') return null;
  return path;
}

export const BINDING_LABELS: Record<string, string> = {
  'basics.fullName': 'Họ và tên',
  'basics.headline': 'Chức danh',
  'basics.summary': 'Giới thiệu bản thân',
  'basics.email': 'Email liên hệ',
  'basics.phone': 'Số điện thoại',
  'basics.location': 'Địa điểm',
  'basics.github': 'GitHub',
  'basics.linkedin': 'LinkedIn',
  'basics.website': 'Website',
  'basics.avatarUrl': 'Ảnh đại diện',
  skills: 'Danh sách kỹ năng',
  languages: 'Ngôn ngữ',
  experiences: 'Kinh nghiệm làm việc',
  projects: 'Dự án nổi bật',
  educations: 'Học vấn',
};

export function getBindingDisplayLabel(path: string): string {
  if (!path) return 'Nội dung';
  const normalized = path.trim().replace(/\.value$/, '');
  if (BINDING_LABELS[normalized]) return BINDING_LABELS[normalized];
  const rootKey = normalized.split('.')[0];
  if (BINDING_LABELS[rootKey]) return BINDING_LABELS[rootKey];
  if (normalized.startsWith('basics.')) return 'Thông tin cá nhân';
  return 'Nội dung hồ sơ';
}

export const BINDING_PLACEHOLDERS: Record<string, string> = {
  'basics.fullName': 'Họ và tên của bạn...',
  'basics.headline': 'Chức danh ứng tuyển...',
  'basics.summary': 'Nhập giới thiệu ngắn về bản thân...',
  'basics.email': 'Email của bạn...',
  'basics.phone': 'Số điện thoại của bạn...',
  'basics.location': 'Địa điểm / Thành phố...',
  'basics.github': 'Link GitHub của bạn...',
  'basics.linkedin': 'Link LinkedIn của bạn...',
  'basics.website': 'Website / Portfolio của bạn...',
  skills: 'Thêm kỹ năng của bạn...',
  languages: 'Thêm ngôn ngữ của bạn...',
};

export function getBindingPlaceholder(path: string | null | undefined, fallbackName?: string): string {
  if (path && BINDING_PLACEHOLDERS[path]) {
    return BINDING_PLACEHOLDERS[path];
  }
  return fallbackName ? `Nhập ${fallbackName.toLowerCase()}...` : 'Nhập nội dung...';
}

export interface ColorTokenMeta {
  label: string;
  description: string;
}

export const COLOR_TOKEN_META: Record<string, ColorTokenMeta> = {
  primary: {
    label: 'Màu chủ đạo',
    description: 'Nền cột phụ, tiêu đề chính',
  },
  accent: {
    label: 'Màu nhấn',
    description: 'Đường kẻ, tiêu đề mục, điểm nhấn',
  },
  surface: {
    label: 'Nền trang giấy',
    description: 'Màu nền chính của trang CV',
  },
  mutedSurface: {
    label: 'Nền thẻ phụ',
    description: 'Nền thẻ kỹ năng, khung nhạt',
  },
  text: {
    label: 'Chữ nội dung',
    description: 'Văn bản mô tả chính',
  },
  textMuted: {
    label: 'Chữ phụ',
    description: 'Thời gian, thông tin chú thích',
  },
  onPrimary: {
    label: 'Chữ trên nền tối',
    description: 'Chữ hiển thị trên cột màu chủ đạo',
  },
  border: {
    label: 'Đường viền',
    description: 'Khung thẻ, đường kẻ phân tách',
  },
};

export function getColorTokenLabel(key: string): string {
  return COLOR_TOKEN_META[key]?.label || key;
}

export interface ThemeColorPreset {
  id: string;
  name: string;
  colors: Record<string, string>;
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  {
    id: 'navy-blue',
    name: 'Xanh Navy',
    colors: {
      primary: '#131B36',
      accent: '#2563EB',
      surface: '#FFFFFF',
      mutedSurface: '#F1F5F9',
      text: '#1E293B',
      textMuted: '#64748B',
      onPrimary: '#F8FAFC',
      border: '#CBD5E1',
    },
  },
  {
    id: 'monochrome',
    name: 'Đen Tối giản',
    colors: {
      primary: '#18181B',
      accent: '#3F3F46',
      surface: '#FFFFFF',
      mutedSurface: '#F4F4F5',
      text: '#27272A',
      textMuted: '#71717A',
      onPrimary: '#FAFAFA',
      border: '#D4D4D8',
    },
  },
  {
    id: 'emerald',
    name: 'Xanh Ngọc',
    colors: {
      primary: '#064E3B',
      accent: '#059669',
      surface: '#FFFFFF',
      mutedSurface: '#ECFDF5',
      text: '#1E293B',
      textMuted: '#64748B',
      onPrimary: '#F8FAFC',
      border: '#A7F3D0',
    },
  },
  {
    id: 'slate-corp',
    name: 'Xám Thanh lịch',
    colors: {
      primary: '#334155',
      accent: '#0284C7',
      surface: '#FFFFFF',
      mutedSurface: '#F8FAFC',
      text: '#1E293B',
      textMuted: '#64748B',
      onPrimary: '#F8FAFC',
      border: '#CBD5E1',
    },
  },
];

function unwrapValue(raw: any, maskSensitive?: boolean): any {
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    'value' in raw &&
    'sensitive' in raw
  ) {
    if (maskSensitive && raw.sensitive) {
      return maskString(String(raw.value ?? ''), raw.maskMode === 'hide' ? 'hide' : 'partial');
    }
    return raw.value;
  }
  return raw;
}

export function resolveBindingValue(
  exprOrTemplate: string | undefined,
  dataStore: Record<string, any>,
  options: ResolveOptions = {},
): any {
  if (!exprOrTemplate) return '';
  const trimmed = exprOrTemplate.trim();

  const exactMatch = /^\{\{\s*([^}]+?)\s*\}\}$/.exec(trimmed);
  if (exactMatch) {
    const path = exactMatch[1];
    const raw = lookupPath(path, dataStore, options.itemContext);
    const unwrapped = unwrapValue(raw, options.maskSensitive);
    return unwrapped === undefined || unwrapped === null ? '' : unwrapped;
  }

  return exprOrTemplate.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, path: string) => {
    const raw = lookupPath(path, dataStore, options.itemContext);
    const unwrapped = unwrapValue(raw, options.maskSensitive);
    if (unwrapped === undefined || unwrapped === null) return '';
    if (Array.isArray(unwrapped)) return unwrapped.join(', ');
    return String(unwrapped);
  });
}

function lookupPath(
  path: string,
  dataStore: Record<string, any>,
  itemContext?: Record<string, any>,
): any {
  if (path.startsWith('item.') && itemContext) {
    return getValueByPath(itemContext, path.slice(5));
  }
  if (path === 'item' && itemContext) {
    return itemContext;
  }
  return getValueByPath(dataStore, path);
}

export function resolveColorToken(color: unknown, theme: CvTheme, fallback = 'inherit'): string {
  if (typeof color !== 'string' || !color) return fallback;
  if (color === 'transparent' || color === 'inherit') return color;
  if (theme.tokens.colors[color]) return theme.tokens.colors[color];
  return color;
}

export function sanitizeDataStoreForPublic(dataStore: Record<string, any>): Record<string, any> {
  const walk = (val: any): any => {
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === 'object') {
      if ('value' in val && 'sensitive' in val) {
        if (val.sensitive) {
          return {
            ...val,
            value: maskString(String(val.value ?? ''), val.maskMode === 'hide' ? 'hide' : 'partial'),
          };
        }
        return val;
      }
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(val)) {
        out[k] = walk(v);
      }
      return out;
    }
    return val;
  };
  return walk(dataStore);
}

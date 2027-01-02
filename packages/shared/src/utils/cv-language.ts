import { CanvasNode, CvDocumentState } from '../schemas/canvas.schema';
import { extractSingleDataPath } from './binding';

export type CvLanguageCode = 'vi' | 'en' | 'ja' | 'ko';

export interface CvLanguageMeta {
  code: CvLanguageCode;
  shortLabel: string;
  label: string;
  nativeName: string;
}

export const CV_LANGUAGES: CvLanguageMeta[] = [
  { code: 'vi', shortLabel: 'VI', label: 'Tiếng Việt', nativeName: 'Tiếng Việt' },
  { code: 'en', shortLabel: 'EN', label: 'Tiếng Anh', nativeName: 'English' },
  { code: 'ja', shortLabel: 'JA', label: 'Tiếng Nhật', nativeName: '日本語' },
  { code: 'ko', shortLabel: 'KO', label: 'Tiếng Hàn', nativeName: '한국어' },
];

export function getCvLanguageMeta(code?: string): CvLanguageMeta {
  return CV_LANGUAGES.find((l) => l.code === code) || CV_LANGUAGES[0];
}

const STANDARD_HEADINGS: Array<Record<CvLanguageCode, string>> = [
  { vi: 'GIỚI THIỆU', en: 'SUMMARY', ja: '自己紹介', ko: '자기소개' },
  { vi: 'MỤC TIÊU NGHỀ NGHIỆP', en: 'PROFESSIONAL SUMMARY', ja: '職務要約', ko: '경력 요약' },
  { vi: 'KINH NGHIỆM LÀM VIỆC', en: 'WORK EXPERIENCE', ja: '職務経歴', ko: '경력 사항' },
  { vi: 'DỰ ÁN NỔI BẬT', en: 'KEY PROJECTS', ja: '主なプロジェクト', ko: '주요 프로젝트' },
  { vi: 'DỰ ÁN', en: 'PROJECTS', ja: 'プロジェクト', ko: '프로젝트' },
  { vi: 'HỌC VẤN', en: 'EDUCATION', ja: '学歴', ko: '학력' },
  { vi: 'KỸ NĂNG CHUYÊN MÔN', en: 'TECHNICAL SKILLS', ja: '専門スキル', ko: '핵심 역량' },
  { vi: 'KỸ NĂNG', en: 'SKILLS', ja: 'スキル', ko: '보유 기술' },
  { vi: 'NGÔN NGỮ', en: 'LANGUAGES', ja: '語学', ko: '외국어' },
  { vi: 'LIÊN HỆ', en: 'CONTACT', ja: '連絡先', ko: '연락처' },
  { vi: 'CHỨNG CHỈ', en: 'CERTIFICATIONS', ja: '資格', ko: '자격증' },
  { vi: 'HOẠT ĐỘNG', en: 'ACTIVITIES', ja: '課外活動', ko: '대외 활동' },
];

function normalizeHeadingKey(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Translates common CV section headings deterministically (used as instant fallback
 * and for reliable standard heading normalization).
 */
export function translateStandardHeading(raw: string, target: CvLanguageCode): string | null {
  const key = normalizeHeadingKey(raw);
  for (const row of STANDARD_HEADINGS) {
    for (const val of Object.values(row)) {
      if (normalizeHeadingKey(val) === key) {
        return row[target];
      }
    }
  }
  return null;
}

const VIETNAMESE_DIACRITIC_RE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const JAPANESE_KANA_RE = /[\u3040-\u30ff]/;
const KOREAN_HANGUL_RE = /[\uac00-\ud7af]/;

/**
 * Detects the active language of a CV document from persisted `_cvLanguage`
 * or lightweight text heuristics when opening legacy documents.
 */
export function detectCvLanguage(
  doc: Pick<CvDocumentState, 'dataStore' | 'nodes'> | null | undefined,
): CvLanguageCode {
  if (!doc) return 'vi';
  const stored = doc.dataStore?._cvLanguage;
  if (stored === 'vi' || stored === 'en' || stored === 'ja' || stored === 'ko') {
    return stored;
  }

  const samples: string[] = [];
  if (doc.dataStore?.basics?.summary) samples.push(String(doc.dataStore.basics.summary));
  if (doc.dataStore?.basics?.headline) samples.push(String(doc.dataStore.basics.headline));
  for (const node of Object.values(doc.nodes || {})) {
    if (node.content && !node.content.includes('{{')) {
      samples.push(node.content);
    }
  }
  const combined = samples.join(' ');
  if (JAPANESE_KANA_RE.test(combined)) return 'ja';
  if (KOREAN_HANGUL_RE.test(combined)) return 'ko';
  if (VIETNAMESE_DIACRITIC_RE.test(combined)) return 'vi';

  // Check English canonical section titles
  if (/\b(WORK EXPERIENCE|EXPERIENCE|EDUCATION|TECHNICAL SKILLS|SUMMARY|KEY PROJECTS)\b/i.test(combined)) {
    return 'en';
  }
  return 'vi';
}

const TRANSLATABLE_DATA_PATHS = new Set<string>([
  'basics.headline',
  'basics.summary',
  'basics.location',
  'skills',
  'languages',
  'experiences',
  'projects',
  'educations',
]);

export interface NodeTranslatableScope {
  staticNodes: Array<{ nodeId: string; content: string }>;
  dataPaths: string[];
}

function isStaticTranslatableText(node: CanvasNode): boolean {
  if (node.type !== 'Heading' && node.type !== 'Text' && node.type !== 'RichText') {
    return false;
  }
  const raw = String(node.content || '').trim();
  if (!raw) return false;
  // Never overwrite template expressions containing {{...}}
  if (raw.includes('{{')) return false;
  return true;
}

/**
 * Collects all translatable static text nodes and translatable dataStore paths
 * belonging to a specific node (and its subtree if it is a Container/Group).
 * Never collects sensitive contact values (email, phone, URLs, fullName) or {{...}} bindings.
 */
export function collectNodeTranslatableScope(
  doc: Pick<CvDocumentState, 'nodes' | 'dataStore'>,
  rootNodeId: string,
): NodeTranslatableScope {
  const staticNodes: Array<{ nodeId: string; content: string }> = [];
  const dataPathSet = new Set<string>();
  const visited = new Set<string>();

  const walk = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = doc.nodes[nodeId];
    if (!node) return;

    if (node.type === 'Repeater') {
      const ds = (node.dataSource || '').trim();
      if (TRANSLATABLE_DATA_PATHS.has(ds)) {
        dataPathSet.add(ds);
      }
      return;
    }

    if (isStaticTranslatableText(node)) {
      staticNodes.push({ nodeId: node.id, content: String(node.content || '').trim() });
    }

    const singlePath = extractSingleDataPath(node.binding || node.content);
    if (singlePath && TRANSLATABLE_DATA_PATHS.has(singlePath)) {
      dataPathSet.add(singlePath);
    }

    if (node.type === 'Container' || node.type === 'Group') {
      for (const cid of node.childrenIds || []) {
        walk(cid);
      }
    }
  };

  walk(rootNodeId);
  return {
    staticNodes,
    dataPaths: Array.from(dataPathSet),
  };
}

/**
 * Collects all translatable static nodes across the entire CV document.
 */
export function collectFullCvStaticNodes(
  doc: Pick<CvDocumentState, 'pages' | 'nodes'>,
): Array<{ nodeId: string; content: string }> {
  const result: Array<{ nodeId: string; content: string }> = [];
  const visited = new Set<string>();

  const walk = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = doc.nodes[nodeId];
    if (!node || node.type === 'Repeater') return;

    if (isStaticTranslatableText(node)) {
      result.push({ nodeId: node.id, content: String(node.content || '').trim() });
    }
    if (node.type === 'Container' || node.type === 'Group') {
      for (const cid of node.childrenIds || []) {
        walk(cid);
      }
    }
  };

  for (const page of doc.pages || []) {
    for (const rootId of page.rootNodeIds || []) {
      walk(rootId);
    }
  }
  return result;
}

export function isNodeTranslatable(
  doc: Pick<CvDocumentState, 'nodes' | 'dataStore'>,
  nodeId: string,
): boolean {
  const node = doc.nodes[nodeId];
  if (!node) return false;
  if (node.type === 'Divider' || node.type === 'Shape' || node.type === 'Image') {
    return false;
  }
  const scope = collectNodeTranslatableScope(doc, nodeId);
  return scope.staticNodes.length > 0 || scope.dataPaths.length > 0;
}

export interface BilingualSnapshot {
  staticNodes: Record<string, string>;
  dataSlice: {
    headline?: string;
    summary?: string;
    location?: string;
    skills?: string[];
    languages?: string[];
    experiences?: any[];
    projects?: any[];
    educations?: any[];
  };
}

/**
 * Extracts a lightweight snapshot of all translatable content in a CV document
 * for instant 0-token bilingual swapping (`VI <-> EN`) and staleness detection.
 */
export function extractBilingualSnapshot(
  doc: Pick<CvDocumentState, 'pages' | 'nodes' | 'dataStore'>,
): BilingualSnapshot {
  const staticNodes: Record<string, string> = {};
  for (const item of collectFullCvStaticNodes(doc)) {
    staticNodes[item.nodeId] = item.content;
  }
  const ds = doc.dataStore || {};
  const basics = ds.basics || {};

  return {
    staticNodes,
    dataSlice: {
      headline: typeof basics.headline === 'string' ? basics.headline : '',
      summary: typeof basics.summary === 'string' ? basics.summary : '',
      location: typeof basics.location === 'string' ? basics.location : '',
      skills: Array.isArray(ds.skills) ? JSON.parse(JSON.stringify(ds.skills)) : [],
      languages: Array.isArray(ds.languages) ? JSON.parse(JSON.stringify(ds.languages)) : [],
      experiences: Array.isArray(ds.experiences) ? JSON.parse(JSON.stringify(ds.experiences)) : [],
      projects: Array.isArray(ds.projects) ? JSON.parse(JSON.stringify(ds.projects)) : [],
      educations: Array.isArray(ds.educations) ? JSON.parse(JSON.stringify(ds.educations)) : [],
    },
  };
}

export function computeTranslatableFingerprint(
  doc: Pick<CvDocumentState, 'pages' | 'nodes' | 'dataStore'>,
): string {
  return JSON.stringify(extractBilingualSnapshot(doc));
}

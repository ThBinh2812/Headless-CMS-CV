import { getBindingDisplayLabel } from './binding';
import { isSampleCollectionData, REPEATER_SOURCE_META, RepeaterDataSource } from '../templates/block-presets';

export type AiFabricatedKind = 'sample_list' | 'invented_contact' | 'invented_field';

export interface AiFabricatedItem {
  path: string;
  label: string;
  kind: AiFabricatedKind;
  note: string;
  preview?: string;
}

export interface AiDeclaredNoteInput {
  path?: string;
  label?: string;
  note: string;
}

export interface DetectFabricatedResult {
  fabricatedFields: AiFabricatedItem[];
  sampleCollections: RepeaterDataSource[];
}

function readScalar(dataStore: Record<string, any> | undefined, field: string): string {
  const raw = dataStore?.basics?.[field];
  if (raw === undefined || raw === null) return '';
  if (typeof raw === 'object' && 'value' in raw) {
    return String(raw.value ?? '').trim();
  }
  return String(raw).trim();
}

function normalizeCompare(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function truncatePreview(value: string, maxLen = 48): string {
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function isPlaceholderGuestName(value: string): boolean {
  const norm = normalizeCompare(value);
  return norm === 'khách dùng thử' || norm === 'guest user' || norm === 'ứng viên';
}

function sanitizeNoteText(text: string): string {
  return text
    .replace(/\b_sampleCollections\b/g, 'dữ liệu mẫu')
    .replace(/\b_aiFabricatedFields\b/g, 'dữ liệu tự tạo')
    .replace(/\bdataStore\b/g, 'dữ liệu CV')
    .replace(/\bbasics\.([a-zA-Z]+)\b/g, (_, field) => getBindingDisplayLabel(`basics.${field}`))
    .trim();
}

const CONTACT_SCALAR_FIELDS: Array<{ key: string; allowTailor: boolean }> = [
  { key: 'fullName', allowTailor: false },
  { key: 'email', allowTailor: false },
  { key: 'phone', allowTailor: false },
  { key: 'location', allowTailor: false },
  { key: 'github', allowTailor: false },
  { key: 'linkedin', allowTailor: false },
  { key: 'website', allowTailor: false },
];

const EDITORIAL_SCALAR_FIELDS = ['headline', 'summary'] as const;

const REPEATER_COLLECTIONS: RepeaterDataSource[] = ['experiences', 'projects', 'educations'];

/**
 * Single Source of Truth detector comparing a candidate's real Master Profile dataStore
 * against an AI-generated dataStore so NO fabricated contact, skill, or sample section
 * is ever silently slipped into a CV without telling the user.
 */
export function detectFabricatedCvFields(
  realProfileDataStore: Record<string, any> | undefined,
  generatedDataStore: Record<string, any> | undefined,
  aiDeclaredNotes?: Array<string | AiDeclaredNoteInput>,
  declaredSampleCollections?: string[],
): DetectFabricatedResult {
  const real = realProfileDataStore || {};
  const gen = generatedDataStore || {};
  const items: AiFabricatedItem[] = [];
  const sampleCollectionsSet = new Set<RepeaterDataSource>();

  for (const col of declaredSampleCollections || []) {
    if (col === 'experiences' || col === 'projects' || col === 'educations') {
      const genArr = Array.isArray(gen[col]) ? gen[col] : [];
      if (genArr.length > 0) sampleCollectionsSet.add(col);
    }
  }

  // 1. Personal / contact scalar fields (never silently invent phone, email, links, location, or name)
  for (const { key } of CONTACT_SCALAR_FIELDS) {
    const path = `basics.${key}`;
    const label = getBindingDisplayLabel(path);
    const realVal = readScalar(real, key);
    const genVal = readScalar(gen, key);

    if (!genVal) continue;

    if (!realVal) {
      items.push({
        path,
        label,
        kind: key === 'fullName' ? 'invented_field' : 'invented_contact',
        preview: truncatePreview(genVal, 44),
        note: `Hồ sơ gốc chưa có ${label.toLowerCase()} — AI đã điền tạm “${truncatePreview(genVal, 44)}”, hãy đổi lại thành thông tin thật.`,
      });
    } else if (normalizeCompare(realVal) !== normalizeCompare(genVal)) {
      // Allow keeping Guest name unchanged; flag if AI replaced name/contact with a made-up value
      if (key === 'fullName' && isPlaceholderGuestName(genVal)) continue;
      items.push({
        path,
        label,
        kind: key === 'fullName' ? 'invented_field' : 'invented_contact',
        preview: truncatePreview(genVal, 44),
        note: `AI đã thay đổi ${label.toLowerCase()} thành “${truncatePreview(genVal, 44)}” (khác với Hồ sơ gốc) — hãy kiểm tra lại.`,
      });
    }
  }

  // 2. Editorial scalar fields (headline, summary) — flag when Hồ sơ gốc was empty
  for (const key of EDITORIAL_SCALAR_FIELDS) {
    const path = `basics.${key}`;
    const label = getBindingDisplayLabel(path);
    const realVal = readScalar(real, key);
    const genVal = readScalar(gen, key);
    if (!realVal && genVal) {
      items.push({
        path,
        label,
        kind: 'invented_field',
        preview: truncatePreview(genVal, 56),
        note: `AI đã viết gợi ý ${label.toLowerCase()} sát vị trí vì Hồ sơ gốc chưa có — hãy chỉnh lại cho đúng bản thân.`,
      });
    }
  }

  // 3. Skills & Languages arrays
  for (const listKey of ['skills', 'languages'] as const) {
    const label = getBindingDisplayLabel(listKey);
    const realList = Array.isArray(real[listKey])
      ? real[listKey].map((v: any) => String(v || '').trim()).filter(Boolean)
      : [];
    const genList = Array.isArray(gen[listKey])
      ? gen[listKey].map((v: any) => String(v || '').trim()).filter(Boolean)
      : [];

    if (genList.length === 0) continue;

    if (realList.length === 0) {
      items.push({
        path: listKey,
        label,
        kind: 'sample_list',
        preview: truncatePreview(genList.slice(0, 4).join(', '), 56),
        note: `AI đã gợi ý ${genList.length} mục ${label.toLowerCase()} vì Hồ sơ gốc đang trống — hãy giữ lại những mục bạn thực sự thành thạo.`,
      });
    } else {
      const realNormSet = new Set(realList.map(normalizeCompare));
      const extraItems = genList.filter((entry) => !realNormSet.has(normalizeCompare(entry)));
      if (extraItems.length > 0) {
        const preview = truncatePreview(extraItems.slice(0, 4).join(', '), 56);
        items.push({
          path: listKey,
          label,
          kind: 'invented_field',
          preview,
          note: `AI có gợi ý thêm ${extraItems.length} mục chưa có trong Hồ sơ gốc (${preview}) — hãy gỡ bỏ nếu bạn chưa sử dụng.`,
        });
      }
    }
  }

  // 4. Repeater collections (experiences, projects, educations)
  for (const col of REPEATER_COLLECTIONS) {
    const label = REPEATER_SOURCE_META[col].label;
    const realArr = Array.isArray(real[col]) ? real[col] : [];
    const genArr = Array.isArray(gen[col]) ? gen[col] : [];
    if (genArr.length === 0) continue;

    const realIsSample = isSampleCollectionData(real, col);
    if (realArr.length === 0 || realIsSample) {
      sampleCollectionsSet.add(col);
      items.push({
        path: col,
        label,
        kind: 'sample_list',
        preview: `${genArr.length} mục mẫu`,
        note: `AI đã dựng sẵn ${genArr.length} mục ${label.toLowerCase()} mẫu vì Hồ sơ gốc đang trống — bấm trực tiếp vào CV để thay bằng thông tin thật.`,
      });
    } else if (genArr.length > realArr.length) {
      const addedCount = genArr.length - realArr.length;
      items.push({
        path: col,
        label,
        kind: 'invented_field',
        preview: `+${addedCount} mục bổ sung`,
        note: `AI đã thêm ${addedCount} mục ${label.toLowerCase()} ngoài Hồ sơ gốc — hãy kiểm tra và xóa nếu không đúng thực tế.`,
      });
    }
  }

  // 5. Merge AI-declared notes (captures subtle fabrications like estimated metrics inside real experiences)
  const existingPaths = new Set(items.map((i) => i.path));
  for (const rawNote of aiDeclaredNotes || []) {
    const obj: AiDeclaredNoteInput =
      typeof rawNote === 'string' ? { note: rawNote } : rawNote;
    const cleanNote = sanitizeNoteText(obj?.note || '');
    if (!cleanNote) continue;

    const cleanPath = (obj.path || '').trim();
    if (cleanPath && existingPaths.has(cleanPath)) {
      // Already flagged deterministically with accurate context
      continue;
    }

    const derivedLabel =
      (obj.label && sanitizeNoteText(obj.label)) ||
      (cleanPath ? getBindingDisplayLabel(cleanPath) : 'Chi tiết gợi ý từ AI');

    // Avoid near-duplicate notes mentioning the exact same label
    const alreadyMentionsLabel = items.some(
      (existing) =>
        normalizeCompare(existing.label) === normalizeCompare(derivedLabel) ||
        normalizeCompare(existing.note) === normalizeCompare(cleanNote),
    );
    if (alreadyMentionsLabel && !cleanPath) continue;

    items.push({
      path: cleanPath || `ai_note_${items.length + 1}`,
      label: derivedLabel,
      kind: 'invented_field',
      note: cleanNote,
    });
    if (cleanPath) existingPaths.add(cleanPath);
  }

  return {
    fabricatedFields: items,
    sampleCollections: Array.from(sampleCollectionsSet),
  };
}

/**
 * Safely reads the unified list of AI-fabricated / sample items from a CV's dataStore.
 * Falls back cleanly to `_sampleCollections` for legacy documents created before this field existed.
 */
export function getCvFabricatedItems(
  dataStore: Record<string, any> | undefined,
): AiFabricatedItem[] {
  if (!dataStore) return [];
  const stored = Array.isArray(dataStore._aiFabricatedFields)
    ? (dataStore._aiFabricatedFields as AiFabricatedItem[]).filter(
        (item) => item && typeof item.label === 'string' && typeof item.note === 'string',
      )
    : [];

  const result: AiFabricatedItem[] = [...stored];
  const seenPaths = new Set(result.map((i) => i.path));

  for (const col of REPEATER_COLLECTIONS) {
    if (!seenPaths.has(col) && isSampleCollectionData(dataStore, col)) {
      const label = REPEATER_SOURCE_META[col].label;
      result.push({
        path: col,
        label,
        kind: 'sample_list',
        note: `Đang dùng nội dung ${label.toLowerCase()} mẫu — hãy bấm vào khối trên CV hoặc cập nhật tại Hồ sơ gốc.`,
      });
      seenPaths.add(col);
    }
  }

  return result;
}

/**
 * Removes matching fabricated warning entries once the user manually edits that field or collection.
 */
export function removeFabricatedItemByPath(
  items: AiFabricatedItem[] | undefined,
  editedPath: string,
): AiFabricatedItem[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const norm = editedPath.trim().replace(/\.value$/, '');
  return items.filter((item) => {
    const itemPath = (item.path || '').trim().replace(/\.value$/, '');
    if (!itemPath) return true;
    return itemPath !== norm && !itemPath.startsWith(`${norm}.`) && !norm.startsWith(`${itemPath}.`);
  });
}

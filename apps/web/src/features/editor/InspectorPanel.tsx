import React, { useEffect, useMemo, useState } from 'react';
import {
  BINDING_LABELS,
  CanvasNode,
  COLOR_TOKEN_META,
  COMPONENT_REGISTRY,
  extractSingleDataPath,
  getBindingDisplayLabel,
  getBindingPlaceholder,
  getColorTokenLabel,
  GRID_COLUMN_PRESETS,
  isInsideRepeater,
  PropDefinition,
  REPEATER_SOURCE_META,
  RepeaterDataSource,
  resolveBindingValue,
  THEME_COLOR_PRESETS,
} from '@cv-cms/shared';
import {
  ChevronDown,
  ChevronRight,
  Columns2,
  LayoutGrid,
  Link2,
  Palette,
  Settings2,
  Unlink,
  X,
} from 'lucide-react';
import { AutoGrowTextarea } from '../../components/AutoGrowTextarea';
import { TagListInput } from '../../components/TagListInput';
import { useCanvasStore } from '../../stores/canvas.store';
import { CollectionListEditor } from './CollectionListEditor';
import { SHORT_TYPE_LABELS } from './NodeTypeIcon';

/** Primary styling keys shown directly in the 2-column inspector; secondary props tuck under "Tùy chỉnh nâng cao". */
const PRIMARY_PROP_KEYS = new Set([
  'fontSize',
  'fontWeight',
  'color',
  'align',
  'icon',
  'badgeBg',
  'badgeColor',
  'thickness',
  'fill',
  'strokeColor',
  'fit',
  'src',
  'gap',
  'direction',
  'bulletColor',
]);

export const InspectorPanel: React.FC = () => {
  const [showAdvancedBinding, setShowAdvancedBinding] = useState(false);
  const [showAdvancedProps, setShowAdvancedProps] = useState(false);
  const [showDetailedColors, setShowDetailedColors] = useState(false);

  const {
    doc,
    selectedNodeId,
    setSelectedNode,
    updateNodeFrame,
    updateNodeProps,
    updateNodeFields,
    updateBoundDataValue,
    toggleSensitiveBasicField,
    switchRepeaterDataSource,
    setContainerGridLayout,
    wrapNodeIntoTwoColumns,
    updateThemeColor,
    applyThemeColors,
    updateThemeFont,
  } = useCanvasStore();

  useEffect(() => {
    setShowAdvancedBinding(false);
    setShowAdvancedProps(false);
  }, [selectedNodeId]);

  const selectedNode = doc && selectedNodeId ? doc.nodes[selectedNodeId] : null;
  const def = selectedNode ? COMPONENT_REGISTRY[selectedNode.type] : null;

  const leafProps = useMemo(() => {
    if (!def || !selectedNode || selectedNode.type === 'Container') {
      return { primary: [] as PropDefinition[], secondary: [] as PropDefinition[] };
    }
    const primary: PropDefinition[] = [];
    const secondary: PropDefinition[] = [];
    for (const pd of def.propDefinitions) {
      if (PRIMARY_PROP_KEYS.has(pd.key)) {
        primary.push(pd);
      } else {
        secondary.push(pd);
      }
    }
    return { primary, secondary };
  }, [def, selectedNode]);

  if (!doc) return null;

  const parentContainer =
    selectedNode?.parentId && doc.nodes[selectedNode.parentId]?.type === 'Container'
      ? doc.nodes[selectedNode.parentId]
      : null;
  const selectedInsideRepeater = selectedNode ? isInsideRepeater(doc.nodes, selectedNode.id) : false;

  const rawExpr = selectedNode ? (selectedNode.binding ?? selectedNode.content ?? '') : '';
  const singleBoundPath = extractSingleDataPath(rawExpr);
  const isRepeaterTemplateExpr = Boolean(rawExpr && rawExpr.includes('{{item.'));
  const resolvedLiveValue = selectedNode
    ? resolveBindingValue(rawExpr, doc.dataStore, { maskSensitive: false })
    : '';

  const isContentEditableNode = Boolean(
    selectedNode &&
      (selectedNode.type === 'Heading' ||
        selectedNode.type === 'Text' ||
        selectedNode.type === 'RichText' ||
        selectedNode.type === 'ContactItem' ||
        selectedNode.type === 'BadgeList'),
  );

  const hasAdvancedSection = Boolean(
    selectedNode &&
      (selectedNode.parentId === null ||
        selectedNode.type === 'Container' ||
        leafProps.secondary.length > 0 ||
        (isContentEditableNode && !isRepeaterTemplateExpr)),
  );

  const renderColorTokenControl = (propKey: string, currentVal: unknown) => {
    const strVal = String(currentVal ?? 'transparent');
    const resolvedHex =
      doc.theme.tokens.colors[strVal] || (strVal.startsWith('#') ? strVal : '#ffffff');
    const isTransparent = strVal === 'transparent' || !strVal;

    return (
      <div className="flex items-center gap-1">
        <select
          value={
            isTransparent
              ? 'transparent'
              : doc.theme.tokens.colors[strVal]
                ? strVal
                : '__custom__'
          }
          onChange={(e) => {
            if (e.target.value !== '__custom__' && selectedNode) {
              updateNodeProps(selectedNode.id, { [propKey]: e.target.value });
            }
          }}
          className="h-7 min-w-0 flex-1 rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
        >
          <option value="transparent">Không</option>
          {Object.keys(doc.theme.tokens.colors).map((tk) => (
            <option key={tk} value={tk}>
              {getColorTokenLabel(tk)}
            </option>
          ))}
          <option value="__custom__">Tự chọn</option>
        </select>
        <input
          type="color"
          value={resolvedHex}
          onChange={(e) =>
            selectedNode && updateNodeProps(selectedNode.id, { [propKey]: e.target.value })
          }
          className="h-7 w-7 shrink-0 cursor-pointer rounded-md border border-[#CBD5E1] bg-white p-0.5"
        />
      </div>
    );
  };

  const renderPropControl = (pd: PropDefinition) => {
    if (!selectedNode) return null;
    const val = selectedNode.props?.[pd.key];

    return (
      <div key={pd.key} className={pd.kind === 'boolean' || pd.kind === 'text' ? 'col-span-2' : ''}>
        {pd.kind !== 'boolean' && (
          <label className="mb-1 block truncate text-[10.5px] font-medium text-[#64748B]">
            {pd.label}
          </label>
        )}
        {pd.kind === 'number' && (
          <input
            type="number"
            min={pd.min}
            max={pd.max}
            step={pd.step ?? 1}
            value={val ?? 0}
            onChange={(e) =>
              updateNodeProps(selectedNode.id, { [pd.key]: Number(e.target.value) })
            }
            className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-2 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        )}
        {pd.kind === 'text' && (
          <input
            value={String(val ?? '')}
            onChange={(e) => updateNodeProps(selectedNode.id, { [pd.key]: e.target.value })}
            className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          />
        )}
        {pd.kind === 'boolean' && (
          <label className="flex items-center gap-2 py-0.5 text-[11.5px] text-[#334155]">
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => updateNodeProps(selectedNode.id, { [pd.key]: e.target.checked })}
              className="rounded border-[#CBD5E1]"
            />
            <span>{pd.label}</span>
          </label>
        )}
        {pd.kind === 'select' && (
          <select
            value={String(val ?? '')}
            onChange={(e) =>
              updateNodeProps(selectedNode.id, {
                [pd.key]: /^\d+$/.test(e.target.value) ? Number(e.target.value) : e.target.value,
              })
            }
            className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
          >
            {pd.options?.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        {pd.kind === 'colorToken' && renderColorTokenControl(pd.key, val)}
      </div>
    );
  };

  const renderCleanContentEditor = () => {
    if (!selectedNode) return null;

    if (isRepeaterTemplateExpr) {
      let repAncestor: CanvasNode | null = null;
      let curId = selectedNode.parentId;
      while (curId && doc.nodes[curId]) {
        if (doc.nodes[curId].type === 'Repeater') {
          repAncestor = doc.nodes[curId];
          break;
        }
        curId = doc.nodes[curId].parentId;
      }

      return (
        <div className="space-y-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#334155]">
              <Link2 size={12} className="text-[#2563EB]" /> Khuôn hiển thị tự động
            </span>
            <button
              type="button"
              onClick={() => setShowAdvancedBinding((v) => !v)}
              className="text-[10.5px] text-[#2563EB] hover:underline"
            >
              {showAdvancedBinding ? 'Ẩn' : 'Nâng cao'}
            </button>
          </div>
          {!showAdvancedBinding ? (
            <div className="space-y-2">
              <p className="text-[11px] leading-relaxed text-[#64748B]">
                Nội dung được tự động lấy theo từng dòng trong danh sách. Chỉnh kiểu chữ bên dưới để áp dụng cho mọi dòng.
              </p>
              {repAncestor && (
                <button
                  type="button"
                  onClick={() => setSelectedNode(repAncestor!.id)}
                  className="w-full rounded-md border border-[#BFDBFE] bg-white py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#EFF6FF]"
                >
                  Chọn “{repAncestor.name}” để sửa nội dung
                </button>
              )}
            </div>
          ) : (
            <textarea
              rows={2}
              value={rawExpr}
              onChange={(e) =>
                selectedNode.binding !== undefined
                  ? updateNodeFields(selectedNode.id, { binding: e.target.value })
                  : updateNodeFields(selectedNode.id, { content: e.target.value })
              }
              className="w-full rounded border border-[#CBD5E1] bg-white px-2 py-1.5 font-mono text-[11px] text-[#0F172A]"
            />
          )}
        </div>
      );
    }

    if (singleBoundPath) {
      const isArrayValue = Array.isArray(resolvedLiveValue);
      const displayString = isArrayValue
        ? resolvedLiveValue.join(', ')
        : String(resolvedLiveValue ?? '');
      const sensitiveKey =
        singleBoundPath === 'basics.email'
          ? 'email'
          : singleBoundPath === 'basics.phone'
            ? 'phone'
            : null;
      const rawBasicField = sensitiveKey ? doc.dataStore?.basics?.[sensitiveKey] : null;
      const isSensitive = Boolean(
        rawBasicField && typeof rawBasicField === 'object' && rawBasicField.sensitive,
      );

      return (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              Nội dung
            </label>
            <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-medium text-[#1D4ED8]">
              <Link2 size={10} /> {getBindingDisplayLabel(singleBoundPath)}
            </span>
          </div>

          {isArrayValue ? (
            <TagListInput
              values={resolvedLiveValue.map((x: any) => String(x))}
              onChange={(nextArr) => updateBoundDataValue(singleBoundPath, nextArr, true)}
              placeholder="Thêm mục rồi nhấn Enter hoặc dấu phẩy..."
            />
          ) : (
            <AutoGrowTextarea
              value={displayString}
              placeholder={getBindingPlaceholder(singleBoundPath, selectedNode.name)}
              minHeight={singleBoundPath === 'basics.summary' ? 84 : 46}
              onChange={(val) => updateBoundDataValue(singleBoundPath, val, false)}
            />
          )}

          {sensitiveKey && (
            <label className="flex cursor-pointer items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#475569]">
              <span>Ẩn khi chia sẻ công khai</span>
              <input
                type="checkbox"
                checked={isSensitive}
                onChange={() => toggleSensitiveBasicField(sensitiveKey)}
                className="rounded border-[#CBD5E1]"
              />
            </label>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        <label className="block text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
          Nội dung
        </label>
        <AutoGrowTextarea
          value={selectedNode.content ?? ''}
          minHeight={56}
          onChange={(val) => updateNodeFields(selectedNode.id, { content: val })}
        />
      </div>
    );
  };

  const renderCvThemeControls = () => (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
          Bộ màu gợi ý
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {THEME_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyThemeColors(preset.colors)}
              className="flex items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-2 text-left transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
            >
              <span className="flex shrink-0 -space-x-1">
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: preset.colors.primary }}
                />
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                  style={{ backgroundColor: preset.colors.accent }}
                />
              </span>
              <span className="truncate text-[11px] font-medium text-[#0F172A]">{preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
          Phông chữ CV
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10.5px] text-[#64748B]">Tiêu đề</label>
            <select
              value={doc.theme.tokens.fonts.heading}
              onChange={(e) => updateThemeFont('heading', e.target.value)}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A]"
            >
              <option value="Inter, system-ui, sans-serif">Inter</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] text-[#64748B]">Nội dung</label>
            <select
              value={doc.theme.tokens.fonts.body}
              onChange={(e) => updateThemeFont('body', e.target.value)}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A]"
            >
              <option value="Inter, system-ui, sans-serif">Inter</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
            </select>
          </div>
        </div>
      </div>

      <div className="border-t border-[#F1F5F9] pt-2.5">
        <button
          type="button"
          onClick={() => setShowDetailedColors((v) => !v)}
          className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <span>Tùy chỉnh màu chi tiết</span>
          {showDetailedColors ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>

        {showDetailedColors && (
          <div className="mt-2 space-y-1.5">
            {Object.entries(doc.theme.tokens.colors).map(([key, hex]) => {
              const meta = COLOR_TOKEN_META[key];
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-medium text-[#0F172A]">
                      {meta?.label || key}
                    </div>
                    {meta?.description && (
                      <div className="truncate text-[9.5px] text-[#64748B]">{meta.description}</div>
                    )}
                  </div>
                  <input
                    type="color"
                    title={`${meta?.label || key} (${hex})`}
                    value={hex.startsWith('#') ? hex : '#000000'}
                    onChange={(e) => updateThemeColor(key, e.target.value)}
                    className="h-6 w-7 shrink-0 cursor-pointer rounded border border-[#CBD5E1] bg-white"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const renderContainerLayoutSection = (node: CanvasNode) => {
    const isGrid = node.props?.layoutStyle === 'grid';
    const activeTemplate = String(node.props?.gridTemplate || '1fr 1fr');
    const activeGridPreset = GRID_COLUMN_PRESETS.find((p) => p.template === activeTemplate);
    const direction = String(node.props?.direction || 'column');

    return (
      <div className="space-y-3 border-t border-[#F1F5F9] pt-3">
        <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
          Bố cục
        </div>

        <div>
          <label className="mb-1.5 block text-[10.5px] font-medium text-[#64748B]">
            Chế độ sắp xếp
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setContainerGridLayout(node.id, 'flex')}
              className={`h-8 rounded-md border text-[11px] font-medium transition ${
                !isGrid
                  ? 'border-[#131B36] bg-[#131B36] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              Xếp dòng
            </button>
            <button
              type="button"
              onClick={() => {
                const defaultPreset = activeGridPreset || GRID_COLUMN_PRESETS[0];
                setContainerGridLayout(
                  node.id,
                  'grid',
                  defaultPreset.template,
                  defaultPreset.ratios.length,
                );
              }}
              className={`h-8 rounded-md border text-[11px] font-medium transition ${
                isGrid
                  ? 'border-[#131B36] bg-[#131B36] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              Chia cột
            </button>
          </div>
        </div>

        {isGrid ? (
          <div className="space-y-1.5">
            <div className="grid grid-cols-4 gap-1.5">
              {GRID_COLUMN_PRESETS.map((preset) => {
                const selected = activeTemplate === preset.template;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={`Chia cột tỷ lệ ${preset.label}`}
                    onClick={() =>
                      setContainerGridLayout(
                        node.id,
                        'grid',
                        preset.template,
                        preset.ratios.length,
                      )
                    }
                    className={`flex flex-col items-center rounded-md border p-1.5 transition ${
                      selected
                        ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#94A3B8] hover:text-[#0F172A]'
                    }`}
                  >
                    <div className="mb-1 flex h-4 w-full gap-0.5">
                      {preset.ratios.map((r, i) => (
                        <span
                          key={i}
                          style={{ flex: `${r} 1 0%` }}
                          className={`rounded-[2px] border ${
                            selected
                              ? 'border-[#3B82F6] bg-[#BFDBFE]'
                              : 'border-[#94A3B8]/70 bg-[#F1F5F9]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="whitespace-nowrap font-mono text-[9px] font-medium tracking-tight leading-none">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {activeGridPreset?.compactWarning && (
              <p className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-2 py-1 text-[10px] leading-snug text-[#92400E]">
                Khổ A4 chia 4 cột khá hẹp — phù hợp nhất cho dải thông tin liên hệ ngắn hoặc thẻ kỹ năng.
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => updateNodeProps(node.id, { direction: 'column' })}
              className={`h-7 rounded-md border text-[11px] font-medium transition ${
                direction !== 'row'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Xếp dọc ↓
            </button>
            <button
              type="button"
              onClick={() => updateNodeProps(node.id, { direction: 'row' })}
              className={`h-7 rounded-md border text-[11px] font-medium transition ${
                direction === 'row'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              Xếp ngang →
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">
              Khoảng cách
            </label>
            <input
              type="number"
              min={0}
              max={48}
              value={Number(node.props?.gap ?? 8)}
              onChange={(e) => updateNodeProps(node.id, { gap: Number(e.target.value) })}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-2 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">Đệm trong</label>
            <input
              type="number"
              min={0}
              max={64}
              value={Number(node.props?.padding ?? 0)}
              onChange={(e) => updateNodeProps(node.id, { padding: Number(e.target.value) })}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-2 font-mono text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">Căn chỉnh</label>
            <select
              value={String(node.props?.align || 'stretch')}
              onChange={(e) => updateNodeProps(node.id, { align: e.target.value })}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="stretch">Giãn đều</option>
              <option value="flex-start">Đầu dòng</option>
              <option value="center">Giữa</option>
              <option value="flex-end">Cuối dòng</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">Màu nền</label>
            {renderColorTokenControl('background', node.props?.background)}
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">Viền</label>
            <select
              value={String(node.props?.borderWidth ?? 0)}
              onChange={(e) => updateNodeProps(node.id, { borderWidth: Number(e.target.value) })}
              className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            >
              <option value="0">Không viền</option>
              <option value="1">Mảnh (1px)</option>
              <option value="2">Vừa (2px)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-[#64748B]">Màu viền</label>
            {renderColorTokenControl('borderColor', node.props?.borderColor)}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="studio-scroll flex-1 overflow-y-auto p-3 text-xs">
      {!selectedNode || !def ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#0F172A] uppercase">
              <Palette size={13} className="text-[#2563EB]" />
              <span>Giao diện trang CV</span>
            </div>
            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
              Toàn trang
            </span>
          </div>

          {renderCvThemeControls()}

          <div className="rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2.5 text-[11px] leading-relaxed text-[#64748B]">
            Mẹo: Nhấp vào bất kỳ khối nào trên trang A4 để sửa nội dung, kiểu chữ hoặc chia cột.
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                Khối đang chọn
              </span>
              <span className="rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                {SHORT_TYPE_LABELS[selectedNode.type]}
              </span>
            </div>
            <input
              value={selectedNode.name}
              onChange={(e) => updateNodeFields(selectedNode.id, { name: e.target.value })}
              className="h-8 w-full rounded-md border border-[#CBD5E1] px-2.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedNode(null)}
              className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] text-[#64748B] hover:text-[#2563EB]"
            >
              <Palette size={10} /> Chỉnh màu sắc & phông chữ chung
            </button>
          </div>

          {selectedNode.type === 'Container' && renderContainerLayoutSection(selectedNode)}

          {isContentEditableNode && (
            <div className="border-t border-[#F1F5F9] pt-3">{renderCleanContentEditor()}</div>
          )}

          {selectedNode.type === 'Repeater' && (
            <div className="space-y-3 border-t border-[#F1F5F9] pt-3">
              <div>
                <label className="mb-1 block text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                  Nguồn danh sách
                </label>
                <select
                  value={selectedNode.dataSource || 'experiences'}
                  onChange={(e) =>
                    switchRepeaterDataSource(
                      selectedNode.id,
                      e.target.value as RepeaterDataSource,
                    )
                  }
                  className="h-8 w-full rounded-md border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  {(Object.keys(REPEATER_SOURCE_META) as RepeaterDataSource[]).map((key) => (
                    <option key={key} value={key}>
                      {REPEATER_SOURCE_META[key].label}
                    </option>
                  ))}
                </select>
              </div>

              <CollectionListEditor
                source={
                  (['experiences', 'projects', 'educations'].includes(
                    String(selectedNode.dataSource),
                  )
                    ? selectedNode.dataSource
                    : 'experiences') as RepeaterDataSource
                }
              />
            </div>
          )}

          {selectedNode.type !== 'Container' &&
            !selectedInsideRepeater &&
            (() => {
              const parentInColumnMode = Boolean(
                parentContainer &&
                  (parentContainer.props?.layoutStyle === 'grid' ||
                    parentContainer.props?.direction === 'row' ||
                    parentContainer.props?._autoWrapper ||
                    parentContainer.props?._autoRow ||
                    parentContainer.id.startsWith('grid_') ||
                    parentContainer.id.startsWith('row_')),
              );

              return (
                <div className="space-y-1.5 border-t border-[#F1F5F9] pt-3">
                  <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                    Bố cục cột
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {parentContainer && (
                      <button
                        type="button"
                        onClick={() => setSelectedNode(parentContainer.id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[11px] font-medium text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      >
                        <LayoutGrid size={11} />
                        <span className="truncate">
                          {parentInColumnMode ? 'Chỉnh cột khung cha' : 'Chia cột khung cha'}
                        </span>
                      </button>
                    )}
                    {parentInColumnMode && parentContainer ? (
                      <button
                        type="button"
                        onClick={() =>
                          setContainerGridLayout(
                            parentContainer.id,
                            'flex',
                            undefined,
                            undefined,
                            selectedNode.id,
                          )
                        }
                        className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1.5 text-[11px] font-medium text-[#475569] transition hover:border-[#DC2626] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <X size={11} />
                        <span className="truncate">Bỏ chia cột</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => wrapNodeIntoTwoColumns(selectedNode.id)}
                        className="flex flex-1 items-center justify-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1.5 text-[11px] font-medium text-[#334155] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      >
                        <Columns2 size={11} />
                        <span className="truncate">Đặt thành 2 cột</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

          {leafProps.primary.length > 0 && (
            <div className="space-y-2 border-t border-[#F1F5F9] pt-3">
              <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                Kiểu dáng
              </div>
              <div className="grid grid-cols-2 gap-2">
                {leafProps.primary.map((pd) => renderPropControl(pd))}
              </div>
            </div>
          )}

          {hasAdvancedSection && (
            <div className="border-t border-[#F1F5F9] pt-2">
              <button
                type="button"
                onClick={() => setShowAdvancedProps((v) => !v)}
                className="flex w-full items-center justify-between py-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A]"
              >
                <span>Tùy chỉnh nâng cao</span>
                {showAdvancedProps ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>

              {showAdvancedProps && (
                <div className="mt-2 space-y-3">
                  {selectedNode.type === 'Container' && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10.5px] text-[#64748B]">
                          Bo góc (px)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={32}
                          value={Number(selectedNode.props?.radius ?? 0)}
                          onChange={(e) =>
                            updateNodeProps(selectedNode.id, { radius: Number(e.target.value) })
                          }
                          className="h-7 w-full rounded-md border border-[#CBD5E1] px-2 font-mono text-[11px] text-[#0F172A]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10.5px] text-[#64748B]">
                          Phân bổ trục chính
                        </label>
                        <select
                          value={String(selectedNode.props?.justify || 'flex-start')}
                          onChange={(e) =>
                            updateNodeProps(selectedNode.id, { justify: e.target.value })
                          }
                          className="h-7 w-full rounded-md border border-[#CBD5E1] bg-white px-1.5 text-[11px] text-[#0F172A]"
                        >
                          <option value="flex-start">Đầu</option>
                          <option value="center">Giữa</option>
                          <option value="flex-end">Cuối</option>
                          <option value="space-between">Giãn hai đầu</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {leafProps.secondary.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {leafProps.secondary.map((pd) => renderPropControl(pd))}
                    </div>
                  )}

                  {isContentEditableNode && !isRepeaterTemplateExpr && (
                    <div className="space-y-1.5 border-t border-[#F1F5F9] pt-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                          <Settings2 size={10} /> Liên kết dữ liệu hồ sơ
                        </span>
                        {singleBoundPath && (
                          <button
                            type="button"
                            onClick={() => {
                              const displayStr = Array.isArray(resolvedLiveValue)
                                ? resolvedLiveValue.join(', ')
                                : String(resolvedLiveValue ?? '');
                              updateNodeFields(selectedNode.id, {
                                binding: undefined,
                                content: displayStr,
                              });
                            }}
                            className="inline-flex items-center gap-1 text-[10px] text-[#64748B] hover:text-[#DC2626]"
                          >
                            <Unlink size={10} /> Ngắt liên kết
                          </button>
                        )}
                      </div>
                      <select
                        value={singleBoundPath || ''}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const nextExpr = `{{${e.target.value}}}`;
                          if (selectedNode.binding !== undefined) {
                            updateNodeFields(selectedNode.id, { binding: nextExpr });
                          } else {
                            updateNodeFields(selectedNode.id, { content: nextExpr });
                          }
                        }}
                        className="h-7 w-full rounded-md border border-[#CBD5E1] bg-[#F8FAFC] px-2 text-[11px] text-[#0F172A]"
                      >
                        <option value="">— Không liên kết (văn bản tĩnh) —</option>
                        {Object.entries(BINDING_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedNode.parentId === null && (
                    <div className="space-y-1.5 border-t border-[#F1F5F9] pt-2">
                      <div className="text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
                        Vị trí & Kích thước (px)
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { key: 'x', label: 'Cách trái (X)' },
                            { key: 'y', label: 'Cách trên (Y)' },
                            { key: 'width', label: 'Chiều rộng' },
                            { key: 'rotation', label: 'Góc xoay (°)' },
                          ] as const
                        ).map(({ key: k, label }) => (
                          <div key={k}>
                            <label className="mb-0.5 block text-[10px] text-[#64748B]">
                              {label}
                            </label>
                            <input
                              type="number"
                              value={Number((selectedNode.frame as any)[k] ?? 0)}
                              onChange={(e) =>
                                updateNodeFrame(
                                  selectedNode.id,
                                  { [k]: Number(e.target.value) },
                                  true,
                                )
                              }
                              className="h-7 w-full rounded-md border border-[#CBD5E1] px-2 font-mono text-[11px] text-[#0F172A]"
                            />
                          </div>
                        ))}
                        <div>
                          <label className="mb-0.5 block text-[10px] text-[#64748B]">
                            Chiều cao
                          </label>
                          <input
                            type="number"
                            placeholder="Tự động"
                            value={
                              selectedNode.frame.height === 'auto'
                                ? ''
                                : Number(selectedNode.frame.height)
                            }
                            onChange={(e) =>
                              updateNodeFrame(
                                selectedNode.id,
                                { height: e.target.value ? Number(e.target.value) : 'auto' },
                                true,
                              )
                            }
                            className="h-7 w-full rounded-md border border-[#CBD5E1] px-2 font-mono text-[11px] text-[#0F172A]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

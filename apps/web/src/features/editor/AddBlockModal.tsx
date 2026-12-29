import React from 'react';
import { BLOCK_PRESETS, COMPONENT_REGISTRY, NodeType } from '@cv-cms/shared';
import { Plus } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { useCanvasStore } from '../../stores/canvas.store';
import { NodeTypeIcon } from './NodeTypeIcon';

const BASIC_NODE_TYPES: NodeType[] = [
  'Heading',
  'Text',
  'RichText',
  'ContactItem',
  'BadgeList',
  'Divider',
  'Image',
  'Shape',
];

export const AddBlockModal: React.FC = () => {
  const { addBlockOpen, setAddBlockOpen, addBlockPreset, addNodeFromRegistry } = useCanvasStore();

  return (
    <Modal
      open={addBlockOpen}
      onClose={() => setAddBlockOpen(false)}
      title="Thêm khối vào trang CV"
      subtitle="Chọn bố cục chia cột, mục CV dựng sẵn hoặc thành phần cơ bản để chèn ngay."
      maxWidth="2xl"
    >
      <div className="grid gap-5 md:grid-cols-2">
        {/* Left column: Layout Columns + Basic Elements */}
        <div className="space-y-5">
          <div>
            <div className="mb-2 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              Chia cột & Bố cục
            </div>
            <div className="grid grid-cols-2 gap-2">
              {BLOCK_PRESETS.filter((p) => p.group === 'layout').map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    addBlockPreset(preset.id);
                    setAddBlockOpen(false);
                  }}
                  className="flex flex-col items-stretch rounded-lg border border-[#E2E8F0] bg-white p-2.5 text-left transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
                >
                  <div className="mb-2 flex h-7 w-full gap-1 rounded bg-[#F1F5F9] p-1">
                    {(preset.columnsPreview || [100]).map((w, i) => (
                      <span
                        key={i}
                        style={{ flex: `${w} 1 0%` }}
                        className="rounded-xs border border-[#CBD5E1] bg-white"
                      />
                    ))}
                  </div>
                  <span className="text-[11.5px] font-semibold text-[#0F172A]">{preset.label}</span>
                  <span className="truncate text-[10px] text-[#64748B]">{preset.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
              Thành phần cơ bản
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BASIC_NODE_TYPES.map((type) => {
                const comp = COMPONENT_REGISTRY[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      addNodeFromRegistry(type);
                      setAddBlockOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-left text-[11.5px] font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
                  >
                    <NodeTypeIcon type={type} className="text-[#64748B]" />
                    <span className="truncate">{comp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column: Smart 1-click CV Sections */}
        <div>
          <div className="mb-2 text-[10px] font-semibold tracking-wider text-[#64748B] uppercase">
            Mục CV dựng sẵn
          </div>
          <div className="space-y-2">
            {BLOCK_PRESETS.filter((p) => p.group === 'section').map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  addBlockPreset(preset.id);
                  setAddBlockOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-left transition hover:border-[#2563EB] hover:bg-[#F8FAFC]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate text-xs font-semibold text-[#0F172A]">
                    {preset.label}
                  </div>
                  <div className="truncate text-[10.5px] text-[#64748B]">{preset.description}</div>
                </div>
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EFF6FF] text-[#2563EB]">
                  <Plus size={13} />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
};

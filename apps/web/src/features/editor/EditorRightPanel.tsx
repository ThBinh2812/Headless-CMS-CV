import React from 'react';
import { PanelRightClose, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useCanvasStore } from '../../stores/canvas.store';
import { CopilotPanel } from './CopilotPanel';
import { InspectorPanel } from './InspectorPanel';

export const EditorRightPanel: React.FC = () => {
  const { doc, rightPanelTab: tab, setRightPanelTab: setTab, toggleRightSidebar } =
    useCanvasStore();

  if (!doc) return null;

  return (
    <aside className="flex h-full w-76 shrink-0 flex-col border-l border-[#E2E8F0] bg-white">
      <div className="flex h-10 shrink-0 items-center border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => setTab('inspector')}
          className={`flex h-full flex-1 items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase transition ${
            tab === 'inspector'
              ? 'border-b-2 border-[#131B36] text-[#0F172A]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <SlidersHorizontal size={12} />
          <span>Thuộc tính</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('copilot')}
          className={`flex h-full flex-1 items-center justify-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase transition ${
            tab === 'copilot'
              ? 'border-b-2 border-[#2563EB] text-[#2563EB]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Sparkles size={12} />
          <span>Trợ lý AI</span>
        </button>
        <button
          type="button"
          onClick={toggleRightSidebar}
          title="Thu gọn thanh Thuộc tính"
          className="mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
        >
          <PanelRightClose size={14} />
        </button>
      </div>

      <div className={tab === 'inspector' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <InspectorPanel />
      </div>
      <div className={tab === 'copilot' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <CopilotPanel />
      </div>
    </aside>
  );
};

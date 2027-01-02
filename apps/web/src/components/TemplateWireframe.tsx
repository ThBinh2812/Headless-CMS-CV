import React from 'react';
import { Sparkles } from 'lucide-react';

interface TemplateWireframeProps {
  slug: string;
  compact?: boolean;
}

/**
 * Reusable miniature wireframe preview of CV layouts.
 * Shared between Dashboard template cards and the 2-column JD-to-CV Modal.
 */
export const TemplateWireframe: React.FC<TemplateWireframeProps> = ({ slug, compact = false }) => {
  const heightCls = compact ? 'h-16' : 'h-36';
  const padCls = compact ? 'p-1.5' : 'p-2.5';

  if (slug === 'auto') {
    return (
      <div
        className={`flex ${heightCls} w-full flex-col items-center justify-center rounded border border-dashed border-[#93C5FD] bg-[#EFF6FF]/60 p-2 text-center`}
      >
        <Sparkles size={compact ? 15 : 22} className="text-[#2563EB]" />
        <div className="mt-1 text-[10px] font-semibold text-[#1D4ED8]">Tự chọn theo JD</div>
      </div>
    );
  }

  if (slug === 'blank-canvas') {
    return (
      <div
        className={`flex ${heightCls} w-full flex-col items-center justify-center rounded border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3 text-center`}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#CBD5E1] bg-white text-sm font-semibold text-[#64748B]">
          +
        </div>
        <div className="mt-2 text-[11px] font-semibold text-[#334155]">Trang A4 trống</div>
        <div className="mt-0.5 text-[10px] text-[#94A3B8]">Tự kéo thả hoặc dùng Trợ lý AI</div>
      </div>
    );
  }

  if (slug === 'modern-sidebar') {
    return (
      <div
        className={`flex ${heightCls} w-full overflow-hidden rounded border border-[#E2E8F0] bg-white ${padCls} shadow-2xs`}
      >
        <div className={`w-[34%] ${compact ? 'space-y-1 p-1' : 'space-y-2 p-2'} rounded-xs bg-[#131B36]`}>
          <div className={`${compact ? 'h-1.5' : 'h-2.5'} w-3/4 rounded-xs bg-white/85`} />
          <div className={`${compact ? 'h-1' : 'h-1.5'} w-1/2 rounded-xs bg-[#60A5FA]`} />
          {!compact && (
            <>
              <div className="mt-3 space-y-1">
                <div className="h-1 w-full rounded-xs bg-white/25" />
                <div className="h-1 w-4/5 rounded-xs bg-white/25" />
                <div className="h-1 w-2/3 rounded-xs bg-white/25" />
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                <span className="h-2 w-7 rounded-xs bg-white/20" />
                <span className="h-2 w-6 rounded-xs bg-white/20" />
                <span className="h-2 w-8 rounded-xs bg-white/20" />
              </div>
            </>
          )}
        </div>
        <div className={`flex-1 ${compact ? 'space-y-1.5 pl-2 pt-0.5' : 'space-y-2.5 pl-3 pt-1'}`}>
          <div className="space-y-1">
            <div className={`${compact ? 'h-1 w-8' : 'h-1.5 w-14'} rounded-xs bg-[#2563EB]`} />
            <div className={`${compact ? 'h-1' : 'h-1.5'} w-full rounded-xs bg-[#E2E8F0]`} />
            <div className={`${compact ? 'h-1' : 'h-1.5'} w-5/6 rounded-xs bg-[#E2E8F0]`} />
          </div>
          <div className="space-y-1">
            <div className={`${compact ? 'h-1 w-10' : 'h-1.5 w-16'} rounded-xs bg-[#131B36]`} />
            <div className={`${compact ? 'h-1' : 'h-1.5'} w-full rounded-xs bg-[#E2E8F0]`} />
            {!compact && <div className="h-1.5 w-3/4 rounded-xs bg-[#E2E8F0]" />}
          </div>
        </div>
      </div>
    );
  }

  if (slug === 'two-column-balanced') {
    return (
      <div
        className={`flex ${heightCls} w-full flex-col overflow-hidden rounded border border-[#E2E8F0] bg-white ${padCls} shadow-2xs`}
      >
        <div className={`space-y-1 border-b border-[#0F172A] ${compact ? 'pb-1' : 'pb-1.5'}`}>
          <div className={`${compact ? 'h-1.5 w-14' : 'h-2.5 w-24'} rounded-xs bg-[#0F172A]`} />
          <div className={`${compact ? 'h-1 w-10' : 'h-1.5 w-16'} rounded-xs bg-[#2563EB]`} />
        </div>
        <div className={`${compact ? 'mt-1 gap-1.5' : 'mt-2 gap-2.5'} flex flex-1`}>
          <div className={`w-[34%] space-y-1 rounded-xs bg-[#F1F5F9] ${compact ? 'p-1' : 'p-1.5'}`}>
            <div className={`${compact ? 'h-1 w-6' : 'h-1.5 w-10'} rounded-xs bg-[#2563EB]`} />
            <div className="h-1 w-full rounded-xs bg-[#CBD5E1]" />
            <div className="h-1 w-4/5 rounded-xs bg-[#CBD5E1]" />
          </div>
          <div className={`flex-1 ${compact ? 'space-y-1' : 'space-y-2 pt-0.5'}`}>
            <div className="space-y-1">
              <div className={`${compact ? 'h-1 w-9' : 'h-1.5 w-14'} rounded-xs bg-[#0F172A]`} />
              <div className={`${compact ? 'h-1' : 'h-1.5'} w-full rounded-xs bg-[#E2E8F0]`} />
              {!compact && <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />}
            </div>
            {!compact && (
              <div className="space-y-1">
                <div className="h-1.5 w-16 rounded-xs bg-[#2563EB]" />
                <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex ${heightCls} w-full flex-col justify-between overflow-hidden rounded border border-[#E2E8F0] bg-white ${compact ? 'p-1.5' : 'p-3'} shadow-2xs`}
    >
      <div className={`flex flex-col items-center gap-1 border-b border-[#E2E8F0] ${compact ? 'pb-1' : 'pb-2'}`}>
        <div className={`${compact ? 'h-1.5 w-16' : 'h-2.5 w-28'} rounded-xs bg-[#131B36]`} />
        <div className={`${compact ? 'h-1 w-10' : 'h-1.5 w-20'} rounded-xs bg-[#2563EB]`} />
        {!compact && <div className="h-1 w-36 rounded-xs bg-[#CBD5E1]" />}
      </div>
      <div className={`${compact ? 'space-y-1 pt-1' : 'space-y-2 pt-2'}`}>
        <div className="space-y-1">
          <div className={`${compact ? 'h-1 w-10' : 'h-1.5 w-16'} rounded-xs bg-[#2563EB]`} />
          <div className={`${compact ? 'h-1' : 'h-1.5'} w-full rounded-xs bg-[#E2E8F0]`} />
          {!compact && <div className="h-1.5 w-5/6 rounded-xs bg-[#E2E8F0]" />}
        </div>
        {!compact && (
          <div className="space-y-1">
            <div className="h-1.5 w-20 rounded-xs bg-[#131B36]" />
            <div className="h-1.5 w-full rounded-xs bg-[#E2E8F0]" />
          </div>
        )}
      </div>
    </div>
  );
};

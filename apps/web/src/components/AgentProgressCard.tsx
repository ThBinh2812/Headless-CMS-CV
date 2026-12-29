import React, { useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';

interface AgentProgressCardProps {
  active: boolean;
  label: string;
  hint?: string;
  onStop?: () => void;
  stopLabel?: string;
}

/**
 * Reusable live AI Agent status bar with smooth indeterminate animation,
 * real-time elapsed seconds counter (0.0s), and optional Stop button.
 */
export const AgentProgressCard: React.FC<AgentProgressCardProps> = ({
  active,
  label,
  hint,
  onStop,
  stopLabel = 'Dừng',
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const startRef = useRef<number>(0);

  useEffect(() => {
    if (!active) {
      setElapsedMs(0);
      return;
    }
    startRef.current = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startRef.current);
    }, 100);
    return () => window.clearInterval(timer);
  }, [active]);

  if (!active) return null;

  return (
    <div className="space-y-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-2.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-medium text-[#1D4ED8]">{label}</span>
        <span className="shrink-0 font-mono font-semibold text-[#1E40AF]">
          {(elapsedMs / 1000).toFixed(1)}s
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DBEAFE]">
        <div className="agent-progress-bar h-full w-1/3 rounded-full bg-[#2563EB]" />
      </div>
      {(hint || onStop) && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-[#64748B]">
          <span>{hint || ''}</span>
          {onStop && (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex shrink-0 items-center gap-1 rounded bg-[#DC2626] px-2 py-0.5 font-semibold text-white hover:bg-[#B91C1C]"
            >
              <Square size={8} fill="currentColor" /> {stopLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

import { useEffect, useRef, useState } from "react";
import { BrainIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import {
  EFFORT_LEVELS,
  effortToIndex,
  type EffortValue,
} from "@/lib/reasoningEffort";

interface EffortSliderProps {
  value: EffortValue;
  saving?: boolean;
  disabled?: boolean;
  onCommit: (next: EffortValue) => void;
}

export function EffortSlider({
  value,
  saving = false,
  disabled = false,
  onCommit,
}: EffortSliderProps) {
  const [draftIdx, setDraftIdx] = useState(() => effortToIndex(value));
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!draggingRef.current) {
      setDraftIdx(effortToIndex(value));
    }
  }, [value]);

  const max = EFFORT_LEVELS.length - 1;
  const active = EFFORT_LEVELS[draftIdx] ?? EFFORT_LEVELS[3];
  const pct = (draftIdx / max) * 100;

  const commitIdx = (idx: number) => {
    const level = EFFORT_LEVELS[idx];
    if (level && level.value !== value) {
      onCommit(level.value);
    }
  };

  return (
    <div className="border-t border-line-soft bg-surface-muted px-3.5 py-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-dim">
          <BrainIcon
            size={13}
            className={active.value === "none" ? "text-ink-subtle" : "text-imsg-blue"}
          />
          Reasoning effort
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-ink">
          {saving && <SpinnerGapIcon size={11} className="animate-spin text-imsg-blue" />}
          {active.label}
        </span>
      </div>

      {/* Track + clickable detents + native range for keyboard & touch drag */}
      <div className="relative flex h-5 items-center">
        <div className="pointer-events-none h-1 w-full rounded-full bg-line-strong">
          <div
            className="h-full rounded-full bg-imsg-blue transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="pointer-events-none absolute inset-x-0 flex justify-between px-0.5">
          {EFFORT_LEVELS.map((lvl, idx) => (
            <span
              key={lvl.value}
              className={clsx(
                "h-1.5 w-1.5 rounded-full transition-colors",
                idx <= draftIdx ? "bg-imsg-blue" : "bg-zinc-300",
              )}
            />
          ))}
        </div>

        <input
          type="range"
          min={0}
          max={max}
          step={1}
          disabled={disabled || saving}
          value={draftIdx}
          aria-label="Reasoning effort"
          onPointerDown={() => { draggingRef.current = true; }}
          onChange={(e) => {
            const idx = Number(e.target.value);
            setDraftIdx(idx);
            // Keyboard arrows / track click without drag commit right away
            if (!draggingRef.current) commitIdx(idx);
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            commitIdx(Number((e.target as HTMLInputElement).value));
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
            setDraftIdx(effortToIndex(value));
          }}
          className="effort-range absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent disabled:cursor-not-allowed"
        />
      </div>

      <div className="mt-1 flex items-center justify-between text-[9.5px] text-ink-faint select-none">
        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => { setDraftIdx(0); commitIdx(0); }}
          className="hover:text-ink cursor-pointer"
        >
          Off
        </button>
        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => { setDraftIdx(3); commitIdx(3); }}
          className="hover:text-ink cursor-pointer"
        >
          Med
        </button>
        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => { setDraftIdx(max); commitIdx(max); }}
          className="hover:text-ink cursor-pointer"
        >
          Ultra
        </button>
      </div>
    </div>
  );
}

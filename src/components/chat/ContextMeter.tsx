import { useEffect, useRef, useState } from "react";
import { ArrowCounterClockwiseIcon, ArrowsInIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { ContextUsage } from "@/lib/chatPayloads";

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** 67600 → "67.6k", 1000000 → "1M". */
function compact(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)}M`;
  if (n >= 1_000) return `${+(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}k`;
  return String(n);
}

function toneOf(percent: number) {
  if (percent >= 90) return { stroke: "stroke-red-600", bar: "bg-red-600", text: "text-red-600" };
  if (percent >= 70) return { stroke: "stroke-amber-600", bar: "bg-amber-500", text: "text-amber-600" };
  return { stroke: "stroke-imsg-blue", bar: "bg-imsg-blue", text: "text-ink" };
}

/** Small ring showing how full the chat's context window is, with compact / start-fresh actions. */
export function ContextMeter({
  usage,
  disabled,
  onCompact,
  onStartFresh,
}: {
  usage: ContextUsage | null;
  disabled?: boolean;
  onCompact: () => void;
  onStartFresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const percent = usage?.percent ?? 0;
  const tone = toneOf(percent);
  // Ring geometry: r=7 in an 18×18 box.
  const R = 7;
  const C = 2 * Math.PI * R;

  const label = usage
    ? `Context ${percent}% used · ${compact(usage.used)} of ${compact(usage.max)} tokens`
    : "Context usage appears after the first reply";

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        title={label}
        aria-label={label}
        aria-expanded={open}
        className={clsx(
          "flex size-8 items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
          open ? "bg-surface-soft" : "hover:bg-surface-soft",
        )}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="-rotate-90">
          <circle cx="9" cy="9" r={R} fill="none" strokeWidth="2.25" className="stroke-line-mid" />
          {usage && (
            <circle
              cx="9"
              cy="9"
              r={R}
              fill="none"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - Math.max(percent, 2) / 100)}
              className={clsx("transition-[stroke-dashoffset] duration-500", tone.stroke)}
            />
          )}
        </svg>
      </button>

      {open && (
        <div className="animate-modal absolute bottom-12 right-0 z-30 w-72 overflow-hidden rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_18px_48px_-14px_rgba(0,0,0,0.2)]">
          <div className="px-2.5 pb-2.5 pt-2">
            <p className="text-[11.5px] font-medium text-ink-faint">Context</p>
            {usage ? (
              <>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <span className={clsx("text-[13px] font-semibold tabular", tone.text)}>
                    {percent}% used
                  </span>
                  <span className="text-[11.5px] text-ink-muted tabular">
                    {usage.estimated && "~"}
                    {compact(usage.used)} of {compact(usage.max)} tokens
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-soft">
                  <div
                    className={clsx("h-full rounded-full transition-[width] duration-500", tone.bar)}
                    style={{ width: `${Math.max(percent, 1)}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="mt-1.5 text-[12px] text-ink-muted">Shows up after the bot's first reply in this chat.</p>
            )}
          </div>

          <div className="border-t border-line-soft pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCompact();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink-soft hover:bg-surface-soft cursor-pointer"
            >
              <ArrowsInIcon size={15} className="text-ink-mid" />
              <span className="flex-1">Compact context</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onStartFresh();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink-soft hover:bg-surface-soft cursor-pointer"
            >
              <ArrowCounterClockwiseIcon size={15} className="text-ink-mid" />
              <span className="flex-1">Start fresh</span>
              <kbd className="rounded-md border border-line-mid bg-surface-subtle px-1.5 py-0.5 font-sans text-[10.5px] text-ink-muted">
                {IS_MAC ? "⌘ ⇧ K" : "Ctrl Shift K"}
              </kbd>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

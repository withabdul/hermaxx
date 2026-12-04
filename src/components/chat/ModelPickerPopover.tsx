import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { CaretUpDownIcon, CpuIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useModelOptions } from "@/hooks/useModelOptions";
import { useReasoningEffort } from "@/hooks/useReasoningEffort";
import { effortMeta } from "@/lib/reasoningEffort";
import { ModelPickerPanel } from "./ModelPickerPanel";

interface ModelPickerPopoverProps {
  profile?: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  disabled?: boolean;
  /** Switch the open chat only. `ok: false` = no live chat to switch. */
  onSwitchSession?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  /** True when a chat exists, so "This chat" can be picked. */
  hasSession?: boolean;
  /**
   * `composer`: pill in the chat input, panel opens above.
   * `chip`: tag in the inspector card, panel opens below with fixed position (escapes the scroll container).
   */
  variant?: "composer" | "chip";
}

const PANEL_W = 320;

export function ModelPickerPopover({
  profile,
  currentModel,
  currentProvider,
  disabled,
  onSwitchSession,
  hasSession = false,
  variant = "composer",
}: ModelPickerPopoverProps) {
  const isChip = variant === "chip";
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const [open, setOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const models = useModelOptions({
    profile,
    currentModel,
    currentProvider,
    open,
    hasSession,
    onSwitchSession,
    onPicked: () => setOpen(false),
  });
  const effortState = useReasoningEffort(profile, currentModel);
  const { effort } = effortState;

  useEffect(() => {
    if (!open || !profile) return;
    const t = setTimeout(() => searchRef.current?.focus(), 15);
    return () => clearTimeout(t);
  }, [open, profile]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // A fixed panel does not follow its scrolling parent, so close it on outside scroll.
    const onScroll = (e: Event) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    if (isChip) {
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll);
    }
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [isChip, open]);

  const toggleOpen = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (isChip && !open) {
      const r = e.currentTarget.getBoundingClientRect();
      setAnchor({
        top: r.bottom + 6,
        left: Math.max(12, Math.min(r.left, window.innerWidth - PANEL_W - 12)),
      });
    }
    setOpen((v) => !v);
  };

  const { active } = models;
  const label = active.model || "model";
  const effortTag = effortMeta(effort).short;

  return (
    <div ref={rootRef} className={clsx("relative", isChip ? "min-w-0 max-w-full" : "shrink-0")}>
      <button
        type="button"
        disabled={disabled || !profile}
        onClick={toggleOpen}
        title={`${active.provider ? `${active.provider}/` : ""}${label} · effort: ${effortMeta(effort).label}`}
        className={clsx(
          isChip
            ? "inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px] text-ink-body transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            : "inline-flex h-8 max-w-56 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
          isChip
            ? open ? "bg-line" : "bg-surface-subtle hover:bg-line"
            : open ? "bg-surface-soft text-ink" : "text-ink-muted hover:bg-surface-soft hover:text-ink",
        )}
      >
        {isChip && <CpuIcon size={12} className="shrink-0 text-ink-muted" />}
        <span className="truncate font-mono text-[11px]">{label}</span>
        <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
          · {effortTag}
        </span>
        <CaretUpDownIcon size={11} className="shrink-0 text-ink-faint" />
      </button>

      {open && (
        <div
          style={isChip && anchor ? { top: anchor.top, left: anchor.left } : undefined}
          className={clsx(
            "animate-modal z-30 flex w-80 flex-col overflow-hidden rounded-2xl border border-line-mid bg-white shadow-[0_18px_48px_-14px_rgba(0,0,0,0.2)]",
            isChip ? "fixed" : "absolute bottom-12 right-0",
          )}
        >
          <ModelPickerPanel
            models={models}
            effort={effortState}
            showScope={Boolean(onSwitchSession)}
            hasSession={hasSession}
            searchRef={searchRef}
            inputClassName="h-7.5 text-xs"
          />
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import { CaretUpDownIcon, XIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useModelOptions } from "@/hooks/useModelOptions";
import { useReasoningEffort } from "@/hooks/useReasoningEffort";
import { effortMeta } from "@/lib/reasoningEffort";
import { ModelPickerPanel } from "@/components/chat/ModelPickerPanel";
import { BottomSheet } from "./BottomSheet";

interface ModelPickerSheetProps {
  profile?: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  disabled?: boolean;
  onSwitchSession?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  hasSession?: boolean;
}

export function ModelPickerSheet({
  profile,
  currentModel,
  currentProvider,
  disabled,
  onSwitchSession,
  hasSession = false,
}: ModelPickerSheetProps) {
  const [open, setOpen] = useState(false);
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
  const label = models.active.model || "model";

  return (
    <>
      <button
        type="button"
        disabled={disabled || !profile}
        onClick={() => setOpen(true)}
        className={clsx(
          "inline-flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 transition-colors active:scale-98 disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
          open ? "bg-surface-soft text-ink" : "text-ink-muted",
        )}
      >
        <span className="truncate font-mono text-[11px]">{label}</span>
        <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
          · {effortMeta(effortState.effort).short}
        </span>
        <CaretUpDownIcon size={11} className="shrink-0 text-ink-faint" />
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Model"
        actions={
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="tactile flex size-8 items-center justify-center rounded-full text-ink-mid active:bg-line-soft cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        }
      >
        <div className="flex min-h-0 flex-1 flex-col bg-white pb-[env(safe-area-inset-bottom)]">
          <ModelPickerPanel
            models={models}
            effort={effortState}
            showScope={Boolean(onSwitchSession)}
            hasSession={hasSession}
            inputClassName="h-9 text-[13px]"
            listClassName="min-h-40 flex-1 overscroll-contain"
          />
        </div>
      </BottomSheet>
    </>
  );
}

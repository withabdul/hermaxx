import { useEffect, useRef, useState } from "react";
import { ArrowUpIcon, BroomIcon, PlusIcon, SmileyIcon, StopIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { useComposer } from "@/hooks/useComposer";
import type { ContextUsage } from "@/lib/chatPayloads";

export interface ComposerProps {
  profile?: string;
  botLabel: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  streaming: boolean;
  disabled?: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  onOpenBotSettings: () => void;
  onCompact: () => void;
  onSwitchModel?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  hasSession?: boolean;
  contextUsage?: ContextUsage | null;
  /** Open a new, empty chat with this bot. Also bound to Ctrl/⌘+Shift+K. */
  onStartFresh?: () => void;
}

export function QuickActions({
  onCompact,
  onOpenBotSettings,
}: Pick<ComposerProps, "onCompact" | "onOpenBotSettings">) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  return (
    <div className="relative shrink-0" ref={menuRef}>
      {menuOpen && (
        <div className="animate-modal absolute bottom-12 -left-2 z-20 w-52 overflow-hidden rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.16)]">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onCompact();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink-soft hover:bg-surface-soft cursor-pointer"
          >
            <BroomIcon size={15} className="text-ink-mid" />
            <span>Compact context</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenBotSettings();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink-soft hover:bg-surface-soft cursor-pointer"
          >
            <SmileyIcon size={15} className="text-ink-mid" />
            <span>Customize avatar</span>
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Quick actions"
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-mid transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
      >
        <PlusIcon size={18} weight="regular" />
      </button>
    </div>
  );
}

export function ComposerInput({
  composer,
  streaming,
  disabled,
  botLabel,
  className,
}: {
  composer: ReturnType<typeof useComposer>;
  streaming: boolean;
  disabled?: boolean;
  botLabel: string;
  className?: string;
}) {
  return (
    <textarea
      ref={composer.inputRef}
      rows={1}
      disabled={disabled}
      value={composer.text}
      onChange={(e) => composer.change(e.target.value, e.target.selectionStart)}
      onSelect={(e) => composer.mentions.sync(e.currentTarget.value, e.currentTarget.selectionStart)}
      onBlur={composer.mentions.close}
      onKeyDown={composer.onKeyDown}
      placeholder={streaming ? `Steer ${botLabel}...` : `Message ${botLabel}`}
      className={clsx(
        "max-h-35 min-h-8 resize-none bg-transparent py-1.5 leading-[1.4] text-ink placeholder:text-ink-subtle focus:outline-none",
        className,
      )}
    />
  );
}

export function SendButton({
  composer,
  streaming,
  disabled,
  onStop,
}: {
  composer: ReturnType<typeof useComposer>;
  streaming: boolean;
  disabled?: boolean;
  onStop: () => void;
}) {
  const { hasText } = composer;
  if (streaming && !hasText) {
    return (
      <button
        type="button"
        onClick={onStop}
        title="Stop generating"
        aria-label="Stop"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform active:scale-95 hover:bg-ink-soft cursor-pointer"
      >
        <StopIcon size={13} weight="fill" />
      </button>
    );
  }
  return (
    <button
      type="button"
      disabled={!hasText || disabled}
      onClick={composer.submit}
      title={streaming ? "Steer mid-run" : "Send message"}
      aria-label="Send"
      className={clsx(
        "flex size-8 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 cursor-pointer",
        hasText
          ? "bg-imsg-blue text-white hover:bg-imsg-blue-dark"
          : "bg-ink text-white/90 opacity-30 cursor-default",
      )}
    >
      <ArrowUpIcon size={16} weight="bold" />
    </button>
  );
}

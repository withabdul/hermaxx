import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowUpIcon,
  BroomIcon,
  PlusIcon,
  SmileyIcon,
  StopIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { ContextUsage } from "@/lib/chatPayloads";
import { ContextMeter } from "./ContextMeter";
import { ModelPickerPopover } from "./ModelPickerPopover";

interface ChatComposerProps {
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

export function ChatComposer({
  profile,
  botLabel,
  currentModel,
  currentProvider,
  streaming,
  disabled,
  onSend,
  onStop,
  onOpenBotSettings,
  onCompact,
  onSwitchModel,
  hasSession,
  contextUsage,
  onStartFresh,
}: ChatComposerProps) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Ctrl/⌘+Shift+K: start a fresh chat (shown in the context meter menu).
  useEffect(() => {
    if (!onStartFresh || disabled) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onStartFresh();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, onStartFresh]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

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

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText("");
    onSend(trimmed);
  };

  const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) {
      e.preventDefault();
      submit();
    }
  };

  const hasText = Boolean(text.trim());

  return (
    <div className="relative" ref={menuRef}>
      {menuOpen && (
        <div className="animate-modal absolute bottom-14 left-0 z-20 w-52 overflow-hidden rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.16)]">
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

      <div className="flex items-end gap-2 rounded-[26px] border border-line-mid bg-white px-2 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors focus-within:border-line-heavy">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Quick actions"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-mid transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
        >
          <PlusIcon size={18} weight="regular" />
        </button>

        <textarea
          ref={inputRef}
          rows={1}
          disabled={disabled}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            streaming ? `Steer ${botLabel}...` : `Message ${botLabel}`
          }
          className="max-h-35 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[13.75px] leading-[1.4] text-ink placeholder:text-ink-subtle focus:outline-none"
        />

        <ModelPickerPopover
          profile={profile}
          currentModel={currentModel}
          currentProvider={currentProvider}
          onSwitchSession={onSwitchModel}
          hasSession={hasSession}
          disabled={disabled}
        />

        <ContextMeter
          usage={contextUsage ?? null}
          disabled={disabled}
          onCompact={onCompact}
          onStartFresh={() => onStartFresh?.()}
        />

        {streaming && !hasText ? (
          <button
            type="button"
            onClick={onStop}
            title="Stop generating"
            aria-label="Stop"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-transform active:scale-95 hover:bg-ink-soft cursor-pointer"
          >
            <StopIcon size={13} weight="fill" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!hasText || disabled}
            onClick={submit}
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
        )}
      </div>
    </div>
  );
}

import { CaretLeftIcon } from "@phosphor-icons/react";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface ChatHeaderProps {
  bot: BotProfile | null;
  avatarState: BotLiveState;
  inspectorOpen: boolean;
  /** The bot notch opens and closes the right sidebar (BotInspector). */
  onToggleInspector: () => void;
  onBack?: () => void;
}

export function ChatHeader({
  bot,
  avatarState,
  inspectorOpen,
  onToggleInspector,
  onBack,
}: ChatHeaderProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center bg-linear-to-b from-white via-white/80 to-transparent px-4 pb-6 pt-3 max-lg:pt-[max(0.75rem,env(safe-area-inset-top))]">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to chats"
          className="pointer-events-auto absolute left-3 flex size-9.5 items-center justify-center rounded-full border border-line bg-white/88 text-ink shadow-[0_6px_24px_-10px_rgba(0,0,0,0.14)] backdrop-blur-md transition-transform duration-150 active:scale-92 cursor-pointer"
        >
          <CaretLeftIcon size={19} weight="bold" />
        </button>
      )}
      {bot && (
        <button
          type="button"
          onClick={onToggleInspector}
          aria-expanded={inspectorOpen}
          title={inspectorOpen ? "Hide panel" : "Show routines & info"}
          className="pointer-events-auto inline-flex max-w-xs items-center max-lg:max-w-[calc(100%-7rem)] gap-2 rounded-full border border-line bg-white/88 py-1 pl-1.5 pr-3.5 shadow-[0_6px_24px_-10px_rgba(0,0,0,0.14)] backdrop-blur-md transition-[background-color,box-shadow,transform] duration-150 hover:bg-white hover:shadow-[0_8px_28px_-10px_rgba(0,0,0,0.18)] active:scale-98 cursor-pointer"
        >
          <BotAvatar
            botName={bot.name}
            size={26}
            state={avatarState}
            still={false}
            followPointer
            depth={4}
          />
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-ink">
            {formatBotName(bot)}
          </span>
        </button>
      )}
    </div>
  );
}

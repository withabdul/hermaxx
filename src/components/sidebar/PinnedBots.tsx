import type { MouseEvent } from "react";
import { useAvatarTrick } from "@/hooks/useAvatarTrick";
import { useLongPress } from "@/gestures/useLongPress";
import clsx from "clsx";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface PinnedBotsProps {
  bots: BotProfile[];
  activeBotName: string | null;
  activeAvatarState: BotLiveState;
  unreadBots: Set<string>;
  /** Bot whose context menu is open; its tile stays highlighted. */
  menuBot: string | null;
  onSelect: (bot: BotProfile) => void;
  onContextMenu: (bot: BotProfile, point: { x: number; y: number }) => void;
}

/**
 * iMessage-style pinned grid: big avatars, three per row, above the bot list.
 * A row that is not full is centered (1 pin sits in the middle, like iMessage).
 */
export function PinnedBots({
  bots,
  activeBotName,
  activeAvatarState,
  unreadBots,
  menuBot,
  onSelect,
  onContextMenu,
}: PinnedBotsProps) {
  return (
    <div className="flex flex-wrap justify-center gap-x-1 gap-y-1.5 px-1 pb-2 pt-1">
      {bots.map((bot) => {
        const selected = bot.name === activeBotName;
        return (
          <PinnedTile
            key={bot.name}
            bot={bot}
            selected={selected}
            highlighted={menuBot === bot.name}
            unread={unreadBots.has(bot.name)}
            liveState={selected ? activeAvatarState : "idle"}
            onSelect={() => onSelect(bot)}
            onContextMenu={(point) => onContextMenu(bot, point)}
          />
        );
      })}
    </div>
  );
}

interface PinnedTileProps {
  bot: BotProfile;
  selected: boolean;
  highlighted: boolean;
  unread: boolean;
  liveState: BotLiveState;
  onSelect: () => void;
  onContextMenu: (point: { x: number; y: number }) => void;
}

function PinnedTile({
  bot,
  selected,
  highlighted,
  unread,
  liveState,
  onSelect,
  onContextMenu,
}: PinnedTileProps) {
  const trick = useAvatarTrick(liveState);
  const longPress = useLongPress(onContextMenu, (e) => onContextMenu(menuPoint(e)));
  const busy = liveState === "thinking" || liveState === "working";
  const waiting = liveState === "waiting";
  const label = formatBotName(bot);

  return (
    <button
      type="button"
      onClick={onSelect}
      {...trick.handlers}
      {...longPress}
      title={label}
      aria-pressed={selected}
      className={clsx(
        // Width = one third of the row minus its two 0.25rem gaps, same size as the old 3-col grid.
        "animate-modal group relative flex [-webkit-touch-callout:none] w-[calc((100%-0.5rem)/3)] min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 pb-2 pt-3 transition-colors duration-150 cursor-pointer",
        selected ? "bg-line-mid" : highlighted ? "bg-line-soft" : "hover:bg-line-soft",
      )}
    >
      <span className="relative">
        <span className="block transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-active:scale-95">
          {/* key restarts the random CSS trick on every new hover (same as BotRow) */}
          <span key={trick.wrapperKey} className={clsx("block", trick.wrapperClass)}>
            <BotAvatar botName={bot.name} size={52} state={liveState} {...trick.avatarProps} depth={4} />
          </span>
        </span>

        {/* Status bubble, like iMessage shows typing above a pinned chat */}
        {busy && (
          <span className="animate-msg absolute -right-3 -top-2 flex h-4.5 items-center gap-0.5 rounded-full border border-white bg-imsg-gray px-1.5 shadow-xs">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="typing-dot size-1 rounded-full bg-ink-muted"
                style={{ animationDelay: `${i * 0.16}s` }}
              />
            ))}
          </span>
        )}
        {waiting && (
          <span className="animate-msg absolute -right-2.5 -top-2 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-rail bg-amber-500 px-1 text-[10px] font-bold leading-none text-white">
            !
          </span>
        )}
        {unread && !busy && !waiting && (
          <span className="absolute -left-0.5 top-0.5 size-3 rounded-full border-2 border-rail bg-imsg-blue" />
        )}
      </span>

      <span
        className={clsx(
          "w-full truncate text-center text-[11.5px] leading-tight tracking-[-0.01em]",
          selected || unread ? "font-semibold text-ink" : "font-medium text-ink-dim",
        )}
      >
        {label}
      </span>
    </button>
  );
}

/** Cursor point, or the element corner for a keyboard-opened menu (no cursor). */
export function menuPoint(e: MouseEvent<HTMLElement>): { x: number; y: number } {
  if (e.clientX === 0 && e.clientY === 0) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: r.left + 12, y: r.bottom - 4 };
  }
  return { x: e.clientX, y: e.clientY };
}

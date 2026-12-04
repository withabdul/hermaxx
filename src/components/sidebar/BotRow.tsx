import { CaretRightIcon, PushPinIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName, formatRosterTime, getLatestBotSession, sanitizePreview } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { useAvatarTrick } from "@/hooks/useAvatarTrick";
import { useLongPress } from "@/gestures/useLongPress";
import { menuPoint } from "./PinnedBots";

interface BotRowProps {
  bot: BotProfile;
  selected: boolean;
  expanded: boolean;
  unread: boolean;
  liveState: BotLiveState;
  onSelect: () => void;
  onToggleExpand: () => void;
  onContextMenu: (point: { x: number; y: number }) => void;
  /** Its context menu is open: keep the row highlighted. */
  highlighted?: boolean;
  /** Shown only in search results, where pinned bots appear as rows. */
  pinned?: boolean;
}

export function BotRow({
  bot,
  selected,
  expanded,
  unread,
  liveState,
  onSelect,
  onToggleExpand,
  onContextMenu,
  highlighted,
  pinned,
}: BotRowProps) {
  const session = getLatestBotSession(bot);
  const preview =
    liveState === "thinking"
      ? "Thinking..."
      : liveState === "working"
        ? "Working..."
        : liveState === "waiting"
          ? "Waiting for approval"
          : sanitizePreview(session?.preview) || bot.description || "No messages yet";
  const timeLabel = formatRosterTime(session?.last_active);

  const trick = useAvatarTrick(liveState);
  const longPress = useLongPress(onContextMenu, (e) => onContextMenu(menuPoint(e)));

  return (
    <button
      type="button"
      onClick={onSelect}
      {...trick.handlers}
      {...longPress}
      className={clsx(
        "group flex w-full items-center gap-3 rounded-xl [-webkit-touch-callout:none] px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer",
        selected ? "bg-line-mid" : highlighted ? "bg-line-soft" : "hover:bg-line-soft",
      )}
    >
      {/* key restarts the CSS trick on every new hover */}
      <span key={trick.wrapperKey} className={clsx("shrink-0", trick.wrapperClass)}>
        <BotAvatar botName={bot.name} size={38} state={liveState} {...trick.avatarProps} depth={4} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
              {formatBotName(bot)}
            </span>
            {pinned && (
              <PushPinIcon size={11} weight="fill" className="shrink-0 text-ink-faint" aria-label="Pinned" />
            )}
          </span>
          {timeLabel && (
            <span
              className={clsx(
                "shrink-0 text-[11px] tabular",
                selected ? "text-ink-mid" : "text-ink-faint",
              )}
            >
              {timeLabel}
            </span>
          )}
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p
            className={clsx(
              "truncate text-xs leading-[1.35]",
              liveState !== "idle" && liveState !== "done"
                ? "font-medium text-imsg-blue"
                : selected
                  ? "text-ink-dim"
                  : "text-ink-muted",
            )}
          >
            {preview}
          </p>
          {unread ? (
            <span className="size-2 shrink-0 rounded-full bg-imsg-blue" />
          ) : selected ? (
            <span
              role="button"
              tabIndex={-1}
              title={expanded ? "Hide sessions" : "Show sessions"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              className="flex size-4 max-lg:size-8 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-black/6 hover:text-ink max-lg:-my-2 max-lg:-mr-1.5 max-lg:rounded-full"
            >
              <CaretRightIcon
                size={11}
                weight="bold"
                className={clsx(
                  "transition-[rotate] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                  expanded && "rotate-90",
                )}
              />
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
}

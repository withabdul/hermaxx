import { useState } from "react";
import { CaretDownIcon, CaretRightIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName, formatRosterTime, getLatestBotSession, sanitizePreview } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";

type Trick = "look" | "smile" | "hop" | "wiggle" | "tilt";

const TRICKS: Trick[] = ["look", "smile", "hop", "wiggle", "tilt"];

/** CSS tricks; "look" and "smile" are driven through the avatar's own props instead. */
const CSS_TRICKS: Partial<Record<Trick, string>> = {
  hop: "avatar-hop",
  wiggle: "avatar-wiggle",
  tilt: "avatar-tilt",
};

/** A random trick, never the same one twice in a row. */
function pickTrick(last: Trick | null): Trick {
  const pool = TRICKS.filter((t) => t !== last);
  return pool[Math.floor(Math.random() * pool.length)];
}

interface BotRowProps {
  bot: BotProfile;
  selected: boolean;
  expanded: boolean;
  unread: boolean;
  liveState: BotLiveState;
  onSelect: () => void;
  onToggleExpand: () => void;
  onContextSettings: () => void;
}

export function BotRow({
  bot,
  selected,
  expanded,
  unread,
  liveState,
  onSelect,
  onToggleExpand,
  onContextSettings,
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

  // Hover play: only while idle, so real status (thinking, waiting, …) is never masked.
  const [hovered, setHovered] = useState(false);
  const [trick, setTrick] = useState<{ kind: Trick | null; n: number }>({ kind: null, n: 0 });
  const playful = hovered && liveState === "idle";

  const onEnter = () => {
    setHovered(true);
    setTrick((t) => ({ kind: pickTrick(t.kind), n: t.n + 1 }));
  };

  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={onEnter}
      onMouseLeave={() => setHovered(false)}
      onFocus={onEnter}
      onBlur={() => setHovered(false)}
      onContextMenu={(e) => {
        e.preventDefault();
        onSelect();
        onContextSettings();
      }}
      className={clsx(
        "group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer",
        selected ? "bg-[#e5e5ea]" : "hover:bg-line-soft",
      )}
    >
      {/* key restarts the CSS trick on every new hover */}
      <span key={trick.n} className={clsx("shrink-0", trick.kind && CSS_TRICKS[trick.kind])}>
        <BotAvatar
          botName={bot.name}
          size={38}
          state={liveState}
          // Live renderer on hover: the library's own blink, sway and glance run.
          still={liveState === "idle" && !playful}
          followPointer={playful && trick.kind === "look"}
          mood={playful && trick.kind === "smile" ? "happy" : "neutral"}
          depth={4}
        />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
            {formatBotName(bot)}
          </span>
          {timeLabel && (
            <span
              className={clsx(
                "shrink-0 text-[11px] tabular",
                selected ? "text-[#63636d]" : "text-[#92929c]",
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
                  ? "text-[#54545e]"
                  : "text-ink-muted",
            )}
          >
            {preview}
          </p>
          {unread ? (
            <span className="h-2 w-2 shrink-0 rounded-full bg-imsg-blue" />
          ) : selected ? (
            <span
              role="button"
              tabIndex={-1}
              title={expanded ? "Hide sessions" : "Show sessions"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleExpand();
              }}
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-ink-muted hover:bg-black/6 hover:text-ink"
            >
              {expanded ? <CaretDownIcon size={11} weight="bold" /> : <CaretRightIcon size={11} weight="bold" />}
            </span>
          ) : null}
        </div>
      </div>
    </button>
  );
}

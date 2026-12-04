import { CpuIcon, SparkleIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface BotInfoCardProps {
  bot: BotProfile;
  avatarState: BotLiveState;
  onEditBot: () => void;
  onOpenSkills: () => void;
}

const STATE_BADGE: Record<BotLiveState, { label: string; dot: string }> = {
  idle: { label: "Ready", dot: "bg-ok" },
  thinking: { label: "Thinking", dot: "bg-imsg-blue" },
  working: { label: "Working", dot: "bg-imsg-blue" },
  waiting: { label: "Waiting", dot: "bg-amber-600" },
  blocked: { label: "Blocked", dot: "bg-red-600" },
  done: { label: "Done", dot: "bg-ok" },
};

export function BotInfoCard({ bot, avatarState, onEditBot, onOpenSkills }: BotInfoCardProps) {
  const badge = STATE_BADGE[avatarState];

  return (
    <div className="rounded-2xl border border-[#ececf0] bg-white p-4">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={onEditBot}
          title="Customize avatar"
          className="rounded-2xl p-1 transition-colors hover:bg-surface-subtle cursor-pointer"
        >
          <BotAvatar
            botName={bot.name}
            size={54}
            state={avatarState}
            still={false}
            followPointer
            depth={6}
          />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold tracking-[-0.015em] text-ink">
              {formatBotName(bot)}
            </h3>
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-[#6d6d78]">
            <span className={clsx("h-1.5 w-1.5 rounded-full", badge.dot)} />
            <span>{badge.label}</span>
            <span className="text-[#c8c8d0]">·</span>
            <span className="font-mono text-[11px] text-ink-faint">{bot.name}</span>
          </div>
        </div>
      </div>

      {bot.description && (
        <p className="mt-3 line-clamp-3 text-xs leading-[1.48] text-[#686873]">
          {bot.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#f0f0f3] pt-3">
        <button
          type="button"
          onClick={onEditBot}
          className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-surface-subtle px-2 py-1 font-mono text-[11px] text-[#3a3a44] transition-colors hover:bg-line cursor-pointer"
        >
          <CpuIcon size={12} className="shrink-0 text-ink-muted" />
          <span className="truncate">
            {bot.model || "default model"}
          </span>
        </button>
        {typeof bot.skill_count === "number" && (
          <button
            type="button"
            onClick={onOpenSkills}
            title="Open Plugins & Skills"
            className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-2 py-1 text-[11px] text-[#64646f] tabular transition-colors hover:bg-line cursor-pointer"
          >
            <SparkleIcon size={11} className="text-ink-muted" />
            {bot.skill_count} skills
          </button>
        )}
      </div>
    </div>
  );
}

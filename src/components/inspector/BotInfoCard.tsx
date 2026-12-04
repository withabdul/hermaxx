import type { ComponentType } from "react";
import { SparkleIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { ModelPickerProps } from "@/components/chat/ModelPickerPanel";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface BotInfoCardProps {
  bot: BotProfile;
  avatarState: BotLiveState;
  onEditBot: () => void;
  onOpenSkills: () => void;
  /**
   * Live numbers from `/api/skills`. Preferred over `bot.skill_count`, which counts every
   * SKILL.md on disk and is cached up to 10 min (hermes_cli/profiles.py `_count_skills`).
   */
  skillStats?: { enabled: number; total: number } | null;
  /** Chat-only model override, same props as the composer's model picker. */
  sessionModel?: { provider: string; model: string } | null;
  onSwitchModel?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  hasSession?: boolean;
  ModelPicker: ComponentType<ModelPickerProps>;
}

const STATE_BADGE: Record<BotLiveState, { label: string; dot: string }> = {
  idle: { label: "Ready", dot: "bg-ok" },
  thinking: { label: "Thinking", dot: "bg-imsg-blue" },
  working: { label: "Working", dot: "bg-imsg-blue" },
  waiting: { label: "Waiting", dot: "bg-amber-600" },
  blocked: { label: "Blocked", dot: "bg-red-600" },
  done: { label: "Done", dot: "bg-ok" },
};

export function BotInfoCard({
  bot,
  avatarState,
  onEditBot,
  onOpenSkills,
  skillStats,
  sessionModel,
  onSwitchModel,
  hasSession,
  ModelPicker,
}: BotInfoCardProps) {
  const badge = STATE_BADGE[avatarState];

  return (
    <div className="rounded-2xl border border-line-soft bg-white p-4">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={onEditBot}
          title="Customize avatar"
          className="tactile rounded-2xl p-1 hover:bg-surface-subtle cursor-pointer"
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
          <div className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-ink-mid">
            <span className={clsx("size-1.5 rounded-full", badge.dot)} />
            <span>{badge.label}</span>
            <span className="text-line-heavy">·</span>
            <span className="font-mono text-[11px] text-ink-faint">{bot.name}</span>
          </div>
        </div>
      </div>

      {bot.description && (
        <p className="mt-3 line-clamp-3 text-xs leading-[1.48] text-ink-mid">
          {bot.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-surface-soft pt-3">
        {/* Same picker as the chat composer, so both places switch models the same way. */}
        <ModelPicker
          variant="chip"
          profile={bot.name}
          currentModel={sessionModel?.model ?? bot.model}
          currentProvider={sessionModel?.provider ?? bot.provider}
          onSwitchSession={onSwitchModel}
          hasSession={hasSession}
        />
        {(skillStats || typeof bot.skill_count === "number") && (
          <button
            type="button"
            onClick={onOpenSkills}
            title={skillStats
              ? `${skillStats.enabled} enabled of ${skillStats.total} skills · open Plugins & Skills`
              : "Open Plugins & Skills"}
            className="inline-flex items-center gap-1 rounded-lg bg-surface-subtle px-2 py-1 text-[11px] text-ink-mid tabular tactile hover:bg-line cursor-pointer"
          >
            <SparkleIcon size={11} className="text-ink-muted" />
            {skillStats ? `${skillStats.enabled}/${skillStats.total}` : bot.skill_count} skills
          </button>
        )}
      </div>
    </div>
  );
}

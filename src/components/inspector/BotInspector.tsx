import clsx from "clsx";
import { CaretRightIcon, GearSixIcon, PlusIcon, SpinnerGapIcon, XIcon } from "@phosphor-icons/react";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile, CronJob } from "@/hermes/types";
import { BotInfoCard } from "./BotInfoCard";
import { MemorySection } from "./MemorySection";
import { PersonaSection } from "./PersonaSection";
import { RoutineRow } from "./RoutineRow";
import { SkillsSection } from "./SkillsSection";
import { useBotSkills } from "@/hooks/useBotSkills";

interface BotInspectorProps {
  open: boolean;
  bot: BotProfile | null;
  avatarState: BotLiveState;
  jobs: CronJob[];
  loadingJobs: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  onAddRoutine: () => void;
  onEditRoutine: (job: CronJob) => void;
  onToggleRoutine: (job: CronJob) => Promise<void>;
  onTriggerRoutine: (job: CronJob) => Promise<void>;
  onDeleteRoutine: (job: CronJob) => Promise<void>;
  onOpenSkills: () => void;
  onOpenRoutines: () => void;
  /** Bumped after SOUL.md is saved so the preview reloads. */
  soulVersion: number;
  onEditPersona: () => void;
  sessionModel?: { provider: string; model: string } | null;
  onSwitchModel?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  hasSession?: boolean;
}

export function BotInspector({
  open,
  bot,
  avatarState,
  jobs,
  loadingJobs,
  onClose,
  onOpenSettings,
  onAddRoutine,
  onEditRoutine,
  onToggleRoutine,
  onTriggerRoutine,
  onDeleteRoutine,
  onOpenSkills,
  onOpenRoutines,
  soulVersion,
  onEditPersona,
  sessionModel,
  onSwitchModel,
  hasSession,
}: BotInspectorProps) {
  // One list for the info card and the Skills section, so both show the same numbers.
  const skillsState = useBotSkills(bot?.name ?? null, open);
  const skillStats = skillsState.loaded
    ? { enabled: skillsState.skills.filter((s) => s.enabled).length, total: skillsState.skills.length }
    : null;

  return (
    // Outer shell animates width (same feel as NavRail); inner aside keeps a fixed width so content does not reflow.
    <div
      inert={!open}
      aria-hidden={!open}
      className={clsx(
        "h-full shrink-0 overflow-hidden transition-[width] duration-200",
        open ? "w-76" : "w-0",
      )}
    >
    <aside className="flex h-full w-76 flex-col border-l border-line bg-inspector">
      {/* Minimal header matching screenshot: < on left, gear + × on right */}
      <div className="flex h-13 shrink-0 items-center justify-between px-3.5">
        <button
          type="button"
          onClick={onClose}
          title="Collapse panel"
          aria-label="Collapse panel"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6e6e7a] transition-colors hover:bg-line-soft hover:text-ink cursor-pointer"
        >
          <CaretRightIcon size={16} />
        </button>

        <div className="flex items-center gap-1">
          {bot && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Bot settings"
              aria-label="Bot settings"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6e6e7a] transition-colors hover:bg-line-soft hover:text-ink cursor-pointer"
            >
              <GearSixIcon size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close panel"
            aria-label="Close panel"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6e6e7a] transition-colors hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-6 pt-1">
        {bot && (
          <BotInfoCard
            bot={bot}
            avatarState={avatarState}
            onEditBot={onOpenSettings}
            onOpenSkills={onOpenSkills}
            skillStats={skillStats}
            sessionModel={sessionModel}
            onSwitchModel={onSwitchModel}
            hasSession={hasSession}
          />
        )}

        {bot && <PersonaSection botName={bot.name} version={soulVersion} onEdit={onEditPersona} />}

        {bot && <SkillsSection state={skillsState} onManage={onOpenSkills} />}

        {bot && <MemorySection botName={bot.name} profilePath={bot.path} />}

        {/* Routines section */}
        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <button
              type="button"
              onClick={onOpenRoutines}
              title="Open all routines"
              className="group inline-flex items-center gap-1 text-[12.5px] font-medium text-[#64646f] transition-colors hover:text-ink cursor-pointer"
            >
              Routines
              <CaretRightIcon size={11} className="opacity-0 transition-opacity group-hover:opacity-100" />
            </button>
            {bot && (
              <button
                type="button"
                onClick={onAddRoutine}
                title="Add routine"
                aria-label="Add routine"
                className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-line-soft hover:text-ink cursor-pointer"
              >
                <PlusIcon size={14} />
              </button>
            )}
          </div>

          {loadingJobs ? (
            <div className="flex items-center gap-2 px-2.5 py-4 text-xs text-ink-faint">
              <SpinnerGapIcon size={13} className="animate-spin" />
              Loading…
            </div>
          ) : jobs.length === 0 ? (
            <button
              type="button"
              onClick={onAddRoutine}
              disabled={!bot}
              className="w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-[#84848f] transition-colors hover:border-[#bdbdc7] hover:bg-white hover:text-[#33333a] cursor-pointer disabled:pointer-events-none"
            >
              No routines yet — click to schedule
            </button>
          ) : (
            <div className="space-y-0.5">
              {jobs.map((job) => (
                <RoutineRow
                  key={job.id}
                  job={job}
                  onEdit={() => onEditRoutine(job)}
                  onToggle={() => onToggleRoutine(job)}
                  onTrigger={() => onTriggerRoutine(job)}
                  onDelete={() => onDeleteRoutine(job)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
    </div>
  );
}

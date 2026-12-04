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
  variant?: "panel" | "sheet";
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
  variant = "panel",
}: BotInspectorProps) {
  // One list for the info card and the Skills section, so both show the same numbers.
  const skillsState = useBotSkills(bot?.name ?? null, open);
  const skillStats = skillsState.loaded
    ? { enabled: skillsState.skills.filter((s) => s.enabled).length, total: skillsState.skills.length }
    : null;

  const sheet = variant === "sheet";

  return (
    // Outer shell animates width (same feel as NavRail); inner aside keeps a fixed width so content does not reflow.
    <div
      inert={!open}
      aria-hidden={!open}
      className={clsx(
        sheet
          ? clsx("fixed inset-0 z-40 flex items-end", !open && "pointer-events-none")
          : clsx("h-full shrink-0 overflow-hidden transition-[width] duration-200", open ? "w-76" : "w-0"),
      )}
    >
    {sheet && (
      <div
        onClick={onClose}
        className={clsx(
          "absolute inset-0 bg-black/25 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0",
        )}
      />
    )}
    <aside
      className={clsx(
        "flex flex-col bg-inspector",
        sheet
          ? clsx(
              "relative max-h-[88dvh] w-full rounded-t-[28px] shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.25)] transition-transform duration-350 ease-[cubic-bezier(0.32,0.72,0,1)]",
              open ? "translate-y-0" : "translate-y-full",
            )
          : "h-full w-76 border-l border-line",
      )}
    >
      {sheet && <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-black/15" />}
      {/* Minimal header matching screenshot: < on left, gear + × on right */}
      <div className={clsx("flex shrink-0 items-center justify-between px-3.5", sheet ? "h-11" : "h-13")}>
        {sheet ? (
          <span className="px-1 text-[15px] font-semibold tracking-[-0.015em] text-ink">Info</span>
        ) : (
        <button
          type="button"
          onClick={onClose}
          title="Collapse panel"
          aria-label="Collapse panel"
          className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
        >
          <CaretRightIcon size={16} />
        </button>
        )}

        <div className="flex items-center gap-1">
          {bot && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Bot settings"
              aria-label="Bot settings"
              className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
            >
              <GearSixIcon size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close panel"
            aria-label="Close panel"
            className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div
        className={clsx(
          "min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-1",
          sheet ? "overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]" : "pb-6",
        )}
      >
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
              className="tactile group inline-flex origin-left items-center gap-1 text-[12.5px] font-medium text-ink-mid hover:text-ink cursor-pointer"
            >
              Routines
              <CaretRightIcon size={11} className="opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
            </button>
            {bot && (
              <button
                type="button"
                onClick={onAddRoutine}
                title="Add routine"
                aria-label="Add routine"
                className="tactile flex size-6 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink cursor-pointer"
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
              className="tactile w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-ink-faint hover:border-line-heavy hover:bg-white hover:text-ink-body cursor-pointer disabled:pointer-events-none"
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

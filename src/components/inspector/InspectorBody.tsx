import type { ComponentType } from "react";
import { CaretRightIcon, GearSixIcon, PlusIcon, SpinnerGapIcon, XIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { Workspace } from "@/hooks/useWorkspace";
import { useBotSkills } from "@/hooks/useBotSkills";
import type { ModelPickerProps } from "@/components/chat/ModelPickerPanel";
import { BotInfoCard } from "./BotInfoCard";
import { MemorySection } from "./MemorySection";
import { PersonaSection } from "./PersonaSection";
import { RoutineRow } from "./RoutineRow";
import { SkillsSection } from "./SkillsSection";

export function InspectorActions({ ws, onClose }: { ws: Workspace; onClose: () => void }) {
  return (
    <div className="flex items-center gap-1">
      {ws.activeBot && (
        <button
          type="button"
          onClick={() => ws.openBotSettings()}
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
  );
}

interface InspectorBodyProps {
  ws: Workspace;
  open: boolean;
  ModelPicker: ComponentType<ModelPickerProps>;
  className?: string;
}

export function InspectorBody({ ws, open, ModelPicker, className }: InspectorBodyProps) {
  const bot = ws.activeBot;
  const { chat, routines } = ws;
  // One list for the info card and the Skills section, so both show the same numbers.
  const skillsState = useBotSkills(bot?.name ?? null, open);
  const skillStats = skillsState.loaded
    ? { enabled: skillsState.skills.filter((s) => s.enabled).length, total: skillsState.skills.length }
    : null;
  const openSkills = () => ws.openView("plugins", bot?.name);
  const addRoutine = () => ws.openRoutine(null);

  return (
    <div className={clsx("min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pt-1", className)}>
      {bot && (
        <BotInfoCard
          bot={bot}
          avatarState={chat.avatarState}
          onEditBot={() => ws.openBotSettings()}
          onOpenSkills={openSkills}
          skillStats={skillStats}
          sessionModel={chat.sessionModel}
          onSwitchModel={chat.switchModel}
          hasSession={ws.hasSession}
          ModelPicker={ModelPicker}
        />
      )}

      {bot && (
        <PersonaSection
          botName={bot.name}
          version={ws.soulVersion}
          onEdit={() => ws.openBotSettings("persona")}
        />
      )}

      {bot && <SkillsSection state={skillsState} onManage={openSkills} />}

      {bot && <MemorySection botName={bot.name} profilePath={bot.path} />}

      {/* Routines section */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => ws.openView("routines", bot?.name)}
            title="Open all routines"
            className="tactile group inline-flex origin-left items-center gap-1 text-[12.5px] font-medium text-ink-mid hover:text-ink cursor-pointer"
          >
            Routines
            <CaretRightIcon size={11} className="opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100" />
          </button>
          {bot && (
            <button
              type="button"
              onClick={addRoutine}
              title="Add routine"
              aria-label="Add routine"
              className="tactile flex size-6 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink cursor-pointer"
            >
              <PlusIcon size={14} />
            </button>
          )}
        </div>

        {routines.loading ? (
          <div className="flex items-center gap-2 px-2.5 py-4 text-xs text-ink-faint">
            <SpinnerGapIcon size={13} className="animate-spin" />
            Loading…
          </div>
        ) : routines.jobs.length === 0 ? (
          <button
            type="button"
            onClick={addRoutine}
            disabled={!bot}
            className="tactile w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-ink-faint hover:border-line-heavy hover:bg-white hover:text-ink-body cursor-pointer disabled:pointer-events-none"
          >
            No routines yet — click to schedule
          </button>
        ) : (
          <div className="space-y-0.5">
            {routines.jobs.map((job) => (
              <RoutineRow
                key={job.id}
                job={job}
                onEdit={() => ws.openRoutine(job)}
                onToggle={() => routines.toggle(job)}
                onTrigger={() => routines.trigger(job)}
                onDelete={() => routines.remove(job)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

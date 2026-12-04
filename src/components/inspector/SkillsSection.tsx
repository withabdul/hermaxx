import { useState } from "react";
import { ArrowClockwiseIcon, ArrowSquareOutIcon, CaretDownIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { Collapse } from "@/components/ui/Collapse";
import type { useBotSkills } from "@/hooks/useBotSkills";
import { Switch } from "@/components/ui/Ui";
import { LockedMark, ProvenanceBadge } from "@/components/modals/SkillBadges";

const OPEN_KEY = "hermaxx.inspector.skillsOpen";

/**
 * The bot's own skills, with quick on/off switches. Collapsed by default. The list is
 * owned by BotInspector, so the info card shows the same numbers.
 * Full editing and the hub live on the Plugins page.
 */
export function SkillsSection({ state, onManage }: { state: ReturnType<typeof useBotSkills>; onManage: () => void }) {
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === "1");
  const { skills, loading, loaded, error, reload, toggle } = state;

  const toggleOpen = () => {
    setOpen((v) => {
      localStorage.setItem(OPEN_KEY, v ? "0" : "1");
      return !v;
    });
  };

  const enabledCount = skills.filter((s) => s.enabled).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={open}
          className="tactile inline-flex origin-left items-center gap-1 text-[12.5px] font-medium text-ink-mid hover:text-ink cursor-pointer"
        >
          Skills
          {loaded && (
            <span className="text-[11px] font-normal text-ink-faint tabular">
              {enabledCount}/{skills.length}
            </span>
          )}
          <CaretDownIcon size={11} className={clsx("transition-[rotate] duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)]", !open && "-rotate-90")} />
        </button>
        <div className="flex items-center gap-0.5">
          {open && (
            <button
              type="button"
              onClick={() => void reload(false)}
              disabled={loading}
              title="Reload skills"
              aria-label="Reload skills"
              className="tactile flex size-6 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink disabled:pointer-events-none cursor-pointer"
            >
              <ArrowClockwiseIcon size={13} className={loading ? "animate-spin" : undefined} />
            </button>
          )}
          <button
            type="button"
            onClick={onManage}
            title="Manage skills and browse the Skills Hub"
            aria-label="Manage skills"
            className="tactile flex size-6 items-center justify-center rounded-md text-ink-muted hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <ArrowSquareOutIcon size={13} />
          </button>
        </div>
      </div>

      <Collapse open={open}>
        <div className="rounded-2xl border border-line-soft bg-white">
          <div className="max-h-72 overflow-y-auto p-1.5">
            {!loaded && !error ? (
              <div className="flex items-center gap-2 px-1.5 py-3 text-xs text-ink-faint">
                <SpinnerGapIcon size={13} className="animate-spin" /> Loading…
              </div>
            ) : error && !loaded ? (
              <p className="px-1.5 py-3 text-xs text-red-600">{error}</p>
            ) : skills.length === 0 ? (
              <button
                type="button"
                onClick={onManage}
                className="w-full px-1.5 py-3 text-center text-xs text-ink-faint transition-colors hover:text-ink cursor-pointer"
              >
                No skills yet — browse the Skills Hub
              </button>
            ) : (
              <ul className="space-y-0.5">
                {skills.map((s) => (
                  <li
                    key={s.name}
                    title={s.description}
                    className="flex items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-surface-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span
                        className={clsx(
                          "truncate font-mono text-[11.5px]",
                          s.enabled ? "text-ink-soft" : "text-ink-faint line-through",
                        )}
                      >
                        {s.name}
                      </span>
                      <LockedMark locked={s.locked} />
                      <ProvenanceBadge provenance={s.provenance} />
                    </div>
                    <Switch checked={s.enabled} onChange={(v) => void toggle(s.name, v)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className="border-t border-surface-soft px-3 py-1.5 text-[10.5px] text-ink-faint">
            This bot's skills · updates when skills change
          </p>
        </div>
      </Collapse>
    </div>
  );
}

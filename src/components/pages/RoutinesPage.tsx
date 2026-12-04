import { useMemo, useState } from "react";
import { ArrowClockwiseIcon, PlusIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { CronDeliveryTarget, CronJob } from "@/hermes/types";
import { useAllRoutines } from "@/hooks/useAllRoutines";
import { formatBotName } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { RoutineRow } from "@/components/inspector/RoutineRow";
import { RoutineModal } from "@/components/modals/RoutineModal";
import { ALL_BOTS, BotFilter, PageShell } from "./PageShell";

interface ModalState {
  open: boolean;
  bot: string;
  job: CronJob | null;
  targets: CronDeliveryTarget[];
}

export function RoutinesPage({
  filter,
  onChangeFilter,
}: {
  filter: string;
  onChangeFilter: (bot: string) => void;
}) {
  const { bots, activeBotName } = useHermes();
  const routines = useAllRoutines();
  const [modal, setModal] = useState<ModalState>({ open: false, bot: "", job: null, targets: [] });

  const groups = useMemo(() => {
    const visible = bots.filter((b) => filter === ALL_BOTS || b.name === filter);
    return visible
      .map((bot) => ({ bot, items: routines.items.filter((r) => r.bot === bot.name) }))
      .filter((g) => filter !== ALL_BOTS || g.items.length > 0);
  }, [bots, filter, routines.items]);

  const openModal = async (bot: string, job: CronJob | null) => {
    setModal({ open: true, bot, job, targets: [] });
    const targets = await routines.getTargets(bot).catch(() => []);
    setModal((m) => (m.bot === bot ? { ...m, targets } : m));
  };

  const newRoutineBot = filter === ALL_BOTS ? activeBotName || bots[0]?.name : filter;
  const total = routines.items.length;

  return (
    <PageShell
      title="Routines"
      subtitle={`${total} scheduled routine${total === 1 ? "" : "s"} across ${bots.length} bots`}
      actions={
        <>
          <BotFilter value={filter} onChange={onChangeFilter} allowAll />
          <button
            type="button"
            onClick={() => void routines.reload()}
            title="Refresh"
            aria-label="Refresh"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer"
          >
            <ArrowClockwiseIcon size={15} className={routines.loading ? "animate-spin" : undefined} />
          </button>
          <button
            type="button"
            disabled={!newRoutineBot}
            onClick={() => newRoutineBot && void openModal(newRoutineBot, null)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ink px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2a2a30] cursor-pointer disabled:opacity-50"
          >
            <PlusIcon size={13} />
            New routine
          </button>
        </>
      }
    >
      <div className="h-full overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-6 px-6 py-6">
          {routines.loading && total === 0 ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-faint">
              <SpinnerGapIcon size={14} className="animate-spin" />
              Loading routines…
            </div>
          ) : groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong px-6 py-14 text-center text-[13px] text-ink-muted">
              No routines yet. Click <span className="font-medium text-ink">New routine</span> to schedule one.
            </div>
          ) : (
            groups.map(({ bot, items }) => (
              <section key={bot.name}>
                <div className="mb-2 flex items-center gap-2.5 px-1">
                  <BotAvatar botName={bot.name} size={22} />
                  <h2 className="text-[13px] font-semibold text-ink">{formatBotName(bot)}</h2>
                  <span className="text-xs text-ink-faint tabular">{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => void openModal(bot.name, null)}
                    className="w-full rounded-xl border border-dashed border-line-strong px-3 py-4 text-center text-xs text-[#84848f] transition-colors hover:border-[#bdbdc7] hover:bg-surface-muted hover:text-[#33333a] cursor-pointer"
                  >
                    No routines yet — click to schedule
                  </button>
                ) : (
                  <div className="space-y-0.5 rounded-2xl border border-[#ececf0] p-1.5">
                    {items.map((r) => (
                      <RoutineRow
                        key={r.job.id}
                        job={r.job}
                        onEdit={() => void openModal(r.bot, r.job)}
                        onToggle={() => routines.toggle(r)}
                        onTrigger={() => routines.trigger(r)}
                        onDelete={() => routines.remove(r)}
                      />
                    ))}
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      </div>

      <RoutineModal
        open={modal.open}
        job={modal.job}
        targets={modal.targets}
        onClose={() => setModal((m) => ({ ...m, open: false, job: null }))}
        onSave={(payload, existingId) => routines.save(modal.bot, payload, existingId)}
      />
    </PageShell>
  );
}

import { useCallback, useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { CronDeliveryTarget, CronJob, CronJobMutation } from "@/hermes/types";

/** A cron job tagged with the bot (profile) that owns it. */
export interface BotRoutine {
  bot: string;
  job: CronJob;
}

/** Cron jobs of every bot, merged into one list. Actions route to the owning profile. */
export function useAllRoutines() {
  const { rest, bots, authNeeded, proxyReady, pushToast } = useHermes();
  const [items, setItems] = useState<BotRoutine[]>([]);
  const [loading, setLoading] = useState(false);

  const botKey = bots.map((b) => b.name).join("|");

  const reload = useCallback(async () => {
    if (!proxyReady || authNeeded) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const names = botKey ? botKey.split("|") : [];
      const lists = await Promise.all(
        names.map(async (bot) => {
          try {
            const jobs = await rest.getCronJobs(bot);
            return jobs.map((job) => ({ bot, job }));
          } catch {
            return [];
          }
        }),
      );
      setItems(lists.flat());
    } finally {
      setLoading(false);
    }
  }, [authNeeded, botKey, proxyReady, rest]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const getTargets = useCallback(
    (bot: string): Promise<CronDeliveryTarget[]> => rest.getCronDeliveryTargets(bot),
    [rest],
  );

  const save = useCallback(
    async (bot: string, payload: CronJobMutation, existingId?: string) => {
      if (existingId) {
        await rest.updateCronJob(existingId, payload, bot);
        pushToast({ tone: "ok", title: "Routine updated" });
      } else {
        await rest.createCronJob(payload, bot);
        pushToast({ tone: "ok", title: "Routine created" });
      }
      await reload();
    },
    [pushToast, reload, rest],
  );

  const toggle = useCallback(
    async ({ bot, job }: BotRoutine) => {
      if (job.enabled) {
        await rest.pauseCronJob(job.id, bot);
        pushToast({ tone: "info", title: `Paused "${job.name || job.id}"` });
      } else {
        await rest.resumeCronJob(job.id, bot);
        pushToast({ tone: "ok", title: `Resumed "${job.name || job.id}"` });
      }
      await reload();
    },
    [pushToast, reload, rest],
  );

  const trigger = useCallback(
    async ({ bot, job }: BotRoutine) => {
      await rest.triggerCronJob(job.id, bot);
      pushToast({ tone: "ok", title: `Running "${job.name || job.id}"` });
      await reload();
    },
    [pushToast, reload, rest],
  );

  const remove = useCallback(
    async ({ bot, job }: BotRoutine) => {
      await rest.deleteCronJob(job.id, bot);
      pushToast({ tone: "info", title: `Deleted "${job.name || job.id}"` });
      await reload();
    },
    [pushToast, reload, rest],
  );

  return { items, loading, reload, getTargets, save, toggle, trigger, remove };
}

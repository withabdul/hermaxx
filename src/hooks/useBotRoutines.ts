import { useCallback, useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { CronDeliveryTarget, CronJob, CronJobMutation } from "@/hermes/types";

export function useBotRoutines(botName: string | undefined) {
  const { rest, config, authNeeded, proxyReady, pushToast } = useHermes();
  const [jobs, setJobs] = useState<CronJob[]>([]);
  const [targets, setTargets] = useState<CronDeliveryTarget[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!proxyReady || !botName) {
      setJobs([]);
      return;
    }
    setLoading(true);
    try {
      const [list, t] = await Promise.all([
        rest.getCronJobs(botName),
        rest.getCronDeliveryTargets(botName),
      ]);
      setJobs(list);
      setTargets(t);
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [botName, proxyReady, rest]);

  useEffect(() => {
    if (proxyReady && !authNeeded) void reload();
  }, [reload, config.mode, authNeeded, proxyReady]);

  const save = useCallback(
    async (payload: CronJobMutation, existingId?: string) => {
      if (!botName) return;
      if (existingId) {
        await rest.updateCronJob(existingId, payload, botName);
        pushToast({ tone: "ok", title: "Routine updated" });
      } else {
        await rest.createCronJob(payload, botName);
        pushToast({ tone: "ok", title: "Routine created" });
      }
      await reload();
    },
    [botName, pushToast, reload, rest],
  );

  const toggle = useCallback(
    async (job: CronJob) => {
      if (!botName) return;
      if (job.enabled) {
        await rest.pauseCronJob(job.id, botName);
        pushToast({ tone: "info", title: `Paused "${job.name || job.id}"` });
      } else {
        await rest.resumeCronJob(job.id, botName);
        pushToast({ tone: "ok", title: `Resumed "${job.name || job.id}"` });
      }
      await reload();
    },
    [botName, pushToast, reload, rest],
  );

  const trigger = useCallback(
    async (job: CronJob) => {
      if (!botName) return;
      await rest.triggerCronJob(job.id, botName);
      pushToast({ tone: "ok", title: `Running "${job.name || job.id}"` });
      await reload();
    },
    [botName, pushToast, reload, rest],
  );

  const remove = useCallback(
    async (job: CronJob) => {
      if (!botName) return;
      await rest.deleteCronJob(job.id, botName);
      pushToast({ tone: "info", title: `Deleted "${job.name || job.id}"` });
      await reload();
    },
    [botName, pushToast, reload, rest],
  );

  return { jobs, targets, loading, reload, save, toggle, trigger, remove };
}

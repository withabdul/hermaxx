import { useCallback, useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { SessionInfo } from "@/hermes/types";

export function useBotSessions(botName: string | undefined) {
  const { rest, config, authNeeded, proxyReady } = useHermes();
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!proxyReady || !botName || authNeeded) {
      setSessions([]);
      return;
    }
    setLoading(true);
    try {
      const list = await rest.getSessions(botName, 25);
      const sorted = [...list].sort(
        (a, b) => (b.last_active ?? 0) - (a.last_active ?? 0),
      );
      setSessions(sorted);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [authNeeded, botName, proxyReady, rest]);

  useEffect(() => {
    void reload();
  }, [reload, config.mode]);

  return { sessions, loading, reload };
}

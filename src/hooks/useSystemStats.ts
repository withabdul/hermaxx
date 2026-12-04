import { useCallback, useEffect, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { SystemStats } from "@/hermes/types";

/** Poll interval. The route samples CPU for 100 ms, so keep this well above that. */
export const SYSTEM_POLL_MS = 3000;
/** Samples kept for the sparklines (about 2 minutes at SYSTEM_POLL_MS). */
export const SYSTEM_HISTORY = 40;

const push = (prev: number[], v: number | undefined) =>
  v == null ? prev : [...prev, v].slice(-SYSTEM_HISTORY);

/**
 * Polls `GET /api/system/stats` while mounted, not paused, and the tab is visible.
 * Keeps a short CPU / memory history for sparklines.
 */
export function useSystemStats() {
  const { rest } = useHermes();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paused, setPaused] = useState(false);
  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memHistory, setMemHistory] = useState<number[]>([]);
  const inFlight = useRef(false);
  const reqIdRef = useRef(0);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (inFlight.current) return;
    const reqId = ++reqIdRef.current;
    inFlight.current = true;
    setLoading(true);
    try {
      const s = await rest.getSystemStats();
      if (!aliveRef.current || reqIdRef.current !== reqId) return;
      setStats(s);
      setError(null);
      setCpuHistory((p) => push(p, s.cpu_percent));
      setMemHistory((p) => push(p, s.memory?.percent));
    } catch (e) {
      if (!aliveRef.current || reqIdRef.current !== reqId) return;
      setError(e instanceof Error ? e.message : "Could not load system stats");
    } finally {
      if (reqIdRef.current === reqId) {
        inFlight.current = false;
        if (aliveRef.current) setLoading(false);
      }
    }
  }, [rest]);

  // New backend (demo <-> live): drop the old data.
  useEffect(() => {
    reqIdRef.current += 1;
    inFlight.current = false;
    setStats(null);
    setError(null);
    setCpuHistory([]);
    setMemHistory([]);
  }, [rest]);

  useEffect(() => {
    if (paused) return;
    void reload();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void reload();
    }, SYSTEM_POLL_MS);
    return () => window.clearInterval(id);
  }, [reload, paused]);

  return { stats, error, loading, paused, setPaused, reload, cpuHistory, memHistory };
}

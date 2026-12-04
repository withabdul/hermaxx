import { useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";

/** A folder where one or more bots write their output (their `terminal.cwd`). */
export interface Workspace {
  /** Absolute path, or null for the server's default files root. */
  path: string | null;
  label: string;
  bots: string[];
}

function readCwd(config: Record<string, unknown>): string | null {
  const root = (config.config as Record<string, unknown> | undefined) ?? config;
  const terminal = root.terminal as Record<string, unknown> | undefined;
  const cwd = typeof terminal?.cwd === "string" ? terminal.cwd.trim() : "";
  // Relative cwd (e.g. ".") depends on the gateway process; use the server default root.
  return cwd.startsWith("/") ? cwd.replace(/\/+$/, "") || "/" : null;
}

function labelFor(path: string | null): string {
  if (!path) return "Home";
  const last = path.split("/").filter(Boolean).pop();
  return last || "/";
}

/** Distinct bot workspaces, read from each profile's config. */
export function useBotWorkspaces() {
  const { rest, bots, authNeeded, proxyReady } = useHermes();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(false);

  const botKey = bots.map((b) => b.name).join("|");

  useEffect(() => {
    if (!proxyReady || authNeeded || !botKey) {
      setWorkspaces([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      const names = botKey.split("|");
      const cwds = await Promise.all(
        names.map(async (bot) => {
          try {
            return { bot, path: readCwd(await rest.getConfig(bot)) };
          } catch {
            return { bot, path: null };
          }
        }),
      );
      const byPath = new Map<string, Workspace>();
      for (const { bot, path } of cwds) {
        const key = path ?? "";
        const ws = byPath.get(key) ?? { path, label: labelFor(path), bots: [] };
        ws.bots.push(bot);
        byPath.set(key, ws);
      }
      if (!cancelled) {
        setWorkspaces([...byPath.values()].sort((a, b) => b.bots.length - a.bots.length));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authNeeded, botKey, proxyReady, rest]);

  return { workspaces, loading };
}

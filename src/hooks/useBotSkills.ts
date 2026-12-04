import { useCallback, useEffect, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { SkillInfo } from "@/hermes/types";

const POLL_MS = 1500;
/** A hub install can download a repo and run a security scan; stop waiting after this. */
const POLL_LIMIT_MS = 5 * 60_000;

export type HubOp = { kind: "install" | "uninstall"; key: string };

/**
 * One bot's skills. Skills live under the profile's HERMES_HOME, so every call
 * passes the bot name as the profile.
 *
 * Reloads on the gateway's `skills.changed` signal (tui_gateway/change_watcher.py),
 * which fires when a skill root moves (install, removal, a dropped SKILL.md).
 */
export function useBotSkills(profile: string | null, enabled = true) {
  const { rest, gateway, pushToast } = useHermes();
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hubOps, setHubOps] = useState<HubOp[]>([]);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (quiet = false) => {
    if (!profile) return;
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const list = await rest.getSkills(profile);
      if (!mountedRef.current || profileRef.current !== profile) return;
      setSkills(list);
      setLoaded(true);
    } catch (e) {
      if (!mountedRef.current || profileRef.current !== profile) return;
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (mountedRef.current && profileRef.current === profile) setLoading(false);
    }
  }, [profile, rest]);

  // Another bot: drop the old list so it never shows under the wrong bot.
  useEffect(() => {
    setSkills([]);
    setLoaded(false);
    setError(null);
    setHubOps([]);
  }, [profile]);

  useEffect(() => {
    if (enabled && profile) void load();
  }, [enabled, load, profile]);

  useEffect(() => {
    if (!enabled || !profile) return;
    return gateway.on("skills.changed", () => { void load(true); });
  }, [enabled, gateway, load, profile]);

  const toggle = useCallback(async (name: string, on: boolean) => {
    if (!profile) return;
    setSkills((p) => p.map((s) => (s.name === name ? { ...s, enabled: on } : s)));
    try {
      await rest.toggleSkill(name, on, profile);
    } catch (e) {
      setSkills((p) => p.map((s) => (s.name === name ? { ...s, enabled: !on } : s)));
      pushToast({ tone: "err", title: `Could not ${on ? "enable" : "disable"} ${name}`, detail: String(e) });
    }
  }, [profile, pushToast, rest]);

  const setLocked = useCallback(async (name: string, locked: boolean) => {
    if (!profile) return;
    setSkills((p) => p.map((s) => (s.name === name ? { ...s, locked } : s)));
    try {
      await rest.lockSkill(name, locked, profile);
    } catch (e) {
      setSkills((p) => p.map((s) => (s.name === name ? { ...s, locked: !locked } : s)));
      pushToast({ tone: "err", title: `Could not ${locked ? "lock" : "unlock"} ${name}`, detail: String(e) });
    }
  }, [profile, pushToast, rest]);

  /** Wait for a background hub action, then reload. Resolves true on exit code 0. */
  const waitForAction = useCallback(async (action: string): Promise<{ ok: boolean; lines: string[]; cancelled?: boolean }> => {
    const started = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (!mountedRef.current) return { ok: false, lines: [], cancelled: true };
      const st = await rest.getActionStatus(action);
      if (!mountedRef.current) return { ok: false, lines: [], cancelled: true };
      if (!st.running) return { ok: st.exit_code === 0, lines: st.lines ?? [] };
      if (Date.now() - started > POLL_LIMIT_MS) return { ok: false, lines: ["Still running after 5 minutes."] };
    }
  }, [rest]);

  const runHubOp = useCallback(async (op: HubOp, label: string, start: () => Promise<{ ok: boolean; name: string; error?: string; message?: string }>) => {
    const botAtStart = profile;
    setHubOps((p) => [...p, op]);
    try {
      const res = await start();
      if (!res.ok) throw new Error(res.error || res.message || "Hermes refused the request");
      const out = await waitForAction(res.name);
      if (out.cancelled) return false;
      if (out.ok) {
        pushToast({ tone: "ok", title: label, detail: botAtStart ? `Bot: ${botAtStart}` : undefined });
      } else {
        pushToast({ tone: "err", title: `${label} failed`, detail: out.lines.slice(-6).join("\n") || undefined });
      }
      return out.ok;
    } catch (e) {
      if (mountedRef.current) {
        pushToast({ tone: "err", title: `${label} failed`, detail: e instanceof Error ? e.message : String(e) });
      }
      return false;
    } finally {
      if (mountedRef.current && profileRef.current === botAtStart) {
        setHubOps((p) => p.filter((x) => !(x.kind === op.kind && x.key === op.key)));
        void load(true);
      }
    }
  }, [load, profile, pushToast, waitForAction]);

  const installFromHub = useCallback((identifier: string, displayName: string) =>
    runHubOp({ kind: "install", key: identifier }, `Installed ${displayName}`,
      () => rest.installSkillFromHub(identifier, profile ?? undefined)),
  [profile, rest, runHubOp]);

  const uninstallFromHub = useCallback((name: string) =>
    runHubOp({ kind: "uninstall", key: name }, `Uninstalled ${name}`,
      () => rest.uninstallSkillFromHub(name, profile ?? undefined)),
  [profile, rest, runHubOp]);

  return {
    skills, loading, loaded, error, hubOps,
    reload: load, toggle, setLocked, installFromHub, uninstallFromHub,
  };
}

import { useEffect, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import { effortMeta, normalizeEffort, type EffortValue } from "@/lib/reasoningEffort";

export function useReasoningEffort(profile: string | undefined, currentModel?: string | null) {
  const { rest, proxyReady, authNeeded, pushToast } = useHermes();
  const [effort, setEffort] = useState<EffortValue>("medium");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!proxyReady || authNeeded || !profile) return;
    let alive = true;
    void rest
      .getConfig(profile)
      .then((cfg) => {
        if (!alive) return;
        const agent = (cfg?.agent as Record<string, unknown> | undefined) ?? {};
        setEffort(normalizeEffort(agent.reasoning_effort));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [authNeeded, currentModel, profile, proxyReady, rest]);

  const save = async (next: EffortValue) => {
    if (!profile || next === effort) return;
    const prev = effort;
    setEffort(next);
    setSaving(true);
    try {
      const cfg = await rest.getConfig(profile);
      const base = (cfg ?? {}) as Record<string, unknown>;
      const agent =
        base.agent && typeof base.agent === "object" && !Array.isArray(base.agent)
          ? { ...(base.agent as Record<string, unknown>) }
          : {};
      agent.reasoning_effort = next;
      await rest.saveConfig({ ...base, agent }, profile);
      pushToast({
        tone: "ok",
        title: `Effort: ${effortMeta(next).label}`,
        detail: "Saved to agent.reasoning_effort",
      });
    } catch (e) {
      setEffort(prev);
      pushToast({ tone: "err", title: "Failed to save effort", detail: String(e) });
    } finally {
      setSaving(false);
    }
  };

  return { effort, saving, save };
}

import { useEffect, useMemo, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type { ModelOptionProvider } from "@/hermes/types";

export type ModelScope = "session" | "default";

export interface ModelRow {
  provider: string;
  label: string;
  model: string;
  auth: boolean;
}

interface UseModelOptionsArgs {
  profile?: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  open: boolean;
  hasSession: boolean;
  onSwitchSession?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  onPicked: () => void;
}

export function useModelOptions({
  profile,
  currentModel,
  currentProvider,
  open,
  hasSession,
  onSwitchSession,
  onPicked,
}: UseModelOptionsArgs) {
  const { rest, refreshRoster, pushToast } = useHermes();

  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<ModelOptionProvider[]>([]);
  const [active, setActive] = useState({
    provider: currentProvider || "",
    model: currentModel || "",
  });
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [scope, setScope] = useState<ModelScope>("session");
  const [confirm, setConfirm] = useState<{
    provider: string;
    model: string;
    msg: string;
  } | null>(null);

  const currentModelRef = useRef(currentModel);
  currentModelRef.current = currentModel;

  useEffect(() => {
    setActive({
      provider: currentProvider || "",
      model: currentModel || "",
    });
  }, [currentModel, currentProvider, profile]);

  useEffect(() => {
    if (!open || !profile) return;
    setQuery("");
    setConfirm(null);
    let alive = true;
    setLoading(true);
    void rest
      .getModelOptions(profile)
      .then((r) => {
        if (!alive) return;
        const sorted = [...(r.providers ?? [])].sort((a, b) => {
          if (a.is_current !== b.is_current) return a.is_current ? -1 : 1;
          const aa = a.authenticated !== false ? 0 : 1;
          const ba = b.authenticated !== false ? 0 : 1;
          return aa - ba || (a.name || a.slug).localeCompare(b.name || b.slug);
        });
        setProviders(sorted);
        // r.model is the bot default; a chat-only model (passed in props) wins over it.
        if (r.model && !currentModelRef.current) {
          setActive({ provider: r.provider || "", model: r.model });
        }
      })
      .catch((e) => {
        if (alive) {
          pushToast({ tone: "err", title: "Failed to load models", detail: String(e) });
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, profile, pushToast, rest]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: ModelRow[] = [];
    for (const p of providers) {
      const auth = p.authenticated !== false;
      // Unconfigured providers come back with no models, so there is nothing to pick there.
      if (!auth) continue;
      for (const m of p.models ?? []) {
        const id = typeof m === "string" ? m : m.id;
        if (
          q &&
          !id.toLowerCase().includes(q) &&
          !p.slug.toLowerCase().includes(q) &&
          !(p.name || "").toLowerCase().includes(q)
        ) {
          continue;
        }
        out.push({ provider: p.slug, label: p.name || p.slug, model: id, auth });
      }
    }
    return out;
  }, [providers, query]);

  // "This chat" needs an open chat; fall back to "Default" until one exists.
  const effectiveScope: ModelScope = scope === "session" && hasSession ? "session" : "default";

  const pickModel = async (provider: string, model: string, confirmed = false) => {
    if (!profile) return;
    const key = `${provider}/${model}`;
    setBusyKey(key);
    try {
      if (effectiveScope === "session" && onSwitchSession) {
        const r = await onSwitchSession(provider, model);
        if (!r.ok) {
          pushToast({ tone: "err", title: "No open chat", detail: "Send a message first, or pick “Default”." });
          return;
        }
        setConfirm(null);
        setActive({ provider, model });
        onPicked();
        pushToast({
          tone: "info",
          title: "Model changed for this chat only",
          detail: `${model} · other chats and new chats keep the bot default.`,
        });
        return;
      }
      const r = await rest.setModelAssignment(
        {
          scope: "main",
          provider,
          model,
          confirm_expensive_model: confirmed || undefined,
        },
        profile,
      );
      if (r.confirm_required) {
        setConfirm({
          provider,
          model,
          msg: r.confirm_message || `Switch to ${key}?`,
        });
        return;
      }
      setConfirm(null);
      setActive({ provider, model });
      onPicked();
      await refreshRoster();
      pushToast({ tone: "ok", title: "Default model updated", detail: `${model} · used by new chats of this bot.` });
    } catch (e) {
      pushToast({ tone: "err", title: "Switch failed", detail: String(e) });
    } finally {
      setBusyKey(null);
    }
  };

  return {
    loading,
    rows,
    active,
    query,
    setQuery,
    busyKey,
    effectiveScope,
    setScope,
    confirm,
    cancelConfirm: () => setConfirm(null),
    pickModel,
  };
}

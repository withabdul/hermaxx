import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import {
  CaretUpDownIcon,
  CheckIcon,
  CpuIcon,
  MagnifyingGlassIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { ModelOptionProvider } from "@/hermes/types";
import {
  effortMeta,
  normalizeEffort,
  type EffortValue,
} from "@/lib/reasoningEffort";
import { Button } from "@/components/ui/Ui";
import { EffortSlider } from "./EffortSlider";

interface ModelPickerPopoverProps {
  profile?: string;
  currentModel?: string | null;
  currentProvider?: string | null;
  disabled?: boolean;
  /** Switch the open chat only. `ok: false` = no live chat to switch. */
  onSwitchSession?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  /** True when a chat exists, so "This chat" can be picked. */
  hasSession?: boolean;
  /**
   * `composer`: pill in the chat input, panel opens above.
   * `chip`: tag in the inspector card, panel opens below with fixed position (escapes the scroll container).
   */
  variant?: "composer" | "chip";
}

const PANEL_W = 320;

export function ModelPickerPopover({
  profile,
  currentModel,
  currentProvider,
  disabled,
  onSwitchSession,
  hasSession = false,
  variant = "composer",
}: ModelPickerPopoverProps) {
  const isChip = variant === "chip";
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const { rest, proxyReady, authNeeded, refreshRoster, pushToast } = useHermes();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<ModelOptionProvider[]>([]);
  const [active, setActive] = useState({
    provider: currentProvider || "",
    model: currentModel || "",
  });
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [scope, setScope] = useState<"session" | "default">("session");
  const [effort, setEffort] = useState<EffortValue>("medium");
  const [savingEffort, setSavingEffort] = useState(false);
  const [confirm, setConfirm] = useState<{
    provider: string;
    model: string;
    msg: string;
  } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActive({
      provider: currentProvider || "",
      model: currentModel || "",
    });
  }, [currentModel, currentProvider, profile]);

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

  useEffect(() => {
    if (!open || !profile) return;
    setQuery("");
    setConfirm(null);
    setTimeout(() => searchRef.current?.focus(), 15);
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
        if (r.model && !currentModel) {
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
  }, [currentModel, open, profile, pushToast, rest]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // A fixed panel does not follow its scrolling parent, so close it on outside scroll.
    const onScroll = (e: Event) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    if (isChip) {
      window.addEventListener("scroll", onScroll, true);
      window.addEventListener("resize", onScroll);
    }
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [isChip, open]);

  const toggleOpen = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (isChip && !open) {
      const r = e.currentTarget.getBoundingClientRect();
      setAnchor({
        top: r.bottom + 6,
        left: Math.max(12, Math.min(r.left, window.innerWidth - PANEL_W - 12)),
      });
    }
    setOpen((v) => !v);
  };

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{ provider: string; label: string; model: string; auth: boolean }> = [];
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
  const effectiveScope: "session" | "default" = scope === "session" && hasSession ? "session" : "default";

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
        setOpen(false);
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
      setOpen(false);
      await refreshRoster();
      pushToast({ tone: "ok", title: "Default model updated", detail: `${model} · used by new chats of this bot.` });
    } catch (e) {
      pushToast({ tone: "err", title: "Switch failed", detail: String(e) });
    } finally {
      setBusyKey(null);
    }
  };

  const saveEffort = async (next: EffortValue) => {
    if (!profile || next === effort) return;
    const prev = effort;
    setEffort(next);
    setSavingEffort(true);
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
      setSavingEffort(false);
    }
  };

  const label = active.model || "model";
  const effortTag = effortMeta(effort).short;

  return (
    <div ref={rootRef} className={clsx("relative", isChip ? "min-w-0 max-w-full" : "shrink-0")}>
      <button
        type="button"
        disabled={disabled || !profile}
        onClick={toggleOpen}
        title={`${active.provider ? `${active.provider}/` : ""}${label} · effort: ${effortMeta(effort).label}`}
        className={clsx(
          isChip
            ? "inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 font-mono text-[11px] text-[#3a3a44] transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            : "inline-flex h-8 max-w-56 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer",
          isChip
            ? open ? "bg-line" : "bg-surface-subtle hover:bg-line"
            : open ? "bg-surface-soft text-ink" : "text-ink-muted hover:bg-surface-soft hover:text-ink",
        )}
      >
        {isChip && <CpuIcon size={12} className="shrink-0 text-ink-muted" />}
        <span className="truncate font-mono text-[11px]">{label}</span>
        <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
          · {effortTag}
        </span>
        <CaretUpDownIcon size={11} className="shrink-0 text-ink-faint" />
      </button>

      {open && (
        <div
          style={isChip && anchor ? { top: anchor.top, left: anchor.left } : undefined}
          className={clsx(
            "animate-modal z-30 flex w-80 flex-col overflow-hidden rounded-2xl border border-line-mid bg-white shadow-[0_18px_48px_-14px_rgba(0,0,0,0.2)]",
            isChip ? "fixed" : "absolute bottom-12 right-0",
          )}
        >
          <div className="flex items-center gap-2 border-b border-line-soft p-2.5">
            <div className="relative flex-1">
              <MagnifyingGlassIcon
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
              />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search model…"
                className="h-7.5 w-full rounded-lg bg-surface-soft pl-7.5 pr-2.5 text-xs text-ink placeholder:text-ink-faint focus:outline-none"
              />
            </div>
          </div>

          {/* Where the pick applies: this chat only, or the bot default */}
          {onSwitchSession && (
            <div className="border-b border-line-soft px-2.5 py-2">
              <div className="flex rounded-lg bg-surface-soft p-0.5" role="radiogroup" aria-label="Apply model to">
                {(
                  [
                    { id: "session", label: "This chat", disabled: !hasSession },
                    { id: "default", label: "Default", disabled: false },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={effectiveScope === o.id}
                    disabled={o.disabled}
                    onClick={() => setScope(o.id)}
                    title={o.disabled ? "Start the chat first" : undefined}
                    className={clsx(
                      "h-6.5 flex-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40",
                      effectiveScope === o.id ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 px-0.5 text-[10.5px] leading-snug text-ink-faint">
                {effectiveScope === "session"
                  ? "Only this chat. Other and new chats keep the bot default."
                  : "Bot default for new chats. Saved to the bot config."}
              </p>
            </div>
          )}

          {confirm && (
            <div className="border-b border-[#f0dfc0] bg-[#fffaf2] px-3 py-2 text-[11.5px] text-amber-800">
              <p>{confirm.msg}</p>
              <div className="mt-1.5 flex justify-end gap-1.5">
                <Button size="xs" variant="ghost" onClick={() => setConfirm(null)}>
                  Cancel
                </Button>
                <Button
                  size="xs"
                  variant="primary"
                  onClick={() => void pickModel(confirm.provider, confirm.model, true)}
                >
                  Confirm
                </Button>
              </div>
            </div>
          )}

          <div className="max-h-68 overflow-y-auto p-1.5">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-ink-faint">
                <SpinnerGapIcon size={14} className="animate-spin text-imsg-blue" />
                Loading models…
              </div>
            ) : rows.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-faint">
                No matching models
              </p>
            ) : (
              rows.slice(0, 80).map((r) => {
                const key = `${r.provider}/${r.model}`;
                const isCurrent =
                  r.model === active.model &&
                  (!active.provider || r.provider === active.provider);
                const isBusy = busyKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!r.auth || isBusy}
                    onClick={() => void pickModel(r.provider, r.model)}
                    className={clsx(
                      "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors disabled:opacity-40 cursor-pointer",
                      isCurrent
                        ? "bg-imsg-blue/8 text-ink"
                        : "text-ink hover:bg-surface-soft",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs font-medium">
                        {r.model}
                      </p>
                      <p className="truncate text-[10.5px] text-ink-faint">
                        {r.label}
                        {!r.auth ? " · key not set" : ""}
                      </p>
                    </div>
                    {isBusy ? (
                      <SpinnerGapIcon size={13} className="shrink-0 animate-spin text-imsg-blue" />
                    ) : isCurrent ? (
                      <CheckIcon size={13} weight="bold" className="shrink-0 text-imsg-blue" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          <EffortSlider
            value={effort}
            saving={savingEffort}
            onCommit={(next) => void saveEffort(next)}
          />
        </div>
      )}
    </div>
  );
}

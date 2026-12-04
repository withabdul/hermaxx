import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowClockwiseIcon,
  CheckIcon,
  CpuIcon,
  LockSimpleIcon,
  MagnifyingGlassIcon,
  SpinnerGapIcon,
  StackIcon,
  XIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { ModelOptionProvider } from "@/hermes/types";
import { Button } from "@/components/ui/Ui";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";

const ALL = "";
/** Max model tiles rendered at once; the rest needs a filter. */
const RENDER_CAP = 300;

interface ProviderGroup {
  slug: string;
  label: string;
  auth: boolean;
  total: number;
  models: string[];
}

function modelId(m: string | { id: string }): string {
  return typeof m === "string" ? m : m.id;
}

export function ModelsTab({ profile }: { profile: string }) {
  const { rest, refreshRoster, pushToast } = useHermes();
  const [providers, setProviders] = useState<ModelOptionProvider[]>([]);
  const [current, setCurrent] = useState({ provider: "", model: "" });
  const [query, setQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState(ALL);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ provider: string; model: string; msg: string } | null>(null);

  /** `refresh` asks Hermes to skip its 1h model-list cache and probe providers again. */
  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const r = await rest.getModelOptions(profile, refresh);
      const sorted = [...(r.providers ?? [])].sort((a, b) => {
        if (a.is_current !== b.is_current) return a.is_current ? -1 : 1;
        const aa = a.authenticated !== false ? 0 : 1;
        const ba = b.authenticated !== false ? 0 : 1;
        return aa - ba || (a.name || a.slug).localeCompare(b.name || b.slug);
      });
      setProviders(sorted);
      setCurrent({ provider: r.provider || "", model: r.model || "" });
      if (refresh) pushToast({ tone: "ok", title: "Model list refreshed" });
    } catch (e) {
      pushToast({ tone: "err", title: "Failed to load models", detail: String(e) });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [profile, pushToast, rest]);

  useEffect(() => {
    void load();
  }, [load]);

  // Hermes only returns configured providers by default; skip any without models.
  const visibleProviders = useMemo(
    () => providers.filter((p) => (p.models?.length ?? 0) > 0),
    [providers],
  );

  // Reset the provider filter if it dropped out of the list.
  useEffect(() => {
    if (providerFilter && !visibleProviders.some((p) => p.slug === providerFilter)) setProviderFilter(ALL);
  }, [providerFilter, visibleProviders]);

  const providerOptions: DropdownOption[] = useMemo(
    () => [
      {
        value: ALL,
        label: "All providers",
        count: visibleProviders.length,
        leading: <StackIcon size={15} className="text-ink-muted" />,
      },
      ...visibleProviders.map((p) => ({
        value: p.slug,
        label: p.name || p.slug,
        hint: p.authenticated === false ? "Key not set" : p.slug,
        count: p.models?.length ?? 0,
      })),
    ],
    [visibleProviders],
  );

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: ProviderGroup[] = [];
    for (const p of visibleProviders) {
      if (providerFilter && p.slug !== providerFilter) continue;
      const label = p.name || p.slug;
      const providerHit = q && (p.slug.toLowerCase().includes(q) || label.toLowerCase().includes(q));
      const all = (p.models ?? []).map(modelId);
      const models = !q || providerHit ? all : all.filter((id) => id.toLowerCase().includes(q));
      if (models.length > 0) {
        out.push({ slug: p.slug, label, auth: p.authenticated !== false, total: all.length, models });
      }
    }
    return out;
  }, [providerFilter, query, visibleProviders]);

  const matchCount = groups.reduce((n, g) => n + g.models.length, 0);

  const currentLabel =
    providers.find((p) => p.slug === current.provider)?.name || current.provider || "Default provider";

  const assign = async (provider: string, model: string, confirmed = false) => {
    const key = `${provider}/${model}`;
    setBusyKey(key);
    try {
      const r = await rest.setModelAssignment(
        { scope: "main", provider, model, confirm_expensive_model: confirmed || undefined },
        profile,
      );
      if (r.confirm_required) {
        setConfirm({ provider, model, msg: r.confirm_message || `Switch to ${key}?` });
        return;
      }
      setConfirm(null);
      setCurrent({ provider, model });
      await refreshRoster();
      pushToast({ tone: "ok", title: "Model updated", detail: key });
    } catch (e) {
      pushToast({ tone: "err", title: "Switch failed", detail: String(e) });
    } finally {
      setBusyKey(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-90 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
        <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
        Loading models…
      </div>
    );
  }

  let rendered = 0;

  return (
    <div className="flex h-105 flex-col">
      {/* Current model + toolbar */}
      <div className="shrink-0 space-y-3 border-b border-line-soft px-5 pb-3 pt-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-line-soft bg-white p-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-imsg-blue/8 text-imsg-blue">
            <CpuIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-ink-faint">Active model</p>
            <p className="truncate font-mono text-[13.5px] font-medium text-ink">{current.model || "Not set"}</p>
          </div>
          <span className="shrink-0 rounded-lg bg-surface-subtle px-2 py-1 text-[11px] text-ink-mid">
            {currentLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <MagnifyingGlassIcon
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search model or provider…"
              className="h-8 w-full rounded-lg bg-surface-soft px-8 text-[12.5px] text-ink placeholder:text-ink-faint focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-md text-ink-faint hover:bg-line hover:text-ink cursor-pointer"
              >
                <XIcon size={11} />
              </button>
            )}
          </div>

          <Dropdown label="Provider" value={providerFilter} options={providerOptions} onChange={setProviderFilter} />

          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            title="Refresh model list from providers"
            aria-label="Refresh model list"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-ink-muted transition-colors hover:bg-line hover:text-ink disabled:pointer-events-none cursor-pointer"
          >
            <ArrowClockwiseIcon size={14} className={refreshing ? "animate-spin" : undefined} />
          </button>
        </div>
      </div>

      {confirm && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-warn-line bg-warn-bg px-5 py-2 text-xs text-amber-800">
          <span>{confirm.msg}</span>
          <div className="flex gap-1.5">
            <Button size="xs" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button size="xs" variant="primary" onClick={() => void assign(confirm.provider, confirm.model, true)}>
              Confirm
            </Button>
          </div>
        </div>
      )}

      {/* Models grouped by provider */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-14 text-center">
            <p className="text-[13px] font-medium text-ink">No models found</p>
            <p className="text-xs text-ink-faint">Try another search or provider.</p>
          </div>
        ) : (
          groups.map((g) => {
            if (rendered >= RENDER_CAP) return null;
            const slice = g.models.slice(0, RENDER_CAP - rendered);
            rendered += slice.length;
            return (
              <section key={g.slug} className="pt-4">
                <div className="sticky top-0 z-10 -mx-5 mb-2 flex items-center gap-2 bg-white/90 px-5 py-1.5 backdrop-blur">
                  <h3 className="truncate text-[12.5px] font-semibold text-ink">{g.label}</h3>
                  <span className="text-[11px] text-ink-faint tabular">
                    {g.models.length === g.total ? g.total : `${g.models.length} of ${g.total}`}
                  </span>
                  {!g.auth && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-subtle px-1.5 py-0.5 text-[10.5px] text-ink-muted">
                      <LockSimpleIcon size={10} /> Key not set
                    </span>
                  )}
                  {g.slug === current.provider && (
                    <span className="rounded-md bg-imsg-blue/8 px-1.5 py-0.5 text-[10.5px] font-medium text-imsg-blue">
                      In use
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-1.5">
                  {slice.map((model) => {
                    const key = `${g.slug}/${model}`;
                    const active = g.slug === current.provider && model === current.model;
                    const busy = busyKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={!g.auth || busy || active}
                        onClick={() => void assign(g.slug, model)}
                        title={g.auth ? (active ? "Active model" : `Use ${model}`) : "Set an API key for this provider first"}
                        className={clsx(
                          "group flex h-10 items-center justify-between gap-2 rounded-xl border px-3 text-left transition-colors",
                          active
                            ? "border-imsg-blue/25 bg-imsg-blue/6"
                            : "border-line-soft bg-white hover:border-line-strong hover:bg-surface-muted cursor-pointer",
                          !g.auth && "opacity-45",
                        )}
                      >
                        <span className={clsx("truncate font-mono text-[12px]", active ? "font-medium text-imsg-blue" : "text-ink")}>
                          {model}
                        </span>
                        {busy ? (
                          <SpinnerGapIcon size={13} className="shrink-0 animate-spin text-imsg-blue" />
                        ) : active ? (
                          <CheckIcon size={13} weight="bold" className="shrink-0 text-imsg-blue" />
                        ) : g.auth ? (
                          <span className="shrink-0 text-[10.5px] font-medium text-ink-faint opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100">
                            Use
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}

        {matchCount > RENDER_CAP && (
          <p className="pt-4 text-center text-[11.5px] text-ink-faint">
            Showing {RENDER_CAP} of {matchCount} models. Pick a provider or search to see the rest.
          </p>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CaretLeftIcon,
  CheckIcon,
  DownloadSimpleIcon,
  MagnifyingGlassIcon,
  SpinnerGapIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { SkillHubListing, SkillHubPreview, SkillHubResult } from "@/hermes/types";
import type { HubOp } from "@/hooks/useBotSkills";
import { Button } from "@/components/ui/Ui";

interface SkillHubPanelProps {
  profile: string;
  /** Names of hub skills this bot has now (from the installed list). */
  installedNames: Set<string>;
  hubOps: HubOp[];
  onInstall: (identifier: string, name: string) => Promise<boolean>;
  onUninstall: (name: string) => Promise<boolean>;
}

/** Browse, search, preview, and install Skills Hub skills into one bot. */
export function SkillHubPanel({ profile, installedNames, hubOps, onInstall, onUninstall }: SkillHubPanelProps) {
  const { rest } = useHermes();
  const [query, setQuery] = useState("");
  const [lastQuery, setLastQuery] = useState("");
  const [listing, setListing] = useState<SkillHubListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SkillHubResult | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [preview, setPreview] = useState<SkillHubPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchListing = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = q ? await rest.searchSkillHub(q, profile) : await rest.getSkillHubFeatured(profile);
      setListing(r);
      setLastQuery(q);
      setSelected((p) => (p && r.results.some((x) => x.identifier === p.identifier) ? p : r.results[0] ?? null));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile, rest]);

  useEffect(() => { void fetchListing(""); }, [fetchListing]);

  useEffect(() => {
    if (!selected) {
      setPreview(null);
      return;
    }
    let alive = true;
    setPreviewLoading(true);
    setPreview(null);
    rest.previewSkillFromHub(selected.identifier)
      .then((p) => { if (alive) setPreview(p); })
      .catch(() => {})
      .finally(() => { if (alive) setPreviewLoading(false); });
    return () => { alive = false; };
  }, [rest, selected]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    void fetchListing(query.trim());
  };

  // The listing's `installed` map is a snapshot; the live skill list wins after an install.
  const isInstalled = (h: SkillHubResult) =>
    installedNames.has(h.name) || Boolean(listing?.installed[h.identifier]);
  const installedName = (h: SkillHubResult) => listing?.installed[h.identifier]?.name || h.name;
  const busy = (kind: HubOp["kind"], key: string) => hubOps.some((o) => o.kind === kind && o.key === key);

  const results = listing?.results ?? [];

  return (
    <div className="flex min-h-0 flex-1 divide-x divide-line-soft">
      <div className={clsx("flex w-62.5 shrink-0 flex-col max-lg:w-full", detailOpen && "max-lg:hidden")}>
        <form onSubmit={onSearch} className="border-b border-line-soft p-2.5">
          <div className="relative">
            <MagnifyingGlassIcon size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the hub, press Enter"
              className="h-8 w-full rounded-lg bg-surface-soft pl-8 pr-2.5 text-[12.5px] focus:outline-none"
            />
          </div>
        </form>
        <p className="px-3 pt-2 text-[10.5px] font-medium uppercase tracking-wide text-ink-faint">
          {lastQuery ? `Results for "${lastQuery}"` : "Featured"}
        </p>
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {loading ? (
            <div className="flex items-center gap-2 px-2.5 py-4 text-xs text-ink-faint">
              <SpinnerGapIcon size={13} className="animate-spin text-imsg-blue" /> Searching the hub…
            </div>
          ) : error ? (
            <p className="px-2.5 py-4 text-xs text-red-600">{error}</p>
          ) : results.length === 0 ? (
            <p className="px-2.5 py-4 text-xs text-ink-faint">No skills found.</p>
          ) : (
            results.map((h) => (
              <button
                key={h.identifier}
                type="button"
                onClick={() => {
                  setSelected(h);
                  setDetailOpen(true);
                }}
                className={clsx(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left cursor-pointer max-lg:py-2.5",
                  selected?.identifier === h.identifier ? "bg-line-soft max-lg:bg-transparent" : "hover:bg-surface-subtle",
                )}
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-medium text-zinc-900">{h.name}</p>
                  <p className="truncate text-[11px] text-ink-muted">{h.source} · {h.trust_level}</p>
                </div>
                {isInstalled(h) && <CheckIcon size={13} weight="bold" className="shrink-0 text-emerald-600" />}
              </button>
            ))
          )}
          {listing?.timed_out && listing.timed_out.length > 0 && (
            <p className="px-2.5 py-2 text-[10.5px] text-ink-faint">
              No answer in time from: {listing.timed_out.join(", ")}
            </p>
          )}
        </div>
      </div>

      <div className={clsx("flex min-w-0 flex-1 flex-col", !detailOpen && "max-lg:hidden")}>
        {selected ? (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-line-soft px-4 py-2.5 max-lg:flex-wrap max-lg:gap-2 max-lg:px-3">
              <button
              type="button"
              onClick={() => setDetailOpen(false)}
              aria-label="Back to list"
              className="-ml-1.5 flex size-8 shrink-0 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-surface-soft active:scale-92 lg:hidden cursor-pointer"
            >
              <CaretLeftIcon size={17} weight="bold" />
            </button>
              <div className="min-w-0 max-lg:order-last max-lg:basis-full">
                <p className="truncate font-mono text-xs font-medium text-zinc-900">{selected.name}</p>
                <p className="mt-0.5 text-[11.5px] text-ink-muted">{selected.description}</p>
                <p className="mt-1 truncate text-[10.5px] text-ink-faint">
                  {selected.identifier}
                  {selected.tags && selected.tags.length > 0 && ` · ${selected.tags.join(", ")}`}
                </p>
              </div>
              {isInstalled(selected) ? (
                <Button
                  size="xs"
                  variant="danger"
                  disabled={busy("uninstall", installedName(selected))}
                  onClick={() => void onUninstall(installedName(selected))}
                >
                  {busy("uninstall", installedName(selected))
                    ? <SpinnerGapIcon size={13} className="animate-spin" />
                    : <TrashIcon size={13} />}
                  Uninstall
                </Button>
              ) : (
                <Button
                  size="xs"
                  variant="primary"
                  disabled={busy("install", selected.identifier)}
                  onClick={() => void onInstall(selected.identifier, selected.name)}
                >
                  {busy("install", selected.identifier)
                    ? <SpinnerGapIcon size={13} className="animate-spin" />
                    : <DownloadSimpleIcon size={13} />}
                  {busy("install", selected.identifier) ? "Installing…" : `Install to ${profile}`}
                </Button>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-neutral-50 p-4">
              {previewLoading ? (
                <div className="flex items-center gap-2 text-xs text-ink-faint">
                  <SpinnerGapIcon size={13} className="animate-spin" /> Loading preview…
                </div>
              ) : preview?.skill_md ? (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-[1.6] text-ink-soft wrap-anywhere">
                  {preview.skill_md}
                </pre>
              ) : (
                <p className="text-xs text-ink-faint">No preview available.</p>
              )}
            </div>
            <p className="border-t border-line-soft px-4 py-1.5 text-[10.5px] text-ink-faint">
              Hermes scans hub skills before install. A blocked scan stops the install.
            </p>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-[12.5px] text-ink-faint">
            Select a hub skill
          </div>
        )}
      </div>
    </div>
  );
}

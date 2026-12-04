import { useEffect, useMemo, useState } from "react";
import {
  CaretLeftIcon,
  FloppyDiskIcon,
  LockSimpleIcon,
  LockSimpleOpenIcon,
  MagnifyingGlassIcon,
  SpinnerGapIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { useBotSkills } from "@/hooks/useBotSkills";
import { Button, Switch } from "@/components/ui/Ui";
import { LockedMark, ProvenanceBadge } from "./SkillBadges";
import { SkillHubPanel } from "./SkillHubPanel";

type Mode = "installed" | "hub";

export function SkillsTab({ profile }: { profile: string }) {
  const { rest, pushToast } = useHermes();
  const { skills, loaded, error, hubOps, toggle, setLocked, installFromHub, uninstallFromHub } =
    useBotSkills(profile);
  const [mode, setMode] = useState<Mode>("installed");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const openSkill = (name: string) => {
    setSelected(name);
    setDetailOpen(true);
  };
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  // Keep the selection valid when the list changes (reload, uninstall, other bot).
  useEffect(() => {
    setSelected((p) => (p && skills.some((s) => s.name === p) ? p : skills[0]?.name ?? null));
  }, [skills]);

  useEffect(() => {
    if (!selected) return;
    let alive = true;
    void rest.getSkillContent(selected, profile).then((r) => {
      if (!alive) return;
      setSaved(r.content || "");
      setDraft(r.content || "");
    }).catch(() => {});
    return () => { alive = false; };
  }, [profile, rest, selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter((s) => s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q));
  }, [query, skills]);

  const hubNames = useMemo(
    () => new Set(skills.filter((s) => s.provenance === "hub").map((s) => s.name)),
    [skills],
  );

  const current = skills.find((s) => s.name === selected) ?? null;

  const onSave = async () => {
    if (!selected || draft === saved) return;
    setSaving(true);
    try {
      await rest.updateSkillContent(selected, draft, profile);
      setSaved(draft);
      pushToast({ tone: "ok", title: `Saved ${selected}` });
    } catch (e) {
      pushToast({ tone: "err", title: "Save failed", detail: String(e) });
    } finally {
      setSaving(false);
    }
  };

  const modeSwitch = (
    <div className="flex gap-0.5 rounded-lg bg-surface-soft p-0.5" role="tablist" aria-label="Skills source">
      {(["installed", "hub"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={mode === m}
          onClick={() => setMode(m)}
          className={clsx(
            "flex-1 rounded-md py-1 text-[11.5px] font-medium transition-colors cursor-pointer",
            mode === m ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
          )}
        >
          {m === "installed" ? `Installed${loaded ? ` ${skills.length}` : ""}` : "Skills Hub"}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex h-110 flex-col">
      <div className="flex items-center gap-3 border-b border-line-soft px-2.5 py-2">
        <div className="w-60 max-lg:flex-1">{modeSwitch}</div>
        <p className="truncate text-[11px] text-ink-faint max-lg:hidden">
          Skills in <span className="font-medium text-ink-muted">{profile}</span> only. Other bots do not see them.
        </p>
      </div>

      {mode === "hub" ? (
        <SkillHubPanel
          profile={profile}
          installedNames={hubNames}
          hubOps={hubOps}
          onInstall={installFromHub}
          onUninstall={uninstallFromHub}
        />
      ) : !loaded && !error ? (
        <div className="flex flex-1 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
          <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
          Loading skills…
        </div>
      ) : error && !loaded ? (
        <div className="flex flex-1 items-center justify-center px-6 text-center text-[12.5px] text-red-600">
          Failed to load skills: {error}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 divide-x divide-line-soft">
          <div className={clsx("flex w-62.5 shrink-0 flex-col max-lg:w-full", detailOpen && "max-lg:hidden")}>
            <div className="border-b border-line-soft p-2.5">
              <div className="relative">
                <MagnifyingGlassIcon size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${skills.length} skills…`}
                  className="h-8 w-full rounded-lg bg-surface-soft pl-8 pr-2.5 text-[12.5px] focus:outline-none"
                />
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5 space-y-0.5">
              {filtered.length === 0 && (
                <p className="px-2.5 py-4 text-xs text-ink-faint">
                  {skills.length === 0 ? "No skills yet. Open Skills Hub to add one." : "No match."}
                </p>
              )}
              {filtered.map((s) => (
                <div
                  key={s.name}
                  role="button"
                  tabIndex={0}
                  onClick={() => openSkill(s.name)}
                  onKeyDown={(e) => e.key === "Enter" && openSkill(s.name)}
                  className={clsx(
                    "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 cursor-pointer max-lg:py-2.5",
                    selected === s.name ? "bg-line-soft max-lg:bg-transparent" : "hover:bg-surface-subtle",
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-mono text-xs font-medium text-zinc-900">{s.name}</p>
                      <LockedMark locked={s.locked} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[11px] text-ink-muted">{s.category || "general"}</p>
                      <ProvenanceBadge provenance={s.provenance} />
                    </div>
                  </div>
                  {/* Lock only blocks agent edits, so the user can still switch it. */}
                  <span onClick={(e) => e.stopPropagation()} className="flex shrink-0">
                    <Switch checked={s.enabled} onChange={(v) => void toggle(s.name, v)} />
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className={clsx("flex min-w-0 flex-1 flex-col", !detailOpen && "max-lg:hidden")}>
            {current ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-line-soft px-4 py-2 max-lg:px-3">
                  <span className="flex min-w-0 items-center gap-1">
                    <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Back to list"
                className="-ml-1.5 flex size-8 shrink-0 items-center justify-center rounded-full text-ink-dim transition-colors hover:bg-surface-soft active:scale-92 lg:hidden cursor-pointer"
              >
                <CaretLeftIcon size={17} weight="bold" />
              </button>
                    <span className="truncate font-mono text-xs font-medium text-zinc-900">
                      {current.name}<span className="max-lg:hidden">/SKILL.md</span>
                    </span>
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="xs"
                      variant="ghost"
                      title={current.locked
                        ? "Unlock: let the bot edit this skill again"
                        : "Lock: stop the bot from editing this skill"}
                      onClick={() => void setLocked(current.name, !current.locked)}
                    >
                      {current.locked ? <LockSimpleIcon size={13} weight="bold" /> : <LockSimpleOpenIcon size={13} />}
                      <span className="max-lg:hidden">{current.locked ? "Locked" : "Lock"}</span>
                    </Button>
                    {current.provenance === "hub" && (
                      <Button
                        size="xs"
                        variant="ghost"
                        title={`Uninstall ${current.name} from ${profile}`}
                        disabled={hubOps.some((o) => o.kind === "uninstall" && o.key === current.name)}
                        onClick={() => void uninstallFromHub(current.name)}
                      >
                        {hubOps.some((o) => o.kind === "uninstall" && o.key === current.name)
                          ? <SpinnerGapIcon size={13} className="animate-spin" />
                          : <TrashIcon size={13} />}
                        <span className="max-lg:hidden">Uninstall</span>
                      </Button>
                    )}
                    <Button size="xs" variant="primary" disabled={draft === saved || saving} onClick={() => void onSave()}>
                      <FloppyDiskIcon size={13} />
                      {saving ? "Saving…" : "Save"}
                    </Button>
                  </div>
                </div>
                {current.provenance === "external" && (
                  <p className="border-b border-amber-100 bg-amber-50 px-4 py-1.5 text-[11px] text-amber-800">
                    Shared skill from <code>skills.external_dirs</code>. Edits here also change it for other bots that load the same folder.
                  </p>
                )}
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  spellCheck={false}
                  className="min-h-0 flex-1 resize-none bg-neutral-50 p-4 font-mono text-xs leading-[1.6] text-ink-soft focus:outline-none"
                />
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-[12.5px] text-ink-faint">
                Select a skill to edit
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

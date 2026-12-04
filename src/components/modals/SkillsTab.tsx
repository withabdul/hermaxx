import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FloppyDiskIcon,
  MagnifyingGlassIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { SkillInfo } from "@/hermes/types";
import { Button, Switch } from "@/components/ui/Ui";

export function SkillsTab({ profile }: { profile: string }) {
  const { rest, pushToast } = useHermes();
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await rest.getSkills(profile);
      setSkills(list);
      setSelected((p) => (p && list.some((s) => s.name === p) ? p : list[0]?.name ?? null));
    } catch (e) {
      pushToast({ tone: "err", title: "Failed to load skills", detail: String(e) });
    } finally {
      setLoading(false);
    }
  }, [profile, pushToast, rest]);

  useEffect(() => { void load(); }, [load]);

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

  const onToggle = async (s: SkillInfo, enabled: boolean) => {
    setSkills((p) => p.map((x) => (x.name === s.name ? { ...x, enabled } : x)));
    try {
      await rest.toggleSkill(s.name, enabled, profile);
    } catch {
      setSkills((p) => p.map((x) => (x.name === s.name ? { ...x, enabled: !enabled } : x)));
    }
  };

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

  if (loading) {
    return (
      <div className="flex h-105 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
        <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
        Loading skills…
      </div>
    );
  }

  return (
    <div className="flex h-110 divide-x divide-line-soft">
      <div className="flex w-62.5 shrink-0 flex-col">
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
          {filtered.map((s) => (
            <div
              key={s.name}
              role="button"
              tabIndex={0}
              onClick={() => setSelected(s.name)}
              onKeyDown={(e) => e.key === "Enter" && setSelected(s.name)}
              className={clsx(
                "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 cursor-pointer",
                selected === s.name ? "bg-[#ececf0]" : "hover:bg-[#f5f5f7]",
              )}
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-medium text-zinc-900">{s.name}</p>
                <p className="truncate text-[11px] text-ink-muted">{s.category || "general"}</p>
              </div>
              <Switch checked={s.enabled} disabled={s.locked} onChange={(v) => void onToggle(s, v)} />
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {selected ? (
          <>
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-2">
              <span className="truncate font-mono text-xs font-medium text-zinc-900">
                {selected}/SKILL.md
              </span>
              <Button size="xs" variant="primary" disabled={draft === saved || saving} onClick={() => void onSave()}>
                <FloppyDiskIcon size={13} />
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              className="min-h-0 flex-1 resize-none bg-neutral-50 p-4 font-mono text-xs leading-[1.6] text-[#222228] focus:outline-none"
            />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-[12.5px] text-ink-faint">
            Select a skill to edit
          </div>
        )}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import { FloppyDiskIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import { Button } from "@/components/ui/Ui";

export function ConfigTab({ profile }: { profile: string }) {
  const { rest, refreshRoster, pushToast } = useHermes();
  const [pathLabel, setPathLabel] = useState("");
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await rest.getConfigRaw(profile);
      setSaved(r.yaml || "");
      setDraft(r.yaml || "");
      setPathLabel(r.path || "config.yaml");
    } catch (e) {
      pushToast({ tone: "err", title: "Failed to load config", detail: String(e) });
    } finally {
      setLoading(false);
    }
  }, [profile, pushToast, rest]);

  useEffect(() => { void load(); }, [load]);

  const onSave = async () => {
    setSaving(true);
    try {
      await rest.saveConfigRaw(draft, profile);
      setSaved(draft);
      await refreshRoster();
      pushToast({ tone: "ok", title: "Saved config.yaml" });
    } catch (e) {
      pushToast({ tone: "err", title: "Save failed", detail: String(e) });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-90 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
        <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
        Loading config.yaml…
      </div>
    );
  }

  return (
    <div className="flex h-105 flex-col">
      <div className="flex items-center justify-between border-b border-line-soft px-4 py-2">
        <span className="truncate font-mono text-[11.5px] text-ink-muted">{pathLabel}</span>
        <div className="flex gap-1.5">
          {draft !== saved && (
            <Button size="xs" variant="ghost" onClick={() => setDraft(saved)}>Reset</Button>
          )}
          <Button size="xs" variant="primary" disabled={draft === saved || saving} onClick={() => void onSave()}>
            <FloppyDiskIcon size={13} />
            {saving ? "Saving…" : "Save YAML"}
          </Button>
        </div>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        spellCheck={false}
        className="min-h-0 flex-1 resize-none bg-neutral-50 p-4 font-mono text-xs leading-[1.6] text-[#1f1f25] focus:outline-none"
      />
    </div>
  );
}

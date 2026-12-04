import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { FloppyDiskIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { Markdown } from "@/components/ui/Markdown";
import { Button } from "@/components/ui/Ui";

/** Edits the bot's SOUL.md through GET/PUT /api/profiles/{name}/soul. */
export function PersonaTab({
  profile,
  onDirtyChange,
  onSaved,
}: {
  profile: string;
  /** Lets the parent warn about unsaved edits. */
  onDirtyChange?: (dirty: boolean) => void;
  /** Called after a successful save (e.g. to refresh previews). */
  onSaved?: () => void;
}) {
  const { rest, pushToast } = useHermes();
  const [saved, setSaved] = useState("");
  const [draft, setDraft] = useState("");
  const [exists, setExists] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"edit" | "preview">("edit");

  const dirty = draft !== saved;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await rest.getSoul(profile);
      setSaved(r.content || "");
      setDraft(r.content || "");
      setExists(r.exists);
    } catch (e) {
      pushToast({ tone: "err", title: "Failed to load SOUL.md", detail: String(e) });
    } finally {
      setLoading(false);
    }
  }, [profile, pushToast, rest]);

  useEffect(() => {
    void load();
  }, [load]);

  const onSave = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    try {
      await rest.saveSoul(profile, draft);
      setSaved(draft);
      setExists(true);
      onSaved?.();
      pushToast({ tone: "ok", title: "Persona saved", detail: "SOUL.md updated" });
    } catch (e) {
      pushToast({ tone: "err", title: "Save failed", detail: String(e) });
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void onSave();
    }
  };

  if (loading) {
    return (
      <div className="flex h-105 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
        <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
        Loading persona…
      </div>
    );
  }

  const words = draft.trim() ? draft.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-105 flex-col" onKeyDown={onKeyDown}>
      <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex shrink-0 rounded-lg bg-surface-soft p-0.5" role="tablist" aria-label="Persona view">
            {(["edit", "preview"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={clsx(
                  "h-6.5 rounded-md px-2.5 text-[11.5px] font-medium capitalize transition-colors cursor-pointer",
                  mode === m ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <span className="truncate font-mono text-[11px] text-ink-faint">
            SOUL.md{!exists && " · new file"}
            {dirty && <span className="ml-1.5 text-amber-600">· unsaved</span>}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {dirty && (
            <Button size="xs" variant="ghost" onClick={() => setDraft(saved)}>
              Reset
            </Button>
          )}
          <Button
            size="xs"
            variant="primary"
            disabled={!dirty || saving}
            onClick={() => void onSave()}
            title="Save (Ctrl/⌘+S)"
          >
            <FloppyDiskIcon size={13} />
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      {mode === "edit" ? (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          autoFocus
          placeholder={"# Bot name\n\nWho this bot is, how it talks, what it cares about…"}
          aria-label="SOUL.md"
          className="min-h-0 flex-1 resize-none bg-neutral-50 p-4 font-mono text-[12.5px] leading-[1.65] text-[#1f1f25] placeholder:text-ink-subtle focus:outline-none"
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {draft.trim() ? (
            <Markdown content={draft} className="text-[13px]" />
          ) : (
            <p className="py-10 text-center text-xs text-ink-faint">Nothing to preview yet</p>
          )}
        </div>
      )}

      <div className="flex shrink-0 items-center justify-between border-t border-line-soft px-4 py-1.5 text-[10.5px] text-ink-faint">
        <span>The bot's identity and voice. Hermes adds it to the system prompt.</span>
        <span className="tabular">
          {words} words · {draft.length} chars
        </span>
      </div>
    </div>
  );
}

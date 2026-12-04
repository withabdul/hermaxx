import { useState, type FormEvent } from "react";
import { useHermes } from "@/context/HermesContext";
import {
  AVATAR_COLORS,
  AVATAR_SHAPES,
  saveBotAvatarPref,
  type BotAvatarPref,
} from "@/lib/avatarPresets";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";
import { Button, ModalFrame } from "@/components/ui/Ui";

export function NewBotModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rest, gateway, refreshRoster, selectBot, pushToast } = useHermes();

  const [displayName, setDisplayName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [soul, setSoul] = useState("");
  const [avatar, setAvatar] = useState<BotAvatarPref>({
    shapeId: AVATAR_SHAPES[1].id,
    color: AVATAR_COLORS[1],
    eyeColor: "#ffffff",
  });
  const [busy, setBusy] = useState(false);

  const deriveSlug = (label: string) =>
    label.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const finalSlug = deriveSlug(slug || displayName);
    if (!finalSlug) return;
    setBusy(true);
    try {
      const payload = {
        name: finalSlug,
        display_name: displayName.trim() || finalSlug,
        description: description.trim() || undefined,
        soul: soul.trim() || undefined,
      };
      if (gateway.state === "open") {
        try {
          await gateway.request("profiles.create", payload);
        } catch {
          await rest.createProfile(payload);
        }
      } else {
        await rest.createProfile(payload);
      }
      saveBotAvatarPref(finalSlug, avatar);
      await refreshRoster();
      selectBot(finalSlug);
      pushToast({ tone: "ok", title: `Created bot "${payload.display_name}"` });
      setDisplayName("");
      setSlug("");
      setDescription("");
      setSoul("");
      onClose();
    } catch (err) {
      pushToast({
        tone: "err",
        title: "Failed to create bot",
        detail: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame open={open} onClose={onClose} title="New Bot" subtitle="Creates an isolated Hermes profile" widthClass="max-w-125">
      <form onSubmit={submit} className="max-h-[80vh] space-y-4 overflow-y-auto p-5">
        <AvatarPicker botName={slug || "preview"} value={avatar} onChange={setAvatar} />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-dim">Name</label>
            <input
              required
              type="text"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (!slug) setSlug(deriveSlug(e.target.value));
              }}
              placeholder="Growth Marketer"
              className="h-9 w-full rounded-xl border border-line-strong px-3 text-[13px] focus:border-imsg-blue focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-ink-dim">Profile slug</label>
            <input
              required
              type="text"
              value={slug}
              onChange={(e) => setSlug(deriveSlug(e.target.value))}
              placeholder="growth-marketer"
              className="h-9 w-full rounded-xl border border-line-strong px-3 font-mono text-xs focus:border-imsg-blue focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-dim">Role description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Drafts landing copy, A/B tests hooks, reviews funnels."
            className="h-9 w-full rounded-xl border border-line-strong px-3 text-[13px] focus:border-imsg-blue focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-dim">
            SOUL.md <span className="font-normal text-[#92929c]">(optional)</span>
          </label>
          <textarea
            rows={3}
            value={soul}
            onChange={(e) => setSoul(e.target.value)}
            placeholder="Standing instructions & persona for this bot..."
            className="w-full rounded-xl border border-line-strong p-3 text-[12.5px] focus:border-imsg-blue focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-line-soft pt-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy || !displayName.trim()}>
            {busy ? "Creating…" : "Create Bot"}
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

import { useEffect, useState } from "react";
import clsx from "clsx";
import type { BotProfile } from "@/hermes/types";
import {
  getBotAvatarPref,
  saveBotAvatarPref,
  type BotAvatarPref,
} from "@/lib/avatarPresets";
import { formatBotName } from "@/lib/format";
import { AvatarPicker } from "@/components/avatar/AvatarPicker";
import { ModalFrame } from "@/components/ui/Ui";
import { ConfigTab } from "./ConfigTab";
import { ModelsTab } from "./ModelsTab";
import { PersonaTab } from "./PersonaTab";

export type BotSettingsTab = "avatar" | "persona" | "model" | "config";
type TabId = BotSettingsTab;

export function BotSettingsModal({
  open,
  bot,
  initialTab = "avatar",
  onClose,
  onPersonaSaved,
}: {
  open: boolean;
  bot: BotProfile | null;
  /** Tab shown each time the modal opens. */
  initialTab?: BotSettingsTab;
  onClose: () => void;
  onPersonaSaved?: () => void;
}) {
  const [tab, setTab] = useState<TabId>(initialTab);
  const [personaDirty, setPersonaDirty] = useState(false);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);
  const [pref, setPref] = useState<BotAvatarPref>(() =>
    getBotAvatarPref(bot?.name || "default"),
  );

  useEffect(() => {
    if (open && bot) setPref(getBotAvatarPref(bot.name));
  }, [open, bot]);

  if (!bot) return null;

  const updateAvatar = (next: BotAvatarPref) => {
    setPref(next);
    saveBotAvatarPref(bot.name, next);
  };

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={formatBotName(bot)}
      subtitle={`profile: ${bot.name}`}
      widthClass="max-w-145"
    >
      <div className="flex gap-1 border-b border-line-soft bg-surface-muted px-4 py-2">
        {(
          [
            { id: "avatar", label: "Avatar" },
            { id: "persona", label: "Persona" },
            { id: "model", label: "Model" },
            { id: "config", label: "config.yaml" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium cursor-pointer",
              tab === t.id
                ? "bg-white text-ink shadow-xs border border-line-mid"
                : "text-[#6d6d78] hover:text-ink border border-transparent",
            )}
          >
            {t.label}
            {t.id === "persona" && personaDirty && (
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label="unsaved changes" />
            )}
          </button>
        ))}
      </div>

      {/* Kept mounted while the modal is open so a draft survives tab switches. */}
      {open && (
        <div className={tab === "persona" ? undefined : "hidden"}>
          <PersonaTab
            key={bot.name}
            profile={bot.name}
            onDirtyChange={setPersonaDirty}
            onSaved={onPersonaSaved}
          />
        </div>
      )}

      {tab === "avatar" && (
        <div className="p-5">
          <AvatarPicker botName={bot.name} value={pref} onChange={updateAvatar} />
        </div>
      )}
      {tab === "model" && <ModelsTab profile={bot.name} />}
      {tab === "config" && <ConfigTab profile={bot.name} />}
    </ModalFrame>
  );
}

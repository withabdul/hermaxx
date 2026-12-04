import { useEffect, useState } from "react";
import { CheckIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { localMember, newId } from "@/hermes/groups";
import type { GroupsHandle } from "@/hooks/useGroups";
import { formatBotName } from "@/lib/format";
import { botHandle } from "@/lib/mentions";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Button, ModalFrame } from "@/components/ui/Ui";

interface NewGroupModalProps {
  open: boolean;
  groups: GroupsHandle;
  onClose: () => void;
  onCreated: (roomId: string) => void;
}

export function NewGroupModal({ open, groups, onClose, onCreated }: NewGroupModalProps) {
  const { bots, pushToast } = useHermes();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [roomId, setRoomId] = useState(newId);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setPicked([]);
    setRoomId(newId());
  }, [open]);

  const toggle = (bot: string) =>
    setPicked((cur) => (cur.includes(bot) ? cur.filter((b) => b !== bot) : [...cur, bot]));

  const canCreate = picked.length >= 2 && !saving;

  const create = async () => {
    if (!canCreate) return;
    setSaving(true);
    try {
      const members = picked.map((p) => {
        const bot = bots.find((b) => b.name === p);
        return localMember(p, bot ? formatBotName(bot) : p, botHandle(p, bots));
      });
      const fallback = members.map((m) => m.display_name).slice(0, 3).join(", ");
      const { room } = await groups.api.create(name.trim() || fallback, members, roomId);
      await groups.reload();
      onCreated(room.room_id);
      onClose();
    } catch (e) {
      pushToast({ tone: "err", title: "Could not create group", detail: e instanceof Error ? e.message : String(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalFrame open={open} onClose={onClose} title="New group" subtitle="Pick at least 2 bots">
      <div className="space-y-4 p-5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void create();
          }}
          placeholder="Group name (optional)"
          className="w-full rounded-xl border border-line-mid bg-white px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:border-line-heavy focus:outline-none max-lg:text-base"
        />

        <div className="max-h-80 space-y-0.5 overflow-y-auto rounded-2xl bg-surface-muted p-1">
          {bots.map((bot) => {
            const on = picked.includes(bot.name);
            return (
              <button
                key={bot.name}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(bot.name)}
                className={clsx(
                  "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer",
                  on ? "bg-white" : "hover:bg-white/70",
                )}
              >
                <BotAvatar botName={bot.name} size={32} still depth={3} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{formatBotName(bot)}</p>
                  <p className="truncate text-[11px] text-ink-faint">{bot.name}</p>
                </div>
                <span
                  className={clsx(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                    on ? "border-imsg-blue bg-imsg-blue text-white" : "border-line-strong bg-white",
                  )}
                >
                  {on && <CheckIcon size={12} weight="bold" />}
                </span>
              </button>
            );
          })}
          {bots.length === 0 && <p className="px-3 py-6 text-center text-xs text-ink-faint">No bots yet.</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={!canCreate} onClick={() => void create()}>
            {saving ? "Creating…" : `Create group${picked.length ? ` (${picked.length})` : ""}`}
          </Button>
        </div>
      </div>
    </ModalFrame>
  );
}

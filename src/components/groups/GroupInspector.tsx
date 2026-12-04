import { useEffect, useState } from "react";
import { CheckIcon, TrashIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { MAX_GROUP_NOTES_BYTES, MAX_GROUP_PURPOSE_CHARS, type GroupRouting } from "@/hermes/groupTypes";
import type { GroupRoomHandle } from "@/hooks/useGroupRoom";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Button } from "@/components/ui/Ui";
import { GroupAvatarStack } from "./GroupAvatarStack";
import { memberName } from "@/lib/groupMembers";

const ROUTING: { id: GroupRouting; label: string; hint: string }[] = [
  { id: "everyone", label: "Everyone", hint: "Every bot answers a message without @mention." },
  { id: "lead", label: "Lead", hint: "Only the lead bot answers a message without @mention." },
  { id: "auto", label: "Auto", hint: "A quick model call picks who answers a message without @mention." },
];

const bytes = (s: string) => new TextEncoder().encode(s.trim()).length;

interface GroupInspectorProps {
  room: GroupRoomHandle;
  methods: string[] | null;
  onDisbanded: () => void;
  className?: string;
}

export function GroupInspector({ room, methods, onDisbanded, className }: GroupInspectorProps) {
  const { bots } = useHermes();
  const members = room.room?.members ?? [];
  const offers = (m: string) => !methods || methods.includes(m);
  const modes = room.driver?.routing_modes;
  const routingOptions = ROUTING.filter((r) => !modes || modes.includes(r.id));

  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [notes, setNotes] = useState("");
  const [routing, setRouting] = useState<GroupRouting>("everyone");
  const [lead, setLead] = useState("");
  const [confirmDisband, setConfirmDisband] = useState(false);

  const ctx = room.context;
  useEffect(() => {
    setName(room.room?.name ?? "");
  }, [room.room?.name]);
  useEffect(() => {
    setPurpose(ctx?.purpose ?? "");
    setNotes(ctx?.notes ?? "");
    setRouting(ctx?.routing ?? "everyone");
    setLead(ctx?.lead_member_id ?? "");
  }, [ctx?.purpose, ctx?.notes, ctx?.routing, ctx?.lead_member_id]);
  useEffect(() => setConfirmDisband(false), [room.roomId]);

  if (!room.room) return <div className={clsx("px-4 py-10 text-center text-xs text-ink-faint", className)}>Loading…</div>;

  const nameDirty = name.trim() !== "" && name.trim() !== room.room.name;
  const purposeLen = purpose.trim().replace(/\s+/g, " ").length;
  const notesBytes = bytes(notes);
  const ctxDirty =
    purpose !== (ctx?.purpose ?? "") ||
    notes !== (ctx?.notes ?? "") ||
    routing !== (ctx?.routing ?? "everyone") ||
    (routing === "lead" && lead !== (ctx?.lead_member_id ?? ""));
  const canSaveCtx =
    ctxDirty &&
    purposeLen <= MAX_GROUP_PURPOSE_CHARS &&
    notesBytes <= MAX_GROUP_NOTES_BYTES &&
    (routing !== "lead" || Boolean(lead));

  const saveCtx = () =>
    void room.setContext({
      purpose: purpose.trim(),
      notes: notes.trim(),
      routing,
      ...(routing === "lead" ? { lead_member_id: lead } : {}),
    });

  return (
    <div className={clsx("min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5", className)}>
      <div className="flex flex-col items-center rounded-2xl bg-white px-4 pb-4 pt-5 ring-1 ring-line-soft">
        <GroupAvatarStack members={members} size={64} />
        <div className="mt-3 flex w-full items-center gap-1.5">
          <input
            value={name}
            disabled={!offers("groups.rename")}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && nameDirty) void room.rename(name.trim());
            }}
            aria-label="Group name"
            className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-center text-[15px] font-semibold text-ink hover:bg-surface-soft focus:bg-surface-soft focus:outline-none max-lg:text-base"
          />
          {nameDirty && (
            <button
              type="button"
              onClick={() => void room.rename(name.trim())}
              disabled={room.busy}
              aria-label="Save name"
              className="flex size-7 shrink-0 items-center justify-center rounded-full bg-imsg-blue text-white hover:bg-imsg-blue-dark cursor-pointer"
            >
              <CheckIcon size={14} weight="bold" />
            </button>
          )}
        </div>
        <p className="text-[11.5px] text-ink-faint">{members.length} bots</p>
      </div>

      <section>
        <h3 className="mb-1.5 px-1 text-[11.5px] font-semibold text-ink-dim">Members</h3>
        <div className="rounded-2xl bg-white p-1 ring-1 ring-line-soft">
          {members.map((m) => {
            const busy = room.driver?.member_activity?.some((a) => a.member_id === m.member_id);
            return (
              <div key={m.member_id} className="flex items-center gap-2.5 rounded-xl px-2.5 py-1.5">
                <BotAvatar botName={m.profile} size={28} state={busy ? "working" : "idle"} depth={3} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-medium text-ink">{memberName(m, bots)}</p>
                  <p className="truncate font-mono text-[11px] text-ink-faint">@{m.handle}</p>
                </div>
                {routing === "lead" && lead === m.member_id && (
                  <span className="rounded-full bg-info-bg px-2 py-0.5 text-[10.5px] font-medium text-imsg-blue">Lead</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {offers("groups.context") && (
        <section className="space-y-3">
          <div>
            <h3 className="mb-1.5 px-1 text-[11.5px] font-semibold text-ink-dim">Who answers</h3>
            <div className="flex rounded-xl bg-line p-0.5">
              {routingOptions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRouting(r.id);
                    if (r.id === "lead" && !lead && members[0]) setLead(members[0].member_id);
                  }}
                  className={clsx(
                    "flex-1 rounded-[10px] py-1.5 text-[12px] font-medium transition-colors max-lg:py-2 cursor-pointer",
                    routing === r.id ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 px-1 text-[11px] text-ink-faint">
              {ROUTING.find((r) => r.id === routing)?.hint} An @mention always goes to that bot.
            </p>
            {routing === "lead" && (
              <select
                value={lead}
                onChange={(e) => setLead(e.target.value)}
                aria-label="Lead bot"
                className="mt-2 w-full rounded-xl border border-line-mid bg-white px-3 py-2 text-[12.5px] text-ink focus:outline-none max-lg:text-base"
              >
                {members.map((m) => (
                  <option key={m.member_id} value={m.member_id}>
                    {memberName(m, bots)}
                  </option>
                ))}
              </select>
            )}
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-baseline justify-between px-1">
              <span className="text-[11.5px] font-semibold text-ink-dim">Purpose</span>
              {purposeLen > MAX_GROUP_PURPOSE_CHARS - 100 && (
                <span
                  className={clsx(
                    "text-[10.5px] tabular",
                    purposeLen > MAX_GROUP_PURPOSE_CHARS ? "text-red-600" : "text-ink-faint",
                  )}
                >
                  {purposeLen}/{MAX_GROUP_PURPOSE_CHARS}
                </span>
              )}
            </span>
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="What is this group for?"
              className="w-full rounded-xl border border-line-mid bg-white px-3 py-2 text-[12.5px] text-ink placeholder:text-ink-subtle focus:border-line-heavy focus:outline-none max-lg:text-base"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-baseline justify-between px-1">
              <span className="text-[11.5px] font-semibold text-ink-dim">Shared notes</span>
              <span
                className={clsx(
                  "text-[10.5px] tabular",
                  notesBytes > MAX_GROUP_NOTES_BYTES ? "text-red-600" : "text-ink-faint",
                )}
              >
                {notesBytes}/{MAX_GROUP_NOTES_BYTES}
              </span>
            </span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={5}
              placeholder="Facts every bot in this group should know."
              className="w-full resize-y rounded-xl border border-line-mid bg-white px-3 py-2 text-[12.5px] leading-normal text-ink placeholder:text-ink-subtle focus:border-line-heavy focus:outline-none max-lg:text-base"
            />
          </label>

          <Button variant="primary" className="w-full" disabled={!canSaveCtx || room.busy} onClick={saveCtx}>
            Save settings
          </Button>
        </section>
      )}

      {offers("groups.disband") && (
        <section className="pb-2">
          {confirmDisband ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-[12px] text-red-800">
              <p>Disband this group for good? Bots keep their own chats.</p>
              <div className="mt-2 flex gap-2">
                <Button
                  size="xs"
                  variant="danger"
                  disabled={room.busy}
                  onClick={async () => {
                    const ok = await room.disband();
                    if (ok !== undefined) onDisbanded();
                  }}
                >
                  Disband
                </Button>
                <Button size="xs" onClick={() => setConfirmDisband(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" className="w-full" onClick={() => setConfirmDisband(true)}>
              <TrashIcon size={14} />
              Disband group
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

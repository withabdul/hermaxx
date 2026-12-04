import { useEffect, useRef, useState, type ComponentType } from "react";
import { ArrowClockwiseIcon, CaretLeftIcon, ShieldWarningIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { GroupPendingAction } from "@/hermes/groupTypes";
import type { GroupReply, GroupRoomHandle } from "@/hooks/useGroupRoom";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Button } from "@/components/ui/Ui";
import { GroupAvatarStack } from "./GroupAvatarStack";
import type { GroupComposerProps } from "./GroupComposerParts";
import { GroupTimeline } from "./GroupTimeline";
import { memberName } from "@/lib/groupMembers";

interface GroupChatPaneProps {
  room: GroupRoomHandle;
  methods: string[] | null;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onBack?: () => void;
  Composer: ComponentType<GroupComposerProps>;
}

function ActionCard({
  action,
  name,
  busy,
  onAct,
}: {
  action: GroupPendingAction;
  name: string;
  busy: boolean;
  onAct: (choice?: "once" | "deny") => void;
}) {
  const choices = action.approval?.choices ?? ["once", "deny"];
  const isApproval = action.kind === "approval";
  return (
    <div className="animate-msg rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px]">
      <div className="flex items-center gap-1.5 font-medium text-amber-900">
        <ShieldWarningIcon size={14} className="shrink-0" />
        {isApproval ? `${name} asks for approval` : `${name}'s task stopped before it finished`}
      </div>
      {isApproval && action.approval?.description && (
        <p className="mt-1 text-amber-900/80 wrap-anywhere">{action.approval.description}</p>
      )}
      {isApproval && action.approval?.command && (
        <pre className="mt-1.5 max-h-32 overflow-auto rounded-lg border border-amber-200 bg-white p-2 font-mono text-[11px] text-ink-soft">
          {action.approval.command}
        </pre>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {isApproval ? (
          <>
            {choices.includes("once") && (
              <Button size="xs" variant="primary" disabled={busy} onClick={() => onAct("once")}>
                Allow once
              </Button>
            )}
            {choices.includes("deny") && (
              <Button size="xs" disabled={busy} onClick={() => onAct("deny")}>
                Deny
              </Button>
            )}
          </>
        ) : action.kind === "retry" ? (
          <Button size="xs" variant="primary" disabled={busy} onClick={() => onAct()}>
            <ArrowClockwiseIcon size={12} />
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function GroupChatPane({ room, methods, inspectorOpen, onToggleInspector, onBack, Composer }: GroupChatPaneProps) {
  const { bots } = useHermes();
  const [reply, setReply] = useState<GroupReply | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const members = room.room?.members ?? [];
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const activity = room.driver?.member_activity ?? [];
  const actions = room.driver?.pending_actions ?? [];
  const offers = (m: string) => !methods || methods.includes(m);

  useEffect(() => {
    setReply(null);
    stick.current = true;
  }, [room.roomId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [room.events.length, activity.length, actions.length]);

  return (
    <section className="relative flex min-w-0 flex-1 flex-col bg-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-center bg-linear-to-b from-white via-white/80 to-transparent px-4 pb-6 pt-3 max-lg:pt-[max(0.75rem,env(safe-area-inset-top))]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="pointer-events-auto absolute left-3 flex size-9.5 items-center justify-center rounded-full border border-line bg-white/88 text-ink shadow-[0_6px_24px_-10px_rgba(0,0,0,0.14)] backdrop-blur-md transition-transform duration-150 active:scale-92 cursor-pointer"
          >
            <CaretLeftIcon size={19} weight="bold" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleInspector}
          aria-expanded={inspectorOpen}
          title={inspectorOpen ? "Hide panel" : "Group settings"}
          className="pointer-events-auto inline-flex max-w-xs items-center gap-2 rounded-full border border-line bg-white/88 py-1 pl-1.5 pr-3.5 shadow-[0_6px_24px_-10px_rgba(0,0,0,0.14)] backdrop-blur-md transition-[background-color,box-shadow,transform] duration-150 hover:bg-white active:scale-98 max-lg:max-w-[calc(100%-7rem)] cursor-pointer"
        >
          <GroupAvatarStack members={members} size={26} />
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.015em] text-ink">
            {room.room?.name ?? "Group"}
          </span>
          <span className="shrink-0 text-[11.5px] text-ink-faint">{members.length}</span>
        </button>
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 pb-5 pt-16 max-lg:px-3 max-lg:pt-[calc(env(safe-area-inset-top)+4rem)]"
      >
        <div className="mx-auto max-w-3xl">
          {room.loading && room.events.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-24 text-[12.5px] text-ink-faint">
              <SpinnerGapIcon size={16} className="animate-spin text-imsg-blue" />
              Loading group…
            </div>
          ) : room.error && !room.room ? (
            <div className="py-24 text-center text-[12.5px] text-red-700">{room.error}</div>
          ) : room.events.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <GroupAvatarStack members={members} size={76} />
              <h2 className="mt-4 text-base font-semibold tracking-[-0.02em] text-ink">{room.room?.name}</h2>
              <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                Type <span className="font-mono">@name</span> to ask one bot, or{" "}
                <span className="font-mono">@everyone</span> to ask them all.
              </p>
            </div>
          ) : (
            <GroupTimeline
              events={room.events}
              members={members}
              maxContinues={room.driver?.max_continues}
              busy={room.busy}
              canContinue={offers("groups.continue")}
              onReply={setReply}
              onContinue={(id) => void room.continueDiscussion(id)}
              onStop={() => void room.stop()}
              onDownload={(eventId, att) => void room.download(eventId, att)}
            />
          )}

          {activity.map((a) => {
            const member = byId.get(a.member_id);
            return (
              <div key={`${a.member_id}:${a.thread_id ?? ""}`} className="animate-msg mt-3 flex items-end gap-2 pl-1">
                <BotAvatar botName={member?.profile ?? a.member_id} size={28} state="working" depth={3} />
                <div className="flex flex-col items-start">
                  <span className="mb-0.5 px-3 text-[11px] font-medium text-ink-muted">
                    {memberName(member, bots, a.member_id)}
                    {a.tool ? ` · ${a.tool}` : ""}
                  </span>
                  <div className="imsg-bubble-bot inline-flex items-center gap-1 rounded-[20px] rounded-bl-md bg-imsg-gray px-4 py-3">
                    <span className="typing-dot size-2 rounded-full bg-ink-faint" />
                    <span className="typing-dot size-2 rounded-full bg-ink-faint [animation-delay:160ms]" />
                    <span className="typing-dot size-2 rounded-full bg-ink-faint [animation-delay:320ms]" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="shrink-0 bg-white px-6 pb-4 pt-2 max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {actions.map((action) => (
            <ActionCard
              key={`${action.task_id}:${action.execution_generation}:${action.kind}`}
              action={action}
              name={memberName(byId.get(action.member_id), bots, action.member_id)}
              busy={room.busy}
              onAct={(choice) => void room.act(action, choice)}
            />
          ))}
          <Composer
            members={members}
            disabled={!room.room}
            working={Boolean(room.driver?.working)}
            sending={room.sending}
            canAttach={offers("groups.attachment.upload")}
            reply={reply}
            onClearReply={() => setReply(null)}
            onSend={async (text, attachments) => {
              stick.current = true;
              const ok = await room.send(text, attachments, reply);
              if (ok) setReply(null);
              return ok;
            }}
            onUpload={room.upload}
            onStop={() => void room.stop()}
          />
        </div>
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, type ComponentType } from "react";
import { ArrowClockwiseIcon, CaretLeftIcon, ShieldWarningIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { GroupPendingAction } from "@/hermes/groupTypes";
import { memberName } from "@/lib/groupMembers";
import { buildThreads } from "@/lib/groupThreads";
import type { GroupRoomHandle } from "@/hooks/useGroupRoom";
import { Button } from "@/components/ui/Ui";
import { GroupAvatarStack } from "./GroupAvatarStack";
import type { GroupComposerProps } from "./GroupComposerParts";
import { GroupThreadSummary } from "./GroupThreadSummary";
import { GroupTimeline } from "./GroupTimeline";
import { GroupTypingRow } from "./GroupTypingRow";

interface GroupChatPaneProps {
  room: GroupRoomHandle;
  methods: string[] | null;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onBack?: () => void;
  activeThreadId: string | null;
  onOpenThread: (threadId: string) => void;
  Composer: ComponentType<GroupComposerProps>;
}

function approvalPreview(action: GroupPendingAction) {
  const reqId = (action.request_id ?? action.approval?.request_id ?? "").trim();
  const aReq = action.approval?.request_id?.trim();
  const aPrompt = action.approval?.prompt_id?.trim();
  const idMismatch = (aReq && aReq !== reqId) || (aPrompt && aPrompt !== reqId);
  const rawCmd = (action.approval?.command ?? "").trim();
  const description = (action.approval?.description ?? "").trim();
  const isToolLabel = /^<[^>]+>\s*\([^)]*\)$/.test(rawCmd);
  const isPluginRule = /^<[^>]+>\s*\(plugin approval rule\)$/i.test(rawCmd);
  const command = isToolLabel ? "" : rawCmd;
  const reviewable = Boolean(reqId) && !idMismatch && (Boolean(command) || (isPluginRule && Boolean(description)));
  return { command, description, reviewable };
}

function ActionCard({
  action,
  name,
  busy,
  onAct,
  onRefresh,
}: {
  action: GroupPendingAction;
  name: string;
  busy: boolean;
  onAct: (choice?: "once" | "deny") => void;
  onRefresh: () => void;
}) {
  const choices = Array.isArray(action.approval?.choices) ? action.approval.choices : ["once", "deny"];
  const isApproval = action.kind === "approval";
  const preview = isApproval ? approvalPreview(action) : null;
  const heading = isApproval
    ? `${name} asks for approval`
    : action.kind === "discard"
      ? `${name}'s task is stuck and can be discarded`
      : `${name}'s task stopped before it finished`;
  return (
    <div className="animate-msg rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[12.5px]">
      <div className="flex items-center gap-1.5 font-medium text-amber-900">
        <ShieldWarningIcon size={14} className="shrink-0" />
        {heading}
      </div>
      {isApproval && preview?.description && preview.description !== preview.command && (
        <p className="mt-1 text-amber-900/80 wrap-anywhere">{preview.description}</p>
      )}
      {isApproval && preview?.command && (
        <pre className="mt-1.5 max-h-32 overflow-auto rounded-lg border border-amber-200 bg-white p-2 font-mono text-[11px] text-ink-soft">
          {preview.command}
        </pre>
      )}
      {isApproval && !preview?.reviewable && (
        <p className="mt-1 text-amber-900/80">Approval details are unavailable. Refresh to review before allowing.</p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {isApproval ? (
          <>
            {preview?.reviewable && choices.includes("once") && (
              <Button size="xs" variant="primary" disabled={busy} onClick={() => onAct("once")}>
                Allow once
              </Button>
            )}
            {choices.includes("deny") && (
              <Button size="xs" disabled={busy} onClick={() => onAct("deny")}>
                Deny
              </Button>
            )}
            {!preview?.reviewable && (
              <Button size="xs" disabled={busy} onClick={onRefresh}>
                <ArrowClockwiseIcon size={12} />
                Refresh
              </Button>
            )}
          </>
        ) : action.kind === "retry" ? (
          <Button size="xs" variant="primary" disabled={busy} onClick={() => onAct()}>
            <ArrowClockwiseIcon size={12} />
            Retry
          </Button>
        ) : action.kind === "discard" ? (
          <Button size="xs" variant="danger" disabled={busy} onClick={() => onAct()}>
            Discard
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function GroupChatPane({
  room,
  methods,
  inspectorOpen,
  onToggleInspector,
  onBack,
  activeThreadId,
  onOpenThread,
  Composer,
}: GroupChatPaneProps) {
  const { bots } = useHermes();
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const members = room.room?.members ?? [];
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const activity = room.driver?.member_activity ?? [];
  const actions = room.driver?.pending_actions ?? [];
  const offers = (m: string) => !methods || methods.includes(m);
  const { main, threads, starters } = useMemo(() => buildThreads(room.events), [room.events]);
  const looseActivity = activity.filter((a) => !a.thread_id || !threads.has(a.thread_id));
  const workingIn = (threadId: string) =>
    activity.filter((a) => a.thread_id === threadId).map((a) => a.member_id);

  useEffect(() => {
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
                Each message starts a new thread. Type <span className="font-mono">@name</span> to ask one bot, or{" "}
                <span className="font-mono">@everyone</span> to ask them all.
              </p>
            </div>
          ) : (
            <GroupTimeline
              events={main}
              allEvents={room.events}
              members={members}
              maxContinues={room.driver?.max_continues}
              busy={room.busy}
              canContinue={offers("groups.continue")}
              onReply={(reply) => onOpenThread(reply.threadId)}
              onContinue={(id) => void room.continueDiscussion(id)}
              onStop={() => void room.stop()}
              onDownload={(eventId, att) => void room.download(eventId, att)}
              allowReplySelf
              after={(ev) => {
                const thread = starters.get(ev);
                if (!thread) return null;
                const workingIds = workingIn(thread.id);
                if (thread.replies.length === 0 && workingIds.length === 0 && !thread.paused) return null;
                return (
                  <GroupThreadSummary
                    thread={thread}
                    members={members}
                    workingIds={workingIds}
                    active={thread.id === activeThreadId}
                    onOpen={() => onOpenThread(thread.id)}
                  />
                );
              }}
            />
          )}

          {looseActivity.map((a) => (
            <GroupTypingRow key={`${a.member_id}:${a.thread_id ?? ""}`} activity={a} member={byId.get(a.member_id)} />
          ))}
        </div>
      </div>

      <div className="shrink-0 bg-white px-6 pb-4 pt-2 max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {room.driver?.last_error && (
            <div className="animate-msg rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2 text-[12px] text-red-700 wrap-anywhere">
              {room.driver.last_error}
            </div>
          )}
          {actions.map((action) => (
            <ActionCard
              key={`${action.task_id}:${action.execution_generation}:${action.kind}`}
              action={action}
              name={memberName(byId.get(action.member_id), bots, action.member_id)}
              busy={room.busy}
              onAct={(choice) => void room.act(action, choice)}
              onRefresh={() => void room.refresh()}
            />
          ))}
          <Composer
            members={members}
            disabled={!room.room}
            working={Boolean(room.driver?.working)}
            sending={room.sending}
            canAttach={offers("groups.attachment.upload")}
            reply={null}
            onClearReply={() => {}}
            placeholder={`New thread in ${room.room?.name ?? "group"}…`}
            onSend={async (text, attachments) => {
              stick.current = true;
              return room.send(text, attachments);
            }}
            onUpload={room.upload}
            onStop={() => void room.stop()}
          />
        </div>
      </div>
    </section>
  );
}

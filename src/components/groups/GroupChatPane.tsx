import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  ArrowClockwiseIcon,
  CaretLeftIcon,
  MagnifyingGlassIcon,
  ShieldWarningIcon,
  SpinnerGapIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { GroupPendingAction } from "@/hermes/groupTypes";
import { memberName } from "@/lib/groupMembers";
import {
  buildThreads,
  loadThreadSort,
  saveThreadSort,
  sortAndFilterThreads,
  type ThreadSort,
} from "@/lib/groupThreads";
import type { GroupRoomHandle } from "@/hooks/useGroupRoom";
import { Dropdown, type DropdownOption } from "@/components/ui/Dropdown";
import { Button } from "@/components/ui/Ui";
import { GroupAvatarStack } from "./GroupAvatarStack";
import type { GroupComposerProps } from "./GroupComposerParts";
import { GroupThreadCard } from "./GroupThreadCard";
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

const SORT_OPTIONS: DropdownOption[] = [
  { value: "latest", label: "Latest", hint: "Most recent activity first" },
  { value: "newest", label: "Newest", hint: "Newest thread first" },
  { value: "name", label: "Name", hint: "Alphabetical A–Z" },
];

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
  const [sort, setSort] = useState<ThreadSort>(loadThreadSort);
  const [query, setQuery] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const members = room.room?.members ?? [];
  const byId = useMemo(() => new Map(members.map((m) => [m.member_id, m])), [members]);
  const activity = room.driver?.member_activity ?? [];
  const actions = room.driver?.pending_actions ?? [];
  const offers = (m: string) => !methods || methods.includes(m);

  const { threads } = useMemo(() => buildThreads(room.events), [room.events]);
  const visibleThreads = useMemo(
    () =>
      sortAndFilterThreads(threads.values(), sort, query, (t) =>
        t.memberIds.map((id) => memberName(byId.get(id), bots, id)).join(" "),
      ),
    [threads, sort, query, byId, bots],
  );

  const looseActivity = activity.filter((a) => !a.thread_id || !threads.has(a.thread_id));
  const workingIn = (threadId: string) =>
    activity.filter((a) => a.thread_id === threadId).map((a) => a.member_id);

  useEffect(() => {
    saveThreadSort(sort);
  }, [sort]);

  useEffect(() => {
    setQuery("");
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [room.roomId]);

  const hasThreads = threads.size > 0;

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-white">
      <div className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-line-soft px-3.5 max-lg:h-auto max-lg:min-h-13 max-lg:pb-2 max-lg:pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-1.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to chats"
              className="tactile -ml-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-soft cursor-pointer"
            >
              <CaretLeftIcon size={19} weight="bold" />
            </button>
          )}
          <h1 className="truncate text-[14.5px] font-semibold tracking-[-0.015em] text-ink">
            {room.room?.name ?? "Group"}
          </h1>
        </div>

        <button
          type="button"
          onClick={onToggleInspector}
          aria-expanded={inspectorOpen}
          title="Group settings"
          aria-label="Group settings"
          className="tactile inline-flex shrink-0 items-center gap-1.5 rounded-full border border-transparent p-1 pr-2 transition-colors hover:border-line hover:bg-surface-subtle cursor-pointer"
        >
          <GroupAvatarStack members={members} size={26} />
          <span className="text-[11.5px] font-medium text-ink-muted tabular">{members.length}</span>
        </button>
      </div>

      {hasThreads && (
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line-soft px-3 py-2">
          <label className="relative flex min-w-0 flex-1 items-center">
            <MagnifyingGlassIcon
              size={14}
              className="pointer-events-none absolute left-2.5 text-ink-faint"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter threads…"
              aria-label="Filter threads"
              className="h-8 w-full min-w-0 rounded-lg bg-surface-soft pl-8 pr-7 text-[12.5px] text-ink placeholder:text-ink-subtle focus:bg-white focus:outline-none focus:ring-1 focus:ring-line-strong max-lg:text-base"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear filter"
                className="absolute right-1.5 flex size-5 items-center justify-center rounded-full text-ink-faint hover:bg-line hover:text-ink pointer-coarse:size-7 cursor-pointer"
              >
                <XIcon size={11} weight="bold" />
              </button>
            )}
          </label>
          <Dropdown
            value={sort}
            options={SORT_OPTIONS}
            onChange={(v) => setSort(v as ThreadSort)}
            label="Sort threads"
            align="right"
            variant="toolbar"
          />
        </div>
      )}

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-2.5"
      >
        {room.loading && room.events.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-24 text-[12.5px] text-ink-faint">
            <SpinnerGapIcon size={16} className="animate-spin text-imsg-blue" />
            Loading group…
          </div>
        ) : room.error && !room.room ? (
          <div className="py-24 text-center text-[12.5px] text-red-700">{room.error}</div>
        ) : !hasThreads ? (
          <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
            <GroupAvatarStack members={members} size={72} />
            <h2 className="mt-4 text-base font-semibold tracking-[-0.02em] text-ink">{room.room?.name}</h2>
            <p className="mt-1 max-w-xs text-[13px] text-ink-muted">
              Send a message below to start a thread. Use <span className="font-mono">@name</span> to ask one bot, or{" "}
              <span className="font-mono">@everyone</span> to ask them all.
            </p>
          </div>
        ) : visibleThreads.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <p className="text-[12.5px] text-ink-faint">No threads match “{query.trim()}”.</p>
            <Button size="xs" onClick={() => setQuery("")}>
              Clear filter
            </Button>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-3xl space-y-1">
            {visibleThreads.map((thread) => (
              <GroupThreadCard
                key={thread.id}
                thread={thread}
                members={members}
                workingIds={workingIn(thread.id)}
                active={thread.id === activeThreadId}
                onOpen={() => onOpenThread(thread.id)}
              />
            ))}
          </div>
        )}

        {looseActivity.map((a) => (
          <GroupTypingRow key={`${a.member_id}:${a.thread_id ?? ""}`} activity={a} member={byId.get(a.member_id)} />
        ))}
      </div>

      <div className="shrink-0 bg-white px-3 pb-3 pt-2 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-3xl space-y-2">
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
            placeholder={`Start a thread in ${room.room?.name ?? "group"}…`}
            onSend={async (text, attachments) => {
              const createdId = await room.send(text, attachments);
              if (createdId) {
                setQuery("");
                onOpenThread(createdId);
                return true;
              }
              return false;
            }}
            onUpload={room.upload}
            onStop={() => void room.stop()}
          />
        </div>
      </div>
    </section>
  );
}

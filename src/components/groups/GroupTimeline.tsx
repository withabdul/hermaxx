import { Fragment, type ReactNode } from "react";
import {
  ArrowBendUpLeftIcon,
  FileIcon,
  PlayIcon,
  StopIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { eventMemberId, eventText } from "@/hermes/groups";
import type { GroupAttachment, GroupEvent, GroupMember } from "@/hermes/groupTypes";
import { formatBytes, formatChatSeparator } from "@/lib/format";
import { memberName } from "@/lib/groupMembers";
import { highlightMentions } from "@/lib/mentions";
import type { GroupReply } from "@/hooks/useGroupRoom";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Markdown } from "@/components/ui/Markdown";
import { Button } from "@/components/ui/Ui";

const GAP_MS = 10 * 60 * 1000;
const SHOWN_KINDS = new Set([
  "message.user",
  "message.member",
  "room.routed",
  "room.continued",
  "room.stop_requested",
  "room.activity",
]);

interface GroupTimelineProps {
  events: GroupEvent[];
  members: GroupMember[];
  maxContinues?: number;
  busy: boolean;
  canContinue: boolean;
  onReply: (reply: GroupReply) => void;
  onContinue: (discussionEventId: string) => void;
  onStop: () => void;
  onDownload: (eventId: string, att: GroupAttachment) => void;
  allEvents?: GroupEvent[];
  after?: (ev: GroupEvent) => ReactNode;
  allowReplySelf?: boolean;
}

function Notice({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "err" }) {
  return (
    <div
      className={clsx(
        "my-2 flex justify-center px-4 text-center text-[11.5px]",
        tone === "err" ? "text-red-700" : "text-ink-subtle",
      )}
    >
      <span className="inline-flex max-w-full items-center gap-1.5 wrap-anywhere">{children}</span>
    </div>
  );
}

function Attachments({
  items,
  inverted,
  onOpen,
}: {
  items: GroupAttachment[];
  inverted?: boolean;
  onOpen: (att: GroupAttachment) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {items.map((att, i) => (
        <button
          key={att.attachment_id ?? i}
          type="button"
          onClick={() => onOpen(att)}
          className={clsx(
            "inline-flex max-w-full items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-[11.5px] transition-colors cursor-pointer",
            inverted ? "bg-white/18 text-white hover:bg-white/28" : "bg-white text-ink-soft hover:bg-surface-soft",
          )}
        >
          <FileIcon size={14} className="shrink-0" />
          <span className="truncate">{att.name}</span>
          {att.size ? <span className="shrink-0 opacity-70">{formatBytes(att.size)}</span> : null}
        </button>
      ))}
    </div>
  );
}

function pausedState(events: GroupEvent[], ev: GroupEvent) {
  const index = events.indexOf(ev);
  const discussion = ev.payload.discussion_event_id;
  const thread = ev.payload.thread_id;
  let grants = 0;
  for (const other of events) {
    if (other.kind === "room.continued" && other.payload.discussion_event_id === discussion) grants++;
  }
  const movedOn = events.slice(index + 1).some(
    (e) =>
      e.kind === "room.stop_requested" ||
      (e.kind === "room.continued" && e.payload.discussion_event_id === discussion) ||
      (e.kind === "room.activity" && e.payload.status === "bounded" && e.payload.discussion_event_id === discussion) ||
      (e.kind === "message.user" && (!thread || e.payload.thread_id === thread)),
  );
  return { discussion, grants, movedOn };
}

export function GroupTimeline({
  events,
  members,
  maxContinues = 5,
  busy,
  canContinue,
  onReply,
  onContinue,
  onStop,
  onDownload,
  allEvents,
  after,
  allowReplySelf,
}: GroupTimelineProps) {
  const { bots } = useHermes();
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const handles = members.map((m) => m.handle);
  const shown = events.filter(
    (e) => SHOWN_KINDS.has(e.kind) && (e.kind !== "room.activity" || e.payload.status === "bounded" || e.payload.error || e.payload.reason),
  );
  const author = (e?: GroupEvent) =>
    e?.kind === "message.user" ? "user" : e?.kind === "message.member" ? `m:${eventMemberId(e)}` : null;

  const renderEvent = (ev: GroupEvent, idx: number, hasAfter: boolean) => {
    const prev = shown[idx - 1];
    const next = shown[idx + 1];
    const ts = (ev.created_at ?? 0) * 1000;
    const showTime = ts > 0 && (!prev || ts - (prev.created_at ?? 0) * 1000 > GAP_MS);
    const me = author(ev);
    const first = showTime || author(prev) !== me;
    const last =
      author(next) !== me ||
      Boolean(next?.created_at && (next.created_at - (ev.created_at ?? 0)) * 1000 > GAP_MS) ||
      hasAfter;
    const eventId = ev.event_id ?? String(ev.seq);
    const time = showTime ? (
      <div className="my-4 text-center text-[11px] font-medium text-ink-subtle tabular">{formatChatSeparator(ts)}</div>
    ) : null;

    if (ev.kind === "message.user") {
      const text = eventText(ev);
      return (
        <>
          {time}
          <div className={clsx("animate-msg group flex items-end justify-end gap-1.5 pr-1.5", first ? "mt-3" : "mt-0.75")}>
            {allowReplySelf && (
              <button
                type="button"
                title="Open thread"
                aria-label="Open thread"
                onClick={() =>
                  onReply({
                    threadId: ev.payload.thread_id ?? eventId,
                    name: "You",
                    quote: text.slice(0, 140),
                  })
                }
                className="mb-1 shrink-0 rounded-full p-1 text-ink-subtle opacity-0 transition-opacity hover:bg-surface-soft hover:text-ink-body group-hover:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 cursor-pointer"
              >
                <ArrowBendUpLeftIcon size={13} />
              </button>
            )}
            <div
              className={clsx(
                "imsg-bubble-me min-w-0 max-w-[70%] rounded-[20px] bg-imsg-blue px-4 py-2.5 text-[13.75px] leading-[1.46] text-white max-lg:max-w-[82%]",
                last ? "rounded-br-md imsg-tail-me" : "rounded-r-md",
              )}
            >
              {text && <Markdown content={highlightMentions(text, handles)} inverted />}
              {ev.payload.attachments?.length ? (
                <Attachments items={ev.payload.attachments} inverted onOpen={(a) => onDownload(eventId, a)} />
              ) : null}
            </div>
          </div>
        </>
      );
    }

    if (ev.kind === "message.member") {
      const memberId = eventMemberId(ev);
      const member = memberId ? byId.get(memberId) : undefined;
      const name = memberName(member, bots, ev.actor?.display_name || memberId || "Bot");
      const text = eventText(ev);
      return (
        <>
          {time}
          <div className={clsx("animate-msg group flex items-end gap-2 pl-1", first ? "mt-3" : "mt-0.75")}>
            <span className="w-7 shrink-0">
              {last && <BotAvatar botName={member?.profile ?? memberId ?? "default"} size={28} still depth={3} />}
            </span>
            <div className="flex min-w-0 max-w-[76%] flex-col items-start max-lg:max-w-[84%]">
              {first && <span className="mb-0.5 px-3 text-[11px] font-medium text-ink-muted">{name}</span>}
              <div className="flex min-w-0 max-w-full items-end gap-1.5">
                <div
                  className={clsx(
                    "imsg-bubble-bot min-w-0 rounded-[20px] bg-imsg-gray px-4 py-2.5 text-ink",
                    last ? "rounded-bl-md imsg-tail-bot" : "rounded-l-md",
                  )}
                >
                  {text && <Markdown content={highlightMentions(text, handles)} />}
                  {ev.payload.attachments?.length ? (
                    <Attachments items={ev.payload.attachments} onOpen={(a) => onDownload(eventId, a)} />
                  ) : null}
                </div>
                <button
                  type="button"
                  title={`Reply to ${name}`}
                  aria-label={`Reply to ${name}`}
                  onClick={() =>
                    onReply({
                      threadId: ev.payload.thread_id ?? eventId,
                      handle: member?.handle,
                      name,
                      quote: text.slice(0, 140),
                    })
                  }
                  className="mb-1 shrink-0 rounded-full p-1 text-ink-subtle opacity-0 transition-opacity hover:bg-surface-soft hover:text-ink-body group-hover:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 cursor-pointer"
                >
                  <ArrowBendUpLeftIcon size={13} />
                </button>
              </div>
            </div>
          </div>
        </>
      );
    }

    if (ev.kind === "room.routed") {
      const ids = ev.payload.member_ids ?? [];
      const names = ids.map((id) => memberName(byId.get(id), bots, id));
      return (
        <>
          {time}
          <Notice>
            {ev.payload.fallback || ev.payload.everyone || names.length === 0
              ? "Sent to everyone"
              : `Routed to ${names.join(", ")}`}
          </Notice>
        </>
      );
    }

    if (ev.kind === "room.continued") {
      return (
        <>
          {time}
          <Notice>
            <PlayIcon size={11} weight="fill" /> Discussion continued
          </Notice>
        </>
      );
    }

    if (ev.kind === "room.stop_requested") {
      return (
        <>
          {time}
          <Notice>
            <StopIcon size={11} weight="fill" /> Stopped
          </Notice>
        </>
      );
    }

    if (ev.payload.status === "bounded") {
      const { discussion, grants, movedOn } = pausedState(allEvents ?? events, ev);
      const open = !movedOn && Boolean(discussion);
      const left = maxContinues - grants;
      return (
        <>
          {time}
          <div className="my-3 flex flex-col items-center gap-2 px-4 text-center">
            <span className="text-[11.5px] text-ink-subtle">The bots paused this discussion at its limit.</span>
            {open && (
              <div className="flex gap-2">
                {canContinue && left > 0 && (
                  <Button size="xs" variant="primary" disabled={busy} onClick={() => discussion && onContinue(discussion)}>
                    <PlayIcon size={11} weight="fill" />
                    Continue ({left} left)
                  </Button>
                )}
                <Button size="xs" disabled={busy} onClick={onStop}>
                  End
                </Button>
              </div>
            )}
          </div>
        </>
      );
    }

    const member = ev.payload.member_id ? byId.get(ev.payload.member_id) : undefined;
    return (
      <>
        {time}
        <Notice tone="err">
          <WarningCircleIcon size={12} className="shrink-0" />
          {member ? `${memberName(member, bots)}: ` : ""}
          {String(ev.payload.error || ev.payload.reason)}
        </Notice>
      </>
    );
  };

  return (
    <>
      {shown.map((ev, idx) => {
        const trailing = after?.(ev) ?? null;
        return (
          <Fragment key={ev.seq}>
            {renderEvent(ev, idx, trailing !== null && trailing !== false)}
            {trailing}
          </Fragment>
        );
      })}
    </>
  );
}

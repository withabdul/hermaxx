import { PaperclipIcon, PauseIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { eventMemberId, eventText } from "@/hermes/groups";
import type { GroupMember } from "@/hermes/groupTypes";
import { formatRelativeTime, sanitizePreview } from "@/lib/format";
import { memberName } from "@/lib/groupMembers";
import type { GroupThread } from "@/lib/groupThreads";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface GroupThreadCardProps {
  thread: GroupThread;
  members: GroupMember[];
  workingIds: string[];
  active: boolean;
  onOpen: () => void;
}

export function GroupThreadCard({ thread, members, workingIds, active, onOpen }: GroupThreadCardProps) {
  const { bots, authUser } = useHermes();
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const mine = thread.starter.kind === "message.user";
  const starterMemberId = eventMemberId(thread.starter);
  const starterMember = starterMemberId ? byId.get(starterMemberId) : undefined;
  const userName = authUser?.display_name || authUser?.username || "You";
  const senderName = mine ? userName : memberName(starterMember, bots, starterMemberId ?? "Bot");
  const senderInitials = userName.slice(0, 1).toUpperCase();

  const lastReply = thread.replies[thread.replies.length - 1];
  const lastReplyMemberId = lastReply ? eventMemberId(lastReply) : undefined;
  const lastReplyName = lastReply
    ? lastReply.kind === "message.user"
      ? userName
      : memberName(lastReplyMemberId ? byId.get(lastReplyMemberId) : undefined, bots, lastReplyMemberId ?? "Bot")
    : "";
  const lastReplyPreview = lastReply ? sanitizePreview(eventText(lastReply)) : "";
  const lastReplyAtt = lastReply?.payload.attachments?.[0]?.name;
  const lastReplyBody = lastReplyPreview || (lastReplyAtt ? `Attachment: ${lastReplyAtt}` : "");
  const working = workingIds.length > 0;
  const faces = [...new Set([...thread.memberIds, ...workingIds])].slice(0, 4);
  const count = thread.replies.length;
  const starterText = eventText(thread.starter).trim();
  const starterAttachments = thread.starter.payload.attachments ?? [];

  const workingLabel = working
    ? `${workingIds.map((id) => memberName(byId.get(id), bots, id)).join(", ")} ${workingIds.length > 1 ? "are" : "is"} typing…`
    : "";

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={active ? "true" : undefined}
      className={clsx(
        "flex w-full items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer",
        active ? "bg-surface-soft ring-1 ring-line" : "hover:bg-surface-subtle",
      )}
    >
      <div className="mt-0.5 shrink-0">
        {mine ? (
          <span className="flex size-8 items-center justify-center rounded-full bg-imsg-blue text-[12px] font-semibold text-white">
            {senderInitials}
          </span>
        ) : (
          <BotAvatar
            botName={starterMember?.profile ?? starterMemberId ?? "bot"}
            size={32}
            still
            depth={3}
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold text-ink">{senderName}</span>
          <span className="shrink-0 text-[11.5px] text-ink-faint tabular">
            {formatRelativeTime(thread.starter.created_at)}
          </span>
          {working && <span className="ml-auto size-2 shrink-0 rounded-full bg-imsg-blue animate-pulse" />}
        </div>

        {starterText ? (
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-[1.42] text-ink-body wrap-anywhere">
            {starterText}
          </p>
        ) : starterAttachments.length > 0 ? (
          <p className="mt-0.5 inline-flex max-w-full items-center gap-1 text-[12.5px] text-ink-muted">
            <PaperclipIcon size={12} className="shrink-0" />
            <span className="truncate">{starterAttachments[0].name}</span>
          </p>
        ) : null}

        {lastReply && lastReplyBody && (
          <p className="mt-1.5 truncate border-l-2 border-line-mid pl-2 text-[12px] leading-[1.35] text-ink-muted">
            <span className="font-medium text-ink-soft">{lastReplyName}:</span> {lastReplyBody}
          </p>
        )}

        <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px]">
          {faces.length > 0 && (
            <span className="flex shrink-0 -space-x-1">
              {faces.map((id) => (
                <BotAvatar
                  key={id}
                  botName={byId.get(id)?.profile ?? id}
                  size={16}
                  state={workingIds.includes(id) ? "working" : "idle"}
                  still={!workingIds.includes(id)}
                  depth={2}
                />
              ))}
            </span>
          )}

          {working ? (
            <span className="min-w-0 truncate font-medium text-imsg-blue">{workingLabel}</span>
          ) : count > 0 ? (
            <>
              <span className="shrink-0 font-medium text-ink-soft tabular">
                {count} {count === 1 ? "reply" : "replies"}
              </span>
              {lastReply?.created_at ? (
                <span className="min-w-0 truncate text-ink-faint">
                  Last reply {formatRelativeTime(lastReply.created_at)}
                </span>
              ) : null}
            </>
          ) : thread.paused ? (
            <span className="inline-flex items-center gap-1 text-ink-muted">
              <PauseIcon size={10} weight="fill" />
              Paused
            </span>
          ) : (
            <span className="text-ink-subtle">No replies yet</span>
          )}
        </div>
      </div>
    </button>
  );
}

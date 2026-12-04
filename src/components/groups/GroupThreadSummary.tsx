import { CaretRightIcon, PauseIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { eventMemberId, eventText } from "@/hermes/groups";
import type { GroupMember } from "@/hermes/groupTypes";
import { formatRosterTime } from "@/lib/format";
import { memberName } from "@/lib/groupMembers";
import type { GroupThread } from "@/lib/groupThreads";
import { BotAvatar } from "@/components/avatar/BotAvatar";

interface GroupThreadSummaryProps {
  thread: GroupThread;
  members: GroupMember[];
  workingIds: string[];
  active: boolean;
  onOpen: () => void;
}

export function GroupThreadSummary({ thread, members, workingIds, active, onOpen }: GroupThreadSummaryProps) {
  const { bots } = useHermes();
  const byId = new Map(members.map((m) => [m.member_id, m]));
  const mine = thread.starter.kind === "message.user";
  const last = thread.replies[thread.replies.length - 1];
  const working = workingIds.length > 0;
  const faces = [...new Set([...thread.memberIds, ...workingIds])].slice(0, 4);
  const count = thread.replies.length;

  if (count === 0 && !working && !thread.paused) return null;

  const lastName = last
    ? last.kind === "message.user"
      ? "You"
      : memberName(byId.get(eventMemberId(last) ?? ""), bots, "Bot")
    : "";
  const status = working
    ? `${workingIds.map((id) => memberName(byId.get(id), bots, id)).join(", ")} ${workingIds.length > 1 ? "are" : "is"} typing…`
    : last
      ? `${lastName}: ${eventText(last).replace(/\s+/g, " ")}`
      : "";

  return (
    <div className={clsx("mt-1 flex", mine ? "justify-end pr-1.5" : "pl-10")}>
      <button
        type="button"
        onClick={onOpen}
        className={clsx(
          "group flex max-w-[82%] min-w-0 items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer max-lg:max-w-full",
          active ? "border-imsg-blue/40 bg-info-bg" : "border-line bg-surface-muted hover:bg-surface-soft",
        )}
      >
        <span className="flex shrink-0 -space-x-1.5">
          {faces.map((id) => (
            <BotAvatar
              key={id}
              botName={byId.get(id)?.profile ?? id}
              size={18}
              state={workingIds.includes(id) ? "working" : "idle"}
              still={!workingIds.includes(id)}
              depth={2}
            />
          ))}
        </span>
        <span className="shrink-0 font-semibold text-imsg-blue">
          {count > 0 ? `${count} ${count === 1 ? "reply" : "replies"}` : "Thread"}
        </span>
        {thread.paused && !working && (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-ink-muted">
            <PauseIcon size={10} weight="fill" />
            Paused
          </span>
        )}
        <span className={clsx("min-w-0 truncate", working ? "text-imsg-blue" : "text-ink-muted")}>{status}</span>
        {last?.created_at && !working ? (
          <span className="shrink-0 text-[10.5px] text-ink-faint tabular">{formatRosterTime(last.created_at)}</span>
        ) : null}
        <CaretRightIcon size={10} className="shrink-0 text-ink-faint" />
      </button>
    </div>
  );
}

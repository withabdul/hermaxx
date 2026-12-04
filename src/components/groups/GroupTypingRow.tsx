import { useHermes } from "@/context/HermesContext";
import type { GroupMember, GroupMemberActivity } from "@/hermes/groupTypes";
import { memberName } from "@/lib/groupMembers";
import { BotAvatar } from "@/components/avatar/BotAvatar";

export function GroupTypingRow({ activity, member }: { activity: GroupMemberActivity; member?: GroupMember }) {
  const { bots } = useHermes();
  return (
    <div className="animate-msg mt-3 flex items-end gap-2 pl-1">
      <BotAvatar botName={member?.profile ?? activity.member_id} size={28} state="working" depth={3} />
      <div className="flex flex-col items-start">
        <span className="mb-0.5 px-3 text-[11px] font-medium text-ink-muted">
          {memberName(member, bots, activity.member_id)}
          {activity.tool ? ` · ${activity.tool}` : ""}
        </span>
        <div className="imsg-bubble-bot inline-flex items-center gap-1 rounded-[20px] rounded-bl-md bg-imsg-gray px-4 py-3">
          <span className="typing-dot size-2 rounded-full bg-ink-faint" />
          <span className="typing-dot size-2 rounded-full bg-ink-faint [animation-delay:160ms]" />
          <span className="typing-dot size-2 rounded-full bg-ink-faint [animation-delay:320ms]" />
        </div>
      </div>
    </div>
  );
}

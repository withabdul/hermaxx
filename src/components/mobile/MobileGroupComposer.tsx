import { useGroupComposer } from "@/hooks/useGroupComposer";
import {
  AttachButton,
  AttachmentTray,
  GroupInput,
  GroupSendButton,
  ReplyChip,
  type GroupComposerProps,
} from "@/components/groups/GroupComposerParts";
import { MentionMenu } from "@/components/chat/MentionMenu";

export function MobileGroupComposer(props: GroupComposerProps) {
  const composer = useGroupComposer(props);

  return (
    <div className="relative">
      <MentionMenu mentions={composer.mentions} className="inset-x-0" />
      <div className="rounded-3xl border border-line-mid bg-white p-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors focus-within:border-line-heavy">
        <ReplyChip reply={props.reply} onClear={props.onClearReply} />
        <AttachmentTray composer={composer} />
        <GroupInput
          composer={composer}
          disabled={props.disabled}
          canAttach={props.canAttach}
          placeholder={props.placeholder}
          className="block w-full px-2 text-base"
        />
        <div className="flex items-center gap-1">
          {props.canAttach && <AttachButton composer={composer} disabled={props.disabled} />}
          <span className="min-w-0 flex-1 truncate px-1 text-[11.5px] text-ink-faint">
            {props.members.length} bots · @ to mention
          </span>
          <GroupSendButton composer={composer} working={props.working} sending={props.sending} onStop={props.onStop} />
        </div>
      </div>
    </div>
  );
}

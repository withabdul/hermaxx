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

export function DesktopGroupComposer(props: GroupComposerProps) {
  const composer = useGroupComposer(props);

  return (
    <div className="relative">
      <MentionMenu mentions={composer.mentions} className="w-64" />
      <div className="rounded-[26px] border border-line-mid bg-white px-2 py-1.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors focus-within:border-line-heavy">
        <ReplyChip reply={props.reply} onClear={props.onClearReply} />
        <AttachmentTray composer={composer} />
        <div className="flex items-end gap-2">
          {props.canAttach && <AttachButton composer={composer} disabled={props.disabled} />}
          <GroupInput
            composer={composer}
            disabled={props.disabled}
            canAttach={props.canAttach}
            placeholder={props.placeholder}
            className="min-w-0 flex-1 text-[13.75px]"
          />
          <GroupSendButton composer={composer} working={props.working} sending={props.sending} onStop={props.onStop} />
        </div>
      </div>
    </div>
  );
}

import { XIcon } from "@phosphor-icons/react";
import type { Workspace } from "@/hooks/useWorkspace";
import { GroupThreadView } from "@/components/groups/GroupThreadView";
import { DesktopGroupComposer } from "./DesktopGroupComposer";

export function DesktopThreadPanel({ ws, threadId }: { ws: Workspace; threadId: string }) {
  return (
    <aside className="flex h-full w-96 shrink-0 flex-col border-l border-line bg-white">
      <div className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-line-soft px-3.5">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink">Thread</p>
          <p className="truncate text-[11px] text-ink-faint">{ws.groupRoom.room?.name}</p>
        </div>
        <button
          type="button"
          onClick={ws.closeThread}
          title="Close thread"
          aria-label="Close thread"
          className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
        >
          <XIcon size={16} />
        </button>
      </div>
      <GroupThreadView room={ws.groupRoom} threadId={threadId} methods={ws.groups.methods} Composer={DesktopGroupComposer} />
    </aside>
  );
}

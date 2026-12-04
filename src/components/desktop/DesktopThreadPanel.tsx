import { useMemo } from "react";
import { InfoIcon, XIcon } from "@phosphor-icons/react";
import { buildThreads } from "@/lib/groupThreads";
import type { Workspace } from "@/hooks/useWorkspace";
import { GroupThreadView } from "@/components/groups/GroupThreadView";
import { DesktopGroupComposer } from "./DesktopGroupComposer";

interface DesktopThreadPanelProps {
  ws: Workspace;
  threadId: string;
  onClose: () => void;
}

export function DesktopThreadPanel({ ws, threadId, onClose }: DesktopThreadPanelProps) {
  const thread = useMemo(
    () => buildThreads(ws.groupRoom.events).threads.get(threadId),
    [ws.groupRoom.events, threadId],
  );

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-white">
      <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-line-soft px-4">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold tracking-[-0.015em] text-ink">
            {thread?.title ?? "Thread"}
          </p>
          <p className="truncate text-[11.5px] text-ink-faint">{ws.groupRoom.room?.name ?? "Group"}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={ws.openGroupInspector}
            title="Group settings"
            aria-label="Group settings"
            className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <InfoIcon size={16} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close thread"
            aria-label="Close thread"
            className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <XIcon size={16} />
          </button>
        </div>
      </div>
      <GroupThreadView
        room={ws.groupRoom}
        threadId={threadId}
        methods={ws.groups.methods}
        Composer={DesktopGroupComposer}
      />
    </section>
  );
}

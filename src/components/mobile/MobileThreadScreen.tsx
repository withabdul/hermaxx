import { useMemo } from "react";
import { CaretLeftIcon, InfoIcon } from "@phosphor-icons/react";
import { buildThreads } from "@/lib/groupThreads";
import type { Workspace } from "@/hooks/useWorkspace";
import { GroupThreadView } from "@/components/groups/GroupThreadView";
import { MobileGroupComposer } from "./MobileGroupComposer";

export function MobileThreadScreen({ ws, threadId, onBack }: { ws: Workspace; threadId: string; onBack: () => void }) {
  const thread = useMemo(
    () => buildThreads(ws.groupRoom.events).threads.get(threadId),
    [ws.groupRoom.events, threadId],
  );

  return (
    <div className="animate-modal fixed inset-0 z-30 flex flex-col bg-white">
      <div className="flex shrink-0 items-center gap-2 border-b border-line-soft px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to group"
          className="flex size-9.5 shrink-0 items-center justify-center rounded-full text-ink transition-transform duration-150 active:scale-92 cursor-pointer"
        >
          <CaretLeftIcon size={19} weight="bold" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">
            {thread?.title ?? "Thread"}
          </p>
          <p className="truncate text-[11.5px] text-ink-faint">{ws.groupRoom.room?.name ?? "Group"}</p>
        </div>
        <button
          type="button"
          onClick={ws.openGroupInspector}
          aria-label="Group settings"
          className="flex size-9.5 shrink-0 items-center justify-center rounded-full text-ink-mid transition-transform duration-150 hover:bg-surface-soft hover:text-ink active:scale-92 cursor-pointer"
        >
          <InfoIcon size={19} />
        </button>
      </div>
      <GroupThreadView
        room={ws.groupRoom}
        threadId={threadId}
        methods={ws.groups.methods}
        Composer={MobileGroupComposer}
      />
    </div>
  );
}

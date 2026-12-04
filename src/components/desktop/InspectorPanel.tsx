import { CaretRightIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { Workspace } from "@/hooks/useWorkspace";
import { InspectorActions, InspectorBody } from "@/components/inspector/InspectorBody";
import { ModelPickerPopover } from "@/components/chat/ModelPickerPopover";
import { GroupInspector } from "@/components/groups/GroupInspector";

export function InspectorPanel({ ws, open, onClose }: { ws: Workspace; open: boolean; onClose: () => void }) {
  return (
    // Outer shell animates width (same feel as NavRail); inner aside keeps a fixed width so content does not reflow.
    <div
      inert={!open}
      aria-hidden={!open}
      className={clsx(
        "h-full shrink-0 overflow-hidden transition-[width] duration-200",
        open ? "w-76" : "w-0",
      )}
    >
      <aside className="flex h-full w-76 flex-col border-l border-line bg-inspector">
        <div className="flex h-13 shrink-0 items-center justify-between px-3.5">
          <button
            type="button"
            onClick={onClose}
            title="Collapse panel"
            aria-label="Collapse panel"
            className="tactile flex size-7 items-center justify-center rounded-lg text-ink-mid hover:bg-line-soft hover:text-ink cursor-pointer"
          >
            <CaretRightIcon size={16} />
          </button>
          {ws.groupId ? (
            <span className="text-[13px] font-semibold text-ink">Group info</span>
          ) : (
            <InspectorActions ws={ws} onClose={onClose} />
          )}
        </div>
        {ws.groupId ? (
          <GroupInspector room={ws.groupRoom} methods={ws.groups.methods} onDisbanded={ws.closeGroup} className="pb-6" />
        ) : (
          <InspectorBody ws={ws} open={open} ModelPicker={ModelPickerPopover} className="pb-6" />
        )}
      </aside>
    </div>
  );
}

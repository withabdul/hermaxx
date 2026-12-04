import type { Workspace } from "@/hooks/useWorkspace";
import { InspectorActions, InspectorBody } from "@/components/inspector/InspectorBody";
import { GroupInspector } from "@/components/groups/GroupInspector";
import { BottomSheet } from "./BottomSheet";
import { ModelPickerSheet } from "./ModelPickerSheet";

export function InspectorSheet({ ws, open, onClose }: { ws: Workspace; open: boolean; onClose: () => void }) {
  if (ws.groupId) {
    return (
      <BottomSheet open={open} onClose={onClose} title="Group info">
        <GroupInspector
          room={ws.groupRoom}
          methods={ws.groups.methods}
          onDisbanded={() => {
            onClose();
            ws.closeGroup();
            if (history.state?.hermaxxChat) history.back();
          }}
          className="overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        />
      </BottomSheet>
    );
  }
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Info"
      actions={<InspectorActions ws={ws} onClose={onClose} />}
    >
      <InspectorBody
        ws={ws}
        open={open}
        ModelPicker={ModelPickerSheet}
        className="overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      />
    </BottomSheet>
  );
}

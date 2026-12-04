import type { Workspace } from "@/hooks/useWorkspace";
import { InspectorActions, InspectorBody } from "@/components/inspector/InspectorBody";
import { BottomSheet } from "./BottomSheet";
import { ModelPickerSheet } from "./ModelPickerSheet";

export function InspectorSheet({ ws, open, onClose }: { ws: Workspace; open: boolean; onClose: () => void }) {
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

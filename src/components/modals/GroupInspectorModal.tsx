import type { GroupRoomHandle } from "@/hooks/useGroupRoom";
import { GroupInspector } from "@/components/groups/GroupInspector";
import { ModalFrame } from "@/components/ui/Ui";

interface GroupInspectorModalProps {
  open: boolean;
  room: GroupRoomHandle;
  methods: string[] | null;
  onClose: () => void;
  onDisbanded: () => void;
}

export function GroupInspectorModal({ open, room, methods, onClose, onDisbanded }: GroupInspectorModalProps) {
  const count = room.room?.members?.length ?? 0;
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={room.room?.name ?? "Group info"}
      subtitle={room.room ? `${count} ${count === 1 ? "bot" : "bots"}` : undefined}
      widthClass="max-w-124"
    >
      <GroupInspector
        room={room}
        methods={methods}
        onDisbanded={() => {
          onClose();
          onDisbanded();
        }}
        className="bg-inspector py-4"
      />
    </ModalFrame>
  );
}

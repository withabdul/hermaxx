import { PlusIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { GroupRoom } from "@/hermes/groupTypes";
import { formatRosterTime } from "@/lib/format";
import { GroupAvatarStack } from "./GroupAvatarStack";
import { memberName } from "@/lib/groupMembers";

interface GroupListProps {
  rooms: GroupRoom[];
  activeId: string | null;
  workingId?: string | null;
  onOpen: (roomId: string) => void;
  onNew: () => void;
}

export function GroupList({ rooms, activeId, workingId, onOpen, onNew }: GroupListProps) {
  const { bots } = useHermes();

  return (
    <div className="mb-1">
      <div className="flex items-center justify-between px-2.5 pb-1 pt-0.5">
        <span className="text-[11.5px] font-semibold text-ink-dim">Groups</span>
        <button
          type="button"
          onClick={onNew}
          title="New group"
          aria-label="New group"
          className="flex size-6 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-line hover:text-ink max-lg:size-8 cursor-pointer"
        >
          <PlusIcon size={13} weight="bold" />
        </button>
      </div>

      {rooms.length === 0 ? (
        <button
          type="button"
          onClick={onNew}
          className="w-full rounded-xl px-2.5 py-2 text-left text-xs text-ink-faint transition-colors hover:bg-line-soft cursor-pointer"
        >
          No groups yet. Start one to chat with several bots.
        </button>
      ) : (
        rooms.map((room) => {
          const selected = room.room_id === activeId;
          const working = room.room_id === workingId;
          const names = room.members.map((m) => memberName(m, bots)).join(", ");
          return (
            <button
              key={room.room_id}
              type="button"
              onClick={() => onOpen(room.room_id)}
              className={clsx(
                "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 cursor-pointer",
                selected ? "bg-line-mid" : "hover:bg-line-soft",
              )}
            >
              <GroupAvatarStack members={room.members} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
                    {room.name}
                  </span>
                  {room.updated_at ? (
                    <span className={clsx("shrink-0 text-[11px] tabular", selected ? "text-ink-mid" : "text-ink-faint")}>
                      {formatRosterTime(room.updated_at)}
                    </span>
                  ) : null}
                </div>
                <p
                  className={clsx(
                    "mt-0.5 truncate text-xs leading-[1.35]",
                    working ? "font-medium text-imsg-blue" : selected ? "text-ink-dim" : "text-ink-muted",
                  )}
                >
                  {working ? "Working..." : names}
                </p>
              </div>
            </button>
          );
        })
      )}

      <div className="mx-2.5 mt-1 h-px bg-line" />
    </div>
  );
}

import clsx from "clsx";
import type { GroupMember } from "@/hermes/groupTypes";
import { BotAvatar } from "@/components/avatar/BotAvatar";

export function GroupAvatarStack({
  members,
  size = 38,
  className,
}: {
  members: GroupMember[];
  size?: number;
  className?: string;
}) {
  const shown = members.slice(0, 3);
  const small = Math.round(size * (shown.length > 1 ? 0.62 : 1));
  return (
    <span className={clsx("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      {shown.map((m, i) => (
        <span
          key={m.member_id}
          className="absolute rounded-full bg-white ring-2 ring-white"
          style={
            shown.length === 1
              ? { left: 0, top: 0 }
              : shown.length === 2
                ? { left: i === 0 ? 0 : size - small, top: i === 0 ? 0 : size - small }
                : {
                    left: i === 0 ? (size - small) / 2 : i === 1 ? 0 : size - small,
                    top: i === 0 ? 0 : size - small,
                  }
          }
        >
          <BotAvatar botName={m.profile} size={small} still depth={3} />
        </span>
      ))}
    </span>
  );
}

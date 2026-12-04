import { UsersThreeIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import type { MentionState } from "@/hooks/useMentions";
import { BotAvatar } from "@/components/avatar/BotAvatar";

export function MentionMenu({ mentions, className }: { mentions: MentionState; className?: string }) {
  if (mentions.options.length === 0) return null;
  return (
    <div
      className={clsx(
        "animate-modal absolute bottom-full left-0 z-20 mb-2 max-h-60 overflow-y-auto rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.16)]",
        className,
      )}
    >
      {mentions.options.map((o, i) => (
        <button
          key={o.handle}
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => mentions.insert(o.handle)}
          className={clsx(
            "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[12.5px] pointer-coarse:py-2.5 cursor-pointer",
            i === mentions.pick ? "bg-surface-soft" : "hover:bg-surface-soft",
          )}
        >
          {o.profile ? (
            <BotAvatar botName={o.profile} size={22} still depth={3} />
          ) : (
            <span className="flex size-5.5 items-center justify-center rounded-full bg-line text-ink-mid">
              <UsersThreeIcon size={13} />
            </span>
          )}
          <span className="min-w-0 flex-1 truncate font-medium text-ink">{o.label}</span>
          <span className="shrink-0 font-mono text-[11px] text-ink-faint">@{o.handle}</span>
        </button>
      ))}
    </div>
  );
}

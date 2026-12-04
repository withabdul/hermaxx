import {
  ChatCircleTextIcon,
  PlusIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { SessionInfo } from "@/hermes/types";
import { formatRosterTime, sanitizePreview } from "@/lib/format";

interface BotSessionListProps {
  sessions: SessionInfo[];
  loading: boolean;
  activeSessionId: string | null;
  canonicalId?: string | null;
  onSelect: (sessionId: string) => void;
  onNewSession: () => void;
}

export function BotSessionList({
  sessions,
  loading,
  activeSessionId,
  canonicalId,
  onSelect,
  onNewSession,
}: BotSessionListProps) {
  return (
    <div className="mb-1.5 ml-6 mt-0.5 space-y-0.5 border-l border-line-strong pl-2.5 pr-1">
      {loading ? (
        <div className="flex items-center gap-1.5 px-2 py-1.5 text-[11.5px] text-ink-faint">
          <SpinnerGapIcon size={12} className="animate-spin" />
          <span>Loading threads…</span>
        </div>
      ) : sessions.length === 0 ? (
        <p className="px-2 py-1 text-[11.5px] text-ink-faint">No sessions yet</p>
      ) : (
        <div className="max-h-52 space-y-0.5 overflow-y-auto pr-0.5">
          {sessions.map((s, i) => {
            const isCanon = s.id === canonicalId || s.title === "Bot Chat";
            const active = s.id === activeSessionId;
            const label = isCanon
              ? "Bot Chat"
              : s.title?.trim() || sanitizePreview(s.preview) || s.id;
            const time = formatRosterTime(s.last_active);

            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelect(s.id)}
                // Stagger only the first rows; the rest are below the fold.
                style={{ animationDelay: `${Math.min(i, 7) * 30}ms` }}
                className={clsx(
                  "row-in flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-[background-color,color,box-shadow,scale] duration-150 active:scale-[0.98] cursor-pointer",
                  active
                    ? "bg-white font-medium text-ink shadow-2xs ring-1 ring-line"
                    : "text-ink-dim hover:bg-line-soft hover:text-ink",
                )}
              >
                <span
                  className={clsx(
                    "h-1.5 w-1.5 shrink-0 rounded-full transition-[background-color,scale] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                    active
                      ? "scale-133 bg-imsg-blue"
                      : s.is_active
                        ? "bg-ok"
                        : "bg-zinc-300",
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {!isCanon && s.source && (
                  <span className="shrink-0 font-mono text-[9.5px] text-ink-subtle">
                    {s.source}
                  </span>
                )}
                {isCanon && (
                  <ChatCircleTextIcon size={11} className="shrink-0 text-imsg-blue" />
                )}
                {time && (
                  <span className="shrink-0 text-[10px] text-ink-faint tabular">
                    {time}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={onNewSession}
        style={{ animationDelay: `${Math.min(sessions.length, 8) * 30}ms` }}
        className="row-in group flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[11.5px] font-medium text-ink-muted transition-[background-color,color,scale] duration-150 hover:bg-line-soft hover:text-ink active:scale-[0.98] cursor-pointer"
      >
        <PlusIcon
          size={12}
          className="transition-[rotate] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-90"
        />
        <span>New session</span>
      </button>
    </div>
  );
}

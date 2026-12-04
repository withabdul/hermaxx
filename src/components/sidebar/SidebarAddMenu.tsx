import { useEffect, useRef, useState } from "react";
import { NotePencilIcon, PlusIcon, RobotIcon, UsersThreeIcon } from "@phosphor-icons/react";
import clsx from "clsx";

interface SidebarAddMenuProps {
  activeBotLabel: string;
  canCreateSession: boolean;
  onNewSession: () => void;
  onNewBot: () => void;
  onNewGroup?: () => void;
}

export function SidebarAddMenu({
  activeBotLabel,
  canCreateSession,
  onNewSession,
  onNewBot,
  onNewGroup,
}: SidebarAddMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="New session, bot, or group"
        aria-label="New"
        aria-expanded={open}
        className={clsx(
          "flex size-7 items-center justify-center rounded-lg transition-colors cursor-pointer",
          open
            ? "bg-line text-ink"
            : "text-ink-dim hover:bg-line hover:text-ink",
        )}
      >
        <PlusIcon size={17} weight="regular" />
      </button>

      {open && (
        <div className="animate-modal absolute right-0 top-9 z-30 w-52 overflow-hidden rounded-2xl border border-line-mid bg-white p-1.5 shadow-[0_14px_38px_-12px_rgba(0,0,0,0.18)]">
          <button
            type="button"
            disabled={!canCreateSession}
            onClick={() => {
              setOpen(false);
              onNewSession();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink transition-colors hover:bg-surface-soft disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            <NotePencilIcon size={15} className="shrink-0 text-ink-muted" />
            <div className="min-w-0">
              <p className="font-medium leading-tight">New session</p>
              <p className="truncate text-[11px] text-ink-faint">
                in {activeBotLabel}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onNewBot();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink transition-colors hover:bg-surface-soft cursor-pointer"
          >
            <RobotIcon size={15} className="shrink-0 text-ink-muted" />
            <div className="min-w-0">
              <p className="font-medium leading-tight">New bot</p>
              <p className="text-[11px] text-ink-faint">Create agent profile</p>
            </div>
          </button>

          {onNewGroup && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNewGroup();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink transition-colors hover:bg-surface-soft cursor-pointer"
            >
              <UsersThreeIcon size={15} className="shrink-0 text-ink-muted" />
              <div className="min-w-0">
                <p className="font-medium leading-tight">New group</p>
                <p className="text-[11px] text-ink-faint">Chat with several bots</p>
              </div>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import type { ComponentType } from "react";
import {
  AlarmIcon,
  BooksIcon,
  ChatsCircleIcon,
  GaugeIcon,
  PuzzlePieceIcon,
  SidebarSimpleIcon,
  type IconProps,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";

export type AppView = "chats" | "library" | "plugins" | "routines" | "system";

const ITEMS: Array<{ id: AppView; label: string; icon: ComponentType<IconProps> }> = [
  { id: "chats", label: "Chats", icon: ChatsCircleIcon },
  { id: "library", label: "Library", icon: BooksIcon },
  { id: "plugins", label: "Plugins & Skills", icon: PuzzlePieceIcon },
  { id: "routines", label: "Routines", icon: AlarmIcon },
];

interface NavRailProps {
  view: AppView;
  expanded: boolean;
  onChangeView: (view: AppView) => void;
  onToggleExpanded: () => void;
  onOpenConnection: () => void;
}

export function NavRail({
  view,
  expanded,
  onChangeView,
  onToggleExpanded,
  onOpenConnection,
}: NavRailProps) {
  const { config, authUser, authNeeded, wsState, hostLabel } = useHermes();

  const operatorName =
    config.mode === "demo"
      ? "Demo Sandbox"
      : authUser?.display_name || authUser?.username || authUser?.user_id || (authNeeded ? "Sign in" : hostLabel);
  const initials = operatorName.slice(0, 2).toUpperCase();
  const dotClass =
    config.mode === "demo"
      ? "bg-amber-500"
      : wsState === "open"
        ? "bg-ok"
        : wsState === "connecting" || wsState === "reconnecting"
          ? "bg-amber-500"
          : "bg-red-500";

  const rowClass = (active: boolean) =>
    clsx(
      "flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-[13px] font-medium transition-colors cursor-pointer",
      active ? "bg-white text-ink shadow-xs border border-line-mid" : "text-ink-dim hover:bg-line border border-transparent",
    );

  return (
    <nav
      aria-label="Main"
      className={clsx(
        "flex h-full shrink-0 flex-col border-r border-line bg-rail select-none transition-[width] duration-200",
        expanded ? "w-52" : "w-14",
      )}
    >
      {/* Expand / collapse */}
      <div className="flex h-13 shrink-0 items-center px-2">
        <button
          type="button"
          onClick={onToggleExpanded}
          title={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={expanded}
          className="flex h-9 w-full items-center gap-2.5 rounded-xl px-2.5 text-ink-muted transition-colors hover:bg-line hover:text-ink cursor-pointer"
        >
          <SidebarSimpleIcon size={18} className="shrink-0" />
          {expanded && <span className="truncate text-sm font-semibold tracking-tight text-ink">hermaxx</span>}
        </button>
      </div>

      <div className="flex-1 space-y-1 px-2">
        {ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onChangeView(id)}
            title={expanded ? undefined : label}
            aria-label={label}
            aria-current={view === id ? "page" : undefined}
            className={rowClass(view === id)}
          >
            <Icon size={18} weight={view === id ? "fill" : "regular"} className="shrink-0" />
            {expanded && <span className="truncate">{label}</span>}
          </button>
        ))}
      </div>

      {/* Host system stats, just above the host / account button */}
      <div className="shrink-0 px-2 pb-2">
        <button
          type="button"
          onClick={() => onChangeView("system")}
          title={expanded ? undefined : "System"}
          aria-label="System"
          aria-current={view === "system" ? "page" : undefined}
          className={rowClass(view === "system")}
        >
          <GaugeIcon size={18} weight={view === "system" ? "fill" : "regular"} className="shrink-0" />
          {expanded && <span className="truncate">System</span>}
        </button>
      </div>

      {/* Operator account */}
      <div className="shrink-0 border-t border-line px-2 py-2.5">
        <button
          type="button"
          onClick={onOpenConnection}
          title={expanded ? undefined : operatorName}
          className="flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition-colors hover:bg-line cursor-pointer"
        >
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white">
            {initials}
            <span className={clsx("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-rail", dotClass)} />
          </span>
          {expanded && (
            <>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[#1c1c21]">{operatorName}</span>
              {authNeeded && (
                <span className="rounded-full bg-imsg-blue px-2 py-0.5 text-[10px] font-medium text-white">Login</span>
              )}
            </>
          )}
        </button>
      </div>
    </nav>
  );
}

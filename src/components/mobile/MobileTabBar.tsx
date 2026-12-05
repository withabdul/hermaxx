import type { ComponentType } from "react";
import {
  AlarmIcon,
  BooksIcon,
  ChatsCircleIcon,
  GaugeIcon,
  PuzzlePieceIcon,
  TreeStructureIcon,
  type IconProps,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { AppView } from "@/lib/views";

const TABS: Array<{ id: AppView; label: string; icon: ComponentType<IconProps> }> = [
  { id: "chats", label: "Chats", icon: ChatsCircleIcon },
  { id: "canvas", label: "Canvas", icon: TreeStructureIcon },
  { id: "library", label: "Library", icon: BooksIcon },
  { id: "plugins", label: "Skills", icon: PuzzlePieceIcon },
  { id: "routines", label: "Routines", icon: AlarmIcon },
  { id: "system", label: "System", icon: GaugeIcon },
];

export const TAB_BAR_SPACE = "pb-[calc(env(safe-area-inset-bottom)+5.5rem)]";

interface MobileTabBarProps {
  view: AppView;
  hidden?: boolean;
  onChangeView: (view: AppView) => void;
}

export function MobileTabBar({ view, hidden, onChangeView }: MobileTabBarProps) {
  const index = Math.max(0, TABS.findIndex((t) => t.id === view));

  return (
    <nav
      aria-label="Main"
      inert={hidden}
      className={clsx(
        "fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md select-none transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
        hidden ? "pointer-events-none translate-y-[150%] opacity-0" : "translate-y-0 opacity-100",
      )}
    >
      <div className="relative grid grid-cols-6 rounded-full border border-white/70 bg-white/65 p-1 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl backdrop-saturate-180">
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/6)] rounded-full bg-black/6 transition-transform duration-350 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
          style={{ transform: `translateX(${index * 100}%)` }}
        />
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = id === view;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeView(id)}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "relative flex h-13 flex-col items-center justify-center gap-0.5 rounded-full transition-[color,scale] duration-150 active:scale-92 cursor-pointer",
                active ? "text-imsg-blue" : "text-ink-dim",
              )}
            >
              <Icon size={22} weight={active ? "fill" : "regular"} />
              <span className="text-[10px] font-medium leading-none tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

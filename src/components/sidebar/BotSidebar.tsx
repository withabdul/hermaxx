import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CaretRightIcon,
  MagnifyingGlassIcon,
  PushPinIcon,
  PushPinSlashIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { BotProfile, SessionInfo } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { MAX_PINNED_BOTS, usePinnedBots } from "@/hooks/usePinnedBots";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { AccountAvatar } from "@/components/nav/AccountAvatar";
import { TAB_BAR_SPACE } from "@/components/nav/MobileTabBar";
import { Collapse } from "@/components/ui/Collapse";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import { BotRow } from "./BotRow";
import { BotSessionList } from "./BotSessionList";
import { PinnedBots } from "./PinnedBots";
import { SidebarAddMenu } from "./SidebarAddMenu";

interface BotSidebarProps {
  activeAvatarState: BotLiveState;
  activeSessionId: string | null;
  sessions: SessionInfo[];
  loadingSessions: boolean;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onNewBot: () => void;
  mobile?: boolean;
  onOpenChat?: () => void;
  onOpenConnection?: () => void;
}

export function BotSidebar({
  activeAvatarState,
  activeSessionId,
  sessions,
  loadingSessions,
  onSelectSession,
  onNewSession,
  onNewBot,
  mobile = false,
  onOpenChat,
  onOpenConnection,
}: BotSidebarProps) {
  const {
    bots,
    activeBot,
    activeBotName,
    unreadBots,
    selectBot,
    authNeeded,
  } = useHermes();

  const [search, setSearch] = useState("");
  const [expandedBot, setExpandedBot] = useState<string | null>(activeBotName);

  useEffect(() => {
    setExpandedBot(activeBotName);
  }, [activeBotName]);

  const { pinned, pin, unpin } = usePinnedBots();
  const [menu, setMenu] = useState<{ bot: BotProfile; x: number; y: number } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const openMenu = (bot: BotProfile, point: { x: number; y: number }) =>
    setMenu({ bot, ...point });

  const searching = search.trim() !== "";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return bots;
    return bots.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        formatBotName(b).toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q)),
    );
  }, [bots, search]);

  // Pin order, not roster order. Stale pins (deleted bots) drop out here.
  const pinnedBots = useMemo(
    () =>
      pinned
        .map((name) => bots.find((b) => b.name === name))
        .filter((b): b is BotProfile => Boolean(b)),
    [bots, pinned],
  );
  const pinnedSet = useMemo(() => new Set(pinnedBots.map((b) => b.name)), [pinnedBots]);

  // While searching, everything is a plain row (iMessage hides pins too).
  const listBots = searching ? filtered : filtered.filter((b) => !pinnedSet.has(b.name));
  const showPins = !searching && pinnedBots.length > 0;

  const selectedPinned = showPins && activeBot && pinnedSet.has(activeBot.name) ? activeBot : null;
  const pinnedExpanded = Boolean(selectedPinned && expandedBot === selectedPinned.name);
  const canonFor = (bot: BotProfile) =>
    bot.canonical_session?.resolved_id || bot.canonical_session?.id;

  const toggleOrSelect = (bot: BotProfile) => {
    if (mobile) {
      if (bot.name !== activeBotName) {
        selectBot(bot.name);
        setExpandedBot(bot.name);
      }
      onOpenChat?.();
      return;
    }
    if (bot.name === activeBotName) {
      setExpandedBot((cur) => (cur === bot.name ? null : bot.name));
    } else {
      selectBot(bot.name);
      setExpandedBot(bot.name);
    }
  };

  const menuItems = (bot: BotProfile): ContextMenuItem[] => {
    const isPinned = pinned.includes(bot.name);
    const full = !isPinned && pinned.length >= MAX_PINNED_BOTS;
    return [
      isPinned
        ? {
            id: "unpin",
            label: "Unpin bot",
            icon: <PushPinSlashIcon size={15} />,
            onSelect: () => unpin(bot.name),
          }
        : {
            id: "pin",
            label: "Pin bot",
            icon: <PushPinIcon size={15} />,
            hint: full ? `Max ${MAX_PINNED_BOTS}` : undefined,
            disabled: full,
            onSelect: () => pin(bot.name),
          },
    ];
  };

  return (
    <aside
      className={clsx(
        "flex h-full flex-col select-none",
        mobile ? "min-w-0 flex-1 bg-white" : "w-72 shrink-0 border-r border-line bg-rail",
      )}
    >
      {/* Top bar with title + Add dropdown (New session / New bot) */}
      {mobile ? (
        <div className="shrink-0 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <div className="flex h-11 items-center justify-between">
            <button
              type="button"
              onClick={onOpenConnection}
              aria-label="Connection and account"
              className="-ml-1 rounded-full p-1 transition-transform active:scale-92 cursor-pointer"
            >
              <AccountAvatar ringClass="ring-white" />
            </button>
            <SidebarAddMenu
              activeBotLabel={activeBot ? formatBotName(activeBot) : "Hermes"}
              canCreateSession={Boolean(activeBot)}
              onNewSession={onNewSession}
              onNewBot={onNewBot}
            />
          </div>
          <h1 className="pb-2 text-3xl/tight font-bold tracking-[-0.03em] text-ink">Chats</h1>
        </div>
      ) : (
        <div className="flex h-13 shrink-0 items-center justify-between px-4">
          <span className="text-sm font-semibold tracking-tight text-ink">
            Chats
          </span>
          <SidebarAddMenu
            activeBotLabel={activeBot ? formatBotName(activeBot) : "Hermes"}
            canCreateSession={Boolean(activeBot)}
            onNewSession={onNewSession}
            onNewBot={onNewBot}
          />
        </div>
      )}

      {/* Search field */}
      <div className={clsx("pb-2.5", mobile ? "px-4" : "px-3")}>
        <div className="relative">
          <MagnifyingGlassIcon
            size={14}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="h-8 w-full rounded-[10px] max-lg:h-9 bg-line pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-faint focus:bg-line-mid focus:outline-none"
          />
        </div>
      </div>

      {/* Bot roster */}
      <div
        className={clsx(
          "min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2",
          mobile ? TAB_BAR_SPACE : "pb-2",
        )}
      >
        {showPins && (
          <div className="mb-1">
            <PinnedBots
              bots={pinnedBots}
              activeBotName={activeBotName}
              activeAvatarState={activeAvatarState}
              unreadBots={unreadBots}
              menuBot={menu?.bot.name ?? null}
              onSelect={toggleOrSelect}
              onContextMenu={openMenu}
            />

            <Collapse open={Boolean(selectedPinned)}>
              {selectedPinned && (
                <div className="mx-1 mb-1 rounded-xl bg-white/70 py-1 ring-1 ring-line-soft">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedBot((cur) => (cur === selectedPinned.name ? null : selectedPinned.name))
                    }
                    className="group flex w-full items-center gap-2 px-2.5 py-1 text-left cursor-pointer"
                  >
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-ink-dim transition-colors group-hover:text-ink">
                      {formatBotName(selectedPinned)} sessions
                    </span>
                    <CaretRightIcon
                      size={11}
                      weight="bold"
                      className={clsx(
                        "text-ink-muted transition-[rotate] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
                        pinnedExpanded && "rotate-90",
                      )}
                    />
                  </button>
                  <Collapse open={pinnedExpanded}>
                    <BotSessionList
                      sessions={sessions}
                      loading={loadingSessions}
                      activeSessionId={activeSessionId}
                      canonicalId={canonFor(selectedPinned)}
                      onSelect={onSelectSession}
                      onNewSession={onNewSession}
                    />
                  </Collapse>
                </div>
              )}
            </Collapse>

            {listBots.length > 0 && <div className="mx-2.5 mt-1 h-px bg-line" />}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs text-ink-faint">
            {authNeeded
              ? "Sign in below to load your bots"
              : bots.length === 0
                ? "No bots yet — click + to create"
                : "No matching bots"}
          </div>
        ) : (
          listBots.map((bot) => {
            const isSelected = bot.name === activeBotName;
            const isExpanded = isSelected && expandedBot === bot.name;
            return (
              <div key={bot.name} className={clsx(!searching && pinned.length > 0 && "animate-msg")}>
                <BotRow
                  bot={bot}
                  selected={isSelected}
                  expanded={isExpanded}
                  unread={unreadBots.has(bot.name)}
                  liveState={isSelected ? activeAvatarState : "idle"}
                  onSelect={() => toggleOrSelect(bot)}
                  onToggleExpand={() =>
                    setExpandedBot((cur) => (cur === bot.name ? null : bot.name))
                  }
                  onContextMenu={(point) => openMenu(bot, point)}
                  highlighted={menu?.bot.name === bot.name}
                  pinned={searching && pinnedSet.has(bot.name)}
                />
                <Collapse open={isExpanded}>
                  <BotSessionList
                    sessions={sessions}
                    loading={loadingSessions}
                    activeSessionId={activeSessionId}
                    canonicalId={canonFor(bot)}
                    onSelect={onSelectSession}
                    onNewSession={onNewSession}
                  />
                </Collapse>
              </div>
            );
          })
        )}
      </div>

      {menu && (
        <ContextMenu
          key={`${menu.bot.name}:${menu.x}:${menu.y}`}
          x={menu.x}
          y={menu.y}
          onClose={closeMenu}
          items={menuItems(menu.bot)}
          header={
            <div className="flex items-center gap-2.5">
              <BotAvatar botName={menu.bot.name} size={30} still depth={4} />
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold leading-tight text-ink">
                  {formatBotName(menu.bot)}
                </p>
                <p className="truncate text-[11px] text-ink-faint">
                  {pinnedSet.has(menu.bot.name) ? "Pinned" : menu.bot.name}
                </p>
              </div>
            </div>
          }
        />
      )}
    </aside>
  );
}

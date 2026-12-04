import { useEffect, useMemo, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { BotLiveState } from "@/hermes/rpcTypes";
import type { SessionInfo } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { BotRow } from "./BotRow";
import { BotSessionList } from "./BotSessionList";
import { SidebarAddMenu } from "./SidebarAddMenu";

interface BotSidebarProps {
  activeAvatarState: BotLiveState;
  activeSessionId: string | null;
  sessions: SessionInfo[];
  loadingSessions: boolean;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onNewBot: () => void;
  onOpenBotSettings: () => void;
}

export function BotSidebar({
  activeAvatarState,
  activeSessionId,
  sessions,
  loadingSessions,
  onSelectSession,
  onNewSession,
  onNewBot,
  onOpenBotSettings,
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

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-line bg-rail select-none">
      {/* Top bar with title + Add dropdown (New session / New bot) */}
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

      {/* Search field */}
      <div className="px-3 pb-2.5">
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
            className="h-8 w-full rounded-[10px] bg-[#eaeaee] pl-8 pr-3 text-[13px] text-ink placeholder:text-ink-faint focus:bg-[#e3e3e8] focus:outline-none"
          />
        </div>
      </div>

      {/* Bot roster */}
      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
        {filtered.length === 0 ? (
          <div className="px-3 py-10 text-center text-xs text-ink-faint">
            {authNeeded
              ? "Sign in below to load your bots"
              : bots.length === 0
                ? "No bots yet — click + to create"
                : "No matching bots"}
          </div>
        ) : (
          filtered.map((bot) => {
            const isSelected = bot.name === activeBotName;
            const isExpanded = isSelected && expandedBot === bot.name;
            const canonId =
              bot.canonical_session?.resolved_id || bot.canonical_session?.id;
            return (
              <div key={bot.name}>
                <BotRow
                  bot={bot}
                  selected={isSelected}
                  expanded={isExpanded}
                  unread={unreadBots.has(bot.name)}
                  liveState={isSelected ? activeAvatarState : "idle"}
                  onSelect={() => {
                    if (isSelected) {
                      setExpandedBot((cur) => (cur === bot.name ? null : bot.name));
                    } else {
                      selectBot(bot.name);
                      setExpandedBot(bot.name);
                    }
                  }}
                  onToggleExpand={() =>
                    setExpandedBot((cur) => (cur === bot.name ? null : bot.name))
                  }
                  onContextSettings={onOpenBotSettings}
                />
                {isExpanded && (
                  <BotSessionList
                    sessions={sessions}
                    loading={loadingSessions}
                    activeSessionId={activeSessionId}
                    canonicalId={canonId}
                    onSelect={onSelectSession}
                    onNewSession={onNewSession}
                  />
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

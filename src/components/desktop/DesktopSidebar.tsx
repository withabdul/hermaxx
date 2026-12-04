import type { Workspace } from "@/hooks/useWorkspace";
import { formatBotName } from "@/lib/format";
import { BotRoster } from "@/components/sidebar/BotRoster";
import { SidebarAddMenu } from "@/components/sidebar/SidebarAddMenu";

export function DesktopSidebar({ ws }: { ws: Workspace }) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col select-none border-r border-line bg-rail">
      {/* Top bar with title + Add dropdown (New session / New bot) */}
      <div className="flex h-13 shrink-0 items-center justify-between px-4">
        <span className="text-sm font-semibold tracking-tight text-ink">Chats</span>
        <SidebarAddMenu
          activeBotLabel={ws.activeBot ? formatBotName(ws.activeBot) : "Hermes"}
          canCreateSession={Boolean(ws.activeBot)}
          onNewSession={ws.startNewSession}
          onNewBot={ws.openNewBot}
        />
      </div>
      <BotRoster
        activeAvatarState={ws.chat.avatarState}
        activeSessionId={ws.activeSessionId}
        sessions={ws.botSessions.sessions}
        loadingSessions={ws.botSessions.loading}
        onSelectSession={ws.selectSession}
        onNewSession={ws.startNewSession}
        searchClassName="px-3"
        inputClassName="h-8"
        listClassName="pb-2"
      />
    </aside>
  );
}

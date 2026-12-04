import type { Workspace } from "@/hooks/useWorkspace";
import { formatBotName } from "@/lib/format";
import { BotRoster } from "@/components/sidebar/BotRoster";
import { SidebarAddMenu } from "@/components/sidebar/SidebarAddMenu";
import { GroupList } from "@/components/groups/GroupList";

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
          onNewGroup={ws.groups.supported ? ws.openNewGroup : undefined}
        />
      </div>
      <BotRoster
        activeAvatarState={ws.chat.avatarState}
        activeSessionId={ws.groupId ? null : ws.activeSessionId}
        sessions={ws.botSessions.sessions}
        loadingSessions={ws.botSessions.loading}
        onSelectSession={ws.selectSession}
        onNewSession={ws.startNewSession}
        onPickBot={ws.closeGroup}
        hideSelection={Boolean(ws.groupId)}
        header={
          ws.groups.supported && (
            <GroupList
              rooms={ws.groups.rooms}
              activeId={ws.groupId}
              workingId={ws.groupRoom.driver?.working ? ws.groupId : null}
              onOpen={ws.openGroup}
              onNew={ws.openNewGroup}
            />
          )
        }
        searchClassName="px-3"
        inputClassName="h-8"
        listClassName="pb-2"
      />
    </aside>
  );
}

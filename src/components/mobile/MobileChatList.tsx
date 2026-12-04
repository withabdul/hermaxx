import type { Workspace } from "@/hooks/useWorkspace";
import { formatBotName } from "@/lib/format";
import { AccountAvatar } from "@/components/avatar/AccountAvatar";
import { BotRoster } from "@/components/sidebar/BotRoster";
import { SidebarAddMenu } from "@/components/sidebar/SidebarAddMenu";
import { GroupList } from "@/components/groups/GroupList";
import { TAB_BAR_SPACE } from "./MobileTabBar";

interface MobileChatListProps {
  ws: Workspace;
  onOpenChat: () => void;
}

export function MobileChatList({ ws, onOpenChat }: MobileChatListProps) {
  return (
    <aside className="flex h-full min-w-0 flex-1 flex-col select-none bg-white">
      <div className="shrink-0 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="flex h-11 items-center justify-between">
          <button
            type="button"
            onClick={ws.openConnection}
            aria-label="Connection and account"
            className="-ml-1 rounded-full p-1 transition-transform active:scale-92 cursor-pointer"
          >
            <AccountAvatar ringClass="ring-white" />
          </button>
          <SidebarAddMenu
            activeBotLabel={ws.activeBot ? formatBotName(ws.activeBot) : "Hermes"}
            canCreateSession={Boolean(ws.activeBot)}
            onNewSession={() => {
              ws.startNewSession();
              onOpenChat();
            }}
            onNewBot={ws.openNewBot}
            onNewGroup={ws.groups.supported ? ws.openNewGroup : undefined}
          />
        </div>
        <h1 className="pb-2 text-3xl/tight font-bold tracking-[-0.03em] text-ink">Chats</h1>
      </div>
      <BotRoster
        activeAvatarState={ws.chat.avatarState}
        activeSessionId={ws.groupId ? null : ws.activeSessionId}
        header={
          ws.groups.supported && (
            <GroupList
              rooms={ws.groups.rooms}
              activeId={null}
              workingId={ws.groupRoom.driver?.working ? ws.groupId : null}
              onOpen={(id) => {
                ws.openGroup(id);
                onOpenChat();
              }}
              onNew={ws.openNewGroup}
            />
          )
        }
        sessions={ws.botSessions.sessions}
        loadingSessions={ws.botSessions.loading}
        onSelectSession={(sid) => {
          ws.selectSession(sid);
          onOpenChat();
        }}
        onNewSession={() => {
          ws.startNewSession();
          onOpenChat();
        }}
        onOpenBot={() => {
          ws.openBotChat();
          onOpenChat();
        }}
        searchClassName="px-4"
        inputClassName="h-9"
        listClassName={TAB_BAR_SPACE}
      />
    </aside>
  );
}

import type { Workspace } from "@/hooks/useWorkspace";
import { formatBotName } from "@/lib/format";
import { AccountAvatar } from "@/components/avatar/AccountAvatar";
import { BotRoster } from "@/components/sidebar/BotRoster";
import { SidebarAddMenu } from "@/components/sidebar/SidebarAddMenu";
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
          />
        </div>
        <h1 className="pb-2 text-3xl/tight font-bold tracking-[-0.03em] text-ink">Chats</h1>
      </div>
      <BotRoster
        activeAvatarState={ws.chat.avatarState}
        activeSessionId={ws.activeSessionId}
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

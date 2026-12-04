import { useEffect, useState } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import type { AppView } from "@/lib/views";
import { WorkspaceChat } from "@/components/chat/WorkspaceChat";
import { WorkspacePages } from "@/components/pages/WorkspacePages";
import { InspectorSheet } from "./InspectorSheet";
import { MobileChatList } from "./MobileChatList";
import { MobileComposer } from "./MobileComposer";
import { MobileGroupComposer } from "./MobileGroupComposer";
import { MobileTabBar } from "./MobileTabBar";

export default function MobileShell({ ws }: { ws: Workspace }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const botName = ws.activeBot?.name;

  useEffect(() => {
    setSheetOpen(false);
  }, [botName]);

  useEffect(() => {
    const onPop = () => {
      setChatOpen(false);
      setSheetOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openChat = () => {
    setChatOpen(true);
    if (!history.state?.hermaxxChat) history.pushState({ hermaxxChat: true }, "");
  };
  const groupId = ws.groupId;
  useEffect(() => {
    if (!groupId) return;
    setChatOpen(true);
    if (!history.state?.hermaxxChat) history.pushState({ hermaxxChat: true }, "");
  }, [groupId]);

  const closeChat = () => {
    setSheetOpen(false);
    if (history.state?.hermaxxChat) history.back();
    else setChatOpen(false);
  };

  const openView = (view: AppView, bot?: string) => {
    setSheetOpen(false);
    ws.openView(view, bot);
  };
  const shellWs: Workspace = { ...ws, openView };

  return (
    <>
      <MobileTabBar
        view={ws.view}
        hidden={ws.view === "chats" && chatOpen}
        onChangeView={(v) => openView(v)}
      />

      <WorkspacePages ws={shellWs} />

      {ws.view === "chats" && (
        <>
          {chatOpen ? (
            <WorkspaceChat
              ws={shellWs}
              inspectorOpen={sheetOpen}
              onToggleInspector={() => setSheetOpen((v) => !v)}
              onBack={closeChat}
              Composer={MobileComposer}
              GroupComposer={MobileGroupComposer}
            />
          ) : (
            <MobileChatList ws={shellWs} onOpenChat={openChat} />
          )}
          <InspectorSheet ws={shellWs} open={sheetOpen} onClose={() => setSheetOpen(false)} />
        </>
      )}
    </>
  );
}

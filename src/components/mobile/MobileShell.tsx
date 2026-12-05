import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import type { AppView } from "@/lib/views";
import { WorkspaceChat } from "@/components/chat/WorkspaceChat";
import { WorkspacePages } from "@/components/pages/WorkspacePages";
import { InspectorSheet } from "./InspectorSheet";
import { MobileChatList } from "./MobileChatList";
import { MobileComposer } from "./MobileComposer";
import { MobileGroupComposer } from "./MobileGroupComposer";
import { MobileTabBar } from "./MobileTabBar";
import { MobileThreadScreen } from "./MobileThreadScreen";

const MobileCanvasWorkspace = lazy(() => import("./MobileCanvasWorkspace"));

export default function MobileShell({ ws }: { ws: Workspace }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const botName = ws.activeBot?.name;
  const { closeThread } = ws;

  useEffect(() => {
    setSheetOpen(false);
  }, [botName]);

  useEffect(() => {
    const onPop = () => {
      const state = history.state as { hermaxxChat?: boolean; hermaxxThread?: boolean } | null;
      if (!state?.hermaxxThread) closeThread();
      if (!state?.hermaxxChat) {
        setChatOpen(false);
        setSheetOpen(false);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [closeThread]);

  const openChat = () => {
    setChatOpen(true);
    if (!history.state?.hermaxxChat) history.pushState({ hermaxxChat: true }, "");
  };
  const groupId = ws.groupId;
  const prevGroupId = useRef<string | null>(groupId);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  useEffect(() => {
    const prev = prevGroupId.current;
    prevGroupId.current = groupId;
    if (groupId) {
      setChatOpen(true);
      if (!history.state?.hermaxxChat) history.pushState({ hermaxxChat: true }, "");
      return;
    }
    if (prev && chatOpenRef.current) {
      setChatOpen(false);
      setSheetOpen(false);
      if (history.state?.hermaxxThread) history.go(-2);
      else if (history.state?.hermaxxChat) history.back();
    }
  }, [groupId]);

  const closeChat = () => {
    setSheetOpen(false);
    if (history.state?.hermaxxChat) history.back();
    else setChatOpen(false);
  };

  const openThread = (threadId: string) => {
    setSheetOpen(false);
    ws.openThread(threadId);
    if (!history.state?.hermaxxThread) history.pushState({ hermaxxChat: true, hermaxxThread: true }, "");
  };
  const closeThreadScreen = () => {
    if (history.state?.hermaxxThread) history.back();
    else closeThread();
  };

  const openView = (view: AppView, bot?: string) => {
    setSheetOpen(false);
    ws.openView(view, bot);
  };
  const shellWs: Workspace = { ...ws, openView };
  const threadId = chatOpen && ws.groupId ? ws.groupThreadId : null;

  return (
    <>
      <MobileTabBar
        view={ws.view}
        hidden={(ws.view === "chats" && chatOpen) || (ws.view === "canvas" && canvasOpen)}
        onChangeView={(v) => openView(v)}
      />

      <WorkspacePages ws={shellWs} />

      {ws.view === "canvas" && (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center bg-canvas-bg text-xs text-ink-muted">
              Loading canvas...
            </div>
          }
        >
          <MobileCanvasWorkspace ws={shellWs} onBoardOpenChange={setCanvasOpen} />
        </Suspense>
      )}

      {ws.view === "chats" && (
        <>
          {chatOpen ? (
            <WorkspaceChat
              ws={shellWs}
              inspectorOpen={ws.groupId ? ws.groupInspectorOpen : sheetOpen}
              onToggleInspector={() => {
                if (ws.groupId) ws.openGroupInspector();
                else setSheetOpen((v) => !v);
              }}
              onBack={closeChat}
              Composer={MobileComposer}
              GroupComposer={MobileGroupComposer}
              onOpenThread={openThread}
            />
          ) : (
            <MobileChatList ws={shellWs} onOpenChat={openChat} />
          )}
          {threadId && <MobileThreadScreen ws={shellWs} threadId={threadId} onBack={closeThreadScreen} />}
          {!ws.groupId && <InspectorSheet ws={shellWs} open={sheetOpen} onClose={() => setSheetOpen(false)} />}
        </>
      )}
    </>
  );
}

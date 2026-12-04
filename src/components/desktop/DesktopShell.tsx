import { useEffect, useState } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import { WorkspaceChat } from "@/components/chat/WorkspaceChat";
import { WorkspacePages } from "@/components/pages/WorkspacePages";
import { DesktopComposer } from "./DesktopComposer";
import { DesktopGroupComposer } from "./DesktopGroupComposer";
import { DesktopSidebar } from "./DesktopSidebar";
import { DesktopThreadPanel } from "./DesktopThreadPanel";
import { InspectorPanel } from "./InspectorPanel";
import { NavRail } from "./NavRail";

const RAIL_KEY = "hermaxx.navRailExpanded";

export default function DesktopShell({ ws }: { ws: Workspace }) {
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [railExpanded, setRailExpanded] = useState(() => localStorage.getItem(RAIL_KEY) === "1");

  useEffect(() => {
    localStorage.setItem(RAIL_KEY, railExpanded ? "1" : "0");
  }, [railExpanded]);

  const threadId = ws.groupId ? ws.groupThreadId : null;

  return (
    <>
      <NavRail
        view={ws.view}
        expanded={railExpanded}
        onChangeView={(v) => ws.openView(v)}
        onToggleExpanded={() => setRailExpanded((v) => !v)}
        onOpenConnection={ws.openConnection}
      />

      <WorkspacePages ws={ws} />

      {ws.view === "chats" && (
        <>
          <DesktopSidebar ws={ws} />
          <WorkspaceChat
            ws={ws}
            inspectorOpen={inspectorOpen && !threadId}
            onToggleInspector={() => {
              if (threadId) {
                ws.closeThread();
                setInspectorOpen(true);
              } else setInspectorOpen((v) => !v);
            }}
            Composer={DesktopComposer}
            GroupComposer={DesktopGroupComposer}
            onOpenThread={ws.openThread}
          />
          {threadId ? (
            <DesktopThreadPanel ws={ws} threadId={threadId} />
          ) : (
            <InspectorPanel ws={ws} open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
          )}
        </>
      )}
    </>
  );
}

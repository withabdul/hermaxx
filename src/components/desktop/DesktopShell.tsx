import { lazy, Suspense, useEffect, useState } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import { WorkspaceChat } from "@/components/chat/WorkspaceChat";
import { WorkspacePages } from "@/components/pages/WorkspacePages";
import { DesktopComposer } from "./DesktopComposer";
import { DesktopGroupComposer } from "./DesktopGroupComposer";
import { DesktopGroupWorkspace } from "./DesktopGroupWorkspace";
import { DesktopSidebar } from "./DesktopSidebar";
import { InspectorPanel } from "./InspectorPanel";
import { NavRail } from "./NavRail";

const DesktopCanvasWorkspace = lazy(() => import("./DesktopCanvasWorkspace"));

const RAIL_KEY = "hermaxx.navRailExpanded";

export default function DesktopShell({ ws }: { ws: Workspace }) {
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [railExpanded, setRailExpanded] = useState(() => localStorage.getItem(RAIL_KEY) === "1");

  useEffect(() => {
    localStorage.setItem(RAIL_KEY, railExpanded ? "1" : "0");
  }, [railExpanded]);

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

      {ws.view === "canvas" && (
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center bg-canvas-bg text-xs text-ink-muted">
              Loading canvas...
            </div>
          }
        >
          <DesktopCanvasWorkspace ws={ws} />
        </Suspense>
      )}

      {ws.view === "chats" && (
        <>
          <DesktopSidebar ws={ws} />
          {ws.groupId ? (
            <DesktopGroupWorkspace ws={ws} />
          ) : (
            <>
              <WorkspaceChat
                ws={ws}
                inspectorOpen={inspectorOpen}
                onToggleInspector={() => setInspectorOpen((v) => !v)}
                Composer={DesktopComposer}
                GroupComposer={DesktopGroupComposer}
                onOpenThread={ws.openThread}
              />
              <InspectorPanel ws={ws} open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
            </>
          )}
        </>
      )}
    </>
  );
}

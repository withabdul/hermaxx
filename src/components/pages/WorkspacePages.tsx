import type { Workspace } from "@/hooks/useWorkspace";
import { LibraryPage } from "./LibraryPage";
import { PluginsPage } from "./PluginsPage";
import { RoutinesPage } from "./RoutinesPage";
import { SystemPage } from "./SystemPage";

export function WorkspacePages({ ws }: { ws: Workspace }) {
  switch (ws.view) {
    case "library":
      return <LibraryPage />;
    case "plugins":
      return (
        <PluginsPage bot={ws.pluginsBot || ws.activeBot?.name || ""} onChangeBot={ws.setPluginsBot} />
      );
    case "routines":
      return <RoutinesPage filter={ws.routinesFilter} onChangeFilter={ws.setRoutinesFilter} />;
    case "system":
      return <SystemPage />;
    default:
      return null;
  }
}

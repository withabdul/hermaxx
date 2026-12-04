import { lazy, Suspense } from "react";
import { HermesProvider, useHermes } from "@/context/HermesContext";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useWorkspace } from "@/hooks/useWorkspace";
import { BotSettingsModal } from "@/components/modals/BotSettingsModal";
import { ConnectionModal } from "@/components/modals/ConnectionModal";
import { GroupInspectorModal } from "@/components/modals/GroupInspectorModal";
import { NewBotModal } from "@/components/modals/NewBotModal";
import { NewGroupModal } from "@/components/modals/NewGroupModal";
import { RoutineModal } from "@/components/modals/RoutineModal";
import { ToastStack } from "@/components/modals/ToastStack";

const DesktopShell = lazy(() => import("@/components/desktop/DesktopShell"));
const MobileShell = lazy(() => import("@/components/mobile/MobileShell"));

function BotWorkspace() {
  const { toasts, dismissToast } = useHermes();
  const isMobile = useIsMobile();
  const ws = useWorkspace();

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-white text-ink">
      <Suspense fallback={null}>
        {isMobile ? <MobileShell ws={ws} /> : <DesktopShell ws={ws} />}
      </Suspense>

      <ConnectionModal open={ws.connectionOpen} onClose={ws.closeConnection} />
      <NewBotModal open={ws.newBotOpen} onClose={ws.closeNewBot} />
      <NewGroupModal open={ws.newGroupOpen} groups={ws.groups} onClose={ws.closeNewGroup} onCreated={ws.openGroup} />
      <GroupInspectorModal
        open={ws.groupInspectorOpen && Boolean(ws.groupId)}
        room={ws.groupRoom}
        methods={ws.groups.methods}
        onClose={ws.closeGroupInspector}
        onDisbanded={ws.closeGroup}
      />
      <BotSettingsModal
        open={ws.botSettingsOpen}
        bot={ws.activeBot}
        initialTab={ws.botSettingsTab}
        onClose={ws.closeBotSettings}
        onPersonaSaved={ws.bumpSoulVersion}
      />
      <RoutineModal
        open={ws.routineModal.open}
        job={ws.routineModal.job}
        targets={ws.routines.targets}
        onClose={ws.closeRoutine}
        onSave={ws.routines.save}
      />
      <ToastStack items={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export function App() {
  return (
    <HermesProvider>
      <BotWorkspace />
    </HermesProvider>
  );
}

export default App;

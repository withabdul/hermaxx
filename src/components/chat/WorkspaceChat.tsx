import type { ComponentType } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import type { ComposerProps } from "./ComposerParts";
import { ChatPane } from "./ChatPane";

interface WorkspaceChatProps {
  ws: Workspace;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onBack?: () => void;
  Composer: ComponentType<ComposerProps>;
}

export function WorkspaceChat({ ws, inspectorOpen, onToggleInspector, onBack, Composer }: WorkspaceChatProps) {
  const { chat } = ws;
  return (
    <ChatPane
      messages={chat.messages}
      loading={chat.loading}
      streaming={chat.streaming}
      avatarState={chat.avatarState}
      activeRequests={chat.activeRequests}
      inspectorOpen={inspectorOpen}
      onToggleInspector={onToggleInspector}
      onBack={onBack}
      Composer={Composer}
      onSend={(text) => void chat.sendMessage(text)}
      onStop={() => void chat.interrupt()}
      sessionModel={chat.sessionModel}
      onSwitchModel={chat.switchModel}
      hasSession={ws.hasSession}
      contextUsage={chat.contextUsage}
      onStartFresh={ws.startNewSession}
      onOpenBotSettings={() => ws.openBotSettings()}
      onOpenConnection={ws.openConnection}
    />
  );
}

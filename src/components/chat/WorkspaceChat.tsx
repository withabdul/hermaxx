import type { Workspace } from "@/hooks/useWorkspace";
import { ChatPane } from "./ChatPane";

interface WorkspaceChatProps {
  ws: Workspace;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onBack?: () => void;
}

export function WorkspaceChat({ ws, inspectorOpen, onToggleInspector, onBack }: WorkspaceChatProps) {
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

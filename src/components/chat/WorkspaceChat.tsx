import type { ComponentType } from "react";
import type { Workspace } from "@/hooks/useWorkspace";
import { GroupChatPane } from "@/components/groups/GroupChatPane";
import type { GroupComposerProps } from "@/components/groups/GroupComposerParts";
import type { ComposerProps } from "./ComposerParts";
import { ChatPane } from "./ChatPane";

interface WorkspaceChatProps {
  ws: Workspace;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onBack?: () => void;
  Composer: ComponentType<ComposerProps>;
  GroupComposer: ComponentType<GroupComposerProps>;
  onOpenThread: (threadId: string) => void;
}

export function WorkspaceChat({
  ws,
  inspectorOpen,
  onToggleInspector,
  onBack,
  Composer,
  GroupComposer,
  onOpenThread,
}: WorkspaceChatProps) {
  const { chat } = ws;
  if (ws.groupId) {
    return (
      <GroupChatPane
        room={ws.groupRoom}
        methods={ws.groups.methods}
        inspectorOpen={inspectorOpen}
        onToggleInspector={onToggleInspector}
        onBack={onBack}
        activeThreadId={ws.groupThreadId}
        onOpenThread={onOpenThread}
        Composer={GroupComposer}
      />
    );
  }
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

import { useCallback, useState } from "react";
import { SidebarSimpleIcon, XIcon } from "@phosphor-icons/react";
import { BoardListPanel } from "@/components/canvas/BoardListPanel";
import { CanvasBotPanel } from "@/components/canvas/CanvasBotPanel";
import { CanvasMcpModal } from "@/components/canvas/CanvasMcpModal";
import { CanvasStage } from "@/components/canvas/CanvasStage";
import { useHermes } from "@/context/HermesContext";
import { useCanvasBoard } from "@/hooks/useCanvasBoard";
import { useCanvasBoards } from "@/hooks/useCanvasBoards";
import type { Workspace } from "@/hooks/useWorkspace";

export default function DesktopCanvasWorkspace({ ws }: { ws: Workspace }) {
  const { pushToast } = useHermes();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [botOpen, setBotOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

  const boardsState = useCanvasBoards();

  const onExternalUpdate = useCallback(
    (actor?: string) => {
      pushToast({
        tone: "info",
        title: `${actor || "Hermes"} updated canvas`,
      });
      void boardsState.refreshStatus();
    },
    [boardsState.refreshStatus, pushToast],
  );

  const boardState = useCanvasBoard(boardsState.client, boardsState.activeBoardId, {
    onExternalUpdate,
    onBoardChanged: () => void boardsState.reload(),
  });

  const handleAskBotNodes = useCallback((nodeIds: string[]) => {
    setSelectedNodeIds(nodeIds);
    setBotOpen(true);
  }, []);

  const handleImport = useCallback(
    (payload: Parameters<typeof boardState.importJson>[0]) => {
      const ok = boardState.importJson(payload);
      pushToast({
        tone: ok ? "ok" : "err",
        title: ok ? "Canvas imported" : "Invalid canvas JSON file",
      });
      return ok;
    },
    [boardState, pushToast],
  );

  return (
    <div className="flex h-full min-w-0 flex-1 overflow-hidden">
      {sidebarOpen && (
        <aside className="h-full w-68 shrink-0 border-r border-line">
          <BoardListPanel
            boards={boardsState.boards}
            activeBoardId={boardsState.activeBoardId}
            loading={boardsState.loading}
            mcpStatus={boardsState.mcpStatus}
            onSelectBoard={(id) => {
              setSelectedNodeIds([]);
              void boardsState.selectBoard(id);
            }}
            onCreateBoard={(input) => void boardsState.createBoard(input)}
            onRenameBoard={(id, title) => void boardsState.renameBoard(id, title)}
            onDuplicateBoard={(id) => void boardsState.duplicateBoard(id)}
            onDeleteBoard={(id) => void boardsState.deleteBoard(id)}
            onOpenMcp={() => setMcpOpen(true)}
          />
        </aside>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col">
        {boardState.board ? (
          <CanvasStage
            key={boardState.board.id}
            board={boardState.board}
            saving={boardState.saving}
            highlightedNodeIds={boardState.highlightedNodeIds}
            canUndo={boardState.canUndo}
            canRedo={boardState.canRedo}
            mcpStatus={boardsState.mcpStatus}
            botOpen={botOpen}
            selectedNodeIds={selectedNodeIds}
            onSelectionChange={setSelectedNodeIds}
            onChangeElements={boardState.setElements}
            onChangeViewport={boardState.setViewport}
            onChangeTitle={boardState.setTitle}
            onUndo={boardState.undo}
            onRedo={boardState.redo}
            onLayout={(dir, rootId) => void boardState.runLayout(dir, rootId)}
            onImportJson={handleImport}
            onOpenMcp={() => setMcpOpen(true)}
            onToggleBot={() => setBotOpen((v) => !v)}
            onAskBotNodes={handleAskBotNodes}
            leadingSlot={
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                title={sidebarOpen ? "Hide boards" : "Show boards"}
                aria-label={sidebarOpen ? "Hide boards" : "Show boards"}
                className="tactile flex size-7 items-center justify-center rounded-lg text-ink-dim hover:bg-surface-soft hover:text-ink cursor-pointer"
              >
                <SidebarSimpleIcon size={16} />
              </button>
            }
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-canvas-bg text-xs text-ink-muted">
            {boardState.loading || boardsState.loading
              ? "Loading canvas..."
              : "Select or create a board to start."}
          </div>
        )}
      </div>

      {botOpen && boardState.board && (
        <aside className="flex h-full w-84 shrink-0 flex-col border-l border-line bg-inspector">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-3.5">
            <span className="text-[13px] font-semibold text-ink">Canvas Assistant</span>
            <button
              type="button"
              onClick={() => setBotOpen(false)}
              aria-label="Close assistant"
              className="tactile flex size-7 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-soft hover:text-ink cursor-pointer"
            >
              <XIcon size={15} />
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <CanvasBotPanel
              ws={ws}
              board={boardState.board}
              selectedNodeIds={selectedNodeIds}
              onClearSelection={() => setSelectedNodeIds([])}
              onOpenMcp={() => setMcpOpen(true)}
            />
          </div>
        </aside>
      )}

      <CanvasMcpModal
        open={mcpOpen}
        onClose={() => setMcpOpen(false)}
        mcpStatus={boardsState.mcpStatus}
        activeBoardId={boardsState.activeBoardId}
        onRefreshStatus={boardsState.refreshStatus}
      />
    </div>
  );
}

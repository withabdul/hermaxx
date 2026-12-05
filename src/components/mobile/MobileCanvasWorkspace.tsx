import { useCallback, useEffect, useState } from "react";
import { CaretLeftIcon, XIcon } from "@phosphor-icons/react";
import { BoardListPanel } from "@/components/canvas/BoardListPanel";
import { CanvasBotPanel } from "@/components/canvas/CanvasBotPanel";
import { CanvasMcpModal } from "@/components/canvas/CanvasMcpModal";
import { CanvasStage } from "@/components/canvas/CanvasStage";
import { useHermes } from "@/context/HermesContext";
import { useCanvasBoard } from "@/hooks/useCanvasBoard";
import { useCanvasBoards } from "@/hooks/useCanvasBoards";
import type { Workspace } from "@/hooks/useWorkspace";
import { BottomSheet } from "./BottomSheet";
import { TAB_BAR_SPACE } from "./MobileTabBar";

export default function MobileCanvasWorkspace({
  ws,
  onBoardOpenChange,
}: {
  ws: Workspace;
  onBoardOpenChange: (open: boolean) => void;
}) {
  const { pushToast } = useHermes();
  const [boardOpen, setBoardOpen] = useState(false);
  const [botOpen, setBotOpen] = useState(false);
  const [mcpOpen, setMcpOpen] = useState(false);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);

  const boardsState = useCanvasBoards();

  useEffect(() => {
    onBoardOpenChange(boardOpen);
    return () => onBoardOpenChange(false);
  }, [boardOpen, onBoardOpenChange]);

  useEffect(() => {
    const onPop = () => {
      const state = history.state as { hermaxxCanvas?: boolean } | null;
      if (!state?.hermaxxCanvas) {
        setBoardOpen(false);
        setBotOpen(false);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openBoardScreen = useCallback(
    (id: string) => {
      setSelectedNodeIds([]);
      void boardsState.selectBoard(id);
      setBoardOpen(true);
      if (!history.state?.hermaxxCanvas) {
        history.pushState({ hermaxxCanvas: true }, "");
      }
    },
    [boardsState],
  );

  const closeBoardScreen = useCallback(() => {
    setBotOpen(false);
    if (history.state?.hermaxxCanvas) {
      history.back();
    } else {
      setBoardOpen(false);
    }
  }, []);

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
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      {!boardOpen ? (
        <BoardListPanel
          boards={boardsState.boards}
          activeBoardId={boardsState.activeBoardId}
          loading={boardsState.loading}
          mcpStatus={boardsState.mcpStatus}
          bottomPaddingClass={TAB_BAR_SPACE}
          onSelectBoard={openBoardScreen}
          onCreateBoard={(input) => {
            void boardsState.createBoard(input).then((created) => {
              openBoardScreen(created.id);
            });
          }}
          onRenameBoard={(id, title) => void boardsState.renameBoard(id, title)}
          onDuplicateBoard={(id) => {
            void boardsState.duplicateBoard(id).then((copy) => openBoardScreen(copy.id));
          }}
          onDeleteBoard={(id) => void boardsState.deleteBoard(id)}
          onOpenMcp={() => setMcpOpen(true)}
        />
      ) : boardState.board ? (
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
          onAskBotNodes={(ids) => {
            setSelectedNodeIds(ids);
            setBotOpen(true);
          }}
          leadingSlot={
            <button
              type="button"
              onClick={closeBoardScreen}
              aria-label="Back to boards"
              className="tactile flex size-7 items-center justify-center rounded-lg text-ink-dim hover:bg-surface-soft hover:text-ink cursor-pointer"
            >
              <CaretLeftIcon size={17} weight="bold" />
            </button>
          }
        />
      ) : (
        <div className="flex flex-1 items-center justify-center bg-canvas-bg text-xs text-ink-muted">
          Loading board...
        </div>
      )}

      {boardState.board && (
        <BottomSheet
          open={botOpen}
          onClose={() => setBotOpen(false)}
          title="Canvas Assistant"
          actions={
            <button
              type="button"
              onClick={() => setBotOpen(false)}
              aria-label="Close"
              className="tactile flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-soft cursor-pointer"
            >
              <XIcon size={16} />
            </button>
          }
        >
          <div className="h-[68dvh] min-h-0">
            <CanvasBotPanel
              ws={ws}
              board={boardState.board}
              selectedNodeIds={selectedNodeIds}
              onClearSelection={() => setSelectedNodeIds([])}
              onOpenMcp={() => {
                setBotOpen(false);
                setMcpOpen(true);
              }}
            />
          </div>
        </BottomSheet>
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

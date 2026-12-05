import { useState } from "react";
import {
  CopyIcon,
  DotsThreeIcon,
  GitBranchIcon,
  MagnifyingGlassIcon,
  NoteIcon,
  PencilSimpleIcon,
  PlugsConnectedIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import { useLongPress } from "@/gestures/useLongPress";
import type {
  CanvasBoardSummary,
  CanvasCreateBoardInput,
  CanvasMcpStatus,
} from "@/hermes/canvasTypes";
import { formatRelativeTime } from "@/lib/format";

interface BoardListPanelProps {
  boards: CanvasBoardSummary[];
  activeBoardId: string | null;
  loading: boolean;
  mcpStatus: CanvasMcpStatus | null;
  bottomPaddingClass?: string;
  onSelectBoard: (id: string) => void;
  onCreateBoard: (input?: CanvasCreateBoardInput) => void;
  onRenameBoard: (id: string, title: string) => void;
  onDuplicateBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onOpenMcp: () => void;
}

function BoardRow({
  board,
  active,
  renaming,
  draftTitle,
  onChangeDraft,
  onCommitRename,
  onCancelRename,
  onSelect,
  onOpenMenu,
}: {
  board: CanvasBoardSummary;
  active: boolean;
  renaming: boolean;
  draftTitle: string;
  onChangeDraft: (v: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onSelect: () => void;
  onOpenMenu: (x: number, y: number) => void;
}) {
  const lp = useLongPress(
    (p) => onOpenMenu(p.x, p.y),
    (e) => {
      e.stopPropagation();
      onOpenMenu(e.clientX, e.clientY);
    },
  );

  return (
    <div
      {...lp}
      onClick={() => {
        if (!renaming) onSelect();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (!renaming && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
      className={clsx(
        "group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer",
        active
          ? "bg-white text-ink shadow-xs ring-1 ring-line-mid"
          : "text-ink-soft hover:bg-white/70",
      )}
    >
      <div
        className={clsx(
          "flex size-8 shrink-0 items-center justify-center rounded-xl",
          active ? "bg-info-bg text-imsg-blue" : "bg-surface-soft text-ink-muted",
        )}
      >
        <GitBranchIcon size={16} weight={active ? "fill" : "regular"} />
      </div>
      <div className="min-w-0 flex-1">
        {renaming ? (
          <input
            autoFocus
            value={draftTitle}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onChangeDraft(e.target.value)}
            onBlur={onCommitRename}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") onCommitRename();
              if (e.key === "Escape") onCancelRename();
            }}
            className="w-full rounded-md bg-surface-soft px-1.5 py-0.5 text-[13px] font-medium text-ink outline-none"
          />
        ) : (
          <div className="truncate text-[13px] font-medium text-ink">{board.title}</div>
        )}
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <span className="tabular">{board.nodeCount} nodes</span>
          <span>·</span>
          <span>{formatRelativeTime(board.updatedAt)}</span>
        </div>
      </div>
      <button
        type="button"
        aria-label="Board options"
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          onOpenMenu(rect.right, rect.bottom + 4);
        }}
        className="flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-muted opacity-0 transition-opacity hover:bg-surface-soft hover:text-ink group-hover:opacity-100 pointer-coarse:opacity-100 cursor-pointer"
      >
        <DotsThreeIcon size={18} weight="bold" />
      </button>
    </div>
  );
}

export function BoardListPanel({
  boards,
  activeBoardId,
  loading,
  mcpStatus,
  bottomPaddingClass,
  onSelectBoard,
  onCreateBoard,
  onRenameBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onOpenMcp,
}: BoardListPanelProps) {
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
  } | null>(null);

  const filtered = query.trim()
    ? boards.filter((b) => b.title.toLowerCase().includes(query.trim().toLowerCase()))
    : boards;

  const openBoardMenu = (board: CanvasBoardSummary, x: number, y: number) => {
    setMenu({
      x,
      y,
      items: [
        {
          id: "rename",
          label: "Rename",
          icon: <PencilSimpleIcon size={15} />,
          onSelect: () => {
            setRenamingId(board.id);
            setDraftTitle(board.title);
          },
        },
        {
          id: "duplicate",
          label: "Duplicate",
          icon: <CopyIcon size={15} />,
          onSelect: () => onDuplicateBoard(board.id),
        },
        {
          id: "delete",
          label: "Delete board",
          icon: <TrashIcon size={15} />,
          disabled: boards.length <= 1,
          onSelect: () => onDeleteBoard(board.id),
        },
      ],
    });
  };

  return (
    <div className={clsx("flex h-full min-h-0 flex-col bg-rail", bottomPaddingClass)}>
      <div className="shrink-0 space-y-2.5 px-3 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-ink">Canvas</h1>
            <p className="text-[11.5px] text-ink-muted">Mindmaps & whiteboards</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onCreateBoard({ title: "New Mindmap", template: "mindmap" })}
              title="New mindmap board"
              className="tactile inline-flex h-8 items-center gap-1 rounded-xl bg-imsg-blue px-2.5 text-xs font-medium text-white hover:bg-imsg-blue-dark cursor-pointer"
            >
              <PlusIcon size={14} weight="bold" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onCreateBoard({ title: "New Mindmap", template: "mindmap" })}
            className="tactile flex items-center justify-center gap-1.5 rounded-xl border border-line-mid bg-white px-2.5 py-1.5 text-xs font-medium text-ink-soft hover:bg-surface-soft cursor-pointer"
          >
            <GitBranchIcon size={14} className="text-imsg-blue" />
            <span>Mindmap</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateBoard({ title: "Whiteboard", template: "blank" })}
            className="tactile flex items-center justify-center gap-1.5 rounded-xl border border-line-mid bg-white px-2.5 py-1.5 text-xs font-medium text-ink-soft hover:bg-surface-soft cursor-pointer"
          >
            <NoteIcon size={14} className="text-sticky-yellow-ink" />
            <span>Blank Board</span>
          </button>
        </div>

        <div className="relative">
          <MagnifyingGlassIcon
            size={14}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-faint"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search boards..."
            className="h-8 w-full rounded-xl border border-line bg-white pr-3 pl-8 text-xs text-ink placeholder:text-ink-faint focus:border-imsg-blue focus:outline-none"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
        {loading && boards.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-ink-muted">Loading boards...</div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-ink-muted">No matching boards</div>
        ) : (
          filtered.map((board) => (
            <BoardRow
              key={board.id}
              board={board}
              active={board.id === activeBoardId}
              renaming={renamingId === board.id}
              draftTitle={draftTitle}
              onChangeDraft={setDraftTitle}
              onCommitRename={() => {
                const trimmed = draftTitle.trim();
                if (trimmed && trimmed !== board.title) {
                  onRenameBoard(board.id, trimmed);
                }
                setRenamingId(null);
              }}
              onCancelRename={() => setRenamingId(null)}
              onSelect={() => onSelectBoard(board.id)}
              onOpenMenu={(x, y) => openBoardMenu(board, x, y)}
            />
          ))
        )}
      </div>

      <div className="shrink-0 border-t border-line p-2.5">
        <button
          type="button"
          onClick={onOpenMcp}
          className="tactile flex w-full items-center gap-2.5 rounded-xl border border-line-mid bg-white px-3 py-2 text-left transition-colors hover:bg-surface-soft cursor-pointer"
        >
          <PlugsConnectedIcon
            size={16}
            className={mcpStatus?.lastToolCallAt ? "shrink-0 text-ok" : "shrink-0 text-imsg-blue"}
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-ink">Hermes MCP Bridge</div>
            <div className="truncate text-[11px] text-ink-muted">
              {mcpStatus?.lastToolCallAt
                ? `Last edit ${formatRelativeTime(mcpStatus.lastToolCallAt)}`
                : mcpStatus?.storageMode === "server"
                  ? "Ready at /__hermaxx/mcp/canvas"
                  : "Demo local storage mode"}
            </div>
          </div>
        </button>
      </div>

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />
      )}
    </div>
  );
}

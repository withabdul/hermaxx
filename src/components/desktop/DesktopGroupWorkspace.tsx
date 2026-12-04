import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import clsx from "clsx";
import { latestThreadId } from "@/lib/groupThreads";
import type { Workspace } from "@/hooks/useWorkspace";
import { GroupChatPane } from "@/components/groups/GroupChatPane";
import { DesktopGroupComposer } from "./DesktopGroupComposer";
import { DesktopThreadPanel } from "./DesktopThreadPanel";

const WIDTH_KEY = "hermaxx.groupThreadListWidth";
const DEFAULT_LIST_WIDTH = 340;
const MIN_LIST_WIDTH = 260;
const MAX_LIST_WIDTH = 560;
const MIN_THREAD_WIDTH = 380;

function loadListWidth(): number {
  try {
    const parsed = Number(localStorage.getItem(WIDTH_KEY));
    if (Number.isFinite(parsed) && parsed >= MIN_LIST_WIDTH && parsed <= MAX_LIST_WIDTH) {
      return Math.round(parsed);
    }
  } catch {
  }
  return DEFAULT_LIST_WIDTH;
}

export function DesktopGroupWorkspace({ ws }: { ws: Workspace }) {
  const [listWidth, setListWidth] = useState(loadListWidth);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dismissedRef = useRef(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const threadId = ws.groupId ? ws.groupThreadId : null;
  const { openThread, closeThread } = ws;

  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, String(listWidth));
    } catch {
    }
  }, [listWidth]);

  useEffect(() => {
    dismissedRef.current = false;
  }, [ws.groupId]);

  useEffect(() => {
    if (!ws.groupId || ws.groupRoom.roomId !== ws.groupId || ws.groupRoom.room?.room_id !== ws.groupId) return;
    if (threadId || dismissedRef.current) return;
    const roomEvents = ws.groupRoom.events.filter((ev) => ev.room_id === ws.groupId);
    const latest = latestThreadId(roomEvents);
    if (latest) openThread(latest);
  }, [ws.groupId, ws.groupRoom.roomId, ws.groupRoom.room?.room_id, ws.groupRoom.events, threadId, openThread]);

  const clampWidth = useCallback((next: number) => {
    const total = containerRef.current?.clientWidth ?? 0;
    const maxForContainer = total > 0 ? Math.max(MIN_LIST_WIDTH, total - MIN_THREAD_WIDTH) : MAX_LIST_WIDTH;
    const upper = Math.min(MAX_LIST_WIDTH, maxForContainer);
    return Math.round(Math.min(upper, Math.max(MIN_LIST_WIDTH, next)));
  }, []);

  const handleOpenThread = useCallback(
    (id: string) => {
      dismissedRef.current = false;
      openThread(id);
    },
    [openThread],
  );

  const handleCloseThread = useCallback(() => {
    dismissedRef.current = true;
    closeThread();
  }, [closeThread]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startWidth: listWidth };
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state) return;
    setListWidth(clampWidth(state.startWidth + (e.clientX - state.startX)));
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setListWidth((w) => clampWidth(w - 24));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setListWidth((w) => clampWidth(w + 24));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setListWidth(clampWidth(DEFAULT_LIST_WIDTH));
    }
  };

  return (
    <div ref={containerRef} className={clsx("flex h-full min-w-0 flex-1 overflow-hidden", dragging && "select-none")}>
      <div
        style={threadId ? { width: `${listWidth}px` } : undefined}
        className={clsx(
          "flex h-full flex-col",
          threadId ? "min-w-65 max-w-[52%] shrink-0" : "min-w-0 flex-1",
        )}
      >
        <GroupChatPane
          room={ws.groupRoom}
          methods={ws.groups.methods}
          inspectorOpen={ws.groupInspectorOpen}
          onToggleInspector={ws.openGroupInspector}
          activeThreadId={threadId}
          onOpenThread={handleOpenThread}
          Composer={DesktopGroupComposer}
        />
      </div>

      {threadId && (
        <>
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="Resize thread panel"
            aria-valuenow={listWidth}
            aria-valuemin={MIN_LIST_WIDTH}
            aria-valuemax={MAX_LIST_WIDTH}
            title="Drag to resize · Double-click to reset"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onDoubleClick={() => setListWidth(clampWidth(DEFAULT_LIST_WIDTH))}
            onKeyDown={onKeyDown}
            className="group relative z-10 -mx-1 flex w-2 shrink-0 cursor-col-resize items-stretch justify-center focus:outline-none"
          >
            <span
              className={clsx(
                "transition-colors",
                dragging
                  ? "w-0.5 bg-imsg-blue"
                  : "w-px bg-line group-hover:w-0.5 group-hover:bg-imsg-blue/60 group-focus-visible:w-0.5 group-focus-visible:bg-imsg-blue",
              )}
            />
          </div>
          <DesktopThreadPanel ws={ws} threadId={threadId} onClose={handleCloseThread} />
        </>
      )}
    </div>
  );
}

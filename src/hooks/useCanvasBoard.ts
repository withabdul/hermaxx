import { useCallback, useEffect, useRef, useState } from "react";
import type { CanvasClient } from "@/hermes/canvasClient";
import type {
  CanvasBoard,
  CanvasEdge,
  CanvasLayoutDirection,
  CanvasNode,
  CanvasStroke,
  CanvasViewport,
} from "@/hermes/canvasTypes";
import { useCanvasHistory } from "./useCanvasHistory";

function makeClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 12);
}

export function useCanvasBoard(
  client: CanvasClient,
  boardId: string | null,
  opts?: {
    onExternalUpdate?: (actor?: string) => void;
    onBoardChanged?: () => void;
  },
) {
  const clientIdRef = useRef(makeClientId());
  const [board, setBoard] = useState<CanvasBoard | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<string[]>([]);
  const history = useCanvasHistory();

  const boardRef = useRef<CanvasBoard | null>(null);
  boardRef.current = board;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onExternalRef = useRef(opts?.onExternalUpdate);
  onExternalRef.current = opts?.onExternalUpdate;
  const onChangedRef = useRef(opts?.onBoardChanged);
  onChangedRef.current = opts?.onBoardChanged;

  useEffect(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    history.reset();
    setHighlightedNodeIds([]);

    if (!boardId) {
      setBoard(null);
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    void client.setActiveBoard(boardId).catch(() => {});

    client
      .getBoard(boardId)
      .then((loaded) => {
        if (!alive) return;
        setBoard(loaded);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    const unsub = client.subscribeBoard(boardId, (ev) => {
      if (!alive) return;
      if (ev.clientId && ev.clientId === clientIdRef.current) return;
      if (ev.type === "board.deleted") {
        setBoard(null);
        onChangedRef.current?.();
        return;
      }
      if (ev.type === "board.updated" && ev.board) {
        setBoard(ev.board);
        onChangedRef.current?.();
        if (ev.source === "mcp") {
          if (ev.changedNodeIds && ev.changedNodeIds.length > 0) {
            setHighlightedNodeIds(ev.changedNodeIds);
            if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
            highlightTimerRef.current = setTimeout(() => setHighlightedNodeIds([]), 3200);
          }
          onExternalRef.current?.(ev.actor);
        }
      }
    });

    return () => {
      alive = false;
      unsub();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, [boardId, client, history.reset]);

  const flushSave = useCallback(
    async (target: CanvasBoard) => {
      setSaving(true);
      try {
        await client.saveBoard(target.id, {
          title: target.title,
          nodes: target.nodes,
          edges: target.edges,
          strokes: target.strokes,
          viewport: target.viewport,
          clientId: clientIdRef.current,
        });
        onChangedRef.current?.();
      } finally {
        setSaving(false);
      }
    },
    [client],
  );

  const scheduleSave = useCallback(
    (next: CanvasBoard, immediate = false) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (immediate) {
        void flushSave(next);
        return;
      }
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        void flushSave(next);
      }, 280);
    },
    [flushSave],
  );

  const mutate = useCallback(
    (
      updater: (prev: CanvasBoard) => CanvasBoard,
      options?: { recordHistory?: boolean; immediate?: boolean },
    ) => {
      setBoard((prev) => {
        if (!prev) return prev;
        if (options?.recordHistory !== false) {
          history.record({ nodes: prev.nodes, edges: prev.edges, strokes: prev.strokes });
        }
        const next = updater(prev);
        scheduleSave(next, options?.immediate);
        return next;
      });
    },
    [history, scheduleSave],
  );

  const setElements = useCallback(
    (
      next: { nodes?: CanvasNode[]; edges?: CanvasEdge[]; strokes?: CanvasStroke[] },
      options?: { recordHistory?: boolean; immediate?: boolean },
    ) => {
      mutate(
        (prev) => ({
          ...prev,
          nodes: next.nodes ?? prev.nodes,
          edges: next.edges ?? prev.edges,
          strokes: next.strokes ?? prev.strokes,
          updatedAt: Date.now(),
        }),
        options,
      );
    },
    [mutate],
  );

  const setViewport = useCallback(
    (viewport: CanvasViewport) => {
      setBoard((prev) => {
        if (!prev) return prev;
        const next = { ...prev, viewport };
        scheduleSave(next, false);
        return next;
      });
    },
    [scheduleSave],
  );

  const setTitle = useCallback(
    (title: string) => {
      mutate(
        (prev) => ({
          ...prev,
          title: title.trim() || prev.title,
          updatedAt: Date.now(),
        }),
        { recordHistory: false, immediate: true },
      );
    },
    [mutate],
  );

  const undo = useCallback(() => {
    const current = boardRef.current;
    if (!current) return;
    const prevSnap = history.undo({
      nodes: current.nodes,
      edges: current.edges,
      strokes: current.strokes,
    });
    if (!prevSnap) return;
    const next: CanvasBoard = {
      ...current,
      nodes: prevSnap.nodes,
      edges: prevSnap.edges,
      strokes: prevSnap.strokes,
      updatedAt: Date.now(),
    };
    setBoard(next);
    scheduleSave(next, true);
  }, [history, scheduleSave]);

  const redo = useCallback(() => {
    const current = boardRef.current;
    if (!current) return;
    const nextSnap = history.redo({
      nodes: current.nodes,
      edges: current.edges,
      strokes: current.strokes,
    });
    if (!nextSnap) return;
    const next: CanvasBoard = {
      ...current,
      nodes: nextSnap.nodes,
      edges: nextSnap.edges,
      strokes: nextSnap.strokes,
      updatedAt: Date.now(),
    };
    setBoard(next);
    scheduleSave(next, true);
  }, [history, scheduleSave]);

  const runLayout = useCallback(
    async (direction: CanvasLayoutDirection, rootNodeId?: string) => {
      const current = boardRef.current;
      if (!current) return;
      history.record({
        nodes: current.nodes,
        edges: current.edges,
        strokes: current.strokes,
      });
      const laidOut = await client.layoutBoard(current.id, direction, rootNodeId);
      setBoard(laidOut);
      onChangedRef.current?.();
    },
    [client, history],
  );

  const importJson = useCallback(
    (payload: Partial<CanvasBoard>) => {
      if (!Array.isArray(payload.nodes)) return false;
      mutate(
        (prev) => ({
          ...prev,
          title: typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : prev.title,
          nodes: payload.nodes as CanvasNode[],
          edges: Array.isArray(payload.edges) ? payload.edges : [],
          strokes: Array.isArray(payload.strokes) ? payload.strokes : [],
          updatedAt: Date.now(),
        }),
        { recordHistory: true, immediate: true },
      );
      return true;
    },
    [mutate],
  );

  return {
    board,
    loading,
    saving,
    highlightedNodeIds,
    canUndo: history.canUndo,
    canRedo: history.canRedo,
    mutate,
    setElements,
    setViewport,
    setTitle,
    undo,
    redo,
    runLayout,
    importJson,
  };
}

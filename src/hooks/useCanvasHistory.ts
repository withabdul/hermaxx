import { useCallback, useRef, useState } from "react";
import type { CanvasEdge, CanvasNode, CanvasStroke } from "@/hermes/canvasTypes";

export interface CanvasSnapshot {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  strokes: CanvasStroke[];
}

const MAX_HISTORY = 50;

function cloneSnapshot(snap: CanvasSnapshot): CanvasSnapshot {
  return {
    nodes: snap.nodes.map((n) => ({ ...n })),
    edges: snap.edges.map((e) => ({ ...e })),
    strokes: snap.strokes.map((s) => ({
      ...s,
      points: s.points.map((p) => [...p] as [number, number, number?]),
    })),
  };
}

export function useCanvasHistory() {
  const pastRef = useRef<CanvasSnapshot[]>([]);
  const futureRef = useRef<CanvasSnapshot[]>([]);
  const [counts, setCounts] = useState({ past: 0, future: 0 });

  const syncCounts = useCallback(() => {
    setCounts({ past: pastRef.current.length, future: futureRef.current.length });
  }, []);

  const reset = useCallback(() => {
    pastRef.current = [];
    futureRef.current = [];
    syncCounts();
  }, [syncCounts]);

  const record = useCallback(
    (snapshot: CanvasSnapshot) => {
      pastRef.current.push(cloneSnapshot(snapshot));
      if (pastRef.current.length > MAX_HISTORY) {
        pastRef.current.shift();
      }
      futureRef.current = [];
      syncCounts();
    },
    [syncCounts],
  );

  const undo = useCallback(
    (current: CanvasSnapshot): CanvasSnapshot | null => {
      const prev = pastRef.current.pop();
      if (!prev) return null;
      futureRef.current.push(cloneSnapshot(current));
      syncCounts();
      return prev;
    },
    [syncCounts],
  );

  const redo = useCallback(
    (current: CanvasSnapshot): CanvasSnapshot | null => {
      const next = futureRef.current.pop();
      if (!next) return null;
      pastRef.current.push(cloneSnapshot(current));
      syncCounts();
      return next;
    },
    [syncCounts],
  );

  return {
    canUndo: counts.past > 0,
    canRedo: counts.future > 0,
    record,
    undo,
    redo,
    reset,
  };
}

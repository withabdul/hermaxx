import { useRef, useState } from "react";
import { useReactFlow, ViewportPortal } from "@xyflow/react";
import type { CanvasColor, CanvasStroke } from "@/hermes/canvasTypes";
import { CANVAS_PALETTE, pointNearStroke, strokeToSvgPath } from "@/lib/canvasStyles";

interface FreehandLayerProps {
  strokes: CanvasStroke[];
  mode: "idle" | "pen" | "eraser";
  penColor: CanvasColor;
  penSize: number;
  onAddStroke: (stroke: CanvasStroke) => void;
  onRemoveStrokes: (ids: string[]) => void;
}

export function FreehandLayer({
  strokes,
  mode,
  penColor,
  penSize,
  onAddStroke,
  onRemoveStrokes,
}: FreehandLayerProps) {
  const { screenToFlowPosition } = useReactFlow();
  const [draftPoints, setDraftPoints] = useState<Array<[number, number, number?]>>([]);
  const drawingRef = useRef(false);
  const erasedRef = useRef<Set<string>>(new Set());

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mode === "idle") return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });

    if (mode === "pen") {
      setDraftPoints([[pos.x, pos.y, e.pressure || 0.5]]);
      return;
    }

    erasedRef.current = new Set();
    const hitIds = strokes
      .filter((s) => pointNearStroke(pos.x, pos.y, s.points, 20))
      .map((s) => s.id);
    if (hitIds.length > 0) {
      for (const id of hitIds) erasedRef.current.add(id);
      onRemoveStrokes(hitIds);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current || mode === "idle") return;
    e.preventDefault();
    e.stopPropagation();
    const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });

    if (mode === "pen") {
      setDraftPoints((prev) => [...prev, [pos.x, pos.y, e.pressure || 0.5]]);
      return;
    }

    const hitIds = strokes
      .filter((s) => !erasedRef.current.has(s.id) && pointNearStroke(pos.x, pos.y, s.points, 20))
      .map((s) => s.id);
    if (hitIds.length > 0) {
      for (const id of hitIds) erasedRef.current.add(id);
      onRemoveStrokes(hitIds);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
    }

    if (mode === "pen" && draftPoints.length > 0) {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `stroke-${crypto.randomUUID().slice(0, 8)}`
          : `stroke-${Date.now().toString(36)}`;
      onAddStroke({
        id,
        points: draftPoints,
        color: penColor,
        size: penSize,
      });
    }
    setDraftPoints([]);
  };

  return (
    <>
      <ViewportPortal>
        <svg
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width="1"
          height="1"
        >
          {strokes.map((stroke) => {
            const pathData = strokeToSvgPath(stroke.points, stroke.size);
            if (!pathData) return null;
            const fill = (CANVAS_PALETTE[stroke.color] ?? CANVAS_PALETTE.default).penFill;
            return <path key={stroke.id} d={pathData} fill={fill} opacity={0.9} />;
          })}
          {draftPoints.length > 0 && (
            <path
              d={strokeToSvgPath(draftPoints, penSize)}
              fill={(CANVAS_PALETTE[penColor] ?? CANVAS_PALETTE.default).penFill}
              opacity={0.85}
            />
          )}
        </svg>
      </ViewportPortal>

      {mode !== "idle" && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={
            mode === "pen"
              ? "absolute inset-0 z-20 touch-none cursor-crosshair"
              : "absolute inset-0 z-20 touch-none cursor-cell"
          }
        />
      )}
    </>
  );
}

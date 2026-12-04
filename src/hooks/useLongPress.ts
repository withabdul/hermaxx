import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

type Point = { x: number; y: number };

const HOLD_MS = 450;
const MOVE_TOLERANCE = 10;

export function useLongPress(
  onLongPress: (point: Point) => void,
  onMouseContextMenu: (e: MouseEvent<HTMLElement>) => void,
) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<Point | null>(null);
  const fired = useRef(false);
  const touch = useRef(false);

  const cancel = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  useEffect(() => cancel, []);

  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      touch.current = e.pointerType !== "mouse";
      fired.current = false;
      if (!touch.current) return;
      const p = { x: e.clientX, y: e.clientY };
      start.current = p;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        start.current = null;
        fired.current = true;
        navigator.vibrate?.(8);
        onLongPress(p);
      }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_TOLERANCE) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onClickCapture: (e: MouseEvent<HTMLElement>) => {
      if (!fired.current) return;
      fired.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onContextMenu: (e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
      if (touch.current && (start.current || fired.current)) return;
      onMouseContextMenu(e);
    },
  };
}

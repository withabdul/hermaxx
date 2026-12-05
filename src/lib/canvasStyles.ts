import getStroke from "perfect-freehand";
import type { CanvasColor } from "@/hermes/canvasTypes";

export interface CanvasPaletteClasses {
  cardBg: string;
  frameBg: string;
  cardBorder: string;
  titleText: string;
  accentDot: string;
  swatchBg: string;
  penFill: string;
  label: string;
}

export const CANVAS_PALETTE: Record<CanvasColor, CanvasPaletteClasses> = {
  default: {
    cardBg: "bg-white",
    frameBg: "bg-frame-bg/60",
    cardBorder: "border-line-mid",
    titleText: "text-ink",
    accentDot: "bg-ink",
    swatchBg: "bg-white border-line-heavy",
    penFill: "var(--color-ink)",
    label: "Neutral",
  },
  yellow: {
    cardBg: "bg-sticky-yellow",
    frameBg: "bg-sticky-yellow/45",
    cardBorder: "border-sticky-yellow-line",
    titleText: "text-sticky-yellow-ink",
    accentDot: "bg-sticky-yellow-ink",
    swatchBg: "bg-sticky-yellow border-sticky-yellow-line",
    penFill: "var(--color-sticky-yellow-ink)",
    label: "Yellow",
  },
  blue: {
    cardBg: "bg-sticky-blue",
    frameBg: "bg-sticky-blue/45",
    cardBorder: "border-sticky-blue-line",
    titleText: "text-sticky-blue-ink",
    accentDot: "bg-imsg-blue",
    swatchBg: "bg-sticky-blue border-sticky-blue-line",
    penFill: "var(--color-imsg-blue)",
    label: "Blue",
  },
  green: {
    cardBg: "bg-sticky-green",
    frameBg: "bg-sticky-green/45",
    cardBorder: "border-sticky-green-line",
    titleText: "text-sticky-green-ink",
    accentDot: "bg-ok",
    swatchBg: "bg-sticky-green border-sticky-green-line",
    penFill: "var(--color-ok)",
    label: "Green",
  },
  pink: {
    cardBg: "bg-sticky-pink",
    frameBg: "bg-sticky-pink/45",
    cardBorder: "border-sticky-pink-line",
    titleText: "text-sticky-pink-ink",
    accentDot: "bg-sticky-pink-ink",
    swatchBg: "bg-sticky-pink border-sticky-pink-line",
    penFill: "var(--color-sticky-pink-ink)",
    label: "Pink",
  },
  purple: {
    cardBg: "bg-sticky-purple",
    frameBg: "bg-sticky-purple/45",
    cardBorder: "border-sticky-purple-line",
    titleText: "text-sticky-purple-ink",
    accentDot: "bg-sticky-purple-ink",
    swatchBg: "bg-sticky-purple border-sticky-purple-line",
    penFill: "var(--color-sticky-purple-ink)",
    label: "Purple",
  },
};

export function strokeToSvgPath(points: Array<[number, number, number?]>, size: number): string {
  if (points.length === 0) return "";
  const outline = getStroke(
    points.map(([x, y, pressure]) => ({ x, y, pressure })),
    {
      size,
      thinning: 0.45,
      smoothing: 0.55,
      streamline: 0.5,
      simulatePressure: true,
    },
  );
  if (outline.length === 0) return "";
  const parts: string[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    if (i === 0) {
      parts.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)} Q`);
    }
    parts.push(
      `${x0.toFixed(1)} ${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}`,
    );
  }
  parts.push("Z");
  return parts.join(" ");
}

export function pointNearStroke(
  x: number,
  y: number,
  points: Array<[number, number, number?]>,
  radius = 16,
): boolean {
  const r2 = radius * radius;
  for (const [px, py] of points) {
    const dx = px - x;
    const dy = py - y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

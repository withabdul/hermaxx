export type CanvasNodeKind = "mindmap" | "sticky" | "text" | "frame";

export type CanvasColor = "default" | "yellow" | "blue" | "green" | "pink" | "purple";

export type CanvasFontSize = "sm" | "md" | "lg";

export type CanvasEdgeStyle = "solid" | "dashed";

export type CanvasLayoutDirection = "LR" | "TB";

export type CanvasMutationSource = "ui" | "mcp" | "system";

export interface CanvasViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasNode {
  id: string;
  kind: CanvasNodeKind;
  x: number;
  y: number;
  width?: number;
  height?: number;
  title?: string;
  body?: string;
  color?: CanvasColor;
  fontSize?: CanvasFontSize;
  parentId?: string;
  collapsed?: boolean;
  author?: string;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
  style?: CanvasEdgeStyle;
  animated?: boolean;
}

export interface CanvasStroke {
  id: string;
  points: Array<[number, number, number?]>;
  color: CanvasColor;
  size: number;
}

export interface CanvasBoard {
  id: string;
  title: string;
  rev: number;
  createdAt: number;
  updatedAt: number;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  strokes: CanvasStroke[];
  viewport?: CanvasViewport;
}

export interface CanvasBoardSummary {
  id: string;
  title: string;
  rev: number;
  nodeCount: number;
  edgeCount: number;
  strokeCount: number;
  createdAt: number;
  updatedAt: number;
  isActive?: boolean;
}

export interface CanvasBoardEvent {
  type: "board.updated" | "board.deleted";
  boardId: string;
  rev: number;
  source: CanvasMutationSource;
  clientId?: string;
  changedNodeIds?: string[];
  actor?: string;
  board?: CanvasBoard;
}

export interface CanvasMcpStatus {
  endpointPath: string;
  tokenRequired: boolean;
  activeBoardId: string | null;
  lastToolCallAt: number | null;
  lastToolName: string | null;
  boardCount: number;
  storageMode: "server" | "local";
}

export interface CanvasCreateBoardInput {
  title?: string;
  template?: "blank" | "mindmap";
  rootTitle?: string;
}

export interface CanvasSaveBoardInput {
  title?: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  strokes: CanvasStroke[];
  viewport?: CanvasViewport;
  clientId?: string;
}

export const CANVAS_COLORS: readonly CanvasColor[] = [
  "default",
  "yellow",
  "blue",
  "green",
  "pink",
  "purple",
];

export const DEFAULT_NODE_SIZES: Record<CanvasNodeKind, { width: number; height: number }> = {
  mindmap: { width: 248, height: 112 },
  sticky: { width: 210, height: 170 },
  text: { width: 220, height: 52 },
  frame: { width: 520, height: 360 },
};

export function isCanvasColor(value: unknown): value is CanvasColor {
  return typeof value === "string" && CANVAS_COLORS.includes(value as CanvasColor);
}

export function isCanvasNodeKind(value: unknown): value is CanvasNodeKind {
  return value === "mindmap" || value === "sticky" || value === "text" || value === "frame";
}

export function summarizeBoard(board: CanvasBoard, activeBoardId?: string | null): CanvasBoardSummary {
  return {
    id: board.id,
    title: board.title,
    rev: board.rev,
    nodeCount: board.nodes.length,
    edgeCount: board.edges.length,
    strokeCount: board.strokes.length,
    createdAt: board.createdAt,
    updatedAt: board.updatedAt,
    isActive: activeBoardId ? board.id === activeBoardId : false,
  };
}

export function createSeedBoard(id: string, title = "Product Architecture"): CanvasBoard {
  const now = Date.now();
  return {
    id,
    title,
    rev: 1,
    createdAt: now,
    updatedAt: now,
    nodes: [
      {
        id: "frame-overview",
        kind: "frame",
        x: 40,
        y: 24,
        width: 880,
        height: 460,
        title: "Brainstorm & Mindmap",
        color: "default",
      },
      {
        id: "root-1",
        kind: "mindmap",
        x: 84,
        y: 192,
        width: 240,
        height: 112,
        title,
        body: "Press **Tab** to add a child branch, or **Ask Bot** to expand ideas live.",
        color: "blue",
      },
      {
        id: "branch-1",
        kind: "mindmap",
        x: 400,
        y: 86,
        width: 230,
        height: 122,
        title: "Core Flows",
        body: "- Mindmap tree\n- Freeform stickies\n- Pen sketches",
        color: "green",
      },
      {
        id: "branch-2",
        kind: "mindmap",
        x: 400,
        y: 274,
        width: 230,
        height: 112,
        title: "Hermes MCP",
        body: "Bots read & edit nodes live over `/__hermaxx/mcp/canvas`.",
        color: "purple",
      },
      {
        id: "sticky-1",
        kind: "sticky",
        x: 684,
        y: 162,
        width: 196,
        height: 168,
        body: "Tip: Select nodes and click Ask Bot to brainstorm together.",
        color: "yellow",
        author: "hermes",
      },
    ],
    edges: [
      { id: "edge-root-1", source: "root-1", target: "branch-1", label: "UX" },
      { id: "edge-root-2", source: "root-1", target: "branch-2", label: "Agent" },
    ],
    strokes: [],
  };
}

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { layoutCanvasBoard } from "../../src/hermes/canvasLayout.ts";
import {
  createSeedBoard,
  DEFAULT_NODE_SIZES,
  isCanvasColor,
  isCanvasNodeKind,
  summarizeBoard,
  type CanvasBoard,
  type CanvasBoardEvent,
  type CanvasBoardSummary,
  type CanvasCreateBoardInput,
  type CanvasEdge,
  type CanvasLayoutDirection,
  type CanvasMcpStatus,
  type CanvasMutationSource,
  type CanvasNode,
  type CanvasSaveBoardInput,
} from "../../src/hermes/canvasTypes.ts";

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

export interface UpsertNodePatch {
  id?: string;
  kind?: CanvasNode["kind"];
  title?: string;
  body?: string;
  color?: CanvasNode["color"];
  fontSize?: CanvasNode["fontSize"];
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  parentId?: string | null;
  collapsed?: boolean;
  author?: string;
  nearNodeId?: string;
}

export interface ConnectEdgePatch {
  id?: string;
  source: string;
  target: string;
  label?: string;
  style?: CanvasEdge["style"];
  animated?: boolean;
  remove?: boolean;
}

export interface DeleteElementsInput {
  nodeIds?: string[];
  edgeIds?: string[];
  strokeIds?: string[];
}

type Subscriber = (event: CanvasBoardEvent) => void;

function assertSafeId(id: string): string {
  const clean = id.trim();
  if (!SAFE_ID_RE.test(clean)) {
    throw new Error("Invalid board ID");
  }
  return clean;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  pad = 24,
): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function pickOpenPosition(
  nodes: CanvasNode[],
  width: number,
  height: number,
  nearNode?: CanvasNode,
): { x: number; y: number } {
  const occupied = nodes
    .filter((n) => n.kind !== "frame")
    .map((n) => {
      const def = DEFAULT_NODE_SIZES[n.kind];
      return {
        x: n.x,
        y: n.y,
        w: n.width ?? def.width,
        h: n.height ?? def.height,
      };
    });

  const startX = nearNode
    ? Math.round(nearNode.x + (nearNode.width ?? DEFAULT_NODE_SIZES[nearNode.kind].width) + 90)
    : 120;
  const startY = nearNode ? Math.round(nearNode.y) : 120;

  for (let step = 0; step < 60; step++) {
    const row = Math.floor(step / 3);
    const col = step % 3;
    const candidate = {
      x: startX + col * (width + 48),
      y: startY + row * (height + 40),
      w: width,
      h: height,
    };
    if (!occupied.some((box) => boxesOverlap(candidate, box))) {
      return { x: candidate.x, y: candidate.y };
    }
  }

  return { x: startX, y: startY + occupied.length * 48 };
}

export class CanvasStore {
  private readonly dataDir: string;
  private readonly boards = new Map<string, CanvasBoard>();
  private readonly subscribers = new Map<string, Set<Subscriber>>();
  private initialized = false;
  private initPromise: Promise<void> | null = null;
  private activeBoardId: string | null = null;
  private lastToolCallAt: number | null = null;
  private lastToolName: string | null = null;

  constructor(dataDir?: string) {
    this.dataDir = path.resolve(
      dataDir || process.env.HERMAXX_CANVAS_DATA_DIR || path.join(process.cwd(), "data", "canvas"),
    );
  }

  async ensureReady(): Promise<void> {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this.loadAll();
    }
    await this.initPromise;
  }

  private async loadAll(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    const entries = await fs.readdir(this.dataDir);
    for (const entry of entries) {
      if (!entry.endsWith(".json")) continue;
      const fullPath = path.join(this.dataDir, entry);
      try {
        const raw = await fs.readFile(fullPath, "utf8");
        const parsed = JSON.parse(raw) as CanvasBoard;
        if (parsed && typeof parsed.id === "string" && Array.isArray(parsed.nodes)) {
          this.boards.set(parsed.id, {
            ...parsed,
            edges: Array.isArray(parsed.edges) ? parsed.edges : [],
            strokes: Array.isArray(parsed.strokes) ? parsed.strokes : [],
          });
        }
      } catch {
      }
    }

    if (this.boards.size === 0) {
      const seed = createSeedBoard("board-welcome", "Welcome Canvas");
      this.boards.set(seed.id, seed);
      this.activeBoardId = seed.id;
      await this.persistBoard(seed);
    } else {
      const latest = [...this.boards.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      this.activeBoardId = latest?.id ?? null;
    }

    this.initialized = true;
  }

  private async persistBoard(board: CanvasBoard): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    const safeId = assertSafeId(board.id);
    const target = path.join(this.dataDir, `${safeId}.json`);
    const tmp = path.join(this.dataDir, `.${safeId}.${crypto.randomUUID()}.tmp`);
    await fs.writeFile(tmp, JSON.stringify(board, null, 2), "utf8");
    await fs.rename(tmp, target);
  }

  private emit(event: CanvasBoardEvent): void {
    const subs = this.subscribers.get(event.boardId);
    if (!subs) return;
    for (const cb of subs) {
      try {
        cb(event);
      } catch {
      }
    }
  }

  subscribe(boardId: string, cb: Subscriber): () => void {
    const safeId = assertSafeId(boardId);
    let set = this.subscribers.get(safeId);
    if (!set) {
      set = new Set();
      this.subscribers.set(safeId, set);
    }
    set.add(cb);
    return () => {
      set?.delete(cb);
      if (set && set.size === 0) {
        this.subscribers.delete(safeId);
      }
    };
  }

  recordToolCall(toolName: string): void {
    this.lastToolCallAt = Date.now();
    this.lastToolName = toolName;
  }

  async getStatus(tokenRequired: boolean): Promise<CanvasMcpStatus> {
    await this.ensureReady();
    return {
      endpointPath: "/__hermaxx/mcp/canvas",
      tokenRequired,
      activeBoardId: this.activeBoardId,
      lastToolCallAt: this.lastToolCallAt,
      lastToolName: this.lastToolName,
      boardCount: this.boards.size,
      storageMode: "server",
    };
  }

  async listBoards(): Promise<CanvasBoardSummary[]> {
    await this.ensureReady();
    return [...this.boards.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((board) => summarizeBoard(board, this.activeBoardId));
  }

  async getBoard(id: string): Promise<CanvasBoard | null> {
    await this.ensureReady();
    const safeId = assertSafeId(id);
    return this.boards.get(safeId) ?? null;
  }

  async resolveBoard(boardId?: string): Promise<CanvasBoard> {
    await this.ensureReady();
    if (boardId && boardId.trim()) {
      const board = await this.getBoard(boardId);
      if (!board) throw new Error(`Board "${boardId}" not found`);
      return board;
    }
    if (this.activeBoardId) {
      const active = this.boards.get(this.activeBoardId);
      if (active) return active;
    }
    const latest = [...this.boards.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (!latest) throw new Error("No canvas boards exist yet");
    this.activeBoardId = latest.id;
    return latest;
  }

  async setActiveBoard(boardId: string | null): Promise<void> {
    await this.ensureReady();
    if (!boardId) {
      this.activeBoardId = null;
      return;
    }
    const safeId = assertSafeId(boardId);
    if (this.boards.has(safeId)) {
      this.activeBoardId = safeId;
    }
  }

  async createBoard(
    input?: CanvasCreateBoardInput,
    source: CanvasMutationSource = "ui",
  ): Promise<CanvasBoard> {
    await this.ensureReady();
    const now = Date.now();
    const id = makeId("board");
    const title = input?.title?.trim() || "Untitled Canvas";
    const nodes: CanvasNode[] =
      input?.template === "mindmap"
        ? [
            {
              id: makeId("node"),
              kind: "mindmap",
              x: 160,
              y: 180,
              width: 240,
              height: 96,
              title: input.rootTitle?.trim() || title,
              body: "Press **Tab** to add a child node.",
              color: "blue",
            },
          ]
        : [];
    const board: CanvasBoard = {
      id,
      title,
      rev: 1,
      createdAt: now,
      updatedAt: now,
      nodes,
      edges: [],
      strokes: [],
    };
    this.boards.set(id, board);
    this.activeBoardId = id;
    await this.persistBoard(board);
    this.emit({
      type: "board.updated",
      boardId: id,
      rev: board.rev,
      source,
      board,
    });
    return board;
  }

  async saveBoard(
    id: string,
    input: CanvasSaveBoardInput,
    source: CanvasMutationSource = "ui",
  ): Promise<CanvasBoard> {
    await this.ensureReady();
    const safeId = assertSafeId(id);
    const current = this.boards.get(safeId);
    if (!current) throw new Error("Board not found");
    const next: CanvasBoard = {
      ...current,
      title: input.title !== undefined ? input.title.trim() || current.title : current.title,
      nodes: Array.isArray(input.nodes) ? input.nodes : current.nodes,
      edges: Array.isArray(input.edges) ? input.edges : current.edges,
      strokes: Array.isArray(input.strokes) ? input.strokes : current.strokes,
      viewport: input.viewport ?? current.viewport,
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(safeId, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: safeId,
      rev: next.rev,
      source,
      clientId: input.clientId,
      board: next,
    });
    return next;
  }

  async renameBoard(id: string, title: string): Promise<CanvasBoard> {
    await this.ensureReady();
    const safeId = assertSafeId(id);
    const current = this.boards.get(safeId);
    if (!current) throw new Error("Board not found");
    const next: CanvasBoard = {
      ...current,
      title: title.trim() || "Untitled Canvas",
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(safeId, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: safeId,
      rev: next.rev,
      source: "ui",
      board: next,
    });
    return next;
  }

  async duplicateBoard(id: string): Promise<CanvasBoard> {
    await this.ensureReady();
    const safeId = assertSafeId(id);
    const orig = this.boards.get(safeId);
    if (!orig) throw new Error("Board not found");
    const now = Date.now();
    const copy: CanvasBoard = {
      ...structuredClone(orig),
      id: makeId("board"),
      title: `${orig.title} (Copy)`,
      rev: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.boards.set(copy.id, copy);
    await this.persistBoard(copy);
    return copy;
  }

  async deleteBoard(id: string): Promise<void> {
    await this.ensureReady();
    const safeId = assertSafeId(id);
    if (!this.boards.has(safeId)) return;
    this.boards.delete(safeId);
    const target = path.join(this.dataDir, `${safeId}.json`);
    await fs.unlink(target).catch(() => {});
    if (this.activeBoardId === safeId) {
      const latest = [...this.boards.values()].sort((a, b) => b.updatedAt - a.updatedAt)[0];
      this.activeBoardId = latest?.id ?? null;
    }
    this.emit({
      type: "board.deleted",
      boardId: safeId,
      rev: 0,
      source: "ui",
    });
  }

  async upsertNodes(
    boardId: string | undefined,
    patches: UpsertNodePatch[],
    source: CanvasMutationSource = "mcp",
    actor?: string,
  ): Promise<{ board: CanvasBoard; changedNodeIds: string[] }> {
    const current = await this.resolveBoard(boardId);
    const nextNodes = [...current.nodes];
    const changedNodeIds: string[] = [];

    for (const patch of patches) {
      const existingIdx = patch.id ? nextNodes.findIndex((n) => n.id === patch.id) : -1;
      if (existingIdx >= 0) {
        const prev = nextNodes[existingIdx];
        const updated: CanvasNode = {
          ...prev,
          kind: patch.kind && isCanvasNodeKind(patch.kind) ? patch.kind : prev.kind,
          title: patch.title !== undefined ? patch.title : prev.title,
          body: patch.body !== undefined ? patch.body : prev.body,
          color: patch.color && isCanvasColor(patch.color) ? patch.color : prev.color,
          fontSize: patch.fontSize ?? prev.fontSize,
          x: typeof patch.x === "number" ? Math.round(patch.x) : prev.x,
          y: typeof patch.y === "number" ? Math.round(patch.y) : prev.y,
          width: typeof patch.width === "number" ? Math.round(patch.width) : prev.width,
          height: typeof patch.height === "number" ? Math.round(patch.height) : prev.height,
          parentId:
            patch.parentId === null
              ? undefined
              : patch.parentId !== undefined
                ? patch.parentId
                : prev.parentId,
          collapsed: patch.collapsed !== undefined ? patch.collapsed : prev.collapsed,
          author: patch.author !== undefined ? patch.author : prev.author,
        };
        nextNodes[existingIdx] = updated;
        changedNodeIds.push(updated.id);
      } else {
        const kind = patch.kind && isCanvasNodeKind(patch.kind) ? patch.kind : "mindmap";
        const defaults = DEFAULT_NODE_SIZES[kind];
        const width = typeof patch.width === "number" ? Math.round(patch.width) : defaults.width;
        const height = typeof patch.height === "number" ? Math.round(patch.height) : defaults.height;
        const nearNode = patch.nearNodeId
          ? nextNodes.find((n) => n.id === patch.nearNodeId)
          : undefined;
        const autoPos =
          typeof patch.x === "number" && typeof patch.y === "number"
            ? { x: Math.round(patch.x), y: Math.round(patch.y) }
            : pickOpenPosition(nextNodes, width, height, nearNode);
        const created: CanvasNode = {
          id: patch.id?.trim() || makeId(kind === "frame" ? "frame" : "node"),
          kind,
          x: autoPos.x,
          y: autoPos.y,
          width,
          height,
          title: patch.title ?? (kind === "mindmap" || kind === "frame" ? "New Idea" : undefined),
          body: patch.body ?? "",
          color:
            patch.color && isCanvasColor(patch.color)
              ? patch.color
              : kind === "sticky"
                ? "yellow"
                : "default",
          fontSize: patch.fontSize,
          parentId: patch.parentId || undefined,
          collapsed: patch.collapsed,
          author: patch.author ?? actor,
        };
        nextNodes.push(created);
        changedNodeIds.push(created.id);
      }
    }

    const next: CanvasBoard = {
      ...current,
      nodes: nextNodes,
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(next.id, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: next.id,
      rev: next.rev,
      source,
      changedNodeIds,
      actor,
      board: next,
    });
    return { board: next, changedNodeIds };
  }

  async connectNodes(
    boardId: string | undefined,
    patches: ConnectEdgePatch[],
    source: CanvasMutationSource = "mcp",
    actor?: string,
  ): Promise<{ board: CanvasBoard; affectedEdgeIds: string[] }> {
    const current = await this.resolveBoard(boardId);
    const nodeIds = new Set(current.nodes.map((n) => n.id));
    let nextEdges = [...current.edges];
    const affectedEdgeIds: string[] = [];

    for (const patch of patches) {
      if (patch.remove) {
        nextEdges = nextEdges.filter((e) => {
          const match =
            (patch.id && e.id === patch.id) ||
            (e.source === patch.source && e.target === patch.target);
          if (match) affectedEdgeIds.push(e.id);
          return !match;
        });
        continue;
      }
      if (!nodeIds.has(patch.source) || !nodeIds.has(patch.target)) {
        continue;
      }
      const existingIdx = nextEdges.findIndex(
        (e) =>
          (patch.id && e.id === patch.id) ||
          (e.source === patch.source && e.target === patch.target),
      );
      if (existingIdx >= 0) {
        const updated: CanvasEdge = {
          ...nextEdges[existingIdx],
          label: patch.label !== undefined ? patch.label : nextEdges[existingIdx].label,
          style: patch.style ?? nextEdges[existingIdx].style,
          animated: patch.animated !== undefined ? patch.animated : nextEdges[existingIdx].animated,
        };
        nextEdges[existingIdx] = updated;
        affectedEdgeIds.push(updated.id);
      } else {
        const created: CanvasEdge = {
          id: patch.id?.trim() || makeId("edge"),
          source: patch.source,
          target: patch.target,
          label: patch.label,
          style: patch.style ?? "solid",
          animated: patch.animated,
        };
        nextEdges.push(created);
        affectedEdgeIds.push(created.id);
      }
    }

    const next: CanvasBoard = {
      ...current,
      edges: nextEdges,
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(next.id, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: next.id,
      rev: next.rev,
      source,
      actor,
      board: next,
    });
    return { board: next, affectedEdgeIds };
  }

  async deleteElements(
    boardId: string | undefined,
    input: DeleteElementsInput,
    source: CanvasMutationSource = "mcp",
    actor?: string,
  ): Promise<CanvasBoard> {
    const current = await this.resolveBoard(boardId);
    const removeNodes = new Set(input.nodeIds ?? []);
    const removeEdges = new Set(input.edgeIds ?? []);
    const removeStrokes = new Set(input.strokeIds ?? []);

    const nextNodes = current.nodes
      .filter((n) => !removeNodes.has(n.id))
      .map((n) => (n.parentId && removeNodes.has(n.parentId) ? { ...n, parentId: undefined } : n));
    const nextEdges = current.edges.filter(
      (e) => !removeEdges.has(e.id) && !removeNodes.has(e.source) && !removeNodes.has(e.target),
    );
    const nextStrokes = current.strokes.filter((s) => !removeStrokes.has(s.id));

    const next: CanvasBoard = {
      ...current,
      nodes: nextNodes,
      edges: nextEdges,
      strokes: nextStrokes,
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(next.id, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: next.id,
      rev: next.rev,
      source,
      actor,
      board: next,
    });
    return next;
  }

  async layoutBoard(
    boardId: string | undefined,
    direction: CanvasLayoutDirection = "LR",
    rootNodeId?: string,
    source: CanvasMutationSource = "ui",
    actor?: string,
  ): Promise<CanvasBoard> {
    const current = await this.resolveBoard(boardId);
    const laidOut = layoutCanvasBoard(current, direction, rootNodeId);
    const next: CanvasBoard = {
      ...laidOut,
      rev: current.rev + 1,
      updatedAt: Date.now(),
    };
    this.boards.set(next.id, next);
    await this.persistBoard(next);
    this.emit({
      type: "board.updated",
      boardId: next.id,
      rev: next.rev,
      source,
      actor,
      board: next,
    });
    return next;
  }
}

let sharedStore: CanvasStore | null = null;

export function getSharedCanvasStore(): CanvasStore {
  if (!sharedStore) {
    sharedStore = new CanvasStore();
  }
  return sharedStore;
}

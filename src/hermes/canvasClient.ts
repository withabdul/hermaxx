import {
  createSeedBoard,
  summarizeBoard,
  type CanvasBoard,
  type CanvasBoardEvent,
  type CanvasBoardSummary,
  type CanvasCreateBoardInput,
  type CanvasLayoutDirection,
  type CanvasMcpStatus,
  type CanvasSaveBoardInput,
} from "./canvasTypes";

const LOCAL_STORAGE_KEY = "hermaxx.canvas.boards.v1";
const ACTIVE_KEY = "hermaxx.canvas.activeBoard";

export interface CanvasClient {
  listBoards(): Promise<CanvasBoardSummary[]>;
  createBoard(input?: CanvasCreateBoardInput): Promise<CanvasBoard>;
  getBoard(id: string): Promise<CanvasBoard | null>;
  saveBoard(id: string, input: CanvasSaveBoardInput): Promise<CanvasBoard>;
  renameBoard(id: string, title: string): Promise<CanvasBoard>;
  duplicateBoard(id: string): Promise<CanvasBoard>;
  deleteBoard(id: string): Promise<void>;
  setActiveBoard(id: string | null): Promise<void>;
  layoutBoard(id: string, direction: CanvasLayoutDirection, rootNodeId?: string): Promise<CanvasBoard>;
  getMcpStatus(): Promise<CanvasMcpStatus>;
  subscribeBoard(id: string, onEvent: (ev: CanvasBoardEvent) => void): () => void;
}

function makeBoardId(): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `board-${random}`;
}

function readLocalBoards(): CanvasBoard[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as CanvasBoard[];
      }
    }
  } catch {
  }
  const seed = createSeedBoard("board-welcome", "Welcome Canvas");
  writeLocalBoards([seed]);
  return [seed];
}

function writeLocalBoards(boards: CanvasBoard[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(boards));
  } catch {
  }
}

export function createLocalCanvasClient(
  layoutFn?: (board: CanvasBoard, direction: CanvasLayoutDirection, rootNodeId?: string) => CanvasBoard,
): CanvasClient {
  const listeners = new Map<string, Set<(ev: CanvasBoardEvent) => void>>();

  const emit = (ev: CanvasBoardEvent) => {
    const set = listeners.get(ev.boardId);
    if (!set) return;
    for (const cb of set) cb(ev);
  };

  return {
    async listBoards() {
      const activeId = localStorage.getItem(ACTIVE_KEY);
      return readLocalBoards()
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((b) => summarizeBoard(b, activeId));
    },

    async createBoard(input) {
      const boards = readLocalBoards();
      const now = Date.now();
      const id = makeBoardId();
      const title = input?.title?.trim() || "Untitled Canvas";
      const board: CanvasBoard =
        input?.template === "mindmap"
          ? {
              id,
              title,
              rev: 1,
              createdAt: now,
              updatedAt: now,
              nodes: [
                {
                  id: `node-${now.toString(36)}`,
                  kind: "mindmap",
                  x: 160,
                  y: 180,
                  width: 240,
                  height: 96,
                  title: input.rootTitle?.trim() || title,
                  body: "Press **Tab** to branch out.",
                  color: "blue",
                },
              ],
              edges: [],
              strokes: [],
            }
          : {
              id,
              title,
              rev: 1,
              createdAt: now,
              updatedAt: now,
              nodes: [],
              edges: [],
              strokes: [],
            };
      boards.unshift(board);
      writeLocalBoards(boards);
      localStorage.setItem(ACTIVE_KEY, id);
      return board;
    },

    async getBoard(id) {
      return readLocalBoards().find((b) => b.id === id) ?? null;
    },

    async saveBoard(id, input) {
      const boards = readLocalBoards();
      const idx = boards.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error("Board not found");
      const current = boards[idx];
      const next: CanvasBoard = {
        ...current,
        title: input.title !== undefined ? input.title : current.title,
        nodes: input.nodes,
        edges: input.edges,
        strokes: input.strokes,
        viewport: input.viewport ?? current.viewport,
        rev: current.rev + 1,
        updatedAt: Date.now(),
      };
      boards[idx] = next;
      writeLocalBoards(boards);
      emit({
        type: "board.updated",
        boardId: id,
        rev: next.rev,
        source: "ui",
        clientId: input.clientId,
        board: next,
      });
      return next;
    },

    async renameBoard(id, title) {
      const boards = readLocalBoards();
      const idx = boards.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error("Board not found");
      const next: CanvasBoard = {
        ...boards[idx],
        title: title.trim() || "Untitled Canvas",
        rev: boards[idx].rev + 1,
        updatedAt: Date.now(),
      };
      boards[idx] = next;
      writeLocalBoards(boards);
      return next;
    },

    async duplicateBoard(id) {
      const boards = readLocalBoards();
      const orig = boards.find((b) => b.id === id);
      if (!orig) throw new Error("Board not found");
      const now = Date.now();
      const copy: CanvasBoard = {
        ...structuredClone(orig),
        id: makeBoardId(),
        title: `${orig.title} (Copy)`,
        rev: 1,
        createdAt: now,
        updatedAt: now,
      };
      boards.unshift(copy);
      writeLocalBoards(boards);
      return copy;
    },

    async deleteBoard(id) {
      const boards = readLocalBoards().filter((b) => b.id !== id);
      writeLocalBoards(boards);
      if (localStorage.getItem(ACTIVE_KEY) === id) {
        localStorage.removeItem(ACTIVE_KEY);
      }
      emit({ type: "board.deleted", boardId: id, rev: 0, source: "ui" });
    },

    async setActiveBoard(id) {
      if (id) localStorage.setItem(ACTIVE_KEY, id);
      else localStorage.removeItem(ACTIVE_KEY);
    },

    async layoutBoard(id, direction, rootNodeId) {
      const boards = readLocalBoards();
      const idx = boards.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error("Board not found");
      const laidOut = layoutFn ? layoutFn(boards[idx], direction, rootNodeId) : boards[idx];
      const next: CanvasBoard = {
        ...laidOut,
        rev: boards[idx].rev + 1,
        updatedAt: Date.now(),
      };
      boards[idx] = next;
      writeLocalBoards(boards);
      return next;
    },

    async getMcpStatus() {
      const boards = readLocalBoards();
      return {
        endpointPath: "/__hermaxx/mcp/canvas",
        tokenRequired: false,
        activeBoardId: localStorage.getItem(ACTIVE_KEY),
        lastToolCallAt: null,
        lastToolName: null,
        boardCount: boards.length,
        storageMode: "local",
      };
    },

    subscribeBoard(id, onEvent) {
      let set = listeners.get(id);
      if (!set) {
        set = new Set();
        listeners.set(id, set);
      }
      set.add(onEvent);
      return () => {
        set?.delete(onEvent);
      };
    },
  };
}

export function createServerCanvasClient(
  fallback: CanvasClient,
  basePath = "/__hermaxx/canvas",
): CanvasClient {
  let serverAvailable: boolean | null = null;

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${basePath}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Canvas request failed (${res.status})`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async function checkServer(): Promise<boolean> {
    if (serverAvailable !== null) return serverAvailable;
    try {
      const res = await fetch(`${basePath}/status`);
      const ct = res.headers.get("content-type") || "";
      serverAvailable = res.ok && ct.includes("application/json");
    } catch {
      serverAvailable = false;
    }
    return serverAvailable;
  }

  return {
    async listBoards() {
      if (!(await checkServer())) return fallback.listBoards();
      const data = await request<{ boards: CanvasBoardSummary[] }>("/boards");
      return data.boards;
    },

    async createBoard(input) {
      if (!(await checkServer())) return fallback.createBoard(input);
      return request<CanvasBoard>("/boards", {
        method: "POST",
        body: JSON.stringify(input ?? {}),
      });
    },

    async getBoard(id) {
      if (!(await checkServer())) return fallback.getBoard(id);
      try {
        return await request<CanvasBoard>(`/boards/${encodeURIComponent(id)}`);
      } catch {
        return null;
      }
    },

    async saveBoard(id, input) {
      if (!(await checkServer())) return fallback.saveBoard(id, input);
      return request<CanvasBoard>(`/boards/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(input),
      });
    },

    async renameBoard(id, title) {
      if (!(await checkServer())) return fallback.renameBoard(id, title);
      return request<CanvasBoard>(`/boards/${encodeURIComponent(id)}/rename`, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      });
    },

    async duplicateBoard(id) {
      if (!(await checkServer())) return fallback.duplicateBoard(id);
      return request<CanvasBoard>(`/boards/${encodeURIComponent(id)}/duplicate`, {
        method: "POST",
      });
    },

    async deleteBoard(id) {
      if (!(await checkServer())) return fallback.deleteBoard(id);
      await request<void>(`/boards/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    },

    async setActiveBoard(id) {
      if (!(await checkServer())) return fallback.setActiveBoard(id);
      await request<void>("/active", {
        method: "PUT",
        body: JSON.stringify({ boardId: id }),
      });
    },

    async layoutBoard(id, direction, rootNodeId) {
      if (!(await checkServer())) return fallback.layoutBoard(id, direction, rootNodeId);
      return request<CanvasBoard>(`/boards/${encodeURIComponent(id)}/layout`, {
        method: "POST",
        body: JSON.stringify({ direction, rootNodeId }),
      });
    },

    async getMcpStatus() {
      if (!(await checkServer())) return fallback.getMcpStatus();
      return request<CanvasMcpStatus>("/status");
    },

    subscribeBoard(id, onEvent) {
      if (serverAvailable === false || typeof EventSource === "undefined") {
        return fallback.subscribeBoard(id, onEvent);
      }
      const source = new EventSource(`${basePath}/boards/${encodeURIComponent(id)}/events`);
      const handleMessage = (ev: MessageEvent) => {
        try {
          const parsed = JSON.parse(ev.data) as CanvasBoardEvent;
          onEvent(parsed);
        } catch {
        }
      };
      source.addEventListener("board", handleMessage);
      return () => {
        source.removeEventListener("board", handleMessage);
        source.close();
      };
    },
  };
}

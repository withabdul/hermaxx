import type { IncomingMessage, ServerResponse } from "node:http";
import type {
  CanvasCreateBoardInput,
  CanvasLayoutDirection,
  CanvasSaveBoardInput,
} from "../../src/hermes/canvasTypes.ts";
import { handleCanvasMcpRequest } from "./mcp.ts";
import { getSharedCanvasStore, type CanvasStore } from "./store.ts";

const CANVAS_PREFIX = "/__hermaxx/canvas";
const MCP_PATH = "/__hermaxx/mcp/canvas";

export interface CanvasRouterOptions {
  store?: CanvasStore;
  mcpToken?: string;
  upstreamCanvasUrl?: string;
}

export function isCanvasPath(pathname: string): boolean {
  return pathname === MCP_PATH || pathname === CANVAS_PREFIX || pathname.startsWith(`${CANVAS_PREFIX}/`);
}

export function isCanvasSsePath(pathname: string): boolean {
  if (!pathname.startsWith(`${CANVAS_PREFIX}/boards/`)) return false;
  const parts = pathname.slice(CANVAS_PREFIX.length).split("/").filter(Boolean);
  return parts.length === 3 && parts[0] === "boards" && parts[2] === "events";
}

async function forwardToUpstreamCanvas(req: Request, upstreamBase: string): Promise<Response> {
  const url = new URL(req.url);
  const cleanBase = upstreamBase.trim().replace(/\/+$/, "");
  const upstreamUrl = `${cleanBase}${url.pathname}${url.search}`;
  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (key.toLowerCase() === "host") return;
    headers.set(key, value);
  });
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;
  return fetch(upstreamUrl, {
    method: req.method,
    headers,
    body: body && body.byteLength > 0 ? body : undefined,
    signal: req.signal,
  });
}

function createSseResponse(store: CanvasStore, boardId: string, signal: AbortSignal): Response {
  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          teardown();
        }
      };

      const teardown = () => {
        if (cleanup) {
          cleanup();
          cleanup = null;
        }
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        try {
          controller.close();
        } catch {
        }
      };

      send(": connected\n\n");
      cleanup = store.subscribe(boardId, (event) => {
        send(`event: board\ndata: ${JSON.stringify(event)}\n\n`);
      });
      heartbeat = setInterval(() => {
        send(": ping\n\n");
      }, 20000);
      signal.addEventListener("abort", teardown, { once: true });
    },
    cancel() {
      if (cleanup) cleanup();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function handleCanvasRequest(
  req: Request,
  options: CanvasRouterOptions = {},
): Promise<Response | null> {
  const url = new URL(req.url);
  if (!isCanvasPath(url.pathname)) return null;

  const upstream = (options.upstreamCanvasUrl ?? process.env.HERMAXX_CANVAS_URL ?? "").trim();
  if (upstream) {
    return forwardToUpstreamCanvas(req, upstream);
  }

  const store = options.store ?? getSharedCanvasStore();
  const mcpToken = (options.mcpToken ?? process.env.HERMAXX_CANVAS_MCP_TOKEN ?? "").trim();

  if (url.pathname === MCP_PATH) {
    return handleCanvasMcpRequest(req, store, mcpToken);
  }

  const subPath = url.pathname.slice(CANVAS_PREFIX.length) || "/";

  try {
    if (subPath === "/status" && req.method === "GET") {
      return Response.json(await store.getStatus(Boolean(mcpToken)));
    }

    if (subPath === "/active" && req.method === "PUT") {
      const body = (await req.json().catch(() => ({}))) as { boardId?: string | null };
      await store.setActiveBoard(typeof body.boardId === "string" ? body.boardId : null);
      return new Response(null, { status: 204 });
    }

    if (subPath === "/boards" && req.method === "GET") {
      return Response.json({ boards: await store.listBoards() });
    }

    if (subPath === "/boards" && req.method === "POST") {
      const body = (await req.json().catch(() => ({}))) as CanvasCreateBoardInput;
      const created = await store.createBoard(body, "ui");
      return Response.json(created, { status: 201 });
    }

    const parts = subPath.split("/").filter(Boolean);
    if (parts[0] === "boards" && parts[1]) {
      const boardId = decodeURIComponent(parts[1]);

      if (parts.length === 2 && req.method === "GET") {
        const board = await store.getBoard(boardId);
        if (!board) return Response.json({ error: "Board not found" }, { status: 404 });
        return Response.json(board);
      }

      if (parts.length === 2 && req.method === "PUT") {
        const body = (await req.json()) as CanvasSaveBoardInput;
        const saved = await store.saveBoard(boardId, body, "ui");
        return Response.json(saved);
      }

      if (parts.length === 2 && req.method === "DELETE") {
        await store.deleteBoard(boardId);
        return new Response(null, { status: 204 });
      }

      if (parts[2] === "rename" && req.method === "PATCH") {
        const body = (await req.json()) as { title?: string };
        const renamed = await store.renameBoard(boardId, body.title ?? "");
        return Response.json(renamed);
      }

      if (parts[2] === "duplicate" && req.method === "POST") {
        const copy = await store.duplicateBoard(boardId);
        return Response.json(copy, { status: 201 });
      }

      if (parts[2] === "layout" && req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as {
          direction?: CanvasLayoutDirection;
          rootNodeId?: string;
        };
        const dir: CanvasLayoutDirection = body.direction === "TB" ? "TB" : "LR";
        const laidOut = await store.layoutBoard(boardId, dir, body.rootNodeId, "ui");
        return Response.json(laidOut);
      }

      if (parts[2] === "events" && req.method === "GET") {
        await store.ensureReady();
        return createSseResponse(store, boardId, req.signal);
      }
    }

    return Response.json({ error: "Not Found" }, { status: 404 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = message.includes("not found") ? 404 : message.includes("Invalid") ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}

async function readIncomingBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export async function handleCanvasNodeMiddleware(
  req: IncomingMessage,
  res: ServerResponse,
  options: CanvasRouterOptions = {},
): Promise<boolean> {
  const rawUrl = req.url || "/";
  const pathname = rawUrl.split("?")[0] || "/";
  if (!isCanvasPath(pathname)) return false;

  const host = req.headers.host || "127.0.0.1";
  const fullUrl = `http://${host}${rawUrl}`;
  const method = req.method || "GET";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) headers.append(key, v);
    } else {
      headers.set(key, value);
    }
  }

  const controller = new AbortController();
  res.on("close", () => controller.abort());

  const hasBody = method !== "GET" && method !== "HEAD";
  const bodyBuffer = hasBody ? await readIncomingBody(req) : undefined;
  const webReq = new Request(fullUrl, {
    method,
    headers,
    body: bodyBuffer && bodyBuffer.length > 0 ? new Uint8Array(bodyBuffer) : undefined,
    signal: controller.signal,
  });

  const webRes = await handleCanvasRequest(webReq, options);
  if (!webRes) return false;

  res.statusCode = webRes.status;
  webRes.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  if (!webRes.body) {
    res.end();
    return true;
  }

  const reader = webRes.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
  } catch {
  } finally {
    res.end();
  }
  return true;
}

import crypto from "node:crypto";
import type { CanvasLayoutDirection } from "../../src/hermes/canvasTypes.ts";
import type { CanvasStore, ConnectEdgePatch, UpsertNodePatch } from "./store.ts";

const MCP_PROTOCOL_VERSION = "2025-03-26";

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const TOOL_DEFINITIONS = [
  {
    name: "canvas_list_boards",
    description:
      "List all Hermaxx canvas boards with their IDs, titles, node/edge counts, and which board is currently open in the UI.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "canvas_create_board",
    description:
      "Create a new canvas board and make it active. Use template='mindmap' to seed a root mindmap node.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Board title" },
        template: {
          type: "string",
          enum: ["blank", "mindmap"],
          description: "Optional starter template",
        },
        rootTitle: {
          type: "string",
          description: "Optional root mindmap node title when template is mindmap",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "canvas_read_board",
    description:
      "Read a canvas board's nodes, edges, frames, and stroke count. Omit boardId to read the board currently open in Hermaxx.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: {
          type: "string",
          description: "Optional board ID (defaults to currently active board)",
        },
        nodeIds: {
          type: "array",
          items: { type: "string" },
          description: "Optional subset of node IDs to focus on",
        },
      },
    },
  },
  {
    name: "canvas_upsert_nodes",
    description:
      "Create or update one or more nodes (mindmap cards, sticky notes, freeform text, or section frames). Omit x/y for automatic non-overlapping placement; pass nearNodeId to place beside a parent/related node.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: {
          type: "string",
          description: "Optional board ID (defaults to currently active board)",
        },
        author: {
          type: "string",
          description: "Optional bot or author label shown on created nodes",
        },
        nodes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string", description: "Existing ID to update, or custom ID for a new node" },
              kind: {
                type: "string",
                enum: ["mindmap", "sticky", "text", "frame"],
              },
              title: { type: "string" },
              body: { type: "string", description: "Markdown or plain text content" },
              color: {
                type: "string",
                enum: ["default", "yellow", "blue", "green", "pink", "purple"],
              },
              fontSize: { type: "string", enum: ["sm", "md", "lg"] },
              x: { type: "number" },
              y: { type: "number" },
              width: { type: "number" },
              height: { type: "number" },
              parentId: { type: ["string", "null"], description: "Optional frame node ID" },
              nearNodeId: { type: "string", description: "Place automatically near this node ID" },
            },
          },
        },
      },
      required: ["nodes"],
    },
  },
  {
    name: "canvas_connect_nodes",
    description:
      "Create, update, or remove labeled edges connecting nodes on a canvas board.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: {
          type: "string",
          description: "Optional board ID (defaults to currently active board)",
        },
        edges: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              source: { type: "string", description: "Source node ID" },
              target: { type: "string", description: "Target node ID" },
              label: { type: "string", description: "Optional edge label" },
              style: { type: "string", enum: ["solid", "dashed"] },
              animated: { type: "boolean" },
              remove: { type: "boolean", description: "Set true to delete this edge" },
            },
            required: ["source", "target"],
          },
        },
      },
      required: ["edges"],
    },
  },
  {
    name: "canvas_delete_elements",
    description: "Delete nodes, edges, or freehand strokes by ID from a canvas board.",
    inputSchema: {
      type: "object",
      properties: {
        boardId: {
          type: "string",
          description: "Optional board ID (defaults to currently active board)",
        },
        nodeIds: { type: "array", items: { type: "string" } },
        edgeIds: { type: "array", items: { type: "string" } },
        strokeIds: { type: "array", items: { type: "string" } },
      },
    },
  },
  {
    name: "canvas_layout_mindmap",
    description:
      "Automatically arrange nodes into a clean non-overlapping mindmap hierarchy (left-to-right LR or top-to-bottom TB).",
    inputSchema: {
      type: "object",
      properties: {
        boardId: {
          type: "string",
          description: "Optional board ID (defaults to currently active board)",
        },
        direction: {
          type: "string",
          enum: ["LR", "TB"],
          description: "Layout direction (default LR)",
        },
        rootNodeId: {
          type: "string",
          description: "Optional root node ID to layout only that subtree",
        },
      },
    },
  },
] as const;

function safeTokenEquals(expected: string, actual: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyMcpAuth(req: Request, expectedToken: string): boolean {
  if (!expectedToken) return true;
  const auth = req.headers.get("authorization") || "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return safeTokenEquals(expectedToken, match[1].trim());
}

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function rpcError(id: string | number | null | undefined, code: number, message: string) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function toolOk(payload: unknown) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
    isError: false,
  };
}

function toolFail(message: string) {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

async function runTool(
  store: CanvasStore,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  store.recordToolCall(name);
  const boardId = typeof args.boardId === "string" ? args.boardId : undefined;

  switch (name) {
    case "canvas_list_boards": {
      const boards = await store.listBoards();
      return toolOk({ boards });
    }

    case "canvas_create_board": {
      const title = typeof args.title === "string" ? args.title : "Untitled Canvas";
      const template = args.template === "mindmap" ? "mindmap" : "blank";
      const rootTitle = typeof args.rootTitle === "string" ? args.rootTitle : undefined;
      const board = await store.createBoard({ title, template, rootTitle }, "mcp");
      return toolOk({
        boardId: board.id,
        title: board.title,
        rev: board.rev,
        nodes: board.nodes,
      });
    }

    case "canvas_read_board": {
      const board = await store.resolveBoard(boardId);
      const filterIds = Array.isArray(args.nodeIds)
        ? new Set(args.nodeIds.filter((x): x is string => typeof x === "string"))
        : null;
      const nodes = filterIds ? board.nodes.filter((n) => filterIds.has(n.id)) : board.nodes;
      const visibleIds = new Set(nodes.map((n) => n.id));
      const edges = filterIds
        ? board.edges.filter((e) => visibleIds.has(e.source) || visibleIds.has(e.target))
        : board.edges;
      return toolOk({
        boardId: board.id,
        title: board.title,
        rev: board.rev,
        nodes,
        edges,
        strokeCount: board.strokes.length,
      });
    }

    case "canvas_upsert_nodes": {
      const rawNodes = Array.isArray(args.nodes) ? (args.nodes as UpsertNodePatch[]) : [];
      if (rawNodes.length === 0) {
        return toolFail("nodes array must contain at least one node");
      }
      const actor = typeof args.author === "string" && args.author.trim() ? args.author.trim() : "hermes";
      const { board, changedNodeIds } = await store.upsertNodes(boardId, rawNodes, "mcp", actor);
      const changed = board.nodes.filter((n) => changedNodeIds.includes(n.id));
      return toolOk({
        boardId: board.id,
        rev: board.rev,
        changedNodeIds,
        nodes: changed,
      });
    }

    case "canvas_connect_nodes": {
      const rawEdges = Array.isArray(args.edges) ? (args.edges as ConnectEdgePatch[]) : [];
      if (rawEdges.length === 0) {
        return toolFail("edges array must contain at least one edge");
      }
      const { board, affectedEdgeIds } = await store.connectNodes(boardId, rawEdges, "mcp", "hermes");
      return toolOk({
        boardId: board.id,
        rev: board.rev,
        affectedEdgeIds,
        edgeCount: board.edges.length,
      });
    }

    case "canvas_delete_elements": {
      const nodeIds = Array.isArray(args.nodeIds)
        ? args.nodeIds.filter((x): x is string => typeof x === "string")
        : undefined;
      const edgeIds = Array.isArray(args.edgeIds)
        ? args.edgeIds.filter((x): x is string => typeof x === "string")
        : undefined;
      const strokeIds = Array.isArray(args.strokeIds)
        ? args.strokeIds.filter((x): x is string => typeof x === "string")
        : undefined;
      const board = await store.deleteElements(
        boardId,
        { nodeIds, edgeIds, strokeIds },
        "mcp",
        "hermes",
      );
      return toolOk({
        boardId: board.id,
        rev: board.rev,
        nodeCount: board.nodes.length,
        edgeCount: board.edges.length,
        strokeCount: board.strokes.length,
      });
    }

    case "canvas_layout_mindmap": {
      const direction: CanvasLayoutDirection = args.direction === "TB" ? "TB" : "LR";
      const rootNodeId = typeof args.rootNodeId === "string" ? args.rootNodeId : undefined;
      const board = await store.layoutBoard(boardId, direction, rootNodeId, "mcp", "hermes");
      return toolOk({
        boardId: board.id,
        rev: board.rev,
        direction,
        nodeCount: board.nodes.length,
      });
    }

    default:
      return toolFail(`Unknown tool: ${name}`);
  }
}

async function processSingleRpc(
  store: CanvasStore,
  rpc: JsonRpcRequest,
): Promise<Record<string, unknown> | null> {
  const isNotification = rpc.id === undefined;
  const method = rpc.method;
  if (typeof method !== "string") {
    return isNotification ? null : rpcError(rpc.id, -32600, "Invalid Request");
  }

  switch (method) {
    case "initialize": {
      const requestedVersion =
        typeof rpc.params?.protocolVersion === "string"
          ? rpc.params.protocolVersion
          : MCP_PROTOCOL_VERSION;
      return rpcResult(rpc.id, {
        protocolVersion: requestedVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: "hermaxx-canvas",
          version: "0.1.0",
        },
        instructions:
          "Hermaxx Canvas MCP server. Use canvas_read_board (boardId optional -> defaults to the currently open board), canvas_upsert_nodes, canvas_connect_nodes, canvas_delete_elements, and canvas_layout_mindmap to collaborate live with the user.",
      });
    }

    case "notifications/initialized":
    case "notifications/cancelled":
      return null;

    case "ping":
      return rpcResult(rpc.id, {});

    case "tools/list":
      return rpcResult(rpc.id, { tools: TOOL_DEFINITIONS });

    case "tools/call": {
      const toolName = typeof rpc.params?.name === "string" ? rpc.params.name : "";
      const toolArgs =
        rpc.params?.arguments && typeof rpc.params.arguments === "object"
          ? (rpc.params.arguments as Record<string, unknown>)
          : {};
      if (!toolName) {
        return rpcError(rpc.id, -32602, "Missing tool name");
      }
      try {
        const result = await runTool(store, toolName, toolArgs);
        return rpcResult(rpc.id, result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return rpcResult(rpc.id, toolFail(msg));
      }
    }

    default:
      return isNotification ? null : rpcError(rpc.id, -32601, `Method not found: ${method}`);
  }
}

export async function handleCanvasMcpRequest(
  req: Request,
  store: CanvasStore,
  expectedToken = "",
): Promise<Response> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Accept",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (!verifyMcpAuth(req, expectedToken)) {
    return Response.json(
      { error: "unauthorized", detail: "Valid Bearer token required" },
      { status: 401, headers },
    );
  }

  if (req.method === "DELETE") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method === "GET") {
    return Response.json(
      {
        name: "hermaxx-canvas",
        protocol: "mcp-streamable-http",
        protocolVersion: MCP_PROTOCOL_VERSION,
        tools: TOOL_DEFINITIONS.map((t) => t.name),
      },
      { status: 200, headers },
    );
  }

  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405, headers });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json(rpcError(null, -32700, "Parse error"), { status: 400, headers });
  }

  const sessionId = req.headers.get("mcp-session-id") || crypto.randomUUID();
  const responseHeaders = {
    ...headers,
    "Content-Type": "application/json",
    "Mcp-Session-Id": sessionId,
  };

  if (Array.isArray(body)) {
    const responses: Record<string, unknown>[] = [];
    for (const item of body) {
      const res = await processSingleRpc(store, (item ?? {}) as JsonRpcRequest);
      if (res) responses.push(res);
    }
    if (responses.length === 0) {
      return new Response(null, { status: 202, headers: responseHeaders });
    }
    return new Response(JSON.stringify(responses), { status: 200, headers: responseHeaders });
  }

  const single = await processSingleRpc(store, (body ?? {}) as JsonRpcRequest);
  if (!single) {
    return new Response(null, { status: 202, headers: responseHeaders });
  }
  return new Response(JSON.stringify(single), { status: 200, headers: responseHeaders });
}

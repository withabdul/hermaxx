import { handleCanvasRequest, isCanvasSsePath } from "./http";
import { CanvasStore } from "./store";

const HOST = process.env.CANVAS_HOST || process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.CANVAS_PORT || 4174);
const DATA_DIR = process.env.HERMAXX_CANVAS_DATA_DIR || undefined;
const MCP_TOKEN = (process.env.HERMAXX_CANVAS_MCP_TOKEN || "").trim();

const store = new CanvasStore(DATA_DIR);

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  idleTimeout: 120,
  async fetch(req, srv) {
    const url = new URL(req.url);
    if (url.pathname === "/__hermaxx/health") {
      return Response.json({ ok: true });
    }
    if (req.method === "GET" && isCanvasSsePath(url.pathname)) {
      srv.timeout(req, 0);
    }
    const res = await handleCanvasRequest(req, { store, mcpToken: MCP_TOKEN });
    if (res) return res;
    return Response.json(
      {
        service: "hermaxx-canvas",
        endpoints: ["/__hermaxx/canvas/status", "/__hermaxx/mcp/canvas"],
      },
      { status: 404 },
    );
  },
});

console.log(
  `[hermaxx-canvas] listening on http://${server.hostname}:${server.port} (MCP: /__hermaxx/mcp/canvas)`,
);

# Protocol Layer (`src/hermes/`)

## Framework-Free Boundary

`src/hermes/` is pure TypeScript with **zero React imports** so a future GPUI (Rust) client can mirror the exact same types, REST contract, and JSON-RPC 2.0 wire behavior.

| File | Responsibility |
| --- | --- |
| `types.ts` | REST request/response shapes, `ConnectionConfig`, `ProxyMeta`, `BotProfile`, `CronJob`, `SkillInfo`, `SystemStats` |
| `rpcTypes.ts` | WS event names/payloads, `ChatMessage`, `BotLiveState`, `SUPPORTED_SERVER_REQUESTS`, `GatewayClientInterface` |
| `groupTypes.ts` | Group room/member/event/state/attachment types, `MAX_GROUP_NOTES_BYTES` (4096), `MAX_GROUP_PURPOSE_CHARS` (500) |
| `http.ts` | `createRawTransport`, `createHttpTransport`, `appendProfile()`, `HermesApiError` |
| `rest.ts` | `HermesRestApi` interface + `createLiveRestClient` |
| `gateway.ts` | `HermesGatewayClient` implementing `GatewayClientInterface` for `/api/ws` |
| `groups.ts` | `createGroupsApi(gateway)` wrapper over `groups.*` RPCs + `newId`, `groupHandle`, `localMember`, `eventText`, `eventMemberId`, `attachmentKind` |
| `storage.ts` | Config/secret persistence, `fetchProxyMeta()`, `encodeBasicBase64()`, `extractHostLabel()` |
| `demoData.ts` | In-memory `DemoStore` seed data |
| `demoRest.ts` | `createDemoRest(store)` implementing `HermesRestApi` |
| `demoGateway.ts` | `createDemoGateway(store)` implementing `GatewayClientInterface` |
| `demoGroups.ts` | `createDemoGroups(store, emit)` handling `groups.*` RPCs in demo mode |
| `canvasTypes.ts` | Framework-free `CanvasBoard`, `CanvasNode`, `CanvasEdge`, `CanvasStroke`, SSE event, and MCP status types + seed board |
| `canvasLayout.ts` | Pure Dagre mindmap layout (`layoutCanvasBoard`) shared by browser demo fallback and server MCP |
| `canvasClient.ts` | `CanvasClient` interface + `createServerCanvasClient` (REST + SSE) + `createLocalCanvasClient` (`localStorage` demo fallback) |

## REST Transport (`http.ts`, `rest.ts`)

- All requests send `credentials: "include"` so HttpOnly session cookies flow through same-origin proxies.
- `appendProfile(url, profile)` appends `?profile=<name>` (or `&profile=`) and omits it when `profile` is empty or `"default"`.
- Headers added by `createRawTransport`:
  - `X-Hermaxx-Target`: set when `cfg.useProxy && cfg.targetUrl` and `proxy.mode !== "vite-dev"`.
  - `X-Hermes-Session-Token`: set when `authMode === "token"` and token is non-empty.
  - `Authorization: Basic ...`: set when `authMode === "http-basic"` and credentials are present.
  - `Content-Type: application/json`: set automatically when `init.body` is present and no Content-Type header is already set.
- Non-2xx responses throw `HermesApiError(detail, status, code)` with `.isUnauthorized` (`status === 401`). `204` resolves to `undefined`.

## Gateway JSON-RPC 2.0 Wire Invariants (`gateway.ts`, `rpcTypes.ts`)

- **Framing:** one JSON object per WebSocket text frame (never NDJSON).
- **Capabilities handshake:** send `client.capabilities({ server_requests: true })` once per connection (450 ms after `open`, or earlier on `gateway.ready`).
- **Keepalive:** send `gateway.ping` every 25 s (8 s timeout).
- **WebSocket auth:**
  - `password` / `cookie` modes (and `http-basic` when ticket endpoint succeeds): call `POST /api/auth/ws-ticket` and connect with subprotocols `["hermes-gateway-v1", "hermes-gateway-ticket.<ticket>"]`.
  - `hermes-gateway-v1` **must stay first** (`server/proxy.ts` echoes `protocols[0]` back to the browser).
  - Never offer bare `hermes-gateway-v1` without a ticket; the browser drops the socket when the server rejects the subprotocol.
  - `token` mode passes `?token=<sessionToken>` in the query string instead.
  - Dynamic proxy overrides pass `_target` (outside `vite-dev`) and `_basic` (in `http-basic` when `proxy.dynamicAllowed`).
- **Profile scoping:** one socket serves one profile (`?profile=<name>`, omitted for `default`). Calling `connect(profile)` tears down the previous socket and connects to the new profile.
- **Reconnect policy:** close codes `1008`, `4001`, `4003`, `4401`, `4403` are auth errors and stop reconnection (`state = "error"`). Other closes backoff-reconnect (`1000 * 1.7^(attempts - 1)`, capped at 15 s, up to 8 retries).
- **Frame routing (`onFrame`):**
  1. `method === "event"` with object `params` -> dispatches `GatewayEvent` to `on(ev.type)` and `on("*")`.
  2. String `id` + string `method` -> **server->client request** (`ServerRequestFrame`). `HermesContext` shows methods in `SUPPORTED_SERVER_REQUESTS` (`approval`, `clarify`, `sudo`, `secret`, `vault.code`, `vault.unlock_prompt`) in `ApprovalCard`, and rejects all others immediately with `-32601` so the agent never stalls. `request.cancel` removes a pending card.
  3. Numeric `id` without `method` -> resolves or rejects the matching pending `request()` promise (default timeout 30 s; `groups.ts` uses `LONG_MS = 60_000`).

## Demo Sandbox Parity (3-Place Rule)

Demo Sandbox must keep every screen usable without a backend:

- **Every new REST method** goes in three places:
  1. `HermesRestApi` in `src/hermes/rest.ts`
  2. `createLiveRestClient` in `src/hermes/rest.ts`
  3. `createDemoRest` in `src/hermes/demoRest.ts` (seed data in `src/hermes/demoData.ts` if needed)
- **Every new Gateway RPC / event** goes in:
  1. Types in `src/hermes/rpcTypes.ts` (or `groupTypes.ts`)
  2. Live caller (`gateway.request` / `src/hermes/groups.ts`)
  3. Demo handler (`src/hermes/demoGateway.ts` or `src/hermes/demoGroups.ts`)

## Canvas REST, SSE & Streamable HTTP MCP (`server/canvas/`)

- Browser Canvas API lives under `/__hermaxx/canvas/*` (`status`, `active`, `boards`, `boards/:id`, `rename`, `duplicate`, `layout`, and `boards/:id/events` SSE live sync).
- Streamable HTTP MCP endpoint lives at `/__hermaxx/mcp/canvas` (JSON-RPC 2.0, optional `Authorization: Bearer <HERMAXX_CANVAS_MCP_TOKEN>`). Exposes 7 tools: `canvas_list_boards`, `canvas_create_board`, `canvas_read_board`, `canvas_upsert_nodes`, `canvas_connect_nodes`, `canvas_delete_elements`, `canvas_layout_mindmap`.
- Every MCP tool defaults `boardId` to the active board tracked by `/__hermaxx/canvas/active`, persists atomically to `data/canvas/<id>.json`, and broadcasts `board.updated` over SSE.
- `server/canvas/standalone.ts` (`bun run canvas:server`) runs the same store + MCP endpoint standalone on a VPS if needed.

## Upstream Hermes Source Lookup

hermaxx exposes only a subset of the Hermes backend. Before deciding an endpoint, event, or payload field does not exist, query the upstream repository:

```bash
npx ctx7@latest code /nousresearch/hermes-agent '<regex>'
```

Key upstream locations:
- REST route handlers: `hermes_cli/web_routers/`
- WebSocket gateway & change watchers: `tui_gateway/` (e.g. `tui_gateway/server.py`, `tui_gateway/change_watcher.py`)
- Auth / WS boundary: `hermes_cli/web_server_boundary.py`, `hermes_cli/web_server_chat.py`
- Reference clients: `web/src/lib/api.ts`, `apps/desktop/src/api/`

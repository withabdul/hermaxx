# Proxies, Auth & Environment

The browser always talks same-origin to `/api/*` and `/auth/*`. Two proxies relay HTTP and WebSocket traffic to the upstream Hermes VPS:

| Capability | Dev Proxy (`vite.config.ts`) | Prod Proxy (`server/proxy.ts`) |
| --- | --- | --- |
| Runtime | `bun run dev` (Vite dev server) | `bun run serve` (Bun HTTP/WS server serving `dist/` on `HOST:PORT`, default `127.0.0.1:4173`) |
| Metadata endpoint | `/__hermaxx/proxy-status` -> `mode: "vite-dev"`, `dynamicAllowed: false`; Canvas API + MCP mounted at `/__hermaxx/canvas/*` & `/__hermaxx/mcp/canvas` | `/__hermaxx/proxy-status` -> `mode: "bun-proxy"`, `dynamicAllowed` per loopback check; Canvas API + MCP mounted at `/__hermaxx/canvas/*` & `/__hermaxx/mcp/canvas` |
| Relayed paths | `/api/*`, `/auth/*` (HTTP + WS) | `/api/*`, `/auth/*`, `/api/ws` |
| Origin & Referer | Rewrites both to upstream target origin | Rewrites both to upstream target origin (strips browser `Host`, `Origin`, `Referer`) |
| Auth injection | Injects `HERMES_SESSION_TOKEN` (`X-Hermes-Session-Token`) and `HERMES_BASIC_USER`/`PASS` (`Authorization`) when client didn't send them | Same, plus optional dynamic token/basic overrides when `ALLOW_DYNAMIC` is true |
| Cookie rewriting | Aliases `__Host-` / `__Secure-` and strips `Secure` / `Domain` | Same; iterates `headers.getSetCookie()` so multiple `Set-Cookie` headers are never joined |
| Dynamic target | **Not supported** (client skips `X-Hermaxx-Target` and `_target` in `vite-dev` mode) | Supported only when `HERMAXX_ALLOW_DYNAMIC_TARGET=true` AND `HOST` is `127.0.0.1` or `localhost` (`X-Hermaxx-Target` header, `_target` / `_basic` WS query params) |

**Sync rule:** any change to cookie aliasing, header stripping, or auth injection in one proxy usually needs the identical change in the other.

## Cookie Prefix Aliasing

Browsers silently drop `__Host-` and `__Secure-` cookies over plain HTTP localhost once `Secure` is removed. Both proxies apply the same reversible transform:

1. **Downstream (`Set-Cookie` -> browser):**
   - `__Host-` -> `__hx_host_`
   - `__Secure-` -> `__hx_sec_`
   - Strips `Domain=...` and `Secure`; normalizes `Path=/`; rewrites `SameSite=None` -> `SameSite=Lax`.
2. **Upstream (`Cookie` -> VPS):**
   - `__hx_host_` -> `__Host-`
   - `__hx_sec_` -> `__Secure-`

## Auth Modes (`ConnectionConfig.authMode`)

| Mode | HTTP Mechanism | WebSocket Mechanism |
| --- | --- | --- |
| `password` (default) | `POST /auth/password-login` sets HttpOnly session cookie; `GET /api/auth/me` verifies session | Single-use `POST /api/auth/ws-ticket` -> subprotocol (`docs/protocol.md`) |
| `cookie` | Reuses existing HttpOnly session cookie | Single-use `POST /api/auth/ws-ticket` -> subprotocol |
| `http-basic` | `Authorization: Basic ...` header (via `encodeBasicBase64`) | Attempts `ws-ticket`; passes `_basic` WS query param when `proxy.dynamicAllowed` |
| `token` | `X-Hermes-Session-Token` header | `?token=<sessionToken>` WS query param |

- When `config.mode === "live"`, `status.auth_required` is true, `authMode === "password"`, and `getAuthMe()` returns `null` (or any call throws 401 `HermesApiError`), `HermesContext` sets `authNeeded = true`.
- Non-secret connection settings persist in `localStorage` (`hermaxx.connection.v1`); tokens and Basic passwords persist in `sessionStorage` only (`src/hermes/storage.ts`).

## Environment Variables (`.env.example`)

| Variable | Scope | Purpose |
| --- | --- | --- |
| `HERMES_TARGET_URL` | Dev + Prod | Upstream HTTPS URL of `hermes serve` (empty -> app boots in Demo Sandbox) |
| `HERMES_SESSION_TOKEN` | Dev + Prod | Optional static `HERMES_DASHBOARD_SESSION_TOKEN` |
| `HERMES_BASIC_USER` / `HERMES_BASIC_PASS` | Dev + Prod | Optional upstream Nginx/Caddy HTTP Basic credentials |
| `PORT` | Prod (`server/proxy.ts`) | Local Bun proxy port (default `4173`) |
| `HOST` | Prod (`server/proxy.ts`) | Bind host (default `127.0.0.1`; non-loopback disables dynamic target) |
| `HERMAXX_ALLOW_DYNAMIC_TARGET` | Prod (`server/proxy.ts`) | Default `"true"`; allows Connection modal URL overrides on loopback only |
| `HERMAXX_CANVAS_DATA_DIR` | Dev + Prod + Standalone | Optional Canvas board JSON storage directory (default `./data/canvas`) |
| `HERMAXX_CANVAS_MCP_TOKEN` | Dev + Prod + Standalone | Optional Bearer token required for `/__hermaxx/mcp/canvas` |
| `HERMAXX_CANVAS_URL` | Dev + Prod | Optional upstream URL forwarding `/__hermaxx/canvas/*` and `/__hermaxx/mcp/canvas` to a standalone Canvas server |

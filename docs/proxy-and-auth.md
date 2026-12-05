# Proxies, Auth & Environment

The browser always talks same-origin to `/api/*` and `/auth/*`. Two proxies relay HTTP and WebSocket traffic to the upstream Hermes VPS:

| Capability | Dev Proxy (`vite.config.ts`) | Prod Proxy (`server/proxy.ts`) |
| --- | --- | --- |
| Runtime | `bun run dev` (Vite dev server) | `bun run serve` (Bun HTTP/WS server serving `dist/` on `HOST:PORT`, default `127.0.0.1:4173`) |
| Metadata endpoint | `/__hermaxx/proxy-status` -> `mode: "vite-dev"`, `dynamicAllowed: false`; Canvas API + MCP mounted at `/__hermaxx/canvas/*` & `/__hermaxx/mcp/canvas` | `/__hermaxx/health` -> `{ ok: true }`; `/__hermaxx/proxy-status` -> `mode: "bun-proxy"`, `dynamicAllowed` per loopback + direct-request check; Canvas API + MCP mounted at `/__hermaxx/canvas/*` & `/__hermaxx/mcp/canvas` |
| Relayed paths | `/api/*`, `/auth/*` (HTTP + WS) | `/api/*`, `/auth/*`, `/api/ws` (streams HTTP responses; `idleTimeout: 120` s, disabled per request for SSE) |
| Origin & Referer | Rewrites both to upstream target origin | Rewrites both to upstream target origin (strips browser `Host`, `Origin`, `Referer`) |
| Auth injection | Injects `HERMES_SESSION_TOKEN` (`X-Hermes-Session-Token`) and `HERMES_BASIC_USER`/`PASS` (`Authorization`) when client didn't send them | Same, plus optional dynamic token/basic overrides when `canUseDynamicTarget(req)` is true |
| Cookie rewriting | Aliases `__Host-` / `__Secure-` and strips `Secure` / `Domain` | Plain HTTP: same aliasing + strips `Secure`. HTTPS (or trusted `X-Forwarded-Proto: https`): preserves native prefixes and ensures `Secure` + `Path=/` (strips `Domain`). Iterates `headers.getSetCookie()` so multiple `Set-Cookie` headers are never joined |
| Dynamic target | **Not supported** (client skips `X-Hermaxx-Target` and `_target` in `vite-dev` mode) | Direct loopback requests only (`127.0.0.1`, `localhost`, `::1`, and no `X-Forwarded-*` / `Forwarded` / `Tailscale-User-Login` headers). When `HERMAXX_ALLOW_DYNAMIC_TARGET` is unset, defaults to `true` only if `HERMES_TARGET_URL` is empty (`X-Hermaxx-Target` header, `_target` / `_basic` WS query params) |

**Sync rule:** any change to cookie aliasing, header stripping, or auth injection in one proxy usually needs the identical change in the other.

## Cookie Prefix Aliasing

Browsers silently drop `__Host-` and `__Secure-` cookies over plain HTTP localhost once `Secure` is removed. Both proxies apply the same reversible transform:

1. **Downstream (`Set-Cookie` -> browser):**
   - Plain HTTP (`vite.config.ts` and direct HTTP to `server/proxy.ts`): aliases `__Host-` -> `__hx_host_` and `__Secure-` -> `__hx_sec_`, strips `Domain=...` and `Secure`, normalizes `Path=/`, rewrites `SameSite=None` -> `SameSite=Lax`.
   - HTTPS client behind a trusted reverse proxy (`server/proxy.ts` when `url.protocol === "https:"` or `HERMAXX_TRUST_PROXY` + `X-Forwarded-Proto: https`): preserves native `__Host-` / `__Secure-` prefixes, strips `Domain=...`, ensures `Path=/` and `Secure`, rewrites `SameSite=None` -> `SameSite=Lax`.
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
| `HOST` | Prod (`server/proxy.ts`) | Bind host (default `127.0.0.1`; non-loopback disables dynamic target and defaults `HERMAXX_TRUST_PROXY` to `false`) |
| `HERMAXX_ALLOW_DYNAMIC_TARGET` | Prod (`server/proxy.ts`) | Unset defaults to `true` only when `HERMES_TARGET_URL` is empty; direct loopback only (always disabled for forwarded proxy requests). Set `false` for Tailscale Serve / deployments |
| `HERMAXX_TRUST_PROXY` | Prod (`server/proxy.ts`) | Trust `X-Forwarded-Proto` for `Secure` cookies (default `true` on loopback hosts, `false` otherwise) |
| `HERMAXX_CANVAS_DATA_DIR` | Dev + Prod + Standalone | Optional Canvas board JSON storage directory (default `./data/canvas`) |
| `HERMAXX_CANVAS_MCP_TOKEN` | Dev + Prod + Standalone | Optional Bearer token required for `/__hermaxx/mcp/canvas` |
| `HERMAXX_CANVAS_URL` | Dev + Prod | Optional upstream URL forwarding `/__hermaxx/canvas/*` and `/__hermaxx/mcp/canvas` to a standalone Canvas server |

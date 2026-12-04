# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

hermaxx is a web client for the [Hermes Agent](https://github.com/NousResearch/hermes-agent) headless backend (`hermes serve`). The UI is a "bot workspace": each Hermes **profile** is shown as a **bot** with its own chats, persona (`SOUL.md`), skills, MCP servers, config, and cron jobs ("routines").

Stack: React 19, Vite 6, Tailwind v4 (`@theme` tokens in `src/index.css`), Bun. The import alias `@/` maps to `src/`.

Views (`src/lib/views.ts`): `chats`, `library`, `plugins`, `routines`, `system`. When you add or remove a user-facing feature, update the Features list in `README.md`.

## Workflow

- Typecheck: `bun x tsc --noEmit -p tsconfig.app.json`. The `typecheck` script in `package.json` checks nothing, because the root `tsconfig.json` has `files: []`.
- Build: `bun run build` (runs `tsc -b` and `vite build`). The ">500 kB chunk" warning is known and harmless.
- After code changes, typecheck and build. The user runs `bun run serve` (serves `dist/`) in their own terminal. Do not start `bun run dev` or `bun run serve`, and do not run browser tests, unless the user asks.
- There is no test suite and no linter.
- Do not add code comments (no `//`, `/* */`, JSDoc, or `{/* */}` in JSX). Do not delete or rewrite existing comments unless the code they describe changes.
- Every UI change must work on mobile (below `lg`, 1024px) as well as desktop, without the user having to QA it. Check: touch has no right-click (use `useLongPress` from `src/gestures/`), no hover (use `pointer-coarse:` for hover-only controls), small screens (no fixed-width side-by-side panes; use master-detail), safe-area insets, and the floating tab bar space (`TAB_BAR_SPACE`).
- Tailwind classes must be canonical: `size-7` not `h-7 w-7`, `p-2` not `px-2 py-2`, `wrap-anywhere` not `[overflow-wrap:anywhere]`, theme scale values instead of arbitrary values that match them. No raw hex colors: use the `@theme` tokens in `src/index.css`, and add a token there if no token fits. To check a class string, run `echo "<classes>" | npx -y @tailwindcss/cli@latest canonicalize --css src/index.css --stream --format jsonl`. It also reorders classes; ignore order-only changes.

## Architecture

### Protocol layer: `src/hermes/`

Framework-free TypeScript. Keep React out of it: a future GPUI (Rust) client will mirror this contract.

- `types.ts`: REST and connection types. `rpcTypes.ts`: WebSocket event and chat timeline types, plus `GatewayClientInterface`.
- `http.ts`: fetch transport. Adds auth headers per `authMode`, adds `X-Hermaxx-Target` when the Bun proxy is used, and throws `HermesApiError`. `appendProfile()` adds `?profile=` (omitted for `default`).
- `rest.ts`: `HermesRestApi` interface plus `createLiveRestClient`.
- `gateway.ts`: `HermesGatewayClient`, a JSON-RPC 2.0 client for `/api/ws`.
- `demoData.ts` / `demoRest.ts` / `demoGateway.ts`: an in-memory **Demo Sandbox** that implements the same two interfaces.
- `storage.ts`: connection config persistence. Non-secret fields go to `localStorage` (`hermaxx.connection.v1`). The token and Basic password go to `sessionStorage` only.

**Every new REST method must be added in three places:** the `HermesRestApi` interface, `createLiveRestClient`, and `createDemoRest`. The same applies to new gateway RPC methods that the demo must answer (`demoGateway.ts`).

hermaxx uses only a subset of the Hermes API. Before you decide that Hermes has no endpoint for something, search the upstream source: `npx ctx7@latest code /nousresearch/hermes-agent '<regex>'`. Route files are in `hermes_cli/web_routers/`. Client examples are in `web/src/lib/api.ts` and `apps/desktop/src/api/`. Comments in this repo cite upstream file paths (for example `tui_gateway/server.py`); keep that habit when you mirror a wire shape.

### Gateway wire facts (`gateway.ts`)

- One JSON object per WebSocket text frame (not NDJSON).
- After open, send `client.capabilities({ server_requests: true })` once per connection (also on `gateway.ready`). Ping with `gateway.ping` every 25 s.
- Auth for password/cookie modes: get a single-use ticket from `POST /api/auth/ws-ticket` and pass it as a **subprotocol**: `["hermes-gateway-v1", "hermes-gateway-ticket.<ticket>"]`. `hermes-gateway-v1` must stay first (the Bun proxy echoes `protocols[0]`). Never offer the bare protocol without a ticket, or the browser drops the socket. Token mode uses `?token=` instead.
- Close codes 1008/4001/4003/4401/4403 are auth errors: no reconnect. Other closes reconnect with backoff.
- Frames with string `id` + `method` are **server→client requests**. Only methods in `SUPPORTED_SERVER_REQUESTS` (`rpcTypes.ts`) are shown (in `ApprovalCard`). `HermesContext` answers all others at once with error `-32601`, so the agent does not wait. `request.cancel` events remove a pending request.
- One socket serves one profile. `connect(profile)` reconnects when the active bot changes.

### State: `src/context/HermesContext.tsx`

The single provider. It builds both the demo bundle and the live bundle once, and exposes the active one as `rest` / `gateway` based on `config.mode`. Components always call `useHermes().rest` / `.gateway`, never a concrete client.

Boot order: fetch `/__hermaxx/proxy-status` → if no saved config and the proxy has a target, switch to `live` mode → connect gateway for the active bot → `refreshRoster()`. The roster comes from RPC `profiles.list` (with REST `getProfiles()` as fallback). It also holds auth state, pending server requests, and toasts.

### Chat: `src/hooks/useBotChat.ts`

The biggest piece of logic. Key facts:

- Two session IDs exist. `sessionId` is the durable SQLite ID (used by REST and the sidebar). `rpcSessionRef` is the ephemeral 8-char runtime handle from `session.create` / `session.resume`. Do not mix them.
- Without a selected session, a bot opens its latest session (`getLatestBotSession`), its "forever chat". A draft-new state starts a new session on the first send.
- Send flow: resume or create the RPC session, then `prompt.submit`. While a turn streams, new text goes to `session.steer`. Stop uses `session.interrupt`. Model switches use `slash.exec` (`/model … --session`).
- Streaming: `message.delta` is deduplicated by `offset` per segment. Reasoning arrives on `reasoning.delta`, `thinking.delta`, and `reasoning.available`. Tools on `tool.start` / `tool.complete`. Context usage on `session.info` / `session.usage`.
- History loads from REST `getSessionMessages` and is mapped by `src/lib/mapMessages.ts`.

Other per-bot hooks in `src/hooks/` (`useBotSessions`, `useBotRoutines`, `useBotSoul`, …) wrap REST calls with the bot name as the profile.

### Proxies (two copies of the same logic)

The browser always calls same-origin `/api/*` and `/auth/*`. Two proxies relay to the VPS:

- **Dev**: `vite.config.ts` (`server.proxy`, plus a `/__hermaxx/proxy-status` middleware that reports `mode: "vite-dev"`).
- **Prod**: `server/proxy.ts`, a Bun server that serves `dist/` on `127.0.0.1:4173` and relays HTTP and WebSocket.

Both rewrite `Origin`/`Referer` to the target, inject `HERMES_SESSION_TOKEN` or Basic auth from env, and rewrite cookies for plain-HTTP localhost: `__Host-` → `__hx_host_`, `__Secure-` → `__hx_sec_`, and drop `Secure`/`Domain`. They restore the prefixes on the way upstream. **A change to cookie or header handling in one proxy usually needs the same change in the other.**

Only the Bun proxy supports a **dynamic target**: when `HERMAXX_ALLOW_DYNAMIC_TARGET=true` and it binds to loopback, the client may override the target with the `X-Hermaxx-Target` header or the `_target` / `_basic` WS query params. The client skips these in `vite-dev` mode.

### UI

Desktop and mobile have separate shells. Logic is shared:

- `src/hooks/useWorkspace.ts` holds all app state (view, session selection, chat, routines, modal state) and returns one `Workspace` object. Shells get it as the `ws` prop.
- `src/App.tsx` calls `useWorkspace()`, picks `DesktopShell` or `MobileShell` with `useIsMobile()` (both lazy-loaded), and renders the shared modals and toasts.
- `components/desktop/`: `DesktopShell` (`NavRail` | `DesktopSidebar` | chat | `InspectorPanel`), with desktop-only state (rail expanded, panel open). `DesktopComposer` is one row with the `ModelPickerPopover`.
- `components/mobile/`: `MobileShell` (`MobileTabBar`, list→chat master-detail with `history` back support, `InspectorSheet`), with mobile-only state. `MobileComposer` puts the text on its own row and opens `ModelPickerSheet`. Use `BottomSheet` for new mobile sheets.
- Each shell passes its composer to `ChatPane` through the `Composer` prop. Composer logic is in `useComposer`, and the shared parts are in `chat/ComposerParts.tsx`. The model picker content (`ModelPickerPanel`, with `useModelOptions` and `useReasoningEffort`) is shared by the popover and the sheet. The inspector gets its picker the same way (`ModelPicker` prop on `InspectorBody` → `BotInfoCard`). `BottomSheet` renders in a portal, so a sheet can open from inside another sheet.
- Shared parts in the area folders (`chat`, `groups`, `sidebar`, `inspector`, `modals`, `pages`, `ui`, `avatar`, `system`): for example `BotRoster`, `InspectorBody`, `WorkspaceChat`, `WorkspacePages`, `GroupChatPane`.
- Group Chats: `useGroups` (room list) and `useGroupRoom` (one open room) live in `useWorkspace`. `WorkspaceChat` shows `GroupChatPane` when `ws.groupId` is set. Each shell passes its group composer (`DesktopGroupComposer` / `MobileGroupComposer`, logic in `useGroupComposer`, shared parts in `groups/GroupComposerParts.tsx`). The `groups.*` RPC wrapper is `src/hermes/groups.ts`; the demo answers through `demoGroups.ts`. Threads come from `payload.thread_id` (`src/lib/groupThreads.ts`); the open thread is `ws.groupThreadId`. `GroupThreadView` is shared; the desktop shows it in `DesktopThreadPanel` (in place of the inspector), the mobile shell in `MobileThreadScreen` (with a `hermaxxThread` history entry). Shared primitives are in `components/ui/`. Gesture hooks are in `src/gestures/`.
- Rule: put structural or behavior differences (layout, navigation, gestures) in the shell folders, not as `isMobile` branches in shared components. Small CSS tweaks (`max-lg:` padding, safe-area) in shared components are fine. Shared components must not import from `desktop/` or `mobile/`.

The visual style is light and iMessage-like; use the `@theme` color tokens (`ink`, `line`, `surface-*`, `imsg-blue`) instead of raw hex values.

## Environment

See `.env.example`. `HERMES_TARGET_URL` is the VPS URL. `HERMES_SESSION_TOKEN` and `HERMES_BASIC_USER`/`HERMES_BASIC_PASS` are optional. `PORT` and `HERMAXX_ALLOW_DYNAMIC_TARGET` apply only to the Bun proxy. With no target configured, the app runs in Demo Sandbox mode.

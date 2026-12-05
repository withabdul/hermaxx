# hermaxx

A web client for the [Hermes Agent](https://github.com/NousResearch/hermes-agent) headless backend (`hermes serve`).

hermaxx shows each Hermes **profile** as a **bot**. Each bot has its own chats, persona, skills, MCP servers, model, config, and routines. The UI is light and chat-first, in an iMessage-like style.

Built with **React 19 + Vite + Tailwind v4 + Bun**. Protocol types and clients live in `src/hermes/` with no React code, so a future **GPUI (Rust)** desktop client can mirror the same contract.

## Features

- **Chats** — three columns: bot sidebar, chat pane, and bot inspector.
  - **Sidebar**: bot roster (default bot first, then most recently active), sessions per bot, new session, new bot. Right-click a bot to pin it: pinned bots show as a grid of large avatars at the top (up to 9, saved in the browser), with typing, approval, and unread badges.
  - **Chat**: JSON-RPC 2.0 WebSocket client for `/api/ws`. It streams tokens (`message.delta` with offset dedup), shows collapsible reasoning, and shows tool calls with inline diffs. You can steer a running turn (`session.steer`) and stop it (`session.interrupt`).
  - **Interactive requests**: the server can ask for `approval`, `clarify`, `sudo`, `secret`, and vault prompts. hermaxx shows these as inline cards.
  - **Composer**: per-chat model picker, reasoning effort slider, and a context meter (how full the context window is) with a "start fresh" action (`Ctrl/⌘+Shift+K`).
  - **Header**: click the bot notch to show or hide the inspector.
  - **Inspector**: bot info, persona (`SOUL.md`) preview, the bot's skills with quick on/off switches, read-only memory (`MEMORY.md` / `USER.md`), and the bot's routines.
  - **Mentions**: type `@` in a bot chat to pick another bot (Hermes handles, `@hermes` for the default bot). The bot you chat with reads the mention and can pass the message on with `message_agent`.
  - **Bot-to-bot messages**: when a bot uses the `message_agent` tool, the chat shows a card with the target bots, the message, and the delivery status. Tap a target to open that bot's chat.
- **Group Chats** — Hermes hosted rooms (`groups.*` RPC). Create a group from 2 or more bots, then chat with all of them in one thread.
  - **Threads**: like Hermes Desktop, each message sent from the group's thread list starts a new thread and opens it immediately. On desktop, the group opens in a resizable master-detail split (filterable and sortable thread list on the left, wide active thread on the right, auto-opening the latest thread). On mobile, tapping a thread card opens it full screen.
  - **Mentions**: type `@` to pick a bot, or `@everyone` for all. Replying to a bot message inside a thread mentions that bot.
  - **Routing**: choose who answers a message without a mention: everyone, a lead bot, or auto (a quick model call picks).
  - **Live**: updates on the gateway's `groups.changed` event, with a polling backstop. Shows which bots are working, routing notes, and a Continue button when a bot discussion hits its round limit.
  - **Control**: stop all work, retry a failed task, and approve or deny a member's command.
  - **Files**: attach files to a message and download files from the room.
  - **Settings** (separate modal): rename, purpose, shared notes (4 KB max), routing, and disband without closing the active thread.
- **Mobile layout** — below 1024 px: a floating glass tab bar (Chats, Canvas, Library, Skills, Routines, System); an iMessage-style chat list that opens each chat full screen (back button and the system back gesture return to the list); the inspector opens as a bottom sheet. Safe-area insets are respected.
- **Canvas** — FigJam-style infinite whiteboard & node-based mindmap (`@xyflow/react` + `perfect-freehand` + Dagre auto-layout). Supports mindmap cards (Markdown + `Tab`/`Enter` branching), pastel sticky notes, freeform text, section frames, labeled edges, freehand pen & eraser, undo/redo, JSON export/import, and multi-board storage. Includes a built-in **Streamable HTTP MCP server** (`/__hermaxx/mcp/canvas`) with SSE live sync and an **Ask Bot** side panel (bottom sheet on mobile) so Hermes bots can read and edit boards in real time.
- **Bot settings** — avatar, persona editor (`Ctrl/⌘+S`), and raw `config.yaml` editor.
- **Library** — browse, preview, and download the files that bots create in their workspaces.
- **Plugins & Skills** — per bot: enable, disable, edit, and lock skills (a locked skill cannot be edited by the bot); search, preview, install, and uninstall Skills Hub skills into one bot; badges for hub, bundled, and shared (`skills.external_dirs`) skills; the list reloads on the gateway's `skills.changed` event. Also: enable, disable, and test MCP servers; models; config.
- **Routines** — Hermes cron jobs for all bots or for one bot: create, edit, pause/resume, trigger now, delete.
- **System** — live host stats from `GET /api/system/stats`: CPU and memory (with sparklines), disk, uptime, OS, and the Hermes process. Polls every 3 s; you can pause it.
- **Auth modes** — Hermes `BasicAuthProvider` (`POST /auth/password-login` → HttpOnly cookie, plus a single-use `POST /api/auth/ws-ticket` for the WebSocket), HTTP `Authorization: Basic` (for Nginx/Caddy wrappers), and `HERMES_DASHBOARD_SESSION_TOKEN`. Before you sign in, the Connection modal shows a copyable AI prompt and shell commands that set up `hermes serve` with Basic Login on your VPS.
- **Demo Sandbox** — an in-memory backend, so you can preview every screen without a server.

## Quick Start (VPS `hermes serve` + Basic Auth)

1. Copy `.env.example` to `.env` and set your VPS HTTPS URL:
   ```env
   HERMES_TARGET_URL=https://hermes.yourdomain.com
   ```
2. Install dependencies:
   ```bash
   bun install
   ```
3. Run the dev server. It includes an HTTP + WebSocket proxy for `/api/*` and `/auth/*`, and rewrites `Origin` and `Set-Cookie`:
   ```bash
   bun run dev
   ```
4. Open the app, open the Connection modal, choose **Basic Login**, and sign in with your Hermes username and password. If no target is set, the app runs in **Demo Sandbox** mode.

### Production Build + Local Bun Proxy

```bash
bun run build
bun run serve
```

`server/proxy.ts` serves `dist/` on `http://127.0.0.1:4173` and relays `/api/*`, `/auth/*`, and `/api/ws`. It rewrites `Origin` and cookies. When it is bound to loopback and `HERMAXX_ALLOW_DYNAMIC_TARGET=true`, you can set the target URL from the Connection modal.

### Typecheck

```bash
bun x tsc --noEmit -p tsconfig.app.json
```

## Environment

| Variable | Use |
| --- | --- |
| `HERMES_TARGET_URL` | URL of the VPS that runs `hermes serve` |
| `HERMES_SESSION_TOKEN` | Optional. Only for static `HERMES_DASHBOARD_SESSION_TOKEN` auth |
| `HERMES_BASIC_USER` / `HERMES_BASIC_PASS` | Optional. Only when Nginx/Caddy HTTP Basic Auth wraps the VPS |
| `PORT` | Port of the Bun proxy (default `4173`) |
| `HERMAXX_ALLOW_DYNAMIC_TARGET` | Lets the Connection modal override the target URL (loopback only) |
| `HERMAXX_CANVAS_DATA_DIR` | Optional. Directory for Canvas JSON board files (default `./data/canvas`) |
| `HERMAXX_CANVAS_MCP_TOKEN` | Optional. Bearer token protecting `/__hermaxx/mcp/canvas` |
| `HERMAXX_CANVAS_URL` | Optional. Forward Canvas REST/SSE/MCP requests to a standalone `bun run canvas:server` instance |

## License

[MIT](LICENSE)

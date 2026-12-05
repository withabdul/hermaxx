# hermaxx

A web client for the [Hermes Agent](https://github.com/NousResearch/hermes-agent) headless backend (`hermes serve`).

hermaxx shows each Hermes **profile** as a **bot**. Each bot has its own chats, persona, skills, MCP servers, model, config, and routines. The UI is light and chat-first, in an iMessage-like style.

Built with **React 19 + Vite + Tailwind v4 + Bun**. Protocol types and clients live in `src/hermes/` with no React code, so a future **GPUI (Rust)** desktop client can mirror the same contract.

## Install with an AI Agent (Recommended)

Paste this prompt into an AI agent on your VPS (Hermes, Claude Code, Codex, etc.) to install `hermaxx` with `systemd` and expose it privately over **Tailscale Serve**. For manual steps, see [docs/deployment.md](docs/deployment.md); for local dev, see [Quick Start](#quick-start-vps-hermes-serve--basic-auth).

```text
Install and deploy hermaxx on this server privately over Tailscale Serve (follow docs/deployment.md in the repo).

Assume I may not be technical:
- Reply in my language using plain, simple words (avoid unexplained jargon).
- Whenever there is a choice, recommend the safest default and explain why in one short sentence.
- Never overwrite existing services, configs, or port 443 routes without asking me first.
- For steps I must click myself (Tailscale sign-in, MagicDNS, HTTPS certificates, installing the Tailscale app on my phone/laptop), walk me through one step at a time.
- Safety first: keep everything private to my Tailscale network. Never open public firewall ports, bind hermaxx only to 127.0.0.1, and NEVER use `tailscale funnel` (Canvas routes have no session auth).

Steps:
1. Check `git`, `bun` (`which bun`), and `tailscale`. If anything is missing, ask my okay and help install it. If Tailscale is not connected yet, guide me through signing in and enabling MagicDNS + HTTPS certificates in the Tailscale admin console.
2. Check if `hermes serve` is already running locally (usually http://127.0.0.1:9119) via existing systemd services or processes. If it is NOT set up yet, help me install/enable the web extra and run `hermes serve --host 127.0.0.1 --port 9119` as a systemd service that restarts on failure. Recommend whether to also add username/password login (`HERMES_DASHBOARD_BASIC_AUTH_*` + `HERMES_DASHBOARD_PUBLIC_URL` in `~/.hermes/.env`, `chmod 600`; generate a strong password/secret if I say yes, and do not save it anywhere else).
3. Clone https://github.com/withabdul/hermaxx.git to /opt/hermaxx (or pull latest if it already exists), then run `bun install --frozen-lockfile && bun run build`.
4. Create `/var/lib/hermaxx/canvas` owned by the service user, and write `/opt/hermaxx/.env` (`chmod 600`) with:
   HOST=127.0.0.1
   PORT=4173
   HERMES_TARGET_URL=http://127.0.0.1:<detected-port>
   HERMAXX_ALLOW_DYNAMIC_TARGET=false
   HERMAXX_CANVAS_DATA_DIR=/var/lib/hermaxx/canvas
5. Set up and start a systemd service using `deploy/hermaxx.service` as the template (match the system or `--user` style used by `hermes serve`, with the real user, working directory, and `bun` path). Confirm `curl -fsS http://127.0.0.1:4173/__hermaxx/health` returns `{"ok":true}`.
6. Expose port 4173 privately to my tailnet with `tailscale serve --bg 4173`. If port 443 is already in use, explain simply and recommend another port such as `--https=8443` before making the change. Again, NEVER use `tailscale funnel`.
7. Verify `https://<node>.<tailnet>.ts.net/__hermaxx/proxy-status` returns `"dynamicAllowed":false`.
8. Give me a simple summary:
   - My private HTTPS link and how to open it on my laptop and phone (install Tailscale, sign in to the same account, open the link).
   - My Hermes login username/password if we created one.
   - One command to check status/logs (`journalctl`).
   - Ask if I also want you to connect Canvas MCP (`http://127.0.0.1:4173/__hermaxx/mcp/canvas`, Streamable HTTP) so my bots can draw and edit boards with me.
```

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

`server/proxy.ts` serves `dist/` on `http://127.0.0.1:4173` and relays `/api/*`, `/auth/*`, and `/api/ws`. It streams HTTP responses, preserves `Secure` cookies when `X-Forwarded-Proto: https` comes from a trusted local reverse proxy, and disables per-request idle timeouts for SSE streams. Dynamic target overrides from the Connection modal are only permitted on direct (non-forwarded) loopback requests (defaulting to off once `HERMES_TARGET_URL` is set, or via `HERMAXX_ALLOW_DYNAMIC_TARGET=false`).

### Private Deployment (Tailscale Serve + systemd)

For single-user remote access from your laptop and phone, run `hermaxx` on the same VPS as `hermes serve` using `deploy/hermaxx.service` and expose it privately to your tailnet with `tailscale serve --bg 4173` (never `tailscale funnel`). See [docs/deployment.md](docs/deployment.md) for the full guide.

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
| `HOST` | Bind host of the Bun proxy (default `127.0.0.1`) |
| `PORT` | Port of the Bun proxy (default `4173`) |
| `HERMAXX_ALLOW_DYNAMIC_TARGET` | Lets the Connection modal override the target URL on direct loopback only (set `false` when deployed behind Tailscale Serve; unset defaults to `true` only when `HERMES_TARGET_URL` is empty) |
| `HERMAXX_TRUST_PROXY` | Optional. Trust `X-Forwarded-Proto` for `Secure` cookies (default `true` on loopback, `false` otherwise) |
| `HERMAXX_CANVAS_DATA_DIR` | Optional. Directory for Canvas JSON board files (default `./data/canvas`) |
| `HERMAXX_CANVAS_MCP_TOKEN` | Optional. Bearer token protecting `/__hermaxx/mcp/canvas` |
| `HERMAXX_CANVAS_URL` | Optional. Forward Canvas REST/SSE/MCP requests to a standalone `bun run canvas:server` instance |

## License

[MIT](LICENSE)

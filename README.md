# hermaxx

A chat-first web client for [Hermes Agent](https://github.com/NousResearch/hermes-agent) (`hermes serve`) — built so talking to your bots feels like texting, not operating a server.

## Why I Built This

Hermes Agent is great, and its built-in web UI exposes everything it can do. That makes sense when you are configuring or debugging the engine.

In practice, **the built-in Hermes web UI is not very friendly for non-technical people who only need the chat experience.** If someone just wants to ask their assistant a question, opening a full control panel full of settings, tools, and server details adds friction they never asked for.

I built **hermaxx** around a simpler idea: treat every Hermes **profile** like a **contact**. You open the app, tap a bot, and start texting — in a clean, light, iMessage-style layout.

Everything else — skills, routines, memory, raw config, system stats, and Canvas whiteboards — is still there when you need it. It just steps out of the way so chat comes first.

## What It Feels Like

- **Chat first, settings second.** Bots live in a familiar contact list with avatars and pinned favorites. The inspector stays hidden until you tap the bot's header.
- **Comfortable on a phone.** Below desktop width, it switches to a real mobile chat layout with full-screen threads, a floating tab bar, and bottom sheets — not a shrunken desktop dashboard.
- **Group chats with `@mentions`.** Put two or more bots in one room, mention a bot or `@everyone`, and let them collaborate in a single thread.
- **A shared whiteboard when words fall short.** Sketch ideas on **Canvas** (mindmaps, sticky notes, freehand drawings) and let your bots read and update the board in real time.
- **Private by default, easy to preview.** Designed to sit on your own VPS behind **Tailscale Serve** with no public ports. And if you want to explore the UI before setting up a server, it opens straight into a built-in **Demo Sandbox**.

## Install with an AI Agent (Recommended)

You don't need to configure the server by hand. Paste this prompt into an AI agent on your VPS (Hermes, Claude Code, Codex, etc.) to install `hermaxx` with `systemd` and expose it privately over **Tailscale Serve**. For manual steps, see [docs/deployment.md](docs/deployment.md); for local dev, see [Quick Start](docs/guide.md#quick-start-vps-hermes-serve--basic-auth).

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

## Technical Docs

If you want the full feature breakdown, local development instructions, or architecture notes, they live in `docs/`:

- [docs/guide.md](docs/guide.md) — full feature list, Quick Start, production build, and environment variables
- [docs/deployment.md](docs/deployment.md) — manual VPS setup with `systemd` and Tailscale Serve
- [docs/architecture.md](docs/architecture.md) & [docs/protocol.md](docs/protocol.md) — codebase architecture and Hermes wire contract
- [docs/ui-patterns.md](docs/ui-patterns.md) & [docs/proxy-and-auth.md](docs/proxy-and-auth.md) — UI patterns, proxy rules, and auth modes

## License

[MIT](LICENSE)

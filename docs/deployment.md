# Deployment (Tailscale Serve + systemd)

Recommended setup for single-user deployments: run `hermaxx` on the same VPS as `hermes serve` using `systemd`, bound strictly to `127.0.0.1`, and expose it privately to your own devices with **Tailscale Serve**.

```mermaid
flowchart LR
    U["Laptop / Phone (Tailnet)"] -->|"HTTPS + WSS (*.ts.net)"| TS["tailscale serve"]
    TS -->|"HTTP 127.0.0.1:4173"| HX["hermaxx (server/proxy.ts)"]
    HX -->|"HTTP/WS 127.0.0.1:9119"| HM["hermes serve"]
    HM -->|"MCP POST 127.0.0.1:4173/__hermaxx/mcp/canvas"| HX
```

Why this topology:
- **Zero open public ports** on your VPS firewall.
- **Automatic HTTPS and `wss://`** via your node's `*.ts.net` certificate.
- **Local Canvas MCP** (`http://127.0.0.1:4173/__hermaxx/mcp/canvas`) so Hermes bots can read and edit Canvas boards without exposing MCP outside localhost.

> [!CAUTION]
> Always use **`tailscale serve`** (private to your tailnet). **Never** use **`tailscale funnel`** (public internet).
> Canvas board CRUD and SSE routes (`/__hermaxx/canvas/*`) rely on tailnet isolation and do not enforce Hermes session auth.

## Prerequisites

- **Tailscale** installed on the VPS and on each client device (laptop/phone).
- **MagicDNS** and **HTTPS Certificates** enabled in the Tailscale admin console.
- **Bun** installed on the VPS (`which bun` to verify the binary path).
- **`hermes serve`** running via `systemd` on loopback (for example, `127.0.0.1:9119`).

## 1. Clone, Install, and Build

```bash
git clone https://github.com/withabdul/hermaxx.git /opt/hermaxx
cd /opt/hermaxx
bun install --frozen-lockfile
bun run build
```

## 2. Configure `.env`

Create `/opt/hermaxx/.env` (and lock down permissions with `chmod 600 /opt/hermaxx/.env`):

```env
HOST=127.0.0.1
PORT=4173
HERMES_TARGET_URL=http://127.0.0.1:9119
HERMAXX_ALLOW_DYNAMIC_TARGET=false

# Optional: persist Canvas boards outside the repo directory
HERMAXX_CANVAS_DATA_DIR=/var/lib/hermaxx/canvas

# Optional: require a Bearer token for /__hermaxx/mcp/canvas
# Generate with: openssl rand -hex 24
HERMAXX_CANVAS_MCP_TOKEN=
```

If you set `HERMAXX_CANVAS_DATA_DIR`, make sure the directory exists and is owned by the service user:

```bash
sudo mkdir -p /var/lib/hermaxx/canvas
sudo chown hermes:hermes /var/lib/hermaxx/canvas
```

### Proxy Security Defaults Behind Tailscale Serve

`server/proxy.ts` automatically adjusts when running behind a local HTTPS reverse proxy:
- **Dynamic target disabled on forwarded requests:** requests with `X-Forwarded-*`, `Forwarded`, or `Tailscale-User-Login` headers cannot override the upstream target, even if `HOST=127.0.0.1`. Still keep `HERMAXX_ALLOW_DYNAMIC_TARGET=false` in `.env` for defense in depth.
- **HTTPS cookies preserved:** on loopback (`HERMAXX_TRUST_PROXY` defaults to `true`), `X-Forwarded-Proto: https` keeps the `Secure` attribute and native `__Host-` / `__Secure-` cookie prefixes intact instead of downgrading for plain HTTP localhost.
- **Long-lived SSE & streaming:** `idleTimeout` is set to `120` s, Canvas SSE and upstream `text/event-stream` responses disable the per-request idle timeout and add `X-Accel-Buffering: no`, and proxied HTTP response bodies stream directly without buffering the full payload in memory.

### Hermes Auth Inside Your Tailnet

Pick one approach for `hermes serve`:
- **Tailnet-only boundary (simplest):** bind `hermes serve --host 127.0.0.1 --port 9119` without `HERMES_DASHBOARD_PUBLIC_URL`. Only your tailnet devices can reach `hermaxx`.
- **Password gate (defense in depth):** configure `HERMES_DASHBOARD_BASIC_AUTH_USERNAME`, `HERMES_DASHBOARD_BASIC_AUTH_PASSWORD`, `HERMES_DASHBOARD_BASIC_AUTH_SECRET`, and `HERMES_DASHBOARD_PUBLIC_URL=https://<node>.<tailnet>.ts.net` in `~/.hermes/.env`, then sign in via **Basic Login** inside `hermaxx`.

## 3. Install the `systemd` Service

Copy the template in `deploy/hermaxx.service`:

```bash
sudo cp /opt/hermaxx/deploy/hermaxx.service /etc/systemd/system/hermaxx.service
```

Edit `/etc/systemd/system/hermaxx.service` so `User`, `Group`, `WorkingDirectory`, `EnvironmentFile`, and `ExecStart` match your VPS (check `which bun` for the exact Bun path). Then enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now hermaxx
sudo systemctl status hermaxx
```

Verify the local health endpoint:

```bash
curl -fsS http://127.0.0.1:4173/__hermaxx/health
# {"ok":true}
```

View logs:

```bash
journalctl -u hermaxx -f
```

> [!TIP]
> If you run `hermes serve` as a **user** unit (`systemctl --user`), place the unit at `~/.config/systemd/user/hermaxx.service`, remove the `User=` and `Group=` lines, change `WantedBy=default.target`, run `systemctl --user enable --now hermaxx`, and ensure `loginctl enable-linger "$USER"` is enabled so it survives logout.

## 4. Expose Privately with Tailscale Serve

Expose on the default HTTPS port (`https://<node>.<tailnet>.ts.net`):

```bash
sudo tailscale serve --bg 4173
```

If port `443` is already serving something else on the same node, pick another HTTPS port (for example `https://<node>.<tailnet>.ts.net:8443`):

```bash
sudo tailscale serve --bg --https=8443 4173
```

Check active Tailscale Serve routes:

```bash
tailscale serve status
```

Open the printed `https://<node>.<tailnet>.ts.net` URL from your laptop or phone (on the same tailnet). Confirm in the status endpoint that dynamic target overrides are locked down:

```bash
curl -fsS https://<node>.<tailnet>.ts.net/__hermaxx/proxy-status
# dynamicAllowed should be false
```

To remove the route later:

```bash
sudo tailscale serve --https=443 off
```

## 5. Connect Canvas MCP to Hermes

Because both services live on the same VPS, point Hermes's Canvas MCP server directly at loopback:

- **URL:** `http://127.0.0.1:4173/__hermaxx/mcp/canvas`
- **Transport:** Streamable HTTP
- **Header (if `HERMAXX_CANVAS_MCP_TOKEN` is set):** `Authorization: Bearer <token>`

## Updating

```bash
cd /opt/hermaxx
git pull
bun install --frozen-lockfile
bun run build
sudo systemctl restart hermaxx
```

## Data, Backups & Browser State

- **Canvas boards:** stored as JSON files under `HERMAXX_CANVAS_DATA_DIR` (default `./data/canvas`). Back up this directory regularly.
- **UI preferences:** pinned bots, avatar customizations, active view, and pane widths are stored per-browser in `localStorage` (`docs/architecture.md`), so they do not sync automatically between laptop and phone.

## Split-Host Tailnet Variant (Optional)

If `hermaxx` runs on a different tailnet machine than `hermes serve`:
- Set `HERMES_TARGET_URL` to the Hermes node's private Tailscale HTTPS URL (or tailnet IP).
- For **Canvas MCP**, run the standalone Canvas server (`bun run canvas:server`) on the Hermes VPS, point Hermes MCP to `http://127.0.0.1:4174/__hermaxx/mcp/canvas`, and set `HERMAXX_CANVAS_URL` on the `hermaxx` host over Tailscale. Always set `HERMAXX_CANVAS_MCP_TOKEN` if the Canvas server is reachable outside localhost.

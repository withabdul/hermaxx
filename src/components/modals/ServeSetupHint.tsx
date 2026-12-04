import { useState } from "react";
import { CaretRightIcon, CheckIcon, CopyIcon, TerminalWindowIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { Collapse } from "@/components/ui/Collapse";

type Tab = "prompt" | "commands";

/**
 * Copyable setup for a VPS that does not serve Hermes on a URL yet, with the
 * bundled username/password provider (plugins/dashboard_auth/basic). Wire facts
 * from upstream website/docs/user-guide/desktop.md and hermes_cli/web_server.py:
 * a non-loopback bind always engages the auth gate, but a loopback bind behind a
 * reverse proxy only does when HERMES_DASHBOARD_PUBLIC_URL (dashboard.public_url)
 * is set. Without it, the proxied URL would be open with no login.
 */
export function ServeSetupHint({ domain, username }: { domain: string; username: string }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("prompt");
  const [copied, setCopied] = useState(false);

  const host = domain.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "") || "hermes.yourdomain.com";
  const user = username.trim() || "admin";
  const text = tab === "prompt" ? buildPrompt(host, user) : buildCommands(user);

  const copy = async () => {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="rounded-xl border border-line bg-surface-muted">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full items-center gap-2 px-3 py-2.5 text-left cursor-pointer"
      >
        <TerminalWindowIcon size={15} className="shrink-0 text-ink-muted" />
        <span className="min-w-0 flex-1 text-[12.5px] font-medium text-ink-dim transition-colors group-hover:text-ink">
          Hermes not on a URL yet?
        </span>
        <CaretRightIcon
          size={11}
          weight="bold"
          className={clsx(
            "text-ink-muted transition-[rotate] duration-250 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
            open && "rotate-90",
          )}
        />
      </button>

      <Collapse open={open}>
        <div className="space-y-2.5 px-3 pb-3">
          <p className="text-[11.5px] leading-relaxed text-ink-muted">
            {tab === "prompt"
              ? "Paste this into an AI agent on your VPS (Hermes, Claude Code, …). It serves Hermes over HTTPS with Basic Login."
              : "Run on your VPS. Then use http://<server-ip>:9119 as the VPS URL. Open the port in your firewall."}
          </p>

          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#e9e9ee] p-0.5">
              {(["prompt", "commands"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTab(t); setCopied(false); }}
                  className={clsx(
                    "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                    tab === t ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
                  )}
                >
                  {t === "prompt" ? "AI prompt" : "Commands"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void copy()}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-[background-color,color,scale] active:scale-95 cursor-pointer",
                copied ? "bg-ok/10 text-ok" : "bg-white text-ink-dim ring-1 ring-line hover:text-ink",
              )}
            >
              {copied ? <CheckIcon size={12} weight="bold" /> : <CopyIcon size={12} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>

          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-white p-2.5 font-mono text-[10.5px] leading-relaxed text-ink-dim select-text">
            {text}
          </pre>
        </div>
      </Collapse>
    </div>
  );
}

function buildPrompt(host: string, user: string): string {
  return `Set up Hermes Agent on this server so I can reach it at https://${host} with username/password login.

1. Make sure Hermes is installed with the web extra, so \`hermes serve\` works.
2. Add these to ~/.hermes/.env, then run chmod 600 ~/.hermes/.env:
   HERMES_DASHBOARD_BASIC_AUTH_USERNAME=${user}
   HERMES_DASHBOARD_BASIC_AUTH_PASSWORD=<generate a strong password>
   HERMES_DASHBOARD_BASIC_AUTH_SECRET=<output of: openssl rand -base64 32>
   HERMES_DASHBOARD_PUBLIC_URL=https://${host}
   (The public URL is required: without it, a loopback backend behind a reverse proxy has no login gate.)
3. Run \`hermes serve --host 127.0.0.1 --port 9119\` as a systemd service that loads ~/.hermes/.env and restarts on failure.
4. Put Caddy in front: HTTPS for ${host}, reverse proxy to 127.0.0.1:9119. WebSockets on /api/ws must work.
5. Check that https://${host}/login shows the login page and that the API refuses requests without login.
6. Tell me the URL, the username, and the password. Do not put the password anywhere else.`;
}

function buildCommands(user: string): string {
  return `cat >> ~/.hermes/.env <<'EOF'
HERMES_DASHBOARD_BASIC_AUTH_USERNAME=${user}
HERMES_DASHBOARD_BASIC_AUTH_PASSWORD=choose-a-strong-password
EOF
echo "HERMES_DASHBOARD_BASIC_AUTH_SECRET=$(openssl rand -base64 32)" >> ~/.hermes/.env
chmod 600 ~/.hermes/.env

# Non-loopback bind: the login gate is always on.
hermes serve --host 0.0.0.0 --port 9119`;
}

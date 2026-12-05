import { useState } from "react";
import {
  CheckCircleIcon,
  CheckIcon,
  CopyIcon,
  PlugsConnectedIcon,
  TerminalWindowIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { Button, ModalFrame } from "@/components/ui/Ui";
import { useHermes } from "@/context/HermesContext";
import type { CanvasMcpStatus } from "@/hermes/canvasTypes";
import { formatRelativeTime } from "@/lib/format";

const MCP_TOOLS = [
  "canvas_list_boards",
  "canvas_create_board",
  "canvas_read_board",
  "canvas_upsert_nodes",
  "canvas_connect_nodes",
  "canvas_delete_elements",
  "canvas_layout_mindmap",
];

interface CanvasMcpModalProps {
  open: boolean;
  onClose: () => void;
  mcpStatus: CanvasMcpStatus | null;
  activeBoardId: string | null;
  onRefreshStatus: () => Promise<CanvasMcpStatus | null>;
}

export function CanvasMcpModal({
  open,
  onClose,
  mcpStatus,
  activeBoardId,
  onRefreshStatus,
}: CanvasMcpModalProps) {
  const { rest, activeBot, config } = useHermes();
  const [vpsHost, setVpsHost] = useState("user@your-vps");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    detail: string;
  } | null>(null);

  const localPort =
    typeof window !== "undefined" && window.location.port
      ? window.location.port
      : "4173";
  const endpointPath = mcpStatus?.endpointPath || "/__hermaxx/mcp/canvas";
  const tunnelUrl = `http://127.0.0.1:${localPort}${endpointPath}`;
  const sshCommand = `ssh -N -R ${localPort}:127.0.0.1:${localPort} ${vpsHost.trim() || "user@your-vps"}`;

  const yamlSnippet = [
    `mcp_servers:`,
    `  hermaxx_canvas:`,
    `    url: "${tunnelUrl}"`,
    ...(mcpStatus?.tokenRequired
      ? [
          `    headers:`,
          `      Authorization: "Bearer \${HERMAXX_CANVAS_MCP_TOKEN}"`,
        ]
      : []),
    `    timeout: 60`,
  ].join("\n");

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleTestMcp = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      await onRefreshStatus();
      const res = await rest.testMcpServer("hermaxx_canvas", activeBot?.name);
      if (res.ok) {
        const count = Array.isArray(res.tools) ? res.tools.length : 0;
        setTestResult({
          ok: true,
          detail: `Connected via Hermes! ${count} canvas tools discovered.`,
        });
      } else {
        setTestResult({
          ok: false,
          detail: res.error || "Hermes could not reach hermaxx_canvas. Check config.yaml and SSH tunnel.",
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        detail: err instanceof Error ? err.message : "Test failed",
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title="Connect Canvas to Hermes MCP"
      subtitle="Let Hermes bots read and edit boards live over MCP"
      widthClass="max-w-145"
    >
      <div className="space-y-4 px-5 py-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface-muted px-3.5 py-3 text-xs sm:grid-cols-3">
          <div>
            <div className="text-[11px] text-ink-muted">Storage</div>
            <div className="mt-0.5 font-semibold text-ink">
              {mcpStatus?.storageMode === "server" ? "Server JSON + SSE" : "Local Demo Mode"}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted">Active Board</div>
            <div className="mt-0.5 truncate font-mono text-[11.5px] font-medium text-ink">
              {activeBoardId || "none"}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="text-[11px] text-ink-muted">Last MCP Call</div>
            <div className="mt-0.5 truncate font-medium text-ink">
              {mcpStatus?.lastToolCallAt
                ? `${mcpStatus.lastToolName} · ${formatRelativeTime(mcpStatus.lastToolCallAt)}`
                : "Waiting for bot"}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <TerminalWindowIcon size={15} className="text-imsg-blue" />
              1. Local Dev ↔ Remote VPS Tunnel
            </span>
            <input
              value={vpsHost}
              onChange={(e) => setVpsHost(e.target.value)}
              placeholder="user@your-vps"
              className="h-7 w-44 rounded-lg border border-line-mid bg-white px-2.5 font-mono text-[11.5px] text-ink outline-none focus:border-imsg-blue"
            />
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            When Hermes runs on a remote VPS while Hermaxx runs locally, forward port {localPort} over SSH so the VPS can call your local Canvas MCP endpoint securely:
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-line-mid bg-ink px-3.5 py-2.5 text-white">
            <code className="min-w-0 flex-1 overflow-x-auto font-mono text-[11.5px] whitespace-nowrap">
              {sshCommand}
            </code>
            <button
              type="button"
              onClick={() => copyText("ssh", sshCommand)}
              className="tactile flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              aria-label="Copy SSH command"
            >
              {copiedKey === "ssh" ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <PlugsConnectedIcon size={15} className="text-imsg-blue" />
              2. Add to ~/.hermes/config.yaml
            </span>
            <Button size="xs" variant="secondary" onClick={() => copyText("yaml", yamlSnippet)}>
              {copiedKey === "yaml" ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
              {copiedKey === "yaml" ? "Copied" : "Copy YAML"}
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-line-mid bg-surface-card p-3.5 font-mono text-[11.5px] leading-relaxed text-ink">
            {yamlSnippet}
          </pre>
          <p className="text-[11.5px] leading-relaxed text-ink-muted wrap-anywhere">
            For standalone VPS hosting later, run{" "}
            <code className="rounded-md bg-surface-soft px-1.5 py-0.5 font-mono text-[11px] text-ink-soft">
              bun run canvas:server
            </code>{" "}
            and set{" "}
            <code className="rounded-md bg-surface-soft px-1.5 py-0.5 font-mono text-[11px] text-ink-soft">
              HERMAXX_CANVAS_URL
            </code>
            .
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-ink">Exposed MCP Tools</div>
          <div className="flex flex-wrap gap-1.5">
            {MCP_TOOLS.map((tool) => (
              <span
                key={tool}
                className="rounded-lg border border-line bg-surface-muted px-2 py-1 font-mono text-[11px] text-ink-soft"
              >
                {tool}
              </span>
            ))}
          </div>
        </div>

        {testResult && (
          <div
            className={
              testResult.ok
                ? "flex items-start gap-2 rounded-xl border border-sticky-green-line bg-sticky-green px-3.5 py-2.5 text-xs text-sticky-green-ink"
                : "flex items-start gap-2 rounded-xl border border-warn-line bg-warn-bg px-3.5 py-2.5 text-xs text-warn-ink"
            }
          >
            {testResult.ok ? (
              <CheckCircleIcon size={16} className="mt-0.5 shrink-0" />
            ) : (
              <WarningCircleIcon size={16} className="mt-0.5 shrink-0" />
            )}
            <span className="wrap-anywhere">{testResult.detail}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft bg-surface-muted/60 px-5 py-3">
        <span className="text-[11.5px] text-ink-muted">
          {config.mode === "demo"
            ? "Switch to Live mode to test MCP against Hermes."
            : "Restart or reload Hermes MCP after editing config.yaml."}
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={testing || config.mode === "demo"}
            onClick={() => void handleTestMcp()}
          >
            {testing ? "Testing..." : "Test via Hermes"}
          </Button>
          <Button size="sm" variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </ModalFrame>
  );
}

import { useCallback, useEffect, useState } from "react";
import { LightningIcon, PlugIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { McpServerInfo } from "@/hermes/types";
import { Button, Switch } from "@/components/ui/Ui";

export function McpTab({ profile }: { profile: string }) {
  const { rest, pushToast } = useHermes();
  const [servers, setServers] = useState<McpServerInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setServers(await rest.getMcpServers(profile));
    } catch (e) {
      pushToast({ tone: "err", title: "Failed to load MCP servers", detail: String(e) });
    } finally {
      setLoading(false);
    }
  }, [profile, pushToast, rest]);

  useEffect(() => { void load(); }, [load]);

  const onToggle = async (srv: McpServerInfo, enabled: boolean) => {
    setServers((p) => p.map((x) => (x.name === srv.name ? { ...x, enabled } : x)));
    try {
      await rest.toggleMcpServer(srv.name, enabled, profile);
    } catch {
      setServers((p) => p.map((x) => (x.name === srv.name ? { ...x, enabled: !enabled } : x)));
    }
  };

  const onTest = async (name: string) => {
    setTesting(name);
    try {
      const r = await rest.testMcpServer(name, profile);
      const count = Array.isArray(r.tools) ? r.tools.length : 0;
      pushToast({
        tone: r.error ? "err" : "ok",
        title: r.error ? `${name} failed` : `${name} connected`,
        detail: r.error || `${count} tool${count === 1 ? "" : "s"} available`,
      });
    } catch (e) {
      pushToast({ tone: "err", title: `${name} test failed`, detail: String(e) });
    } finally {
      setTesting(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center gap-2 text-[12.5px] text-ink-faint">
        <SpinnerGapIcon size={15} className="animate-spin text-imsg-blue" />
        Loading MCP servers…
      </div>
    );
  }

  if (servers.length === 0) {
    return (
      <div className="flex h-75 flex-col items-center justify-center gap-2 text-center text-[13px] text-ink-muted">
        <PlugIcon size={24} className="text-[#b0b0ba]" />
        <p>No MCP servers configured for this profile.</p>
      </div>
    );
  }

  return (
    <div className="max-h-110 divide-y divide-line-soft overflow-y-auto px-5 py-2">
      {servers.map((srv) => (
        <div key={srv.name} className="flex items-center justify-between gap-3 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[13px] font-semibold text-ink">{srv.name}</span>
              <span className="rounded-md bg-surface-soft px-1.5 py-0.5 font-mono text-[10.5px] text-[#6d6d78]">
                {srv.transport || "stdio"}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-muted">
              {srv.url || srv.command || "—"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            <Button size="xs" variant="secondary" disabled={testing === srv.name} onClick={() => void onTest(srv.name)}>
              <LightningIcon size={12} />
              {testing === srv.name ? "Testing…" : "Test"}
            </Button>
            <Switch checked={srv.enabled} onChange={(v) => void onToggle(srv, v)} />
          </div>
        </div>
      ))}
    </div>
  );
}

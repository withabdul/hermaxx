import {
  ArrowClockwiseIcon,
  CpuIcon,
  DesktopTowerIcon,
  HardDrivesIcon,
  MemoryIcon,
  PauseIcon,
  PlayIcon,
  RobotIcon,
  SpinnerGapIcon,
  TimerIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { SYSTEM_POLL_MS, useSystemStats } from "@/hooks/useSystemStats";
import { formatBytes, formatUptime } from "@/lib/format";
import { InfoGroup, InfoPanel, InfoRow } from "@/components/system/InfoPanel";
import { Bar, MiniStats, Sparkline, StatCard } from "@/components/system/StatCard";
import { PageShell } from "./PageShell";

const iconButton =
  "flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink cursor-pointer";

export function SystemPage() {
  const { config, hostLabel } = useHermes();
  const { stats: s, error, loading, paused, setPaused, reload, cpuHistory, memHistory } = useSystemStats();

  const subtitle = s
    ? `${s.hostname} · ${config.mode === "demo" ? "Demo Sandbox" : hostLabel}`
    : "CPU, memory, and disk of the Hermes host";

  return (
    <PageShell
      title="System"
      subtitle={subtitle}
      actions={
        <>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            title={paused ? "Resume live updates" : "Pause live updates"}
            aria-label={paused ? "Resume live updates" : "Pause live updates"}
            className={iconButton}
          >
            {paused ? <PlayIcon size={15} /> : <PauseIcon size={15} />}
          </button>
          <button type="button" onClick={() => void reload()} title="Refresh" aria-label="Refresh" className={iconButton}>
            <ArrowClockwiseIcon size={15} className={loading ? "animate-spin" : undefined} />
          </button>
        </>
      }
    >
      <div className="h-full overflow-y-auto bg-surface-muted">
        {!s && error ? (
          <div className="px-6 py-14 text-center text-[13px] text-red-600">{error}</div>
        ) : !s ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-ink-faint">
            <SpinnerGapIcon size={14} className="animate-spin" /> Loading system stats…
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-4 p-6">
            <div className="flex items-center gap-2 text-xs text-ink-faint">
              <span
                className={clsx(
                  "h-2 w-2 rounded-full",
                  error ? "bg-red-500" : paused ? "bg-ink-subtle" : "bg-ok animate-pulse",
                )}
              />
              {error ? `Update failed: ${error}` : paused ? "Paused" : `Live · every ${SYSTEM_POLL_MS / 1000}s`}
            </div>

            {!s.psutil && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12.5px] text-amber-800">
                The host has no <code className="font-mono">psutil</code>, so CPU, memory, disk, and uptime are not
                available. Install it in the Hermes Python environment (<code className="font-mono">pip install psutil</code>)
                and restart <code className="font-mono">hermes serve</code>.
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={<CpuIcon size={15} weight="fill" />}
                tone="blue"
                title="CPU"
                value={s.cpu_percent != null ? `${s.cpu_percent.toFixed(1)}%` : "—"}
                percent={s.cpu_percent}
                detail={[
                  s.cpu_count != null ? `${s.cpu_count} cores` : null,
                  s.load_avg ? `load ${s.load_avg.map((n) => n.toFixed(2)).join(" ")}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              >
                {s.cpu_percent != null && <Sparkline values={cpuHistory} tone="blue" />}
              </StatCard>

              <StatCard
                icon={<MemoryIcon size={15} weight="fill" />}
                tone="violet"
                title="Memory"
                value={s.memory ? `${s.memory.percent.toFixed(1)}%` : "—"}
                percent={s.memory?.percent}
                detail={s.memory ? `${formatBytes(s.memory.used)} of ${formatBytes(s.memory.total)}` : undefined}
              >
                {s.memory && <Sparkline values={memHistory} tone="violet" />}
              </StatCard>

              <StatCard
                icon={<HardDrivesIcon size={15} weight="fill" />}
                tone="amber"
                title="Disk"
                value={s.disk ? `${s.disk.percent.toFixed(1)}%` : "—"}
                percent={s.disk?.percent}
                detail={s.disk ? `${formatBytes(s.disk.used)} of ${formatBytes(s.disk.total)}` : undefined}
              >
                {s.disk && (
                  <div className="mt-auto space-y-2.5">
                    <Bar percent={s.disk.percent} tone="amber" />
                    <MiniStats
                      items={[
                        ["Used", formatBytes(s.disk.used)],
                        ["Free", formatBytes(s.disk.free)],
                        ["Total", formatBytes(s.disk.total)],
                      ]}
                    />
                  </div>
                )}
              </StatCard>

              <StatCard
                icon={<TimerIcon size={15} weight="fill" />}
                tone="green"
                title="Uptime"
                value={s.uptime_seconds != null ? formatUptime(s.uptime_seconds) : "—"}
                detail={s.uptime_seconds != null ? "since host boot" : undefined}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <InfoPanel
                icon={<DesktopTowerIcon size={16} />}
                title="Host"
                subtitle={s.hostname}
                badge={`${s.os} · ${s.arch}`}
              >
                <InfoGroup title="Operating system">
                  <InfoRow label="OS" value={`${s.os} ${s.os_release}`} />
                  <InfoRow label="Platform" value={s.platform} />
                  <InfoRow label="Architecture" value={s.arch} />
                  {s.cpu_count != null && <InfoRow label="CPU cores" value={String(s.cpu_count)} />}
                </InfoGroup>
                {(s.memory || s.disk) && (
                  <InfoGroup title="Resources">
                    {s.memory && <InfoRow label="Memory total" value={formatBytes(s.memory.total)} />}
                    {s.memory && <InfoRow label="Memory available" value={formatBytes(s.memory.available)} />}
                    {s.disk && <InfoRow label="Disk total" value={formatBytes(s.disk.total)} />}
                    {s.disk && <InfoRow label="Disk free" value={formatBytes(s.disk.free)} />}
                  </InfoGroup>
                )}
              </InfoPanel>

              <InfoPanel
                icon={<RobotIcon size={16} />}
                title="Hermes"
                subtitle={`Version ${s.hermes_version}`}
                badge={s.process ? `PID ${s.process.pid}` : undefined}
              >
                <InfoGroup title="Runtime">
                  <InfoRow label="Version" value={s.hermes_version} />
                  <InfoRow label="Python" value={`${s.python_impl} ${s.python_version}`} />
                </InfoGroup>
                {s.process && (
                  <InfoGroup title="Process">
                    <InfoRow label="Process ID" value={String(s.process.pid)} />
                    <InfoRow label="Memory (RSS)" value={formatBytes(s.process.rss)} />
                    <InfoRow label="Threads" value={String(s.process.num_threads)} />
                    <InfoRow
                      label="Running for"
                      value={formatUptime(Math.max(0, Date.now() / 1000 - s.process.create_time))}
                    />
                  </InfoGroup>
                )}
              </InfoPanel>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}

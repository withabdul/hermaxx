import type { BotProfile, BotSessionSummary, CronJob, SessionMessage } from "@/hermes/types";

/** Pick whichever of `last_session` and `canonical_session` was active most recently. */
export function getLatestBotSession(
  bot: Pick<BotProfile, "canonical_session" | "last_session">,
): BotSessionSummary | null {
  const canon = bot.canonical_session ?? null;
  const last = bot.last_session ?? null;
  if (!canon) return last;
  if (!last) return canon;
  return (last.last_active ?? 0) >= (canon.last_active ?? 0) ? last : canon;
}

export function formatBotName(bot: Pick<BotProfile, "name" | "display_name" | "bot_title">): string {
  if (bot.display_name?.trim()) return bot.display_name.trim();
  if (bot.bot_title?.trim()) return bot.bot_title.trim();
  if (bot.name === "default") return "Hermes";
  return bot.name
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => (w.length <= 3 && /^[a-z]+$/i.test(w) && w === "smm" ? "SMM" : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

function toMs(input: number | string | null | undefined): number | null {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input === "number") return input < 1e12 ? input * 1000 : input;
  const parsed = Date.parse(input);
  return Number.isNaN(parsed) ? null : parsed;
}

/** Apple Messages-style short timestamp: `7:34 PM`, `Yesterday`, `Tuesday`, `Nov 24`. */
export function formatRosterTime(input: number | string | null | undefined): string {
  const ms = toMs(input);
  if (!ms) return "";
  const d = new Date(ms);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.floor((startToday - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);

  if (diffDays === 0) {
    return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays > 1 && diffDays < 7) {
    return d.toLocaleDateString(undefined, { weekday: "long" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatRelativeTime(input: number | string | null | undefined): string {
  const ms = toMs(input);
  if (!ms) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 6) return `${diffHr}h ago`;
  return formatRosterTime(ms);
}

export function formatChatSeparator(ts: number): string {
  const d = new Date(ts < 1e12 ? ts * 1000 : ts);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const clock = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay) return clock;
  return `${d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} ${clock}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return "";
  return seconds < 1 ? `${Math.round(seconds * 1000)}ms` : `${seconds.toFixed(1)}s`;
}

/** Bytes as B / KB / MB / GB / TB (base 1024). Empty for null. */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Long spans like uptime: "6d 3h 12m", "3h 12m", "12m". */
export function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function extractMessageText(content: SessionMessage["content"]): string {
  if (!content) return "";
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((p) => (typeof p === "string" ? p : p?.type === "text" ? String(p.text ?? "") : p?.type === "image_url" ? "[image]" : ""))
      .filter(Boolean)
      .join("\n");
  }
  return String(content);
}

export function extractCronExpr(job: CronJob): string {
  if (job.schedule_display) return job.schedule_display;
  if (!job.schedule) return "—";
  if (typeof job.schedule === "string") return job.schedule;
  return job.schedule.expr || job.schedule.display || job.schedule.run_at || "—";
}

export function extractCronLabel(job: CronJob): string {
  if (!job.enabled) return "Paused";
  if (job.schedule && typeof job.schedule === "object" && job.schedule.display) {
    return job.schedule.display;
  }
  return extractCronExpr(job);
}

export function sanitizePreview(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(/[*`_#>]+/g, "").replace(/\s+/g, " ").trim();
}

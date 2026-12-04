/** The part of Hermes' usage dict we read (tui_gateway/contracts/common.py::Usage). */
export interface UsagePayload {
  context_used?: number | null;
  context_max?: number | null;
  context_percent?: number | null;
  context_estimated?: boolean | null;
}

/** How full the chat's context window is. */
export interface ContextUsage {
  used: number;
  max: number;
  /** 0–100. */
  percent: number;
  /** True when Hermes estimated the count instead of reading it from the provider. */
  estimated: boolean;
}

export function readContextUsage(u?: UsagePayload | null): ContextUsage | null {
  const max = Number(u?.context_max ?? 0);
  const used = Number(u?.context_used ?? 0);
  if (!max || max <= 0 || !Number.isFinite(used)) return null;
  const percent =
    typeof u?.context_percent === "number" ? u.context_percent : Math.round((used / max) * 100);
  return { used, max, percent: Math.max(0, Math.min(100, percent)), estimated: Boolean(u?.context_estimated) };
}

/** The part of Hermes' `_session_info` we read (tui_gateway/server.py). */
export interface SessionInfoPayload {
  model?: string;
  provider?: string;
  usage?: UsagePayload;
}

export type SessionModel = { provider: string; model: string };

export function readSessionModel(info?: SessionInfoPayload | null): SessionModel | null {
  const model = typeof info?.model === "string" ? info.model.trim() : "";
  if (!model) return null;
  return { provider: typeof info?.provider === "string" ? info.provider : "", model };
}

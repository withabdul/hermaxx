// Core REST & Bot Mode types for Hermes `hermes serve`.
// Framework-agnostic so a future GPUI (Rust) client mirrors this exact contract.

export type ConnectionMode = "demo" | "live";
export type AuthMode = "password" | "http-basic" | "token" | "cookie";

export interface ConnectionConfig {
  mode: ConnectionMode;
  targetUrl: string;
  username: string;
  basicPassword?: string;
  sessionToken: string;
  authMode: AuthMode;
  authProvider: string;
  useProxy: boolean;
  profile: string;
}

export interface ProxyMeta {
  mode: "vite-dev" | "bun-proxy" | "none";
  configured: boolean;
  targetHost: string | null;
  hasToken: boolean;
  hasBasic?: boolean;
  dynamicAllowed: boolean;
}

export interface AuthMeResponse {
  authenticated?: boolean;
  user_id?: string;
  display_name?: string;
  username?: string;
  sub?: string;
  provider?: string;
}

export interface StatusResponse {
  version?: string;
  active_sessions?: number;
  auth_required?: boolean;
  auth_providers?: string[];
  config_path?: string;
  config_version?: number;
  gateway_running: boolean;
  gateway_state: string | null;
}

/**
 * Host + process stats from `GET /api/system/stats` (hermes_cli/web_routers/status.py,
 * mirrors `SystemStats` in web/src/lib/api.ts). Optional fields need psutil on the host.
 * Host-wide: the route takes no `?profile=`.
 */
export interface SystemStats {
  os: string;
  os_release: string;
  os_version: string;
  platform: string;
  arch: string;
  hostname: string;
  python_version: string;
  python_impl: string;
  hermes_version: string;
  cpu_count: number | null;
  psutil: boolean;
  cpu_percent?: number;
  load_avg?: number[];
  uptime_seconds?: number;
  memory?: { total: number; available: number; used: number; percent: number };
  /** Disk that holds the Hermes home folder. */
  disk?: { total: number; used: number; free: number; percent: number };
  /** The Hermes server process. `create_time` is epoch seconds. */
  process?: { pid: number; rss: number; create_time: number; num_threads: number };
}

export interface BotSessionSummary {
  id: string;
  resolved_id?: string;
  title?: string | null;
  preview?: string | null;
  started_at?: number;
  last_active?: number;
  message_count?: number;
}

export interface BotProfile {
  name: string;
  display_name?: string;
  bot_title?: string;
  description?: string;
  path?: string;
  is_default?: boolean;
  model?: string | null;
  provider?: string | null;
  skill_count?: number;
  gateway_running?: boolean;
  has_avatar?: boolean;
  canonical_session?: BotSessionSummary | null;
  last_session?: BotSessionSummary | null;
  ui_meta?: Record<string, unknown>;
}

export interface CreateBotPayload {
  name: string;
  display_name?: string;
  description?: string;
  soul?: string;
  provider?: string;
  model?: string;
  clone_from?: string;
  no_skills?: boolean;
}

export interface SessionInfo {
  id: string;
  source: string | null;
  model: string | null;
  title: string | null;
  started_at: number;
  last_active: number;
  is_active: boolean;
  message_count: number;
  preview: string | null;
}

export interface SessionMessage {
  id?: string | number;
  row_id?: number;
  role: "user" | "assistant" | "system" | "tool" | string;
  /** WS `session.resume` uses `text`; REST `/api/sessions/:id/messages` uses `content`. */
  text?: string | null;
  content?: string | Array<{ type?: string; text?: string; [k: string]: unknown }> | null;
  reasoning?: string | null;
  reasoning_content?: string | null;
  /** WS tool row uses `name`/`context`/`args`; REST tool row uses `tool_name`. */
  name?: string | null;
  context?: string | null;
  args?: unknown;
  tool_name?: string | null;
  tool_call_id?: string | null;
  tool_calls?: Array<{
    id?: string;
    name?: string;
    function?: { name?: string; arguments?: string };
    arguments?: unknown;
  }>;
  timestamp?: number | string | null;
  created_at?: number | string | null;
  display_kind?: string | null;
  display_metadata?: { display_text?: string; [k: string]: unknown } | null;
}

export interface ModelInfoResponse {
  model: string;
  provider: string;
  effective_context_length?: number;
}

export interface ModelOptionProvider {
  name: string;
  slug: string;
  models?: Array<string | { id: string; name?: string }>;
  total_models?: number;
  is_current?: boolean;
  authenticated?: boolean;
  warning?: string;
}

export interface ModelOptionsResponse {
  model?: string;
  provider?: string;
  providers?: ModelOptionProvider[];
}

export interface ModelAssignmentRequest {
  scope: "main" | "auxiliary";
  provider: string;
  model: string;
  confirm_expensive_model?: boolean;
}

export interface ModelAssignmentResponse {
  ok: boolean;
  confirm_required?: boolean;
  confirm_message?: string;
}

/** Where a skill comes from (hermes_cli/web_routers/skills.py `get_skills`). */
export type SkillProvenance = "hub" | "bundled" | "external" | "agent";

export interface SkillInfo {
  name: string;
  description: string;
  category: string;
  enabled: boolean;
  /** Locked against agent edits (`hermes curator lock`). The user can still edit it. */
  locked?: boolean;
  /** "external" = mounted from `skills.external_dirs`, so other bots may share it. */
  provenance?: SkillProvenance;
  usage?: number;
}

/** One Skills Hub row (web/src/lib/api.ts `SkillHubResult`). */
export interface SkillHubResult {
  name: string;
  description: string;
  source: string;
  identifier: string;
  trust_level: string;
  repo?: string | null;
  tags?: string[];
}

export interface SkillHubInstalledEntry {
  name: string | null;
  trust_level: string | null;
  scan_verdict: string | null;
}

/** Search (`/api/skills/hub/search`) or featured list (`/api/skills/hub/sources`). */
export interface SkillHubListing {
  results: SkillHubResult[];
  /** identifier → lock entry, for skills this bot already installed. */
  installed: Record<string, SkillHubInstalledEntry>;
  timed_out?: string[];
}

export interface SkillHubPreview extends SkillHubResult {
  skill_md: string;
}

/** Hub install/uninstall spawn a background `hermes skills …` process. `name` is the action name. */
export interface HubActionResponse {
  ok: boolean;
  name: string;
  pid?: number | null;
  error?: string;
  message?: string;
}

/** `GET /api/actions/{name}/status`. */
export interface ActionStatus {
  name: string;
  running: boolean;
  exit_code: number | null;
  lines: string[];
  pid?: number | null;
}

export interface SkillContent {
  name: string;
  content: string;
  path: string;
}

export interface McpServerInfo {
  name: string;
  transport?: string;
  url?: string | null;
  command?: string | null;
  enabled: boolean;
  source?: string | null;
  tools?: unknown[] | null;
}

export interface CronJob {
  id: string;
  profile?: string | null;
  name?: string | null;
  prompt?: string | null;
  schedule?: { kind?: string; expr?: string; run_at?: string; display?: string } | string | null;
  schedule_display?: string | null;
  enabled: boolean;
  state?: string | null;
  deliver?: string | null;
  model?: string | null;
  provider?: string | null;
  last_run_at?: string | null;
  next_run_at?: string | null;
  last_status?: string | null;
  last_error?: string | null;
}

/** One entry of GET /api/files (Hermes managed-files API). */
export interface ManagedFileEntry {
  name: string;
  path: string;
  is_directory: boolean;
  size: number | null;
  /** Unix seconds. */
  mtime: number | null;
  mime_type: string | null;
}

export interface ManagedFilesResponse {
  path: string;
  parent: string | null;
  entries: ManagedFileEntry[];
  locked_root?: string | null;
  can_change_path?: boolean;
}

export interface CronJobMutation {
  name?: string;
  prompt?: string;
  schedule?: string;
  deliver?: string;
  provider?: string | null;
  model?: string | null;
}

export interface CronDeliveryTarget {
  id: string;
  name: string;
}

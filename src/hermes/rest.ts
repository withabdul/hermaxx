import { appendProfile, createHttpTransport, createRawTransport, HermesApiError } from "./http";
import type {
  ActionStatus,
  AuthMeResponse,
  HubActionResponse,
  SkillHubListing,
  SkillHubPreview,
  BotProfile,
  ConnectionConfig,
  CreateBotPayload,
  CronDeliveryTarget,
  CronJob,
  CronJobMutation,
  ManagedFilesResponse,
  McpServerInfo,
  ModelAssignmentRequest,
  ModelAssignmentResponse,
  ModelInfoResponse,
  ModelOptionsResponse,
  ProxyMeta,
  SessionInfo,
  SessionMessage,
  SkillContent,
  SkillInfo,
  StatusResponse,
  SystemStats,
} from "./types";

export { HermesApiError };

export interface HermesRestApi {
  getStatus(): Promise<StatusResponse>;
  /** Host CPU / RAM / disk / uptime. Host-wide, not per profile. */
  getSystemStats(): Promise<SystemStats>;
  getAuthMe(): Promise<AuthMeResponse | null>;
  passwordLogin(username: string, password: string, provider?: string): Promise<{ ok: boolean }>;
  logout(): Promise<void>;
  getWsTicket(): Promise<{ ticket: string; ttl_seconds: number }>;

  getProfiles(): Promise<BotProfile[]>;
  /** The bot's SOUL.md (persona). `exists: false` when the file is not there yet. */
  getSoul(profile: string): Promise<{ content: string; exists: boolean }>;
  saveSoul(profile: string, content: string): Promise<void>;
  createProfile(payload: CreateBotPayload): Promise<BotProfile>;
  getSessions(profile?: string, limit?: number): Promise<SessionInfo[]>;
  getSessionMessages(id: string, profile?: string): Promise<SessionMessage[]>;
  renameSession(id: string, title: string, profile?: string): Promise<void>;

  getModelInfo(profile?: string): Promise<ModelInfoResponse>;
  getModelOptions(profile?: string, refresh?: boolean): Promise<ModelOptionsResponse>;
  setModelAssignment(body: ModelAssignmentRequest, profile?: string): Promise<ModelAssignmentResponse>;

  getConfig(profile?: string): Promise<Record<string, unknown>>;
  saveConfig(config: Record<string, unknown>, profile?: string): Promise<void>;
  getConfigRaw(profile?: string): Promise<{ yaml: string; path?: string }>;
  saveConfigRaw(yaml: string, profile?: string): Promise<void>;

  getSkills(profile?: string): Promise<SkillInfo[]>;
  toggleSkill(name: string, enabled: boolean, profile?: string): Promise<void>;
  getSkillContent(name: string, profile?: string): Promise<SkillContent>;
  createSkill(skill: { name: string; content: string; category?: string }, profile?: string): Promise<void>;
  updateSkillContent(name: string, content: string, profile?: string): Promise<void>;
  /** Lock or unlock a skill against agent edits. */
  lockSkill(name: string, locked: boolean, profile?: string): Promise<void>;

  /** Featured hub skills, before any search. */
  getSkillHubFeatured(profile?: string): Promise<SkillHubListing>;
  searchSkillHub(query: string, profile?: string): Promise<SkillHubListing>;
  previewSkillFromHub(identifier: string): Promise<SkillHubPreview>;
  /** Starts a background install. Poll `getActionStatus(result.name)` for the outcome. */
  installSkillFromHub(identifier: string, profile?: string): Promise<HubActionResponse>;
  uninstallSkillFromHub(name: string, profile?: string): Promise<HubActionResponse>;
  getActionStatus(name: string): Promise<ActionStatus>;

  getMcpServers(profile?: string): Promise<McpServerInfo[]>;
  toggleMcpServer(name: string, enabled: boolean, profile?: string): Promise<void>;
  testMcpServer(name: string, profile?: string): Promise<{ ok?: boolean; tools?: unknown[]; error?: string }>;

  getCronJobs(profile?: string): Promise<CronJob[]>;
  getCronDeliveryTargets(profile?: string): Promise<CronDeliveryTarget[]>;
  createCronJob(job: CronJobMutation, profile?: string): Promise<CronJob>;
  updateCronJob(id: string, updates: CronJobMutation, profile?: string): Promise<CronJob>;
  pauseCronJob(id: string, profile?: string): Promise<void>;
  resumeCronJob(id: string, profile?: string): Promise<void>;
  triggerCronJob(id: string, profile?: string): Promise<void>;
  deleteCronJob(id: string, profile?: string): Promise<void>;

  /** List a directory. Without `path`, the server picks its default root. */
  listFiles(path?: string): Promise<ManagedFilesResponse>;
  /** Fetch file bytes (auth headers included), for preview or download. */
  getFileBlob(path: string): Promise<Blob>;
  /** Read a text file. Resolves `null` when it does not exist (404). */
  readTextFile(path: string): Promise<string | null>;
}

export function createLiveRestClient(
  getConfig: () => ConnectionConfig,
  getProxyMeta: () => ProxyMeta,
): HermesRestApi {
  const req = createHttpTransport(getConfig, getProxyMeta);
  const raw = createRawTransport(getConfig, getProxyMeta);
  const enc = encodeURIComponent;
  const profParam = (p?: string) => enc(p?.trim() || "default");

  return {
    getStatus: () => req<StatusResponse>("/api/status"),
    getSystemStats: () => req<SystemStats>("/api/system/stats"),

    async getAuthMe() {
      try {
        return await req<AuthMeResponse>("/api/auth/me");
      } catch (e) {
        if (e instanceof HermesApiError && (e.status === 401 || e.status === 404)) return null;
        throw e;
      }
    },

    passwordLogin: (username, password, provider) =>
      req<{ ok: boolean }>("/auth/password-login", {
        method: "POST",
        body: JSON.stringify({
          provider: provider?.trim() || getConfig().authProvider || "basic",
          username,
          password,
          next: "/",
        }),
      }),

    async logout() {
      await req("/auth/logout", { method: "POST" }).catch(() => {});
    },

    getWsTicket: () => req("/api/auth/ws-ticket", { method: "POST" }),

    getSoul: (profile) => req(`/api/profiles/${enc(profile || "default")}/soul`),

    async saveSoul(profile, content) {
      await req(`/api/profiles/${enc(profile || "default")}/soul`, {
        method: "PUT",
        body: JSON.stringify({ content }),
      });
    },

    async getProfiles() {
      const r = await req<{ profiles?: BotProfile[] } | BotProfile[]>("/api/profiles");
      return Array.isArray(r) ? r : (r.profiles ?? []);
    },

    createProfile: (payload) =>
      req<BotProfile>("/api/profiles", { method: "POST", body: JSON.stringify(payload) }),

    async getSessions(profile, limit = 15) {
      const url = appendProfile(`/api/sessions?limit=${limit}&offset=0&order=recent`, profile);
      const r = await req<{ sessions?: SessionInfo[] } | SessionInfo[]>(url);
      return Array.isArray(r) ? r : (r.sessions ?? []);
    },

    async getSessionMessages(id, profile) {
      const r = await req<{ messages?: SessionMessage[] } | SessionMessage[]>(
        appendProfile(`/api/sessions/${enc(id)}/messages`, profile),
      );
      return Array.isArray(r) ? r : (r.messages ?? []);
    },

    async renameSession(id, title, profile) {
      await req(appendProfile(`/api/sessions/${enc(id)}`, profile), {
        method: "PATCH",
        body: JSON.stringify({ title }),
      });
    },

    getModelInfo: (profile) => req(appendProfile("/api/model/info", profile)),

    getModelOptions(profile, refresh) {
      const qs = new URLSearchParams({ include_unconfigured: "1" });
      if (profile && profile !== "default") qs.set("profile", profile);
      if (refresh) qs.set("refresh", "1");
      return req(`/api/model/options?${qs.toString()}`);
    },

    setModelAssignment: (body, profile) =>
      req(appendProfile("/api/model/set", profile), {
        method: "POST",
        body: JSON.stringify(body),
      }),

    getConfig: (profile) => req(appendProfile("/api/config", profile)),

    async saveConfig(config, profile) {
      await req(appendProfile("/api/config", profile), {
        method: "PUT",
        body: JSON.stringify({ config }),
      });
    },

    getConfigRaw: (profile) => req(appendProfile("/api/config/raw", profile)),

    async saveConfigRaw(yaml, profile) {
      await req(appendProfile("/api/config/raw", profile), {
        method: "PUT",
        body: JSON.stringify({ yaml_text: yaml }),
      });
    },

    async getSkills(profile) {
      const r = await req<SkillInfo[] | { skills?: SkillInfo[] }>(
        appendProfile("/api/skills", profile),
      );
      return Array.isArray(r) ? r : (r.skills ?? []);
    },

    async toggleSkill(name, enabled, profile) {
      await req("/api/skills/toggle", {
        method: "PUT",
        body: JSON.stringify({ name, enabled, profile: profile && profile !== "default" ? profile : undefined }),
      });
    },

    getSkillContent(name, profile) {
      const qs = new URLSearchParams({ name });
      if (profile && profile !== "default") qs.set("profile", profile);
      return req(`/api/skills/content?${qs.toString()}`);
    },

    async createSkill(skill, profile) {
      await req("/api/skills", {
        method: "POST",
        body: JSON.stringify({ ...skill, profile: profile && profile !== "default" ? profile : undefined }),
      });
    },

    async updateSkillContent(name, content, profile) {
      await req("/api/skills/content", {
        method: "PUT",
        body: JSON.stringify({ name, content, profile: profile && profile !== "default" ? profile : undefined }),
      });
    },

    async lockSkill(name, locked, profile) {
      await req("/api/skills/lock", {
        method: "PUT",
        body: JSON.stringify({ name, locked, profile: profile && profile !== "default" ? profile : undefined }),
      });
    },

    // Skills Hub (hermes_cli/web_routers/skills.py `hub_router`). Install state is per profile.
    async getSkillHubFeatured(profile) {
      const r = await req<{ featured?: SkillHubListing["results"]; installed?: SkillHubListing["installed"] }>(
        appendProfile("/api/skills/hub/sources", profile),
      );
      return { results: r.featured ?? [], installed: r.installed ?? {} };
    },

    async searchSkillHub(query, profile) {
      const qs = new URLSearchParams({ q: query, source: "all", limit: "30" });
      if (profile && profile !== "default") qs.set("profile", profile);
      const r = await req<Partial<SkillHubListing>>(`/api/skills/hub/search?${qs.toString()}`);
      return { results: r.results ?? [], installed: r.installed ?? {}, timed_out: r.timed_out ?? [] };
    },

    previewSkillFromHub: (identifier) =>
      req(`/api/skills/hub/preview?${new URLSearchParams({ identifier }).toString()}`),

    installSkillFromHub: (identifier, profile) =>
      req("/api/skills/hub/install", {
        method: "POST",
        body: JSON.stringify({ identifier, profile: profile && profile !== "default" ? profile : undefined }),
      }),

    uninstallSkillFromHub: (name, profile) =>
      req("/api/skills/hub/uninstall", {
        method: "POST",
        body: JSON.stringify({ name, profile: profile && profile !== "default" ? profile : undefined }),
      }),

    getActionStatus: (name) => req(`/api/actions/${enc(name)}/status?lines=60`),

    async getMcpServers(profile) {
      const r = await req<{ servers?: McpServerInfo[] } | McpServerInfo[]>(
        appendProfile("/api/mcp/servers", profile),
      );
      return Array.isArray(r) ? r : (r.servers ?? []);
    },

    async toggleMcpServer(name, enabled, profile) {
      await req(appendProfile(`/api/mcp/servers/${enc(name)}/enabled`, profile), {
        method: "PUT",
        body: JSON.stringify({ enabled }),
      });
    },

    testMcpServer: (name, profile) =>
      req(appendProfile(`/api/mcp/servers/${enc(name)}/test`, profile), { method: "POST" }),

    async getCronJobs(profile) {
      const r = await req<CronJob[] | { jobs?: CronJob[] }>(
        `/api/cron/jobs?profile=${profParam(profile)}`,
      );
      return Array.isArray(r) ? r : (r.jobs ?? []);
    },

    async getCronDeliveryTargets(profile) {
      try {
        const r = await req<{ targets?: CronDeliveryTarget[] }>(
          appendProfile("/api/cron/delivery-targets", profile),
        );
        return r.targets ?? [];
      } catch {
        return [];
      }
    },

    createCronJob: (job, profile) =>
      req(`/api/cron/jobs?profile=${profParam(profile)}`, {
        method: "POST",
        body: JSON.stringify(job),
      }),

    updateCronJob: (id, updates, profile) =>
      req(`/api/cron/jobs/${enc(id)}?profile=${profParam(profile)}`, {
        method: "PUT",
        body: JSON.stringify({ updates }),
      }),

    async pauseCronJob(id, profile) {
      await req(`/api/cron/jobs/${enc(id)}/pause?profile=${profParam(profile)}`, { method: "POST" });
    },

    async resumeCronJob(id, profile) {
      await req(`/api/cron/jobs/${enc(id)}/resume?profile=${profParam(profile)}`, { method: "POST" });
    },

    async triggerCronJob(id, profile) {
      await req(`/api/cron/jobs/${enc(id)}/trigger?profile=${profParam(profile)}`, { method: "POST" });
    },

    async deleteCronJob(id, profile) {
      await req(`/api/cron/jobs/${enc(id)}?profile=${profParam(profile)}`, { method: "DELETE" });
    },

    listFiles: (path) => req(path ? `/api/files?path=${enc(path)}` : "/api/files"),

    async getFileBlob(path) {
      const res = await raw(`/api/files/download?path=${enc(path)}`);
      return res.blob();
    },

    async readTextFile(path) {
      try {
        // /api/files/read answers { data_url: "data:<mime>;base64,<bytes>" }.
        const r = await req<{ data_url?: string }>(`/api/files/read?path=${enc(path)}`);
        const b64 = r.data_url?.split(",", 2)[1] ?? "";
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
      } catch (e) {
        if (e instanceof HermesApiError && e.status === 404) return null;
        throw e;
      }
    },
  };
}

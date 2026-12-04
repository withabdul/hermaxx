import type { DemoStore } from "./demoData";
import type { HermesRestApi } from "./rest";
import type { BotProfile, CronJob, SkillHubResult } from "./types";

const wait = (ms = 70) => new Promise((r) => setTimeout(r, ms));

const DEMO_HUB: SkillHubResult[] = [
  { name: "pdf-extract", description: "Pull text, tables, and images out of PDF files.", source: "official", identifier: "official/documents/pdf-extract", trust_level: "builtin", repo: null, tags: ["pdf", "documents"] },
  { name: "git-changelog", description: "Write a changelog from git history between two tags.", source: "official", identifier: "official/software-development/git-changelog", trust_level: "builtin", repo: null, tags: ["git", "release"] },
  { name: "seo-audit", description: "Check a web page for common SEO problems.", source: "github", identifier: "github/acme/skills/seo-audit", trust_level: "community", repo: "acme/skills", tags: ["web", "marketing"] },
  { name: "csv-insights", description: "Summarize a CSV file and suggest charts.", source: "skills.sh", identifier: "skills.sh/data/csv-insights", trust_level: "community", repo: null, tags: ["data", "csv"] },
];

const hubSkillMd = (h: SkillHubResult) =>
  `---\nname: ${h.name}\ndescription: ${h.description}\n---\n\n# ${h.name}\n\n${h.description}\n`;

export function createDemoRest(store: DemoStore): HermesRestApi {
  const findBot = (profile?: string) =>
    store.bots.find((b) => b.name === (profile || "default")) ?? store.bots[0];
  const demoSouls = new Map<string, string>();

  // Skills live under each profile's HERMES_HOME (hermes_constants.py `get_skills_dir`),
  // so the demo keeps one list per bot, seeded from the shared demo set.
  type DemoSkill = DemoStore["skills"][number];
  const demoSkills = new Map<string, DemoSkill[]>();
  const skillsRoot = (profile?: string) =>
    !profile || profile === "default" ? "~/.hermes/skills" : `~/.hermes/profiles/${profile}/skills`;
  const skillsOf = (profile?: string): DemoSkill[] => {
    const key = profile || "default";
    let list = demoSkills.get(key);
    if (!list) {
      list = store.skills.map((s) => ({ ...s, path: s.path.replace("~/.hermes/skills", skillsRoot(key)) }));
      demoSkills.set(key, list);
    }
    return list;
  };
  const hubInstalled = (profile?: string) => {
    const names = new Set(skillsOf(profile).filter((s) => s.provenance === "hub").map((s) => s.name));
    return Object.fromEntries(
      DEMO_HUB.filter((h) => names.has(h.name))
        .map((h) => [h.identifier, { name: h.name, trust_level: h.trust_level, scan_verdict: "safe" }]),
    );
  };
  const demoActions = new Map<string, string[]>();

  // Fake host stats that drift a little on each poll.
  const demoBoot = Date.now() - 6 * 86400_000 - 3 * 3600_000;
  const demoProcStart = Math.floor((Date.now() - 5 * 3600_000) / 1000);
  let demoCpu = 18;
  let demoMemUsed = 5.4 * 1024 ** 3;
  const drift = (v: number, step: number, min: number, max: number) =>
    Math.min(max, Math.max(min, v + (Math.random() - 0.5) * 2 * step));

  return {
    async getSystemStats() {
      await wait();
      demoCpu = drift(demoCpu, 6, 3, 85);
      demoMemUsed = drift(demoMemUsed, 0.15 * 1024 ** 3, 3 * 1024 ** 3, 7 * 1024 ** 3);
      const memTotal = 8 * 1024 ** 3;
      const diskTotal = 80 * 1024 ** 3;
      const diskUsed = 31.7 * 1024 ** 3;
      return {
        os: "Linux",
        os_release: "6.8.0-45-generic",
        os_version: "#45-Ubuntu SMP PREEMPT_DYNAMIC",
        platform: "Linux-6.8.0-45-generic-x86_64-with-glibc2.39",
        arch: "x86_64",
        hostname: "demo-vps",
        python_version: "3.12.3",
        python_impl: "CPython",
        hermes_version: "0.23.5-demo",
        cpu_count: 4,
        psutil: true,
        cpu_percent: Math.round(demoCpu * 10) / 10,
        load_avg: [demoCpu / 25, demoCpu / 28, demoCpu / 32].map((n) => Math.round(n * 100) / 100),
        uptime_seconds: Math.floor((Date.now() - demoBoot) / 1000),
        memory: {
          total: memTotal,
          used: Math.round(demoMemUsed),
          available: Math.round(memTotal - demoMemUsed),
          percent: Math.round((demoMemUsed / memTotal) * 1000) / 10,
        },
        disk: {
          total: diskTotal,
          used: diskUsed,
          free: diskTotal - diskUsed,
          percent: Math.round((diskUsed / diskTotal) * 1000) / 10,
        },
        process: { pid: 1842, rss: 312 * 1024 ** 2, create_time: demoProcStart, num_threads: 23 },
      };
    },

    async getStatus() {
      return {
        version: "0.23.5-demo",
        active_sessions: 1,
        auth_required: true,
        auth_providers: ["basic"],
        config_path: "~/.hermes/config.yaml",
        config_version: 14,
        gateway_running: true,
        gateway_state: "running",
      };
    },
    async getAuthMe() {
      return { authenticated: true, user_id: "demo", display_name: "Demo Mode", provider: "basic" };
    },
    async passwordLogin() {
      return { ok: true };
    },
    async logout() {},
    async getWsTicket() {
      return { ticket: "demo_ticket", ttl_seconds: 30 };
    },
    async getProfiles() {
      await wait(40);
      return structuredClone(store.bots);
    },
    async createProfile(payload) {
      await wait(90);
      const slug = payload.name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
      const created: BotProfile = {
        name: slug,
        display_name: payload.display_name?.trim() || payload.name.trim(),
        description: payload.description?.trim() || "",
        is_default: false,
        provider: payload.provider || "anthropic",
        model: payload.model || "claude-sonnet-4-6",
        skill_count: payload.no_skills ? 0 : 6,
        gateway_running: true,
        canonical_session: {
          id: `bot_${slug}`,
          resolved_id: `bot_${slug}`,
          title: "Bot Chat",
          preview: "Ready to help — say hi!",
          last_active: Math.floor(Date.now() / 1000),
          message_count: 0,
        },
      };
      store.bots.push(created);
      store.messages[`bot_${slug}`] = [];
      return structuredClone(created);
    },
    async getSessions(profile) {
      const bot = findBot(profile);
      const cs = bot?.canonical_session;
      if (!cs) return [];
      return [
        {
          id: cs.id,
          source: "web",
          model: bot.model ?? null,
          title: cs.title ?? "Bot Chat",
          started_at: cs.last_active ?? 0,
          last_active: cs.last_active ?? 0,
          is_active: true,
          message_count: cs.message_count ?? 0,
          preview: cs.preview ?? null,
        },
      ];
    },
    async getSessionMessages(id) {
      await wait(40);
      return structuredClone(store.messages[id] ?? []);
    },
    async renameSession() {},
    async getModelInfo(profile) {
      const bot = findBot(profile);
      return {
        provider: bot?.provider || "anthropic",
        model: bot?.model || "claude-sonnet-4-6",
        effective_context_length: 200_000,
      };
    },
    async getModelOptions(profile) {
      const bot = findBot(profile);
      return {
        provider: bot?.provider || "anthropic",
        model: bot?.model || "claude-sonnet-4-6",
        providers: [
          { name: "Anthropic", slug: "anthropic", authenticated: true, is_current: bot?.provider === "anthropic", models: ["claude-sonnet-4-6", "claude-opus-4-6", "claude-haiku-4-5"] },
          { name: "OpenAI", slug: "openai", authenticated: true, is_current: bot?.provider === "openai", models: ["gpt-5.3", "gpt-5.3-codex", "gpt-5.3-mini"] },
          { name: "Google Gemini", slug: "google", authenticated: true, is_current: bot?.provider === "google", models: ["gemini-2.5-pro", "gemini-2.5-flash"] },
          { name: "Alibaba", slug: "alibaba", authenticated: true, is_current: bot?.provider === "alibaba", models: ["deepseek-v4.1-flash", "qwen3-coder-plus"] },
          { name: "OpenRouter", slug: "openrouter", authenticated: false, models: ["deepseek/deepseek-r1"], warning: "API key not configured" },
        ],
      };
    },
    async setModelAssignment(body, profile) {
      if (body.model.includes("opus") && !body.confirm_expensive_model) {
        return { ok: false, confirm_required: true, confirm_message: `Confirm switch to ${body.provider}/${body.model}?` };
      }
      const bot = findBot(profile);
      if (bot) {
        bot.provider = body.provider;
        bot.model = body.model;
      }
      return { ok: true };
    },
    async getConfig(profile) {
      const key = profile || "default";
      return structuredClone(
        store.configObj[key] ?? { agent: { reasoning_effort: "medium" } },
      );
    },
    async saveConfig(config, profile) {
      store.configObj[profile || "default"] = structuredClone(config);
    },
    async getConfigRaw(profile) {
      const key = profile || "default";
      const bot = findBot(key);
      return {
        path: key === "default" ? "~/.hermes/config.yaml" : `~/.hermes/profiles/${key}/config.yaml`,
        yaml: store.configYaml[key] ?? `model:\n  provider: ${bot?.provider || "anthropic"}\n  default: ${bot?.model || "claude-sonnet-4-6"}\n`,
      };
    },
    async saveConfigRaw(yaml, profile) {
      store.configYaml[profile || "default"] = yaml;
    },
    async getSkills(profile) {
      await wait(60);
      return skillsOf(profile).map(({ content: _c, path: _p, ...info }) => ({ ...info }));
    },
    async toggleSkill(name, enabled, profile) {
      const s = skillsOf(profile).find((x) => x.name === name);
      if (s) s.enabled = enabled;
    },
    async getSkillContent(name, profile) {
      const s = skillsOf(profile).find((x) => x.name === name);
      if (!s) throw new Error(`Skill not found: ${name}`);
      return { name: s.name, content: s.content, path: s.path };
    },
    async createSkill(skill, profile) {
      skillsOf(profile).unshift({ name: skill.name, description: "Custom skill", category: skill.category || "custom", enabled: true, provenance: "agent", content: skill.content, path: `${skillsRoot(profile)}/${skill.name}/SKILL.md` });
    },
    async updateSkillContent(name, content, profile) {
      const s = skillsOf(profile).find((x) => x.name === name);
      if (s) s.content = content;
    },
    async lockSkill(name, locked, profile) {
      const s = skillsOf(profile).find((x) => x.name === name);
      if (!s) throw new Error(`Skill '${name}' not found.`);
      s.locked = locked;
    },
    async getSkillHubFeatured(profile) {
      await wait(120);
      return { results: structuredClone(DEMO_HUB), installed: hubInstalled(profile) };
    },
    async searchSkillHub(query, profile) {
      await wait(250);
      const q = query.trim().toLowerCase();
      const results = DEMO_HUB.filter((h) =>
        [h.name, h.description, ...(h.tags ?? [])].some((t) => t.toLowerCase().includes(q)));
      return { results: structuredClone(results), installed: hubInstalled(profile), timed_out: [] };
    },
    async previewSkillFromHub(identifier) {
      await wait(120);
      const h = DEMO_HUB.find((x) => x.identifier === identifier);
      if (!h) throw new Error(`Not found in hub: ${identifier}`);
      return { ...structuredClone(h), skill_md: hubSkillMd(h) };
    },
    async installSkillFromHub(identifier, profile) {
      const h = DEMO_HUB.find((x) => x.identifier === identifier);
      if (!h) throw new Error(`Not found in hub: ${identifier}`);
      const list = skillsOf(profile);
      if (!list.some((s) => s.name === h.name)) {
        list.unshift({ name: h.name, description: h.description, category: h.identifier.split("/")[1] ?? "general", enabled: true, provenance: "hub", content: hubSkillMd(h), path: `${skillsRoot(profile)}/${h.name}/SKILL.md` });
      }
      const name = `skills-install-${h.name}`;
      demoActions.set(name, [`Installed '${h.name}' into ${profile || "default"}.`]);
      return { ok: true, name, pid: null };
    },
    async uninstallSkillFromHub(name, profile) {
      const list = skillsOf(profile);
      const i = list.findIndex((s) => s.name === name && s.provenance === "hub");
      if (i < 0) throw new Error(`'${name}' is not a hub-installed skill.`);
      list.splice(i, 1);
      const action = `skills-uninstall-${name}`;
      demoActions.set(action, [`Uninstalled '${name}'.`]);
      return { ok: true, name: action, pid: null };
    },
    async getActionStatus(name) {
      await wait(400);
      return { name, running: false, exit_code: 0, lines: demoActions.get(name) ?? [] };
    },
    async getMcpServers() {
      return structuredClone(store.mcp);
    },
    async toggleMcpServer(name, enabled) {
      const m = store.mcp.find((x) => x.name === name);
      if (m) m.enabled = enabled;
    },
    async testMcpServer() {
      await wait(180);
      return { ok: true, tools: ["ping", "search"] };
    },
    async getCronJobs(profile) {
      const key = profile || "default";
      return structuredClone(store.cronJobs.filter((j) => key === "all" || (j.profile || "default") === key));
    },
    async getCronDeliveryTargets() {
      return [
        { id: "local", name: "Local chat" },
        { id: "telegram", name: "Telegram" },
        { id: "discord", name: "Discord" },
      ];
    },
    async createCronJob(job, profile = "default") {
      const created: CronJob = {
        id: `r_${Math.random().toString(36).slice(2, 8)}`,
        profile,
        name: job.name || "New routine",
        prompt: job.prompt || "",
        schedule: { kind: "cron", expr: job.schedule || "0 8 * * *", display: job.schedule || "0 8 * * *" },
        enabled: true,
        deliver: job.deliver || "local",
        last_status: "scheduled",
      };
      store.cronJobs.push(created);
      return structuredClone(created);
    },
    async updateCronJob(id, updates) {
      const j = store.cronJobs.find((x) => x.id === id);
      if (!j) throw new Error("Routine not found");
      if (updates.name !== undefined) j.name = updates.name;
      if (updates.prompt !== undefined) j.prompt = updates.prompt;
      if (updates.schedule !== undefined) j.schedule = { kind: "cron", expr: updates.schedule, display: updates.schedule };
      if (updates.deliver !== undefined) j.deliver = updates.deliver;
      return structuredClone(j);
    },
    async pauseCronJob(id) {
      const j = store.cronJobs.find((x) => x.id === id);
      if (j) { j.enabled = false; j.state = "paused"; }
    },
    async resumeCronJob(id) {
      const j = store.cronJobs.find((x) => x.id === id);
      if (j) { j.enabled = true; j.state = "scheduled"; }
    },
    async triggerCronJob(id) {
      await wait(120);
      const j = store.cronJobs.find((x) => x.id === id);
      if (j) { j.last_run_at = new Date().toISOString(); j.last_status = "success"; }
    },
    async deleteCronJob(id) {
      store.cronJobs = store.cronJobs.filter((x) => x.id !== id);
    },

    async getSoul(profile) {
      await wait();
      const soul = demoSouls.get(profile);
      if (soul !== undefined) return { content: soul, exists: true };
      const bot = findBot(profile);
      return {
        content: `# ${bot?.display_name || profile}\n\nYou are a helpful assistant. Be direct and concise.`,
        exists: true,
      };
    },

    async saveSoul(profile, content) {
      await wait();
      demoSouls.set(profile, content);
    },

    async listFiles(path) {
      await wait();
      const root = "/demo/workspace";
      const now = Date.now() / 1000;
      if (!path || path === root) {
        return {
          path: root,
          parent: null,
          entries: [
            { name: "drafts", path: `${root}/drafts`, is_directory: true, size: null, mtime: now - 3600, mime_type: null },
            { name: "brief.md", path: `${root}/brief.md`, is_directory: false, size: 1204, mtime: now - 7200, mime_type: "text/markdown" },
            { name: "report.pdf", path: `${root}/report.pdf`, is_directory: false, size: 88213, mtime: now - 86400, mime_type: "application/pdf" },
          ],
        };
      }
      return { path, parent: root, entries: [] };
    },

    async readTextFile(path) {
      await wait();
      if (path.endsWith("/MEMORY.md")) {
        return "Demo box: Ubuntu 24.04, Docker + Traefik.\n§\nUser prefers short answers in Indonesian.";
      }
      if (path.endsWith("/USER.md")) return "Name: Demo operator. Timezone: UTC+7.";
      return null;
    },

    async getFileBlob(path) {
      await wait();
      return new Blob([`# ${path}\n\nDemo file content.`], { type: "text/plain" });
    },
  };
}

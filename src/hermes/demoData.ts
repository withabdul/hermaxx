import type {
  BotProfile,
  CronJob,
  McpServerInfo,
  SessionMessage,
  SkillInfo,
} from "./types";

export interface DemoStore {
  bots: BotProfile[];
  messages: Record<string, SessionMessage[]>;
  skills: Array<SkillInfo & { content: string; path: string }>;
  mcp: McpServerInfo[];
  cronJobs: CronJob[];
  configObj: Record<string, Record<string, unknown>>;
  configYaml: Record<string, string>;
}

const sec = () => Math.floor(Date.now() / 1000);

export function createDemoStore(): DemoStore {
  const t = sec();
  return {
    bots: [
      {
        name: "default",
        display_name: "Chief of Staff",
        description: "Primary Hermes coordinator — handles briefs, cross-bot routing, and daily ops.",
        is_default: true,
        provider: "anthropic",
        model: "claude-sonnet-4-6",
        skill_count: 12,
        gateway_running: true,
        canonical_session: {
          id: "bot_default",
          resolved_id: "bot_default",
          title: "Bot Chat",
          preview: "Got it! Product updates shared and linked in #brightside-shared.",
          last_active: t - 120,
          message_count: 4,
        },
      },
      {
        name: "creative-director",
        display_name: "Creative Director",
        description: "Campaign brief, visual orchestration, routing to designer & video, final QC.",
        is_default: false,
        provider: "anthropic",
        model: "claude-sonnet-4-6",
        skill_count: 9,
        gateway_running: true,
        canonical_session: {
          id: "bot_creative",
          resolved_id: "bot_creative",
          title: "Bot Chat",
          preview: "Responded in 3 threads with revised storyboard direction.",
          last_active: t - 900,
          message_count: 2,
        },
      },
      {
        name: "content-designer",
        display_name: "Content Designer",
        description: "Social visual assets — carousel, launch poster, brand kit frames.",
        is_default: false,
        provider: "google",
        model: "gemini-2.5-pro",
        skill_count: 7,
        gateway_running: true,
        canonical_session: {
          id: "bot_designer",
          resolved_id: "bot_designer",
          title: "Bot Chat",
          preview: "6 carousel slides exported and aligned to grid.",
          last_active: t - 3600 * 3,
          message_count: 2,
        },
      },
      {
        name: "smm-lead",
        display_name: "SMM Lead",
        description: "Organic social strategy, content calendar, captions, community analytics.",
        is_default: false,
        provider: "openai",
        model: "gpt-5.3",
        skill_count: 9,
        gateway_running: true,
        canonical_session: {
          id: "bot_smm",
          resolved_id: "bot_smm",
          title: "Bot Chat",
          preview: "Outreach drafts & weekly schedule ready for approval.",
          last_active: t - 3600 * 27,
          message_count: 2,
        },
      },
      {
        name: "video-producer",
        display_name: "Video Producer",
        description: "Short/long-form scripts, shot lists, Reels, TikTok, and YouTube Shorts.",
        is_default: false,
        provider: "alibaba",
        model: "deepseek-v4.1-flash",
        skill_count: 7,
        gateway_running: true,
        canonical_session: {
          id: "bot_video",
          resolved_id: "bot_video",
          title: "Bot Chat",
          preview: "Hook variants A/B scripted for 45s launch teaser.",
          last_active: t - 3600 * 52,
          message_count: 2,
        },
      },
    ],
    messages: {
      bot_default: [
        {
          id: 1,
          role: "user",
          content: "Hey, what's the latest update we have on Brightside Health?",
          timestamp: t - 600,
        },
        {
          id: 2,
          role: "assistant",
          reasoning: "Checking call notes and CRM account status before summarizing.",
          content:
            "From last meeting's call notes, they need to see support for Slack integration and SSO before they proceed with a pilot.",
          timestamp: t - 560,
        },
        {
          id: 3,
          role: "assistant",
          content:
            "The rollout plan and Brightside Health's account notes in CRM are up to date with the latest.",
          timestamp: t - 555,
        },
        {
          id: 4,
          role: "user",
          content: "Perfect, those shipped last week, post an update to let them know",
          timestamp: t - 200,
        },
        {
          id: 5,
          role: "assistant",
          content:
            "Got it! Product updates shared and linked in #brightside-shared slack channel.",
          timestamp: t - 120,
        },
      ],
      bot_creative: [
        { id: 1, role: "user", content: "Review carousel hook for Friday launch.", timestamp: t - 1100 },
        { id: 2, role: "assistant", content: "Responded in 3 threads with revised storyboard direction and punchier slide 1 headline.", timestamp: t - 900 },
      ],
      bot_designer: [
        { id: 1, role: "user", content: "Export 4:5 Instagram carousel set.", timestamp: t - 11400 },
        { id: 2, role: "assistant", content: "6 carousel slides exported and aligned to grid. Ready for #launch-assets review.", timestamp: t - 10800 },
      ],
      bot_smm: [
        { id: 1, role: "user", content: "Prepare next week's posting calendar.", timestamp: t - 98000 },
        { id: 2, role: "assistant", content: "Outreach drafts & weekly schedule ready for approval. 5 posts queued across X and LinkedIn.", timestamp: t - 97200 },
      ],
      bot_video: [
        { id: 1, role: "user", content: "Draft two teaser hooks under 45 seconds.", timestamp: t - 189000 },
        { id: 2, role: "assistant", content: "Hook variants A/B scripted for 45s launch teaser with B-roll timestamps.", timestamp: t - 187200 },
      ],
    },
    skills: [
      { name: "brief-router", description: "Route tasks across specialist Hermes bots with @mentions.", category: "ops", enabled: true, provenance: "agent", path: "~/.hermes/skills/brief-router/SKILL.md", content: "# Brief Router\n\nDelegate tasks to the right specialist profile cleanly.\n" },
      { name: "social-carousel", description: "Format crisp multi-slide visual copy and aspect specs.", category: "creative", enabled: true, provenance: "bundled", path: "~/.hermes/skills/social-carousel/SKILL.md", content: "# Social Carousel\n\nKeep slide 1 under 9 words.\n" },
      { name: "vps-ops-audit", description: "Read-only diagnostics for systemd, Caddy TLS, RAM, and NVMe.", category: "infra", enabled: true, provenance: "external", locked: true, path: "~/.hermes/skills/vps-ops-audit/SKILL.md", content: "# VPS Ops Audit\n\nInspect `systemctl status` before making edits.\n" },
      { name: "release-digest", description: "Summarize upstream GitHub releases into concise briefs.", category: "automation", enabled: false, provenance: "agent", path: "~/.hermes/skills/release-digest/SKILL.md", content: "# Release Digest\n\nGroup into Breaking, Features, and Fixes.\n" },
    ],
    mcp: [
      { name: "zapi", transport: "http", url: "https://mcp.zapi.ink/mcp", enabled: true, source: "config" },
      { name: "linear", transport: "http", url: "https://mcp.linear.app/sse", enabled: false, source: "config" },
    ],
    cronJobs: [
      { id: "r_morning", profile: "default", name: "Morning briefing", prompt: "Summarize unread bot updates and calendar priorities.", schedule: { kind: "cron", expr: "0 8 * * *", display: "Every day at 8:00 AM" }, enabled: true, last_status: "success" },
      { id: "r_inbox", profile: "default", name: "Inbox cleanup", prompt: "Archive noise and draft replies for urgent threads.", schedule: { kind: "cron", expr: "0 18 * * 1-5", display: "Weekdays at 6:00 PM" }, enabled: true, last_status: "success" },
      { id: "r_weekly", profile: "default", name: "Weekly team update", prompt: "Compile shipped milestones from all bot profiles.", schedule: { kind: "cron", expr: "0 16 * * 5", display: "Fridays at 4:00 PM" }, enabled: false, state: "paused" },
      { id: "r_qc", profile: "creative-director", name: "Daily asset QC", prompt: "Review pending drafts from content-designer and video-producer.", schedule: { kind: "cron", expr: "0 11 * * 1-5", display: "Weekdays at 11:00 AM" }, enabled: true, last_status: "success" },
      { id: "r_cal", profile: "smm-lead", name: "Weekly calendar check", prompt: "Ensure every slot next week has copy and visual attached.", schedule: { kind: "cron", expr: "0 9 * * 1", display: "Mondays at 9:00 AM" }, enabled: true, last_status: "success" },
    ],
    configObj: {
      default: {
        model: { provider: "anthropic", default: "claude-sonnet-4-6" },
        agent: { reasoning_effort: "medium" },
      },
    },
    configYaml: {
      default: "model:\n  provider: anthropic\n  default: claude-sonnet-4-6\n\nskills:\n  write_approval: true\n  ledger: true\n",
    },
  };
}

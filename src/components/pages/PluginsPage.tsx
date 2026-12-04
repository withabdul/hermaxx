import { useState } from "react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import { ConfigTab } from "@/components/modals/ConfigTab";
import { McpTab } from "@/components/modals/McpTab";
import { ModelsTab } from "@/components/modals/ModelsTab";
import { SkillsTab } from "@/components/modals/SkillsTab";
import { BotFilter, PageShell } from "./PageShell";

export type PluginsTabId = "skills" | "mcp" | "models" | "config";

const TABS: Array<{ id: PluginsTabId; label: string }> = [
  { id: "skills", label: "Skills" },
  { id: "mcp", label: "MCP Servers" },
  { id: "models", label: "Models" },
  { id: "config", label: "Config" },
];

export function PluginsPage({
  bot,
  onChangeBot,
  initialTab = "skills",
}: {
  bot: string;
  onChangeBot: (bot: string) => void;
  initialTab?: PluginsTabId;
}) {
  const { bots } = useHermes();
  const [tab, setTab] = useState<PluginsTabId>(initialTab);
  const profile = bot || bots[0]?.name || "default";

  return (
    <PageShell
      title="Plugins & Skills"
      subtitle="Skills, MCP servers, models and config per bot"
      actions={<BotFilter value={profile} onChange={onChangeBot} />}
    >
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-line-soft bg-surface-muted px-6 py-2 max-lg:px-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={clsx(
                "shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer",
                tab === t.id
                  ? "bg-white text-ink shadow-xs border border-line-mid"
                  : "text-ink-mid hover:text-ink border border-transparent",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* The tabs were built for a fixed-height modal; stretch them to fill the page. */}
        <div key={profile} className="min-h-0 flex-1 [&>div]:h-full! [&>div]:max-h-none!">
          {tab === "skills" && <SkillsTab profile={profile} />}
          {tab === "mcp" && <McpTab profile={profile} />}
          {tab === "models" && <ModelsTab profile={profile} />}
          {tab === "config" && <ConfigTab profile={profile} />}
        </div>
      </div>
    </PageShell>
  );
}

import { ArrowRightIcon, CheckIcon, SpinnerGapIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { ChatToolCall } from "@/hermes/rpcTypes";
import type { BotProfile } from "@/hermes/types";
import { formatBotName } from "@/lib/format";
import { botHandle } from "@/lib/mentions";
import { BotAvatar } from "@/components/avatar/BotAvatar";

export const AGENT_MESSAGE_TOOL = "message_agent";

function parse(text: string | null | undefined): Record<string, unknown> {
  if (!text) return {};
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function findBot(bots: BotProfile[], target: string): BotProfile | undefined {
  const key = target.trim().replace(/^@/, "").toLowerCase();
  return bots.find(
    (b) =>
      b.name.toLowerCase() === key ||
      botHandle(b.name, bots) === key ||
      formatBotName(b).toLowerCase() === key,
  );
}

export function AgentMessageCard({ tool }: { tool: ChatToolCall }) {
  const { bots, selectBot } = useHermes();
  const args = parse(tool.argsText);
  const result = parse(tool.resultText);
  const message = typeof args.message === "string" ? args.message : "";
  const expecting = typeof args.expecting === "string" ? args.expecting.trim() : "";
  const constraints = typeof args.constraints === "string" ? args.constraints.trim() : "";
  const notifyOnly = args.expects_reply === false;
  const cancel = typeof args.cancel === "string" ? args.cancel : "";
  const targets = String(args.target ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const error = typeof result.error === "string" ? result.error : tool.status === "error" ? tool.summary || "Not delivered" : "";
  const status = typeof result.status === "string" ? result.status : "";

  return (
    <div className="mb-1.5 w-full max-w-[78%] rounded-2xl border border-line bg-surface-muted px-3 py-2 text-xs max-lg:max-w-[88%]">
      <div className="flex flex-wrap items-center gap-1.5">
        <ArrowRightIcon size={12} className="shrink-0 text-ink-faint" />
        <span className="text-ink-muted">{cancel ? "Withdrew message to" : "Message to"}</span>
        {targets.length === 0 && <span className="font-medium text-ink-soft">another bot</span>}
        {targets.map((t) => {
          const bot = findBot(bots, t);
          return bot ? (
            <button
              key={t}
              type="button"
              onClick={() => selectBot(bot.name)}
              title={`Open ${formatBotName(bot)}`}
              className="inline-flex items-center gap-1 rounded-full bg-white py-0.5 pl-0.5 pr-2 font-medium text-ink ring-1 ring-line transition-colors hover:bg-surface-soft pointer-coarse:py-1 cursor-pointer"
            >
              <BotAvatar botName={bot.name} size={16} still depth={2} />
              {formatBotName(bot)}
            </button>
          ) : (
            <span key={t} className="rounded-full bg-white px-2 py-0.5 font-medium text-ink-soft ring-1 ring-line">
              @{t.replace(/^@/, "")}
            </span>
          );
        })}
        <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-ink-faint">
          {tool.status === "running" ? (
            <>
              <SpinnerGapIcon size={11} className="animate-spin text-imsg-blue" />
              Sending
            </>
          ) : error ? (
            <>
              <WarningCircleIcon size={11} className="text-red-600" />
              <span className="text-red-700">Failed</span>
            </>
          ) : (
            <>
              <CheckIcon size={11} className="text-ok" />
              {status === "queued" ? "Delivered" : status || "Sent"}
            </>
          )}
        </span>
      </div>
      {message && <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-ink-body wrap-anywhere">{message}</p>}
      {(expecting || constraints || notifyOnly) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-ink-muted">
          {expecting && <span className="wrap-anywhere">Expecting: {expecting}</span>}
          {constraints && <span className="wrap-anywhere">Constraints: {constraints}</span>}
          {notifyOnly && <span className="rounded-full bg-surface-soft px-1.5 py-0.5 text-[10.5px]">Notify only</span>}
        </div>
      )}
      {error && <p className="mt-1 text-[11px] text-red-700 wrap-anywhere">{error}</p>}
    </div>
  );
}

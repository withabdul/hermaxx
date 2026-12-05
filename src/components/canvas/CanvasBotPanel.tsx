import { useEffect, useRef, useState } from "react";
import {
  ArrowUpIcon,
  PlugsConnectedIcon,
  SparkleIcon,
  StopIcon,
  XIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Markdown } from "@/components/ui/Markdown";
import { useHermes } from "@/context/HermesContext";
import type { CanvasBoard } from "@/hermes/canvasTypes";
import type { Workspace } from "@/hooks/useWorkspace";
import { buildCanvasPrompt } from "@/lib/canvasPrompt";
import { formatBotName } from "@/lib/format";

const QUICK_PROMPTS = [
  { label: "Expand branch", prompt: "Expand the selected node(s) with 3–5 concrete child mindmap branches and connect them cleanly." },
  { label: "Sticky brainstorm", prompt: "Add 4 colorful sticky notes with fresh ideas or trade-offs related to this board." },
  { label: "Organize & layout", prompt: "Group related ideas under clean frames, refine edge labels, and run canvas_layout_mindmap." },
  { label: "Summarize board", prompt: "Read the board and summarize the main structure, gaps, and next steps." },
];

interface CanvasBotPanelProps {
  ws: Workspace;
  board: CanvasBoard;
  selectedNodeIds: string[];
  onClearSelection: () => void;
  onOpenMcp: () => void;
}

export function CanvasBotPanel({
  ws,
  board,
  selectedNodeIds,
  onClearSelection,
  onOpenMcp,
}: CanvasBotPanelProps) {
  const { bots, activeBot, selectBot } = useHermes();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const recentMessages = ws.chat.messages.slice(-14);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [recentMessages.length, ws.chat.streaming]);

  const sendWithCanvasContext = (instruction: string) => {
    const trimmed = instruction.trim();
    if (!trimmed) return;
    const payload = buildCanvasPrompt(board, selectedNodeIds, trimmed);
    void ws.chat.sendMessage(payload);
    setInput("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-inspector">
      <div className="shrink-0 space-y-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {bots.map((bot) => {
            const active = bot.name === activeBot?.name;
            return (
              <button
                key={bot.name}
                type="button"
                onClick={() => selectBot(bot.name)}
                className={clsx(
                  "tactile flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-imsg-blue bg-info-bg text-imsg-blue"
                    : "border-line-mid bg-white text-ink-dim hover:text-ink",
                )}
              >
                <BotAvatar botName={bot.name} size={18} />
                <span className="max-w-24 truncate">{formatBotName(bot)}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-2.5 py-1.5 text-[11.5px]">
          <div className="flex min-w-0 items-center gap-1.5 text-ink-soft">
            <SparkleIcon size={13} className="shrink-0 text-imsg-blue" />
            <span className="truncate">
              {selectedNodeIds.length > 0
                ? `${selectedNodeIds.length} node${selectedNodeIds.length > 1 ? "s" : ""} selected`
                : `Whole board · ${board.nodes.length} nodes`}
            </span>
          </div>
          {selectedNodeIds.length > 0 ? (
            <button
              type="button"
              onClick={onClearSelection}
              className="flex items-center gap-0.5 text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
            >
              <XIcon size={11} />
              Clear
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenMcp}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-imsg-blue hover:underline cursor-pointer"
            >
              <PlugsConnectedIcon size={12} />
              MCP
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={ws.chat.streaming}
              onClick={() => sendWithCanvasContext(item.prompt)}
              className="tactile rounded-lg border border-line-mid bg-white px-2 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-imsg-blue hover:text-imsg-blue disabled:opacity-45 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {recentMessages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-white/70 p-4 text-center">
            <div className="text-xs font-semibold text-ink">Collaborate on Canvas</div>
            <p className="mt-1 text-[11.5px] text-ink-muted">
              Ask {activeBot ? formatBotName(activeBot) : "your bot"} to branch out nodes, add sticky notes, or reorganize this board live via MCP.
            </p>
          </div>
        ) : (
          recentMessages.map((msg) => {
            const isUser = msg.role === "user";
            const display = isUser
              ? msg.text.replace(/^\[Hermaxx Canvas Context\][\s\S]*?Request:\s*/m, "")
              : msg.text;
            return (
              <div
                key={msg.id}
                className={clsx("flex flex-col", isUser ? "items-end" : "items-start")}
              >
                <div
                  className={clsx(
                    "max-w-[92%] rounded-2xl px-3 py-2 text-xs wrap-anywhere",
                    isUser
                      ? "bg-imsg-blue text-white"
                      : "border border-line bg-white text-ink-body",
                  )}
                >
                  {isUser ? (
                    <div className="whitespace-pre-wrap">{display}</div>
                  ) : (
                    <Markdown content={display || (msg.streaming ? "..." : "")} />
                  )}
                </div>
                {msg.tools && msg.tools.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {msg.tools.map((t, idx) => (
                      <span
                        key={`${msg.id}-t-${idx}`}
                        className="rounded-md bg-surface-soft px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendWithCanvasContext(input);
        }}
        className="shrink-0 border-t border-line bg-white p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-1.5 rounded-2xl border border-line-mid bg-surface-muted px-2.5 py-1.5 focus-within:border-imsg-blue">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendWithCanvasContext(input);
              }
            }}
            rows={2}
            placeholder="Ask bot to edit or brainstorm on this canvas..."
            className="min-h-10 max-h-28 flex-1 resize-none bg-transparent text-xs text-ink placeholder:text-ink-faint outline-none"
          />
          {ws.chat.streaming ? (
            <button
              type="button"
              onClick={() => void ws.chat.interrupt()}
              aria-label="Stop"
              className="tactile flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white cursor-pointer"
            >
              <StopIcon size={14} weight="fill" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send"
              className="tactile flex size-8 shrink-0 items-center justify-center rounded-full bg-imsg-blue text-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <ArrowUpIcon size={15} weight="bold" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

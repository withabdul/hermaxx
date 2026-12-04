import { useEffect, useRef } from "react";
import { LockSimpleIcon, SpinnerGapIcon } from "@phosphor-icons/react";
import { useHermes } from "@/context/HermesContext";
import type { BotLiveState, ChatMessage, ServerRequestFrame } from "@/hermes/rpcTypes";
import type { ContextUsage } from "@/hooks/useBotChat";
import { formatBotName, formatChatSeparator } from "@/lib/format";
import { BotAvatar } from "@/components/avatar/BotAvatar";
import { Button } from "@/components/ui/Ui";
import { ApprovalCard } from "./ApprovalCard";
import { ChatBubble } from "./ChatBubble";
import { ChatComposer } from "./ChatComposer";
import { ChatHeader } from "./ChatHeader";

interface ChatPaneProps {
  messages: ChatMessage[];
  loading: boolean;
  streaming: boolean;
  avatarState: BotLiveState;
  activeRequests: ServerRequestFrame[];
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onSend: (text: string) => void;
  onStop: () => void;
  onOpenBotSettings: () => void;
  onOpenConnection: () => void;
  /** Model picked for the open chat only; null = the bot default. */
  sessionModel?: { provider: string; model: string } | null;
  onSwitchModel?: (provider: string, model: string) => Promise<{ ok: boolean; output?: string }>;
  /** A chat exists, so its model can be switched on its own. */
  hasSession?: boolean;
  contextUsage?: ContextUsage | null;
  onStartFresh?: () => void;
}

const GAP_SEPARATOR_MS = 10 * 60 * 1000;

export function ChatPane({
  messages,
  loading,
  streaming,
  avatarState,
  activeRequests,
  inspectorOpen,
  onToggleInspector,
  onSend,
  onStop,
  onOpenBotSettings,
  onOpenConnection,
  sessionModel,
  onSwitchModel,
  hasSession,
  contextUsage,
  onStartFresh,
}: ChatPaneProps) {
  const { activeBot, authNeeded, config, resolveServerRequest, rejectServerRequest } =
    useHermes();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, activeRequests.length]);

  const botLabel = activeBot ? formatBotName(activeBot) : "Hermes";

  return (
    <section className="relative flex min-w-0 flex-1 flex-col bg-white">
      <ChatHeader
        bot={activeBot}
        avatarState={avatarState}
        inspectorOpen={inspectorOpen}
        onToggleInspector={onToggleInspector}
      />

      {config.mode === "live" && authNeeded && (
        <div className="relative z-20 flex items-center justify-between border-b border-line-soft bg-[#f5f9ff] px-5 py-2 text-[12.5px] text-blue-900">
          <span className="inline-flex items-center gap-2">
            <LockSimpleIcon size={14} className="text-imsg-blue" />
            Sign in with your Hermes username &amp; password to connect.
          </span>
          <Button size="xs" variant="primary" onClick={onOpenConnection}>
            Sign in
          </Button>
        </div>
      )}

      {/* Transcript */}
      {/* overflow-x-hidden: overflow-y-auto alone turns the x axis to auto too */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pb-5 pt-16">
        <div className="mx-auto max-w-3xl">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-24 text-[12.5px] text-ink-faint">
              <SpinnerGapIcon size={16} className="animate-spin text-imsg-blue" />
              Loading chat…
            </div>
          ) : !activeBot ? (
            <div className="flex flex-col items-center justify-center py-28 text-center">
              <p className="text-sm font-medium text-[#2c2c32]">
                {authNeeded ? "Connect to your Hermes VPS" : "Select a bot to start chatting"}
              </p>
              {authNeeded && (
                <Button className="mt-3" variant="primary" onClick={onOpenConnection}>
                  Sign in
                </Button>
              )}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <BotAvatar
                botName={activeBot.name}
                size={76}
                state={avatarState}
                still={false}
                followPointer
                depth={6}
              />
              <h2 className="mt-4 text-base font-semibold tracking-[-0.02em] text-ink">
                {botLabel}
              </h2>
              {activeBot.description && (
                <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                  {activeBot.description}
                </p>
              )}
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {(config.mode === "demo"
                  ? ["Give me today's brief", "Restart caddy (demo approval)"]
                  : ["Hi! What can you help me with?", "Summarize our current status"]
                ).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => onSend(chip)}
                    className="rounded-full border border-line-mid bg-surface-card px-3.5 py-1.5 text-[12.5px] text-[#3a3a42] transition-colors hover:border-[#d0d0d8] hover:bg-[#efeff3] cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const prev = messages[idx - 1];
              const next = messages[idx + 1];
              const showTime =
                idx === 0 || (prev && msg.timestamp - prev.timestamp > GAP_SEPARATOR_MS);
              const samePrev = Boolean(!showTime && prev && prev.role === msg.role);
              const sameNext = Boolean(
                next &&
                  next.role === msg.role &&
                  next.timestamp - msg.timestamp <= GAP_SEPARATOR_MS,
              );

              return (
                <div key={msg.id}>
                  {showTime && (
                    <div className="my-4 text-center text-[11px] font-medium text-[#9a9aa4] tabular">
                      {formatChatSeparator(msg.timestamp)}
                    </div>
                  )}
                  <ChatBubble
                    message={msg}
                    isFirstInGroup={!samePrev}
                    isLastInGroup={!sameNext}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom floating pill composer */}
      <div className="shrink-0 bg-white px-6 pb-4 pt-2">
        <div className="mx-auto max-w-3xl space-y-2.5">
          {activeRequests.map((req) => (
            <ApprovalCard
              key={req.id}
              request={req}
              onResolve={(res) => resolveServerRequest(req.id, res)}
              onReject={() => rejectServerRequest(req.id)}
            />
          ))}
          <ChatComposer
            profile={activeBot?.name}
            botLabel={botLabel}
            currentModel={sessionModel?.model ?? activeBot?.model}
            currentProvider={sessionModel?.provider ?? activeBot?.provider}
            onSwitchModel={onSwitchModel}
            hasSession={hasSession}
            contextUsage={contextUsage}
            onStartFresh={onStartFresh}
            streaming={streaming}
            disabled={!activeBot}
            onSend={onSend}
            onStop={onStop}
            onOpenBotSettings={onOpenBotSettings}
            onCompact={() => onSend("/compact")}
          />
        </div>
      </div>
    </section>
  );
}

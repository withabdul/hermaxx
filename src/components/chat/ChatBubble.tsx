import { useState } from "react";
import { CheckIcon, CopyIcon, WarningCircleIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { ChatMessage } from "@/hermes/rpcTypes";
import { botHandle, highlightMentions } from "@/lib/mentions";
import { Markdown } from "@/components/ui/Markdown";
import { ActivitySummary } from "./ActivitySummary";
import { AGENT_MESSAGE_TOOL, AgentMessageCard } from "./AgentMessageCard";

interface ChatBubbleProps {
  message: ChatMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
}

function TypingIndicator() {
  return (
    <div className="inline-flex items-center gap-1 py-1.5 px-0.5" aria-label="Typing">
      <span className="typing-dot size-2 rounded-full bg-ink-faint" style={{ animationDelay: "0ms" }} />
      <span className="typing-dot size-2 rounded-full bg-ink-faint" style={{ animationDelay: "160ms" }} />
      <span className="typing-dot size-2 rounded-full bg-ink-faint" style={{ animationDelay: "320ms" }} />
    </div>
  );
}

export function ChatBubble({ message, isFirstInGroup, isLastInGroup }: ChatBubbleProps) {
  const [copied, setCopied] = useState(false);
  const { bots } = useHermes();
  const isMe = message.role === "user";
  const agentTools = message.tools?.filter((t) => t.name === AGENT_MESSAGE_TOOL) ?? [];
  const otherTools = message.tools?.filter((t) => t.name !== AGENT_MESSAGE_TOOL);

  const copyText = async () => {
    if (!message.text) return;
    await navigator.clipboard.writeText(message.text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  if (isMe) {
    return (
      <div
        className={clsx(
          "animate-msg flex justify-end pr-1.5",
          isFirstInGroup ? "mt-3" : "mt-0.75",
        )}
      >
        <div
          className={clsx(
            // min-w-0: a flex item may otherwise grow to its widest code line and push the chat sideways
            "imsg-bubble-me min-w-0 max-w-[70%] bg-imsg-blue px-4 py-2.5 text-[13.75px] leading-[1.46] text-white",
            isFirstInGroup && isLastInGroup && "rounded-[20px] rounded-br-md imsg-tail-me",
            isFirstInGroup && !isLastInGroup && "rounded-[20px] rounded-br-md",
            !isFirstInGroup && !isLastInGroup && "rounded-[20px] rounded-r-md",
            !isFirstInGroup && isLastInGroup && "rounded-[20px] rounded-r-md imsg-tail-me",
          )}
        >
          <Markdown content={highlightMentions(message.text, bots.map((b) => botHandle(b.name, bots)))} inverted />
        </div>
      </div>
    );
  }

  return (
    <div
      className={clsx(
        "animate-msg group flex flex-col items-start pl-1.5",
        isFirstInGroup ? "mt-3" : "mt-0.75",
      )}
    >
      <ActivitySummary
        reasoning={message.reasoning}
        tools={otherTools}
        streaming={message.streaming}
        hasText={Boolean(message.text)}
      />

      {agentTools.map((tool) => (
        <AgentMessageCard key={tool.id} tool={tool} />
      ))}

      {(message.text || message.streaming) && (
        <div className="flex min-w-0 max-w-[76%] items-end gap-1.5">
          <div
            className={clsx(
              // min-w-0 lets code blocks and tables scroll inside the bubble instead of widening it
              "imsg-bubble-bot min-w-0 bg-imsg-gray px-4 py-2.5 text-ink",
              isFirstInGroup && isLastInGroup && "rounded-[20px] rounded-bl-md imsg-tail-bot",
              isFirstInGroup && !isLastInGroup && "rounded-[20px] rounded-bl-md",
              !isFirstInGroup && !isLastInGroup && "rounded-[20px] rounded-l-md",
              !isFirstInGroup && isLastInGroup && "rounded-[20px] rounded-l-md imsg-tail-bot",
            )}
          >
            {message.text ? <Markdown content={message.text} /> : <TypingIndicator />}
          </div>

          {!message.streaming && message.text && (
            <button
              type="button"
              onClick={() => void copyText()}
              title="Copy message"
              className="mb-1 rounded-full p-1 text-ink-subtle opacity-0 transition-opacity hover:bg-surface-soft hover:text-ink-body group-hover:opacity-100 pointer-coarse:opacity-100 cursor-pointer"
            >
              {copied ? <CheckIcon size={12} className="text-ok" /> : <CopyIcon size={12} />}
            </button>
          )}
        </div>
      )}

      {message.warning && (
        <p className="mt-1 px-1 text-[11.5px] text-amber-700">{message.warning}</p>
      )}
      {message.error && (
        <div className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
          <WarningCircleIcon size={14} className="shrink-0" />
          <span>{message.error}</span>
        </div>
      )}
    </div>
  );
}

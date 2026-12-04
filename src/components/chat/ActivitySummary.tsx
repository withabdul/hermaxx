import { useState } from "react";
import {
  BrainIcon,
  CaretDownIcon,
  CaretRightIcon,
  SpinnerGapIcon,
  WrenchIcon,
} from "@phosphor-icons/react";
import type { ChatToolCall } from "@/hermes/rpcTypes";
import { ReasoningPill } from "./ReasoningPill";
import { ToolPill } from "./ToolPill";

interface ActivitySummaryProps {
  reasoning?: string;
  tools?: ChatToolCall[];
  streaming?: boolean;
  hasText: boolean;
}

/**
 * Keeps completed iMessage threads clean by folding all intermediate reasoning
 * and tool calls for a turn behind one understated expandable pill.
 */
export function ActivitySummary({
  reasoning,
  tools,
  streaming,
  hasText,
}: ActivitySummaryProps) {
  const [open, setOpen] = useState(false);
  const toolCount = tools?.length ?? 0;

  if (!reasoning && toolCount === 0) return null;

  // Live streaming: show active tools immediately so progress stays visible
  if (streaming) {
    const running = tools?.filter((t) => t.status === "running") ?? [];
    return (
      <div className="mb-1.5 flex w-full flex-col items-start gap-1">
        {reasoning && !hasText && toolCount === 0 && (
          <ReasoningPill text={reasoning} streaming />
        )}
        {running.length > 0 ? (
          running.map((t) => <ToolPill key={t.id} tool={t} />)
        ) : toolCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-card px-2.5 py-1 text-[11.5px] text-ink-muted">
            <SpinnerGapIcon size={12} className="animate-spin text-imsg-blue" />
            Used {toolCount} tool{toolCount === 1 ? "" : "s"}…
          </span>
        ) : null}
      </div>
    );
  }

  // Only reasoning, no tools -> single clean ReasoningPill
  if (reasoning && toolCount === 0) {
    return <ReasoningPill text={reasoning} />;
  }

  const label =
    reasoning && toolCount > 0
      ? `Thought · ${toolCount} tool${toolCount === 1 ? "" : "s"}`
      : `Used ${toolCount} tool${toolCount === 1 ? "" : "s"}`;

  return (
    <div className="mb-1.5 w-full max-w-[78%]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-card px-2.5 py-1 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
      >
        {reasoning ? (
          <BrainIcon size={12} className="text-ink-faint" />
        ) : (
          <WrenchIcon size={12} className="text-ink-faint" />
        )}
        <span className="tabular">{label}</span>
        {open ? <CaretDownIcon size={10} /> : <CaretRightIcon size={10} />}
      </button>

      {open && (
        <div className="mt-1.5 space-y-1.5 pl-1">
          {reasoning && (
            <div className="max-h-56 overflow-y-auto rounded-2xl border border-line bg-surface-muted px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-zinc-600 whitespace-pre-wrap">
              {reasoning}
            </div>
          )}
          {tools?.map((tool) => (
            <ToolPill key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import {
  CaretDownIcon,
  CaretRightIcon,
  CheckCircleIcon,
  SpinnerGapIcon,
  TerminalWindowIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import clsx from "clsx";
import type { ChatToolCall } from "@/hermes/rpcTypes";
import { formatDuration } from "@/lib/format";

function LightDiff({ diff }: { diff: string }) {
  return (
    <pre className="mt-1.5 overflow-x-auto rounded-lg border border-line-mid bg-white p-2 font-mono text-[11px] leading-normal">
      {diff.split("\n").map((line, i) => (
        <div
          key={i}
          className={clsx(
            "px-1.5",
            line.startsWith("+") && !line.startsWith("+++")
              ? "bg-emerald-50 text-green-700"
              : line.startsWith("-") && !line.startsWith("---")
                ? "bg-red-50 text-red-700"
                : line.startsWith("@@")
                  ? "text-imsg-blue"
                  : "text-zinc-600",
          )}
        >
          {line || " "}
        </div>
      ))}
    </pre>
  );
}

export function ToolPill({ tool }: { tool: ChatToolCall }) {
  const [open, setOpen] = useState(Boolean(tool.inlineDiff));
  const expandable = Boolean(tool.argsText || tool.resultText || tool.inlineDiff);

  return (
    <div className="max-w-[78%] overflow-hidden rounded-2xl border border-line bg-surface-muted">
      <button
        type="button"
        disabled={!expandable}
        onClick={() => expandable && setOpen((v) => !v)}
        className={clsx(
          "flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs",
          expandable && "hover:bg-surface-soft cursor-pointer",
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {tool.status === "running" ? (
            <SpinnerGapIcon size={13} className="shrink-0 animate-spin text-imsg-blue" />
          ) : tool.status === "error" ? (
            <WarningCircleIcon size={13} className="shrink-0 text-red-600" />
          ) : (
            <CheckCircleIcon size={13} className="shrink-0 text-ok" />
          )}
          <TerminalWindowIcon size={12} className="shrink-0 text-ink-faint" />
          <span className="font-mono text-[11.5px] font-medium text-ink-soft">
            {tool.name}
          </span>
          {(tool.summary || tool.context) && (
            <span className="truncate text-ink-muted">
              {tool.summary || tool.context}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] text-ink-faint tabular">
          {tool.durationS != null && <span>{formatDuration(tool.durationS)}</span>}
          {expandable && (open ? <CaretDownIcon size={10} /> : <CaretRightIcon size={10} />)}
        </span>
      </button>

      {open && expandable && (
        <div className="border-t border-line bg-surface-subtle px-3 py-2 text-[11px]">
          {tool.argsText && (
            <pre className="max-h-32 overflow-auto font-mono text-zinc-600">
              {tool.argsText}
            </pre>
          )}
          {tool.inlineDiff && <LightDiff diff={tool.inlineDiff} />}
          {tool.resultText && (
            <pre className="mt-1.5 max-h-40 overflow-auto rounded-lg border border-line-mid bg-white p-2 font-mono text-zinc-800">
              {tool.resultText}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}

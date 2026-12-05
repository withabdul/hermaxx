import { useEffect, useRef, useState } from "react";
import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react";
import { PlusIcon, RobotIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { Markdown } from "@/components/ui/Markdown";
import { useLongPress } from "@/gestures/useLongPress";
import { CANVAS_PALETTE } from "@/lib/canvasStyles";
import type { HermaxxFlowNode } from "./nodeTypes";

export function MindmapNode({ id, data, selected }: NodeProps<HermaxxFlowNode>) {
  const palette = CANVAS_PALETTE[data.color] ?? CANVAS_PALETTE.default;
  const [title, setTitle] = useState(data.title ?? "");
  const [body, setBody] = useState(data.body ?? "");
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(data.title ?? "");
    setBody(data.body ?? "");
  }, [data.title, data.body]);

  useEffect(() => {
    if (data.editing) {
      titleRef.current?.focus();
      titleRef.current?.select();
    }
  }, [data.editing]);

  const commit = () => {
    data.callbacks.onUpdateNode(id, {
      title: title.trim() || "Untitled",
      body,
    });
    data.onStopEdit();
  };

  const lp = useLongPress(
    (p) => data.callbacks.onOpenNodeMenu(id, p.x, p.y),
    (e) => {
      e.stopPropagation();
      data.callbacks.onOpenNodeMenu(id, e.clientX, e.clientY);
    },
  );

  return (
    <>
      <NodeResizer
        isVisible={selected}
        minWidth={170}
        minHeight={76}
        lineClassName="border-imsg-blue!"
        handleClassName="size-2.5! rounded-full! border-2! border-white! bg-imsg-blue!"
      />

      <Handle type="source" position={Position.Left} id="left" />
      <Handle type="source" position={Position.Right} id="right" />
      <Handle type="source" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />

      <div
        {...lp}
        onDoubleClick={(e) => {
          e.stopPropagation();
          data.onStartEdit(id);
        }}
        className={clsx(
          "group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border px-3.5 py-2.5 shadow-[0_6px_22px_-12px_rgba(20,20,22,0.18)] transition-shadow",
          palette.cardBg,
          selected ? "border-imsg-blue ring-2 ring-imsg-blue/25" : palette.cardBorder,
          data.highlighted && "canvas-bot-pulse ring-2 ring-imsg-blue",
        )}
      >
        <div className="mb-1 flex items-center gap-2">
          <span className={clsx("size-2 shrink-0 rounded-full", palette.accentDot)} />
          {data.editing ? (
            <input
              ref={titleRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") commit();
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  commit();
                }
              }}
              placeholder="Node title"
              className="nodrag nowheel min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-ink outline-none"
            />
          ) : (
            <div className={clsx("min-w-0 flex-1 truncate text-[13px] font-semibold", palette.titleText)}>
              {data.title || "Untitled"}
            </div>
          )}
          {data.author && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/5 px-1.5 py-0.5 text-[10px] font-medium text-ink-mid">
              <RobotIcon size={11} />
              <span className="max-w-18 truncate">{data.author}</span>
            </span>
          )}
        </div>

        {data.editing ? (
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Escape") commit();
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                commit();
              }
            }}
            rows={3}
            placeholder="Add notes (Markdown supported)..."
            className="nodrag nowheel min-h-12 flex-1 resize-none rounded-lg bg-white/70 p-1.5 text-xs text-ink-body outline-none"
          />
        ) : (
          data.body && (
            <div className="min-h-0 flex-1 overflow-y-auto text-xs text-ink-body wrap-anywhere">
              <Markdown content={data.body} className="text-xs leading-snug" />
            </div>
          )
        )}
      </div>

      <button
        type="button"
        title="Add child branch (Tab)"
        aria-label="Add child branch"
        onClick={(e) => {
          e.stopPropagation();
          data.callbacks.onAddChildNode(id);
        }}
        className={clsx(
          "nodrag tactile absolute top-1/2 -right-4 z-10 flex size-6 -translate-y-1/2 items-center justify-center rounded-full border border-line-mid bg-white text-ink-dim shadow-sm transition-opacity hover:border-imsg-blue hover:text-imsg-blue cursor-pointer",
          selected ? "opacity-100" : "opacity-0 hover:opacity-100 pointer-coarse:opacity-100",
        )}
      >
        <PlusIcon size={12} weight="bold" />
      </button>
    </>
  );
}

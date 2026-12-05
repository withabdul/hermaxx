import { useEffect, useRef, useState } from "react";
import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react";
import { RobotIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useLongPress } from "@/gestures/useLongPress";
import { CANVAS_PALETTE } from "@/lib/canvasStyles";
import type { HermaxxFlowNode } from "./nodeTypes";

export function StickyNode({ id, data, selected }: NodeProps<HermaxxFlowNode>) {
  const palette = CANVAS_PALETTE[data.color] ?? CANVAS_PALETTE.yellow;
  const [body, setBody] = useState(data.body ?? "");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setBody(data.body ?? "");
  }, [data.body]);

  useEffect(() => {
    if (data.editing) {
      areaRef.current?.focus();
    }
  }, [data.editing]);

  const commit = () => {
    data.callbacks.onUpdateNode(id, { body });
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
        minWidth={140}
        minHeight={110}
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
          "relative flex h-full w-full flex-col overflow-hidden rounded-xl border p-3.5 shadow-[0_10px_24px_-14px_rgba(20,20,22,0.28)] transition-shadow",
          palette.cardBg,
          selected ? "border-imsg-blue ring-2 ring-imsg-blue/25" : palette.cardBorder,
          data.highlighted && "canvas-bot-pulse ring-2 ring-imsg-blue",
        )}
      >
        {data.editing ? (
          <textarea
            ref={areaRef}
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
            placeholder="Write a sticky note..."
            className={clsx(
              "nodrag nowheel min-h-0 flex-1 resize-none bg-transparent text-[13px] leading-relaxed outline-none",
              palette.titleText,
            )}
          />
        ) : (
          <div
            className={clsx(
              "min-h-0 flex-1 overflow-y-auto text-[13px] leading-relaxed whitespace-pre-wrap wrap-anywhere",
              palette.titleText,
            )}
          >
            {data.body || <span className="opacity-55">Double-click to write...</span>}
          </div>
        )}

        {data.author && (
          <div className="mt-2 flex items-center justify-end">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2 py-0.5 text-[10px] font-medium text-ink-soft">
              <RobotIcon size={11} />
              <span className="max-w-24 truncate">{data.author}</span>
            </span>
          </div>
        )}
      </div>
    </>
  );
}

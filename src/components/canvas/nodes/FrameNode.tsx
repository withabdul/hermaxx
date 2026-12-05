import { useEffect, useRef, useState } from "react";
import { NodeResizer, type NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { useLongPress } from "@/gestures/useLongPress";
import { CANVAS_PALETTE } from "@/lib/canvasStyles";
import type { HermaxxFlowNode } from "./nodeTypes";

export function FrameNode({ id, data, selected }: NodeProps<HermaxxFlowNode>) {
  const palette = CANVAS_PALETTE[data.color] ?? CANVAS_PALETTE.default;
  const [title, setTitle] = useState(data.title ?? "Section");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(data.title ?? "Section");
  }, [data.title]);

  useEffect(() => {
    if (data.editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [data.editing]);

  const commit = () => {
    data.callbacks.onUpdateNode(id, { title: title.trim() || "Section" });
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
        minWidth={260}
        minHeight={180}
        lineClassName="border-imsg-blue!"
        handleClassName="size-2.5! rounded-full! border-2! border-white! bg-imsg-blue!"
      />
      <div
        {...lp}
        className={clsx(
          "relative h-full w-full overflow-hidden rounded-2xl border-2 border-dashed transition-colors",
          palette.frameBg,
          data.color === "default" ? "border-line-strong" : palette.cardBorder,
          selected && "border-imsg-blue ring-2 ring-imsg-blue/20",
          data.highlighted && "canvas-bot-pulse ring-2 ring-imsg-blue",
        )}
      >
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            data.onStartEdit(id);
          }}
          className="inline-flex items-center gap-2 rounded-tl-xl rounded-br-xl border-r border-b border-line-mid bg-white/90 px-3 py-1.5 backdrop-blur-xs"
        >
          <span className={clsx("size-2 rounded-full", palette.accentDot)} />
          {data.editing ? (
            <input
              ref={inputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Escape" || e.key === "Enter") commit();
              }}
              className="nodrag nowheel w-40 bg-transparent text-xs font-semibold text-ink outline-none"
            />
          ) : (
            <span className="text-xs font-semibold text-ink-soft">{data.title || "Section"}</span>
          )}
        </div>
      </div>
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import { Handle, NodeResizer, Position, type NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { useLongPress } from "@/gestures/useLongPress";
import { CANVAS_PALETTE } from "@/lib/canvasStyles";
import type { HermaxxFlowNode } from "./nodeTypes";

const SIZE_CLASSES = {
  sm: "text-sm font-medium",
  md: "text-lg font-semibold tracking-tight",
  lg: "text-2xl font-bold tracking-tight",
};

export function TextNode({ id, data, selected }: NodeProps<HermaxxFlowNode>) {
  const palette = CANVAS_PALETTE[data.color] ?? CANVAS_PALETTE.default;
  const sizeClass = SIZE_CLASSES[data.fontSize ?? "md"];
  const [body, setBody] = useState(data.body ?? "");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setBody(data.body ?? "");
  }, [data.body]);

  useEffect(() => {
    if (data.editing) {
      areaRef.current?.focus();
      areaRef.current?.select();
    }
  }, [data.editing]);

  const commit = () => {
    data.callbacks.onUpdateNode(id, { body: body.trim() || "Text" });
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
        minWidth={100}
        minHeight={36}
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
          "relative flex h-full w-full items-center overflow-hidden rounded-xl border px-2.5 py-1.5 transition-colors",
          selected
            ? "border-imsg-blue bg-white/80 ring-2 ring-imsg-blue/20"
            : "border-transparent hover:border-line-mid",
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
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                commit();
              }
            }}
            rows={1}
            placeholder="Type heading..."
            className={clsx(
              "nodrag nowheel w-full resize-none bg-transparent outline-none",
              sizeClass,
              palette.titleText,
            )}
          />
        ) : (
          <div className={clsx("w-full whitespace-pre-wrap wrap-anywhere", sizeClass, palette.titleText)}>
            {data.body || "Text"}
          </div>
        )}
      </div>
    </>
  );
}

import { useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  CursorIcon,
  DownloadSimpleIcon,
  EraserIcon,
  FrameCornersIcon,
  GitBranchIcon,
  HandGrabbingIcon,
  NoteIcon,
  PencilSimpleIcon,
  PlugsConnectedIcon,
  SparkleIcon,
  TextTIcon,
  TreeStructureIcon,
  UploadSimpleIcon,
  type IconProps,
} from "@phosphor-icons/react";
import clsx from "clsx";
import {
  CANVAS_COLORS,
  type CanvasColor,
  type CanvasLayoutDirection,
  type CanvasMcpStatus,
} from "@/hermes/canvasTypes";
import { CANVAS_PALETTE } from "@/lib/canvasStyles";

export type CanvasTool =
  | "select"
  | "pan"
  | "mindmap"
  | "sticky"
  | "text"
  | "frame"
  | "pen"
  | "eraser";

const TOOLS: Array<{
  id: CanvasTool;
  label: string;
  keyHint: string;
  icon: ComponentType<IconProps>;
}> = [
  { id: "select", label: "Select", keyHint: "V", icon: CursorIcon },
  { id: "pan", label: "Hand", keyHint: "H", icon: HandGrabbingIcon },
  { id: "mindmap", label: "Mindmap", keyHint: "M", icon: GitBranchIcon },
  { id: "sticky", label: "Sticky", keyHint: "S", icon: NoteIcon },
  { id: "text", label: "Text", keyHint: "T", icon: TextTIcon },
  { id: "frame", label: "Frame", keyHint: "F", icon: FrameCornersIcon },
  { id: "pen", label: "Pen", keyHint: "P", icon: PencilSimpleIcon },
  { id: "eraser", label: "Eraser", keyHint: "E", icon: EraserIcon },
];

const PEN_SIZES = [
  { value: 3, label: "Fine" },
  { value: 6, label: "Medium" },
  { value: 11, label: "Bold" },
];

interface CanvasToolbarProps {
  title: string;
  saving: boolean;
  tool: CanvasTool;
  penColor: CanvasColor;
  penSize: number;
  selectedCount: number;
  selectedColor: CanvasColor | null;
  canUndo: boolean;
  canRedo: boolean;
  mcpStatus: CanvasMcpStatus | null;
  botOpen: boolean;
  leadingSlot?: ReactNode;
  onChangeTitle: (title: string) => void;
  onChangeTool: (tool: CanvasTool) => void;
  onChangePenColor: (color: CanvasColor) => void;
  onChangePenSize: (size: number) => void;
  onRecolorSelection: (color: CanvasColor) => void;
  onUndo: () => void;
  onRedo: () => void;
  onLayout: (direction: CanvasLayoutDirection) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenMcp: () => void;
  onToggleBot: () => void;
}

export function CanvasToolbar({
  title,
  saving,
  tool,
  penColor,
  penSize,
  selectedCount,
  selectedColor,
  canUndo,
  canRedo,
  mcpStatus,
  botOpen,
  leadingSlot,
  onChangeTitle,
  onChangeTool,
  onChangePenColor,
  onChangePenSize,
  onRecolorSelection,
  onUndo,
  onRedo,
  onLayout,
  onExportJson,
  onImportJson,
  onOpenMcp,
  onToggleBot,
}: CanvasToolbarProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [layoutOpen, setLayoutOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== title) {
      onChangeTitle(trimmed);
    } else {
      setDraftTitle(title);
    }
  };

  const showStyleBar = tool === "pen" || selectedCount > 0;
  const activeColor = tool === "pen" ? penColor : selectedColor ?? "default";

  return (
    <>
      <div className="pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-2xl border border-line-mid bg-white/92 px-2 py-1.5 shadow-[0_8px_24px_-12px_rgba(20,20,22,0.18)] backdrop-blur-md">
          {leadingSlot}
          {editingTitle ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "Escape") commitTitle();
              }}
              className="w-40 rounded-lg bg-surface-soft px-2 py-0.5 text-[13px] font-semibold text-ink outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTitle(title);
                setEditingTitle(true);
              }}
              title="Rename board"
              className="max-w-44 truncate rounded-lg px-2 py-0.5 text-left text-[13px] font-semibold text-ink transition-colors hover:bg-surface-soft cursor-pointer sm:max-w-56"
            >
              {title}
            </button>
          )}
          <span
            className={clsx(
              "hidden items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline-flex",
              saving
                ? "bg-info-bg text-imsg-blue"
                : mcpStatus?.storageMode === "server"
                  ? "bg-surface-soft text-ink-mid"
                  : "bg-warn-bg text-warn-ink",
            )}
          >
            <span
              className={clsx(
                "size-1.5 rounded-full",
                saving
                  ? "bg-imsg-blue"
                  : mcpStatus?.storageMode === "server"
                    ? "bg-ok"
                    : "bg-warn-ink",
              )}
            />
            {saving ? "Saving" : mcpStatus?.storageMode === "server" ? "Live" : "Local"}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-line-mid bg-white/92 p-1 shadow-[0_8px_24px_-12px_rgba(20,20,22,0.18)] backdrop-blur-md">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd+Z)"
            aria-label="Undo"
            className="tactile flex size-8 items-center justify-center rounded-xl text-ink-dim transition-colors hover:bg-surface-soft hover:text-ink disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <ArrowUUpLeftIcon size={16} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd+Shift+Z)"
            aria-label="Redo"
            className="tactile flex size-8 items-center justify-center rounded-xl text-ink-dim transition-colors hover:bg-surface-soft hover:text-ink disabled:opacity-35 cursor-pointer disabled:cursor-default"
          >
            <ArrowUUpRightIcon size={16} />
          </button>

          <span className="mx-0.5 h-5 w-px bg-line" />

          <div className="relative">
            <button
              type="button"
              onClick={() => setLayoutOpen((v) => !v)}
              title="Auto-layout mindmap"
              aria-label="Auto-layout mindmap"
              className="tactile flex h-8 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-ink-dim transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
            >
              <TreeStructureIcon size={16} />
              <span className="hidden md:inline">Layout</span>
            </button>
            {layoutOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setLayoutOpen(false)} />
                <div className="ctx-in absolute top-full right-0 z-20 mt-1.5 w-44 rounded-xl border border-line-mid bg-white p-1 shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setLayoutOpen(false);
                      onLayout("LR");
                    }}
                    className="ctx-item flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-soft cursor-pointer"
                  >
                    <span>Horizontal Tree</span>
                    <span className="text-[11px] text-ink-muted">L→R</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLayoutOpen(false);
                      onLayout("TB");
                    }}
                    className="ctx-item flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-soft cursor-pointer"
                  >
                    <span>Vertical Tree</span>
                    <span className="text-[11px] text-ink-muted">T→B</span>
                  </button>
                  <div className="my-1 h-px bg-line-soft" />
                  <button
                    type="button"
                    onClick={() => {
                      setLayoutOpen(false);
                      onExportJson();
                    }}
                    className="ctx-item flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-soft cursor-pointer"
                  >
                    <DownloadSimpleIcon size={14} />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLayoutOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="ctx-item flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:bg-surface-soft cursor-pointer"
                  >
                    <UploadSimpleIcon size={14} />
                    <span>Import JSON</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            onClick={onOpenMcp}
            title="Connect Hermes MCP"
            aria-label="Connect Hermes MCP"
            className="tactile flex h-8 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-ink-dim transition-colors hover:bg-surface-soft hover:text-ink cursor-pointer"
          >
            <PlugsConnectedIcon
              size={16}
              className={mcpStatus?.lastToolCallAt ? "text-ok" : undefined}
            />
            <span className="hidden md:inline">MCP</span>
          </button>

          <button
            type="button"
            onClick={onToggleBot}
            title="Ask Hermes Bot about this board"
            className={clsx(
              "tactile flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors cursor-pointer",
              botOpen
                ? "bg-imsg-blue text-white"
                : "bg-info-bg text-imsg-blue hover:bg-imsg-blue/15",
            )}
          >
            <SparkleIcon size={15} weight={botOpen ? "fill" : "regular"} />
            <span>Ask Bot</span>
            {selectedCount > 0 && (
              <span
                className={clsx(
                  "tabular rounded-full px-1.5 py-px text-[10px] font-semibold",
                  botOpen ? "bg-white/20 text-white" : "bg-imsg-blue text-white",
                )}
              >
                {selectedCount}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-[max(0.875rem,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2">
        {showStyleBar && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-line-mid bg-white/95 px-3 py-1.5 shadow-[0_8px_24px_-10px_rgba(20,20,22,0.2)] backdrop-blur-md">
            <div className="flex items-center gap-1.5">
              {CANVAS_COLORS.map((color) => {
                const pal = CANVAS_PALETTE[color];
                const isSelected = activeColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    title={pal.label}
                    aria-label={pal.label}
                    onClick={() => {
                      if (tool === "pen") onChangePenColor(color);
                      else onRecolorSelection(color);
                    }}
                    className={clsx(
                      "tactile size-5 rounded-full border transition-transform cursor-pointer",
                      pal.swatchBg,
                      isSelected && "scale-110 ring-2 ring-imsg-blue ring-offset-1",
                    )}
                  />
                );
              })}
            </div>
            {tool === "pen" && (
              <>
                <span className="h-4 w-px bg-line" />
                <div className="flex items-center gap-1">
                  {PEN_SIZES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      title={s.label}
                      aria-label={`${s.label} pen`}
                      onClick={() => onChangePenSize(s.value)}
                      className={clsx(
                        "tactile flex size-6 items-center justify-center rounded-full cursor-pointer",
                        penSize === s.value ? "bg-surface-soft ring-1 ring-imsg-blue" : "hover:bg-surface-soft",
                      )}
                    >
                      <span
                        className="rounded-full bg-ink"
                        style={{
                          width: Math.min(12, s.value + 2),
                          height: Math.min(12, s.value + 2),
                        }}
                      />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-line-mid bg-white/95 p-1 shadow-[0_12px_36px_-14px_rgba(20,20,22,0.25)] backdrop-blur-xl">
          {TOOLS.map(({ id, label, keyHint, icon: Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTool(id)}
                title={`${label} (${keyHint})`}
                aria-label={label}
                aria-pressed={active}
                className={clsx(
                  "tactile flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-imsg-blue text-white shadow-xs"
                    : "text-ink-dim hover:bg-surface-soft hover:text-ink",
                )}
              >
                <Icon size={17} weight={active ? "fill" : "regular"} />
                <span className="hidden md:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

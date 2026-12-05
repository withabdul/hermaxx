import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type NodeChangeset,
  type NodeTypes,
} from "@xyflow/react";
import {
  CopyIcon,
  FrameCornersIcon,
  GitBranchIcon,
  NoteIcon,
  PencilSimpleIcon,
  SparkleIcon,
  TextTIcon,
  TrashIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import { useLongPress } from "@/gestures/useLongPress";
import {
  DEFAULT_NODE_SIZES,
  type CanvasBoard,
  type CanvasColor,
  type CanvasEdge,
  type CanvasLayoutDirection,
  type CanvasMcpStatus,
  type CanvasNode,
  type CanvasNodeKind,
  type CanvasStroke,
  type CanvasViewport,
} from "@/hermes/canvasTypes";
import { CanvasToolbar, type CanvasTool } from "./CanvasToolbar";
import { FreehandLayer } from "./FreehandLayer";
import { FrameNode } from "./nodes/FrameNode";
import { MindmapNode } from "./nodes/MindmapNode";
import type { CanvasNodeCallbacks, HermaxxFlowNode } from "./nodes/nodeTypes";
import { StickyNode } from "./nodes/StickyNode";
import { TextNode } from "./nodes/TextNode";

const NODE_TYPES: NodeTypes = {
  mindmap: MindmapNode,
  sticky: StickyNode,
  text: TextNode,
  frame: FrameNode,
};

function makeElId(prefix: string): string {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${suffix}`;
}

function normalizeHandleId(handle?: string): string | undefined {
  if (!handle) return undefined;
  if (handle === "l-in") return "left";
  if (handle === "r-out") return "right";
  if (handle === "t-in") return "top";
  if (handle === "b-out") return "bottom";
  return handle;
}

function pickSmartHandles(
  source: CanvasNode | undefined,
  target: CanvasNode | undefined,
): { sourceHandle: string; targetHandle: string } {
  if (!source || !target) return { sourceHandle: "right", targetHandle: "left" };
  const sDef = DEFAULT_NODE_SIZES[source.kind];
  const tDef = DEFAULT_NODE_SIZES[target.kind];
  const sx = source.x + (source.width ?? sDef.width) / 2;
  const sy = source.y + (source.height ?? sDef.height) / 2;
  const tx = target.x + (target.width ?? tDef.width) / 2;
  const ty = target.y + (target.height ?? tDef.height) / 2;
  const dx = tx - sx;
  const dy = ty - sy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: "right", targetHandle: "left" }
      : { sourceHandle: "left", targetHandle: "right" };
  }
  return dy >= 0
    ? { sourceHandle: "bottom", targetHandle: "top" }
    : { sourceHandle: "top", targetHandle: "bottom" };
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export interface CanvasStageProps {
  board: CanvasBoard;
  saving: boolean;
  highlightedNodeIds: string[];
  canUndo: boolean;
  canRedo: boolean;
  mcpStatus: CanvasMcpStatus | null;
  botOpen: boolean;
  leadingSlot?: ReactNode;
  selectedNodeIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onChangeElements: (
    next: { nodes?: CanvasNode[]; edges?: CanvasEdge[]; strokes?: CanvasStroke[] },
    options?: { recordHistory?: boolean; immediate?: boolean },
  ) => void;
  onChangeViewport: (viewport: CanvasViewport) => void;
  onChangeTitle: (title: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onLayout: (direction: CanvasLayoutDirection, rootNodeId?: string) => void;
  onImportJson: (payload: Partial<CanvasBoard>) => boolean;
  onOpenMcp: () => void;
  onToggleBot: () => void;
  onAskBotNodes: (nodeIds: string[]) => void;
}

function CanvasStageInner({
  board,
  saving,
  highlightedNodeIds,
  canUndo,
  canRedo,
  mcpStatus,
  botOpen,
  leadingSlot,
  selectedNodeIds,
  onSelectionChange,
  onChangeElements,
  onChangeViewport,
  onChangeTitle,
  onUndo,
  onRedo,
  onLayout,
  onImportJson,
  onOpenMcp,
  onToggleBot,
  onAskBotNodes,
}: CanvasStageProps) {
  const reactFlow = useReactFlow();
  const [tool, setTool] = useState<CanvasTool>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [penColor, setPenColor] = useState<CanvasColor>("default");
  const [penSize, setPenSize] = useState(5);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<string[]>([]);
  const [measureTick, setMeasureTick] = useState(0);
  const [edgeEditor, setEdgeEditor] = useState<{
    id: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    items: ContextMenuItem[];
  } | null>(null);

  const boardRef = useRef(board);
  boardRef.current = board;
  const selectedIdsRef = useRef(selectedNodeIds);
  selectedIdsRef.current = selectedNodeIds;
  const selectedEdgeIdsRef = useRef(selectedEdgeIds);
  selectedEdgeIdsRef.current = selectedEdgeIds;
  const measuredRef = useRef<Map<string, { width: number; height: number }>>(new Map());
  const dragRecordedRef = useRef(false);

  const highlightSet = useMemo(() => new Set(highlightedNodeIds), [highlightedNodeIds]);
  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);
  const selectedEdgeSet = useMemo(() => new Set(selectedEdgeIds), [selectedEdgeIds]);

  const updateNode = useCallback(
    (id: string, patch: Partial<CanvasNode>) => {
      const current = boardRef.current;
      const nextNodes = current.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n));
      onChangeElements({ nodes: nextNodes }, { recordHistory: true, immediate: true });
    },
    [onChangeElements],
  );

  const createNodeAt = useCallback(
    (kind: CanvasNodeKind, x: number, y: number, extra?: Partial<CanvasNode>) => {
      const current = boardRef.current;
      const def = DEFAULT_NODE_SIZES[kind];
      const node: CanvasNode = {
        id: makeElId(kind === "frame" ? "frame" : "node"),
        kind,
        x: Math.round(x),
        y: Math.round(y),
        width: extra?.width ?? def.width,
        height: extra?.height ?? def.height,
        title:
          extra?.title ??
          (kind === "mindmap" ? "New Idea" : kind === "frame" ? "Section" : undefined),
        body: extra?.body ?? (kind === "text" ? "Heading" : ""),
        color: extra?.color ?? (kind === "sticky" ? "yellow" : "default"),
        fontSize: extra?.fontSize ?? (kind === "text" ? "md" : undefined),
        parentId: extra?.parentId,
      };
      onChangeElements({ nodes: [...current.nodes, node] }, { recordHistory: true, immediate: true });
      onSelectionChange([node.id]);
      setEditingNodeId(node.id);
      return node;
    },
    [onChangeElements, onSelectionChange],
  );

  const addChildNode = useCallback(
    (parentId: string) => {
      const current = boardRef.current;
      const parent = current.nodes.find((n) => n.id === parentId);
      if (!parent) return;
      const existingChildren = current.edges
        .filter((e) => e.source === parentId)
        .map((e) => current.nodes.find((n) => n.id === e.target))
        .filter((n): n is CanvasNode => Boolean(n));
      const parentW = parent.width ?? DEFAULT_NODE_SIZES[parent.kind].width;
      const nextX = Math.round(parent.x + parentW + 96);
      const nextY =
        existingChildren.length > 0
          ? Math.round(Math.max(...existingChildren.map((c) => c.y + (c.height ?? 96))) + 28)
          : Math.round(parent.y);
      const child: CanvasNode = {
        id: makeElId("node"),
        kind: "mindmap",
        x: nextX,
        y: nextY,
        width: DEFAULT_NODE_SIZES.mindmap.width,
        height: DEFAULT_NODE_SIZES.mindmap.height,
        title: "Branch Idea",
        body: "",
        color: parent.color && parent.color !== "default" ? parent.color : "default",
      };
      const edge: CanvasEdge = {
        id: makeElId("edge"),
        source: parent.id,
        target: child.id,
        style: "solid",
      };
      onChangeElements(
        {
          nodes: [...current.nodes, child],
          edges: [...current.edges, edge],
        },
        { recordHistory: true, immediate: true },
      );
      onSelectionChange([child.id]);
      setEditingNodeId(child.id);
    },
    [onChangeElements, onSelectionChange],
  );

  const addSiblingNode = useCallback(
    (nodeId: string) => {
      const current = boardRef.current;
      const target = current.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const parentEdge = current.edges.find((e) => e.target === nodeId);
      if (parentEdge) {
        addChildNode(parentEdge.source);
        return;
      }
      const nextY = Math.round(target.y + (target.height ?? 96) + 36);
      createNodeAt(target.kind, target.x, nextY, { color: target.color });
    },
    [addChildNode, createNodeAt],
  );

  const deleteNodeIds = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const current = boardRef.current;
      const nextNodes = current.nodes
        .filter((n) => !idSet.has(n.id))
        .map((n) => (n.parentId && idSet.has(n.parentId) ? { ...n, parentId: undefined } : n));
      const nextEdges = current.edges.filter(
        (e) => !idSet.has(e.source) && !idSet.has(e.target),
      );
      onChangeElements({ nodes: nextNodes, edges: nextEdges }, { recordHistory: true, immediate: true });
      onSelectionChange(selectedIdsRef.current.filter((id) => !idSet.has(id)));
    },
    [onChangeElements, onSelectionChange],
  );

  const duplicateNode = useCallback(
    (id: string) => {
      const current = boardRef.current;
      const orig = current.nodes.find((n) => n.id === id);
      if (!orig) return;
      const copy: CanvasNode = {
        ...orig,
        id: makeElId(orig.kind === "frame" ? "frame" : "node"),
        x: orig.x + 36,
        y: orig.y + 36,
      };
      onChangeElements({ nodes: [...current.nodes, copy] }, { recordHistory: true, immediate: true });
      onSelectionChange([copy.id]);
    },
    [onChangeElements, onSelectionChange],
  );

  const openNodeMenu = useCallback(
    (nodeId: string, x: number, y: number) => {
      const node = boardRef.current.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const targets = selectedIdsRef.current.includes(nodeId) ? selectedIdsRef.current : [nodeId];
      if (!selectedIdsRef.current.includes(nodeId)) {
        onSelectionChange([nodeId]);
      }
      const items: ContextMenuItem[] = [
        {
          id: "edit",
          label: "Edit",
          icon: <PencilSimpleIcon size={15} />,
          onSelect: () => setEditingNodeId(nodeId),
        },
        ...(node.kind === "mindmap"
          ? [
              {
                id: "child",
                label: "Add child branch",
                hint: "Tab",
                icon: <GitBranchIcon size={15} />,
                onSelect: () => addChildNode(nodeId),
              },
              {
                id: "layout",
                label: "Layout subtree",
                icon: <TreeStructureIcon size={15} />,
                onSelect: () => onLayout("LR", nodeId),
              },
            ]
          : []),
        {
          id: "ask-bot",
          label: targets.length > 1 ? `Ask Bot (${targets.length} nodes)` : "Ask Bot about node",
          icon: <SparkleIcon size={15} />,
          onSelect: () => onAskBotNodes(targets),
        },
        {
          id: "duplicate",
          label: "Duplicate",
          icon: <CopyIcon size={15} />,
          onSelect: () => duplicateNode(nodeId),
        },
        {
          id: "delete",
          label: targets.length > 1 ? `Delete ${targets.length} nodes` : "Delete",
          hint: "Del",
          icon: <TrashIcon size={15} />,
          onSelect: () => deleteNodeIds(targets),
        },
      ];
      setMenu({ x, y, items });
    },
    [addChildNode, deleteNodeIds, duplicateNode, onAskBotNodes, onLayout, onSelectionChange],
  );

  const callbacks = useMemo<CanvasNodeCallbacks>(
    () => ({
      onUpdateNode: updateNode,
      onAddChildNode: addChildNode,
      onDeleteNode: (id) => deleteNodeIds([id]),
      onOpenNodeMenu: openNodeMenu,
    }),
    [addChildNode, deleteNodeIds, openNodeMenu, updateNode],
  );

  const flowNodes = useMemo<HermaxxFlowNode[]>(() => {
    const sorted = [...board.nodes].sort((a, b) => {
      if (a.kind === "frame" && b.kind !== "frame") return -1;
      if (a.kind !== "frame" && b.kind === "frame") return 1;
      return 0;
    });
    return sorted.map((node) => {
      const def = DEFAULT_NODE_SIZES[node.kind];
      const w = node.width ?? def.width;
      const h = node.height ?? def.height;
      const measured = measuredRef.current.get(node.id) ?? { width: w, height: h };
      return {
        id: node.id,
        type: node.kind,
        position: { x: node.x, y: node.y },
        width: w,
        height: h,
        measured,
        style: { width: w, height: h },
        selected: selectedSet.has(node.id),
        zIndex: node.kind === "frame" ? -10 : 1,
        data: {
          kind: node.kind,
          title: node.title,
          body: node.body,
          color: node.color ?? "default",
          fontSize: node.fontSize,
          author: node.author,
          highlighted: highlightSet.has(node.id),
          editing: editingNodeId === node.id,
          onStartEdit: setEditingNodeId,
          onStopEdit: () => setEditingNodeId(null),
          callbacks,
        },
      };
    });
  }, [board.nodes, callbacks, editingNodeId, highlightSet, measureTick, selectedSet]);

  const flowEdges = useMemo<Edge[]>(() => {
    const nodeMap = new Map(board.nodes.map((n) => [n.id, n]));
    return board.edges.map((edge) => {
      const smart = pickSmartHandles(nodeMap.get(edge.source), nodeMap.get(edge.target));
      const isSelected = selectedEdgeSet.has(edge.id);
      const strokeColor = isSelected ? "var(--color-imsg-blue)" : "var(--color-ink-muted)";
      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: normalizeHandleId(edge.sourceHandle) ?? smart.sourceHandle,
        targetHandle: normalizeHandleId(edge.targetHandle) ?? smart.targetHandle,
        label: edge.label,
        animated: edge.animated,
        selected: isSelected,
        type: "smoothstep",
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 18,
          height: 18,
          color: strokeColor,
        },
        style: edge.style === "dashed" ? { strokeDasharray: "6 4" } : undefined,
        labelStyle: { fontSize: 11, fontWeight: 500, fill: "var(--color-ink-soft)" },
        labelBgStyle: { fill: "var(--color-white)", fillOpacity: 0.92 },
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 8,
      };
    });
  }, [board.edges, board.nodes, selectedEdgeSet]);

  const handleNodesChange = useCallback(
    (changeset: NodeChangeset<HermaxxFlowNode>) => {
      const changes = changeset.toArray();
      const applied = changeset.applyTo(flowNodes);

      const nextSelected = applied.filter((n) => n.selected).map((n) => n.id);
      if (
        nextSelected.length !== selectedIdsRef.current.length ||
        nextSelected.some((id, idx) => id !== selectedIdsRef.current[idx])
      ) {
        onSelectionChange(nextSelected);
      }

      const resizeChanges = new Map<string, { width?: number; height?: number }>();
      let isResizing = false;
      let hasExplicitResize = false;
      let measuredChanged = false;
      for (const c of changes) {
        if (c.type === "dimensions" && c.dimensions) {
          const prevM = measuredRef.current.get(c.id);
          if (
            !prevM ||
            Math.abs(prevM.width - c.dimensions.width) > 0.5 ||
            Math.abs(prevM.height - c.dimensions.height) > 0.5
          ) {
            measuredRef.current.set(c.id, {
              width: c.dimensions.width,
              height: c.dimensions.height,
            });
            measuredChanged = true;
          }
        }
        if (c.type === "dimensions" && (c.resizing !== undefined || c.setAttributes !== undefined)) {
          hasExplicitResize = true;
          if (c.resizing) isResizing = true;
          if (c.dimensions) {
            resizeChanges.set(c.id, {
              width: Math.round(c.dimensions.width),
              height: Math.round(c.dimensions.height),
            });
          }
        }
      }

      const hasStructural =
        hasExplicitResize || changes.some((c) => c.type === "position" || c.type === "remove");
      if (!hasStructural) {
        if (measuredChanged) setMeasureTick((v) => v + 1);
        return;
      }

      const isDragging = changes.some((c) => c.type === "position" && c.dragging);
      const currentMap = new Map(boardRef.current.nodes.map((n) => [n.id, n]));
      const nextNodes: CanvasNode[] = [];
      for (const fn of applied) {
        const prev = currentMap.get(fn.id);
        if (!prev) continue;
        const resized = resizeChanges.get(fn.id);
        nextNodes.push({
          ...prev,
          x: Math.round(fn.position.x),
          y: Math.round(fn.position.y),
          width: resized?.width ?? prev.width,
          height: resized?.height ?? prev.height,
        });
      }

      const shouldRecord = isDragging || isResizing ? !dragRecordedRef.current : true;
      if (isDragging || isResizing) {
        dragRecordedRef.current = true;
      } else {
        dragRecordedRef.current = false;
      }

      const nextIds = new Set(nextNodes.map((n) => n.id));
      const nextEdges = boardRef.current.edges.filter(
        (e) => nextIds.has(e.source) && nextIds.has(e.target),
      );
      onChangeElements(
        { nodes: nextNodes, edges: nextEdges },
        { recordHistory: shouldRecord, immediate: !isDragging && !isResizing },
      );
    },
    [flowNodes, onChangeElements, onSelectionChange],
  );

  const handleEdgesChange = useCallback(
    (changeset: EdgeChangeset) => {
      const changes = changeset.toArray();
      const applied = changeset.applyTo(flowEdges);
      const nextSelectedEdges = applied.filter((e) => e.selected).map((e) => e.id);
      if (
        nextSelectedEdges.length !== selectedEdgeIdsRef.current.length ||
        nextSelectedEdges.some((id, idx) => id !== selectedEdgeIdsRef.current[idx])
      ) {
        setSelectedEdgeIds(nextSelectedEdges);
      }
      const hasRemove = changes.some((c) => c.type === "remove");
      if (!hasRemove) return;
      const keptIds = new Set(applied.map((e) => e.id));
      const nextEdges = boardRef.current.edges.filter((e) => keptIds.has(e.id));
      onChangeElements({ edges: nextEdges }, { recordHistory: true, immediate: true });
    },
    [flowEdges, onChangeElements],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const edge: CanvasEdge = {
        id: makeElId("edge"),
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle ?? undefined,
        targetHandle: connection.targetHandle ?? undefined,
        style: "solid",
      };
      onChangeElements(
        { edges: [...boardRef.current.edges, edge] },
        { recordHistory: true, immediate: true },
      );
    },
    [onChangeElements],
  );

  const handlePaneClick = useCallback(
    (e: React.MouseEvent) => {
      setMenu(null);
      setEdgeEditor(null);
      setEditingNodeId(null);
      if (tool === "mindmap" || tool === "sticky" || tool === "text" || tool === "frame") {
        const pos = reactFlow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
        const def = DEFAULT_NODE_SIZES[tool];
        createNodeAt(tool, pos.x - def.width / 2, pos.y - def.height / 2);
        setTool("select");
      }
    },
    [createNodeAt, reactFlow, tool],
  );

  const openPaneMenu = useCallback(
    (x: number, y: number) => {
      const flowPos = reactFlow.screenToFlowPosition({ x, y });
      setMenu({
        x,
        y,
        items: [
          {
            id: "add-mindmap",
            label: "Add Mindmap Node",
            hint: "M",
            icon: <GitBranchIcon size={15} />,
            onSelect: () => createNodeAt("mindmap", flowPos.x, flowPos.y),
          },
          {
            id: "add-sticky",
            label: "Add Sticky Note",
            hint: "S",
            icon: <NoteIcon size={15} />,
            onSelect: () => createNodeAt("sticky", flowPos.x, flowPos.y),
          },
          {
            id: "add-text",
            label: "Add Text",
            hint: "T",
            icon: <TextTIcon size={15} />,
            onSelect: () => createNodeAt("text", flowPos.x, flowPos.y),
          },
          {
            id: "add-frame",
            label: "Add Frame",
            hint: "F",
            icon: <FrameCornersIcon size={15} />,
            onSelect: () => createNodeAt("frame", flowPos.x, flowPos.y),
          },
          {
            id: "layout-lr",
            label: "Auto-Layout (Horizontal)",
            icon: <TreeStructureIcon size={15} />,
            onSelect: () => onLayout("LR"),
          },
          {
            id: "fit-view",
            label: "Fit View",
            onSelect: () => void reactFlow.fitView({ padding: 0.2, duration: 240 }),
          },
        ],
      });
    },
    [createNodeAt, onLayout, reactFlow],
  );

  const paneLongPress = useLongPress(
    (p) => openPaneMenu(p.x, p.y),
    (e) => openPaneMenu(e.clientX, e.clientY),
  );

  const handleRecolorSelection = useCallback(
    (color: CanvasColor) => {
      if (selectedIdsRef.current.length === 0) return;
      const targets = new Set(selectedIdsRef.current);
      const nextNodes = boardRef.current.nodes.map((n) =>
        targets.has(n.id) ? { ...n, color } : n,
      );
      onChangeElements({ nodes: nextNodes }, { recordHistory: true, immediate: true });
    },
    [onChangeElements],
  );

  const handleAddStroke = useCallback(
    (stroke: CanvasStroke) => {
      onChangeElements(
        { strokes: [...boardRef.current.strokes, stroke] },
        { recordHistory: true, immediate: true },
      );
    },
    [onChangeElements],
  );

  const handleRemoveStrokes = useCallback(
    (ids: string[]) => {
      const removeSet = new Set(ids);
      onChangeElements(
        { strokes: boardRef.current.strokes.filter((s) => !removeSet.has(s.id)) },
        { recordHistory: true, immediate: true },
      );
    },
    [onChangeElements],
  );

  const handleExportJson = useCallback(() => {
    const data = JSON.stringify(boardRef.current, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = boardRef.current.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${slug || "canvas"}.hermaxx-canvas.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportFile = useCallback(
    (file: File) => {
      file.text().then((raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<CanvasBoard>;
          onImportJson(parsed);
        } catch {
        }
      });
    },
    [onImportJson],
  );

  const commitEdgeLabel = useCallback(() => {
    if (!edgeEditor) return;
    const trimmed = edgeEditor.label.trim();
    const nextEdges = boardRef.current.edges.map((e) =>
      e.id === edgeEditor.id ? { ...e, label: trimmed || undefined } : e,
    );
    onChangeElements({ edges: nextEdges }, { recordHistory: true, immediate: true });
    setEdgeEditor(null);
  }, [edgeEditor, onChangeElements]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const meta = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (meta && key === "z") {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }
      if (meta && key === "y") {
        e.preventDefault();
        onRedo();
        return;
      }
      if (meta) return;

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setSpacePanning(true);
        return;
      }

      if (key === "v") setTool("select");
      else if (key === "h") setTool("pan");
      else if (key === "m") setTool("mindmap");
      else if (key === "s") setTool("sticky");
      else if (key === "t") setTool("text");
      else if (key === "f") setTool("frame");
      else if (key === "p") setTool("pen");
      else if (key === "e") setTool("eraser");
      else if (key === "escape") {
        setTool("select");
        setEditingNodeId(null);
        setEdgeEditor(null);
        setMenu(null);
      } else if (e.key === "Tab" && selectedIdsRef.current.length === 1) {
        e.preventDefault();
        addChildNode(selectedIdsRef.current[0]);
      } else if (e.key === "Enter" && selectedIdsRef.current.length === 1 && !editingNodeId) {
        e.preventDefault();
        addSiblingNode(selectedIdsRef.current[0]);
      } else if (e.key === "Backspace" || e.key === "Delete") {
        if (selectedIdsRef.current.length > 0) {
          e.preventDefault();
          deleteNodeIds(selectedIdsRef.current);
        } else if (selectedEdgeIdsRef.current.length > 0) {
          e.preventDefault();
          const dropSet = new Set(selectedEdgeIdsRef.current);
          const nextEdges = boardRef.current.edges.filter((edge) => !dropSet.has(edge.id));
          setSelectedEdgeIds([]);
          onChangeElements({ edges: nextEdges }, { recordHistory: true, immediate: true });
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePanning(false);
    };
    const onBlur = () => setSpacePanning(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [addChildNode, addSiblingNode, deleteNodeIds, editingNodeId, onChangeElements, onRedo, onUndo]);

  const selectedColor = useMemo<CanvasColor | null>(() => {
    if (selectedNodeIds.length === 0) return null;
    const first = board.nodes.find((n) => n.id === selectedNodeIds[0]);
    return first?.color ?? "default";
  }, [board.nodes, selectedNodeIds]);

  const drawingMode = tool === "pen" ? "pen" : tool === "eraser" ? "eraser" : "idle";
  const isPanning = tool === "pan" || spacePanning;

  return (
    <div
      data-tool={isPanning ? "pan" : tool}
      className="hermaxx-flow relative h-full min-h-0 flex-1 overflow-hidden bg-canvas-bg select-none"
      {...(drawingMode === "idle" ? paneLongPress : {})}
    >
      <CanvasToolbar
        title={board.title}
        saving={saving}
        tool={tool}
        penColor={penColor}
        penSize={penSize}
        selectedCount={selectedNodeIds.length}
        selectedColor={selectedColor}
        canUndo={canUndo}
        canRedo={canRedo}
        mcpStatus={mcpStatus}
        botOpen={botOpen}
        leadingSlot={leadingSlot}
        onChangeTitle={onChangeTitle}
        onChangeTool={setTool}
        onChangePenColor={setPenColor}
        onChangePenSize={setPenSize}
        onRecolorSelection={handleRecolorSelection}
        onUndo={onUndo}
        onRedo={onRedo}
        onLayout={(dir) => onLayout(dir)}
        onExportJson={handleExportJson}
        onImportJson={handleImportFile}
        onOpenMcp={onOpenMcp}
        onToggleBot={onToggleBot}
      />

      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={handleConnect}
        onPaneClick={handlePaneClick}
        onEdgeDoubleClick={(e, edge) => {
          e.stopPropagation();
          setEdgeEditor({
            id: edge.id,
            label: typeof edge.label === "string" ? edge.label : "",
            x: e.clientX,
            y: e.clientY,
          });
        }}
        onMoveEnd={(_e, viewport) => onChangeViewport(viewport)}
        defaultViewport={board.viewport}
        fitView={!board.viewport && board.nodes.length > 0}
        fitViewOptions={{ padding: 0.24 }}
        connectionMode={ConnectionMode.Loose}
        panOnDrag={isPanning ? true : [1, 2]}
        selectionOnDrag={tool === "select" && !spacePanning}
        selectionMode={SelectionMode.Partial}
        panOnScroll
        zoomOnDoubleClick={false}
        minZoom={0.2}
        maxZoom={2.5}
        deleteKeyCode={null}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.25}
          color="var(--color-canvas-dot)"
        />
        <MiniMap
          pannable
          zoomable
          className="hidden sm:block"
          nodeColor={(n) =>
            n.type === "frame"
              ? "var(--color-line-soft)"
              : n.type === "sticky"
                ? "var(--color-sticky-yellow-line)"
                : "var(--color-imsg-blue)"
          }
          maskColor="rgba(249, 249, 251, 0.72)"
        />
        <FreehandLayer
          strokes={board.strokes}
          mode={drawingMode}
          penColor={penColor}
          penSize={penSize}
          onAddStroke={handleAddStroke}
          onRemoveStrokes={handleRemoveStrokes}
        />
      </ReactFlow>

      {board.nodes.length === 0 && board.strokes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-sm rounded-2xl border border-line-mid bg-white/92 p-5 text-center shadow-sm backdrop-blur-sm">
            <div className="text-sm font-semibold text-ink">Empty Canvas</div>
            <p className="mt-1 text-xs text-ink-muted">
              Drop a mindmap node or sticky note from the dock below, sketch with the pen, or ask a Hermes bot to map out ideas live.
            </p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => createNodeAt("mindmap", 180, 180, { title: board.title, color: "blue" })}
                className="tactile inline-flex items-center gap-1.5 rounded-xl bg-imsg-blue px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                <GitBranchIcon size={14} />
                Start Mindmap
              </button>
              <button
                type="button"
                onClick={() => createNodeAt("sticky", 200, 180, { body: "First idea..." })}
                className="tactile inline-flex items-center gap-1.5 rounded-xl border border-line-mid bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-soft cursor-pointer"
              >
                <NoteIcon size={14} />
                Add Sticky
              </button>
            </div>
          </div>
        </div>
      )}

      {edgeEditor && (
        <div
          className="fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line-mid bg-white p-1.5 shadow-lg"
          style={{ left: edgeEditor.x, top: edgeEditor.y }}
        >
          <input
            autoFocus
            value={edgeEditor.label}
            onChange={(e) => setEdgeEditor((prev) => (prev ? { ...prev, label: e.target.value } : prev))}
            onBlur={commitEdgeLabel}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdgeLabel();
              if (e.key === "Escape") setEdgeEditor(null);
            }}
            placeholder="Edge label..."
            className="w-40 rounded-lg bg-surface-soft px-2 py-1 text-xs text-ink outline-none"
          />
        </div>
      )}

      {menu && (
        <ContextMenu x={menu.x} y={menu.y} items={menu.items} onClose={() => setMenu(null)} />
      )}
    </div>
  );
}

export function CanvasStage(props: CanvasStageProps) {
  return (
    <ReactFlowProvider>
      <CanvasStageInner {...props} />
    </ReactFlowProvider>
  );
}

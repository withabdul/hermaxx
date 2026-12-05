import type { Node } from "@xyflow/react";
import type { CanvasColor, CanvasFontSize, CanvasNode, CanvasNodeKind } from "@/hermes/canvasTypes";

export interface CanvasNodeCallbacks {
  onUpdateNode: (id: string, patch: Partial<CanvasNode>) => void;
  onAddChildNode: (parentId: string) => void;
  onDeleteNode: (id: string) => void;
  onOpenNodeMenu: (id: string, x: number, y: number) => void;
}

export interface FlowNodeData extends Record<string, unknown> {
  kind: CanvasNodeKind;
  title?: string;
  body?: string;
  color: CanvasColor;
  fontSize?: CanvasFontSize;
  author?: string;
  highlighted?: boolean;
  editing?: boolean;
  onStartEdit: (id: string) => void;
  onStopEdit: () => void;
  callbacks: CanvasNodeCallbacks;
}

export type HermaxxFlowNode = Node<FlowNodeData, CanvasNodeKind>;

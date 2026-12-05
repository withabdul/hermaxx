import dagre from "@dagrejs/dagre";
import {
  DEFAULT_NODE_SIZES,
  type CanvasBoard,
  type CanvasLayoutDirection,
  type CanvasNode,
} from "./canvasTypes.ts";

function collectSubtreeIds(board: CanvasBoard, rootNodeId: string): Set<string> {
  const visited = new Set<string>([rootNodeId]);
  const queue = [rootNodeId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of board.edges) {
      if (edge.source === current && !visited.has(edge.target)) {
        visited.add(edge.target);
        queue.push(edge.target);
      }
    }
  }
  return visited;
}

function measureNode(node: CanvasNode): { width: number; height: number } {
  const fallback = DEFAULT_NODE_SIZES[node.kind];
  return {
    width: Math.max(120, node.width ?? fallback.width),
    height: Math.max(48, node.height ?? fallback.height),
  };
}

export function layoutCanvasBoard(
  board: CanvasBoard,
  direction: CanvasLayoutDirection = "LR",
  rootNodeId?: string,
): CanvasBoard {
  const subset = rootNodeId ? collectSubtreeIds(board, rootNodeId) : null;
  const targetNodes = board.nodes.filter(
    (node) => node.kind !== "frame" && (!subset || subset.has(node.id)),
  );
  if (targetNodes.length === 0) return board;

  const targetIds = new Set(targetNodes.map((n) => n.id));
  const targetEdges = board.edges.filter(
    (e) => targetIds.has(e.source) && targetIds.has(e.target),
  );

  const rootBefore = rootNodeId ? targetNodes.find((n) => n.id === rootNodeId) : undefined;
  const anchorX = rootBefore ? rootBefore.x : Math.min(...targetNodes.map((n) => n.x));
  const anchorY = rootBefore ? rootBefore.y : Math.min(...targetNodes.map((n) => n.y));

  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: direction === "LR" ? 36 : 48,
    ranksep: direction === "LR" ? 88 : 72,
    marginx: 40,
    marginy: 40,
  });

  for (const node of targetNodes) {
    const { width, height } = measureNode(node);
    graph.setNode(node.id, { width, height });
  }

  for (const edge of targetEdges) {
    graph.setEdge(edge.source, edge.target);
  }

  dagre.layout(graph);

  const positioned = new Map<string, { x: number; y: number }>();
  let minX = Infinity;
  let minY = Infinity;
  for (const node of targetNodes) {
    const pos = graph.node(node.id);
    if (!pos) continue;
    const { width, height } = measureNode(node);
    const x = Math.round(pos.x - width / 2);
    const y = Math.round(pos.y - height / 2);
    positioned.set(node.id, { x, y });
    if (x < minX) minX = x;
    if (y < minY) minY = y;
  }

  const rootAfter = rootNodeId ? positioned.get(rootNodeId) : undefined;
  const offsetX = rootAfter ? anchorX - rootAfter.x : anchorX - (Number.isFinite(minX) ? minX : 0);
  const offsetY = rootAfter ? anchorY - rootAfter.y : anchorY - (Number.isFinite(minY) ? minY : 0);

  const nextNodes = board.nodes.map((node) => {
    const nextPos = positioned.get(node.id);
    if (!nextPos) return node;
    return {
      ...node,
      x: Math.round(nextPos.x + offsetX),
      y: Math.round(nextPos.y + offsetY),
    };
  });

  return {
    ...board,
    nodes: nextNodes,
  };
}

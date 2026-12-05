import type { CanvasBoard } from "@/hermes/canvasTypes";

export function buildCanvasPrompt(
  board: CanvasBoard,
  selectedNodeIds: string[],
  userInstruction: string,
): string {
  const selectedSet = new Set(selectedNodeIds);
  const focusNodes =
    selectedSet.size > 0
      ? board.nodes.filter((n) => selectedSet.has(n.id))
      : board.nodes.slice(0, 12);

  const nodeLines = focusNodes.map((n) => {
    const label = n.title || n.body?.slice(0, 60) || "(empty)";
    const bodySnippet = n.title && n.body ? ` — ${n.body.slice(0, 90).replace(/\n/g, " ")}` : "";
    return `- [${n.id}] (${n.kind}) ${label}${bodySnippet}`;
  });

  const scopeHeader =
    selectedSet.size > 0
      ? `Selected nodes (${focusNodes.length}):`
      : `Board snapshot (${board.nodes.length} nodes, ${board.edges.length} edges):`;

  return [
    `[Hermaxx Canvas Context]`,
    `Board: "${board.title}" (boardId: "${board.id}")`,
    scopeHeader,
    ...(nodeLines.length > 0 ? nodeLines : ["- (empty board)"]),
    ``,
    `If you have the \`hermaxx_canvas\` MCP tools (\`canvas_read_board\`, \`canvas_upsert_nodes\`, \`canvas_connect_nodes\`, \`canvas_layout_mindmap\`), apply your edits directly to boardId "${board.id}" so they appear live on my canvas.`,
    ``,
    `Request: ${userInstruction.trim()}`,
  ].join("\n");
}

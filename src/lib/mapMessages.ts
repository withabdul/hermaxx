import type { ChatMessage, ChatToolCall } from "@/hermes/rpcTypes";
import type { SessionMessage } from "@/hermes/types";
import { extractMessageText } from "./format";

function parseTimestamp(raw: number | string | null | undefined): number {
  if (typeof raw === "number") return raw < 1e12 ? raw * 1000 : raw;
  if (raw) {
    const parsed = Date.parse(String(raw));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function readRowText(row: SessionMessage): string {
  if (row.display_kind && row.display_metadata?.display_text) {
    return row.display_metadata.display_text.trim();
  }
  if (typeof row.text === "string" && row.text.length > 0) {
    return row.text.trim();
  }
  return extractMessageText(row.content ?? null).trim();
}

function readReasoning(row: SessionMessage): string {
  const raw = (row.reasoning || row.reasoning_content || "").trim();
  // Filter single-character placeholder artifacts (e.g. "\n" or ".")
  return raw.length > 2 ? raw : "";
}

function stringifyValue(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  if (typeof val === "string") return val.trim() || null;
  try {
    const s = JSON.stringify(val, null, 2);
    return s === "{}" ? null : s;
  } catch {
    return String(val);
  }
}

/**
 * Normalizes both WS `session.resume` rows (`text`, tool `{name, context, args}`)
 * and REST `/api/sessions/:id/messages` rows (`content`, `tool_calls`, `tool_name`).
 * Folds consecutive intermediate reasoning + tool rows into the final assistant reply.
 */
export function mapSessionMessages(rows: SessionMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  let pendingThoughts: string[] = [];
  let pendingTools: ChatToolCall[] = [];
  let pendingTs = 0;

  const flushOrphanWork = (fallbackId: string) => {
    if (pendingThoughts.length === 0 && pendingTools.length === 0) return;
    out.push({
      id: fallbackId,
      role: "assistant",
      text: "",
      reasoning: pendingThoughts.length ? pendingThoughts.join("\n\n---\n\n") : undefined,
      tools: pendingTools.length ? pendingTools : undefined,
      timestamp: pendingTs || Date.now(),
    });
    pendingThoughts = [];
    pendingTools = [];
    pendingTs = 0;
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.display_kind === "hidden") continue;
    const ts = parseTimestamp(row.timestamp ?? row.created_at);

    if (row.role === "user") {
      flushOrphanWork(`work_${i}`);
      const text = readRowText(row);
      if (!text) continue;
      out.push({
        id: String(row.id ?? row.row_id ?? `u_${i}`),
        role: "user",
        text,
        timestamp: ts,
      });
      continue;
    }

    if (row.role === "tool") {
      if (!pendingTs) pendingTs = ts;
      const callId = row.tool_call_id || `tool_${i}`;
      const existing = pendingTools.find((t) => t.id === callId);
      const output = readRowText(row);
      if (existing) {
        if (output) existing.resultText = output;
      } else {
        pendingTools.push({
          id: callId,
          name: row.name || row.tool_name || "tool",
          status: "done",
          context: row.context || null,
          argsText: stringifyValue(row.args),
          resultText: output || null,
        });
      }
      continue;
    }

    if (row.role === "system") continue;

    // Assistant row (intermediate step OR visible reply)
    const thought = readReasoning(row);
    if (thought) {
      if (!pendingTs) pendingTs = ts;
      pendingThoughts.push(thought);
    }

    if (Array.isArray(row.tool_calls)) {
      if (!pendingTs) pendingTs = ts;
      for (let j = 0; j < row.tool_calls.length; j++) {
        const tc = row.tool_calls[j];
        const id = tc.id || `tc_${i}_${j}`;
        if (!pendingTools.some((t) => t.id === id)) {
          pendingTools.push({
            id,
            name: tc.name || tc.function?.name || "tool",
            status: "done",
            argsText: tc.function?.arguments || stringifyValue(tc.arguments),
          });
        }
      }
    }

    const text = readRowText(row);
    if (!text) continue;

    out.push({
      id: String(row.id ?? row.row_id ?? `a_${i}`),
      role: "assistant",
      text,
      reasoning: pendingThoughts.length ? pendingThoughts.join("\n\n---\n\n") : undefined,
      tools: pendingTools.length ? pendingTools : undefined,
      timestamp: ts,
    });
    pendingThoughts = [];
    pendingTools = [];
    pendingTs = 0;
  }

  flushOrphanWork("work_tail");
  return out;
}

import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type {
  BotLiveState,
  ChatMessage,
  ChatToolCall,
  GatewayClientInterface,
  MessageCompletePayload,
  MessageDeltaPayload,
  ToolCompletePayload,
  ToolStartPayload,
} from "@/hermes/rpcTypes";
import {
  readContextUsage,
  readSessionModel,
  type ContextUsage,
  type SessionInfoPayload,
  type SessionModel,
  type UsagePayload,
} from "@/lib/chatPayloads";

interface ChatStreamArgs {
  gateway: GatewayClientInterface;
  rpcSessionRef: MutableRefObject<string | null>;
  storedSessionRef: MutableRefObject<string | null>;
  offsetsRef: MutableRefObject<Map<string, number>>;
  onTurnCompleteRef: MutableRefObject<(() => void) | undefined>;
  patchStreaming: (fn: (m: ChatMessage) => ChatMessage) => void;
  settleLater: (temp: BotLiveState, ms?: number) => void;
  refreshRoster: () => Promise<void> | void;
  setStreaming: Dispatch<SetStateAction<boolean>>;
  setTurnState: Dispatch<SetStateAction<BotLiveState>>;
  setSessionModel: Dispatch<SetStateAction<SessionModel | null>>;
  setContextUsage: Dispatch<SetStateAction<ContextUsage | null>>;
}

export function useChatStream({
  gateway,
  rpcSessionRef,
  storedSessionRef,
  offsetsRef,
  onTurnCompleteRef,
  patchStreaming,
  settleLater,
  refreshRoster,
  setStreaming,
  setTurnState,
  setSessionModel,
  setContextUsage,
}: ChatStreamArgs) {
  // Subscribe to WS JSON-RPC stream events
  useEffect(() => {
    const mine = (sid?: string) =>
      !sid || sid === rpcSessionRef.current || sid === storedSessionRef.current;

    const uStart = gateway.on("message.start", (ev) => {
      if (!mine(ev.session_id)) return;
      offsetsRef.current.clear();
      setStreaming(true);
      setTurnState("thinking");
    });

    const uDelta = gateway.on("message.delta", (ev) => {
      if (!mine(ev.session_id)) return;
      const p = (ev.payload ?? {}) as unknown as MessageDeltaPayload;
      if (!p.text) return;
      if (p.turn_id && p.offset !== undefined && p.offset !== null) {
        const key = `${p.turn_id}:${p.segment ?? 0}`;
        if (p.offset < (offsetsRef.current.get(key) ?? 0)) return;
        offsetsRef.current.set(key, p.offset + p.text.length);
      }
      setStreaming(true);
      setTurnState("working");
      patchStreaming((m) => ({ ...m, text: m.text + p.text }));
    });

    const onThought = (ev: { session_id?: string; payload?: Record<string, unknown> }, replace = false) => {
      if (!mine(ev.session_id)) return;
      const chunk = String(ev.payload?.text ?? "");
      if (!chunk) return;
      setTurnState("thinking");
      patchStreaming((m) => ({ ...m, reasoning: replace ? chunk : `${m.reasoning || ""}${chunk}` }));
    };
    const uR1 = gateway.on("reasoning.delta", (e) => onThought(e));
    const uR2 = gateway.on("thinking.delta", (e) => onThought(e));
    const uR3 = gateway.on("reasoning.available", (e) => onThought(e, true));

    const uToolStart = gateway.on("tool.start", (ev) => {
      if (!mine(ev.session_id)) return;
      const p = (ev.payload ?? {}) as unknown as ToolStartPayload;
      const id = p.tool_id || `tool_${Date.now()}`;
      setTurnState("working");
      patchStreaming((m) => {
        const list = [...(m.tools ?? [])];
        const next: ChatToolCall = {
          id,
          name: p.name || "tool",
          status: "running",
          context: p.context || p.preview || null,
          argsText: p.args_text || (p.args ? JSON.stringify(p.args, null, 2) : null),
        };
        const i = list.findIndex((t) => t.id === id);
        if (i >= 0) list[i] = next; else list.push(next);
        return { ...m, tools: list };
      });
    });

    const uToolDone = gateway.on("tool.complete", (ev) => {
      if (!mine(ev.session_id)) return;
      const p = (ev.payload ?? {}) as unknown as ToolCompletePayload;
      patchStreaming((m) => {
        const list = [...(m.tools ?? [])];
        const i = list.findIndex((t) => t.id === p.tool_id);
        const resultText =
          p.result_text ?? (p.result != null ? (typeof p.result === "string" ? p.result : JSON.stringify(p.result, null, 2)) : null);
        const row: ChatToolCall = {
          ...(i >= 0 ? list[i] : { id: p.tool_id || `t_${Date.now()}`, name: p.name || "tool" }),
          status: "done",
          durationS: p.duration_s ?? null,
          summary: p.summary ?? (i >= 0 ? list[i].summary : null),
          resultText,
          inlineDiff: p.inline_diff ?? null,
        };
        if (i >= 0) list[i] = row; else list.push(row);
        return { ...m, tools: list };
      });
    });

    const uDone = gateway.on("message.complete", (ev) => {
      if (!mine(ev.session_id)) return;
      const p = (ev.payload ?? {}) as unknown as MessageCompletePayload;
      const usage = readContextUsage((ev.payload as { usage?: UsagePayload } | undefined)?.usage);
      if (usage) setContextUsage(usage);
      setStreaming(false);
      settleLater(p.error ? "blocked" : "done");
      patchStreaming((m) => ({
        ...m,
        streaming: false,
        text: !p.response_reused && p.text ? (m.text && p.text.startsWith(m.text) ? p.text : m.text || p.text) : m.text || p.text || "",
        reasoning: p.reasoning || m.reasoning,
        warning: p.warning ?? null,
        error: p.error ?? null,
        tools: m.tools?.map((t) => (t.status === "running" ? { ...t, status: "done" } : t)),
      }));
      void refreshRoster();
      onTurnCompleteRef.current?.();
    });

    const uErr = gateway.on("error", (ev) => {
      if (!mine(ev.session_id)) return;
      setStreaming(false);
      settleLater("blocked", 3500);
      patchStreaming((m) => ({ ...m, streaming: false, error: String(ev.payload?.message || ev.payload?.error || "Gateway error") }));
    });

    // Hermes re-emits session.info after a model switch (ours, or one made from the TUI/Desktop).
    const uInfo = gateway.on("session.info", (ev) => {
      if (!ev.session_id || !mine(ev.session_id)) return;
      const info = ev.payload as SessionInfoPayload | undefined;
      const next = readSessionModel(info);
      if (next) setSessionModel(next);
      const usage = readContextUsage(info?.usage);
      if (usage) setContextUsage(usage);
    });

    // Hermes also pushes usage on its own (tui_gateway/server.py emits session.usage).
    const uUsage = gateway.on("session.usage", (ev) => {
      if (!ev.session_id || !mine(ev.session_id)) return;
      const usage = readContextUsage((ev.payload as { usage?: UsagePayload } | undefined)?.usage);
      if (usage) setContextUsage(usage);
    });

    return () => { uStart(); uDelta(); uR1(); uR2(); uR3(); uToolStart(); uToolDone(); uDone(); uErr(); uInfo(); uUsage(); };
  }, [gateway, patchStreaming, refreshRoster, settleLater, rpcSessionRef, storedSessionRef, offsetsRef, onTurnCompleteRef, setStreaming, setTurnState, setSessionModel, setContextUsage]);
}

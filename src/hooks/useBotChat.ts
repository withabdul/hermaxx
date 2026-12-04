import { useCallback, useEffect, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";
import type {
  BotLiveState,
  ChatMessage,
  ChatToolCall,
  MessageCompletePayload,
  MessageDeltaPayload,
  ToolCompletePayload,
  ToolStartPayload,
} from "@/hermes/rpcTypes";
import type { SessionMessage } from "@/hermes/types";
import { getLatestBotSession } from "@/lib/format";
import { mapSessionMessages } from "@/lib/mapMessages";

/** The part of Hermes' usage dict we read (tui_gateway/contracts/common.py::Usage). */
interface UsagePayload {
  context_used?: number | null;
  context_max?: number | null;
  context_percent?: number | null;
  context_estimated?: boolean | null;
}

/** How full the chat's context window is. */
export interface ContextUsage {
  used: number;
  max: number;
  /** 0–100. */
  percent: number;
  /** True when Hermes estimated the count instead of reading it from the provider. */
  estimated: boolean;
}

function readContextUsage(u?: UsagePayload | null): ContextUsage | null {
  const max = Number(u?.context_max ?? 0);
  const used = Number(u?.context_used ?? 0);
  if (!max || max <= 0 || !Number.isFinite(used)) return null;
  const percent =
    typeof u?.context_percent === "number" ? u.context_percent : Math.round((used / max) * 100);
  return { used, max, percent: Math.max(0, Math.min(100, percent)), estimated: Boolean(u?.context_estimated) };
}

/** The part of Hermes' `_session_info` we read (tui_gateway/server.py). */
interface SessionInfoPayload {
  model?: string;
  provider?: string;
  usage?: UsagePayload;
}

function readSessionModel(info?: SessionInfoPayload | null): { provider: string; model: string } | null {
  const model = typeof info?.model === "string" ? info.model.trim() : "";
  if (!model) return null;
  return { provider: typeof info?.provider === "string" ? info.provider : "", model };
}

export function useBotChat(
  onRequireAuth: () => void,
  opts?: {
    overrideSessionId?: string | null;
    draftNewSession?: boolean;
    onSessionCreated?: (id: string) => void;
    onTurnComplete?: () => void;
  },
) {
  const { rest, gateway, wsState, activeBot, config, serverRequests, refreshRoster, pushToast } =
    useHermes();
  const overrideId = opts?.overrideSessionId ?? null;
  const isDraftNew = Boolean(opts?.draftNewSession);
  const onSessionCreatedRef = useRef(opts?.onSessionCreated);
  onSessionCreatedRef.current = opts?.onSessionCreated;
  const onTurnCompleteRef = useRef(opts?.onTurnComplete);
  onTurnCompleteRef.current = opts?.onTurnComplete;

  /** Durable SQLite session ID (`stored_session_id` / `session_key`) used for REST & sidebar. */
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [turnState, setTurnState] = useState<BotLiveState>("idle");
  /** Model picked for this chat only (`/model … --session`); null = the bot's default. */
  const [sessionModel, setSessionModel] = useState<{ provider: string; model: string } | null>(null);
  /** Context window fill of the open chat; null until Hermes reports it. */
  const [contextUsage, setContextUsage] = useState<ContextUsage | null>(null);

  const storedSessionRef = useRef<string | null>(null);
  storedSessionRef.current = sessionId;
  /** Ephemeral 8-char runtime handle returned by WS `session.create` / `session.resume`. */
  const rpcSessionRef = useRef<string | null>(null);
  const justCreatedIdRef = useRef<string | null>(null);
  const offsetsRef = useRef<Map<string, number>>(new Map());
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const settleLater = useCallback((temp: BotLiveState, ms = 2600) => {
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    setTurnState(temp);
    settleTimerRef.current = setTimeout(() => setTurnState("idle"), ms);
  }, []);

  const patchStreaming = useCallback((fn: (m: ChatMessage) => ChatMessage) => {
    setMessages((prev) => {
      const next = [...prev];
      const last = next[next.length - 1];
      if (last?.role === "assistant" && last.streaming) {
        next[next.length - 1] = fn({ ...last, tools: last.tools ? [...last.tools] : undefined });
        return next;
      }
      next.push(
        fn({
          id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          role: "assistant",
          text: "",
          streaming: true,
          timestamp: Date.now(),
        }),
      );
      return next;
    });
  }, []);

  // Load chosen session, empty draft, or the bot's canonical forever chat
  useEffect(() => {
    const bot = activeBot;
    if (!bot) {
      setSessionId(null);
      setMessages([]);
      return;
    }

    const latest = getLatestBotSession(bot);
    const targetId = isDraftNew
      ? null
      : overrideId || latest?.resolved_id || latest?.id || null;

    if (targetId && targetId === justCreatedIdRef.current) {
      justCreatedIdRef.current = null;
      return;
    }

    setSessionId(targetId);
    storedSessionRef.current = targetId;
    rpcSessionRef.current = null;
    setSessionModel(null); // filled from session.resume's `info` below
    setContextUsage(null);
    offsetsRef.current.clear();
    setStreaming(false);
    setTurnState("idle");

    if (!targetId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    void (async () => {
      try {
        let rows: SessionMessage[] | null = null;
        let inflight: { user?: string; assistant?: string; streaming?: boolean } | undefined;

        if (gateway.state === "open") {
          const r = await gateway
            .request<{
              session_id?: string;
              stored_session_id?: string;
              session_key?: string;
              resumed?: string;
              messages?: SessionMessage[];
              inflight?: typeof inflight;
              info?: SessionInfoPayload;
            }>("session.resume", { session_id: targetId })
            .catch(() => null);
          if (!alive) return;
          if (r) {
            rpcSessionRef.current = r.session_id || targetId;
            setSessionModel(readSessionModel(r.info));
            setContextUsage(readContextUsage(r.info?.usage));
            const resolvedStored = r.stored_session_id || r.session_key || r.resumed;
            if (resolvedStored && resolvedStored !== targetId) {
              storedSessionRef.current = resolvedStored;
              setSessionId(resolvedStored);
            }
            rows = r.messages ?? [];
            inflight = r.inflight;
          }
        }
        if (rows === null) {
          rows = await rest.getSessionMessages(targetId, bot.name).catch(() => []);
        }
        if (!alive) return;
        const mapped = mapSessionMessages(rows);
        if (inflight?.streaming) {
          if (inflight.user) mapped.push({ id: `iu_${Date.now()}`, role: "user", text: inflight.user, timestamp: Date.now() });
          mapped.push({ id: `ia_${Date.now()}`, role: "assistant", text: inflight.assistant || "", streaming: true, timestamp: Date.now() });
          setStreaming(true);
          setTurnState("thinking");
        }
        setMessages(mapped);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [activeBot?.name, activeBot?.canonical_session?.id, activeBot?.last_session?.id, overrideId, isDraftNew, config.mode, gateway, rest, wsState === "open"]);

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
  }, [gateway, patchStreaming, refreshRoster, settleLater]);

  const sendMessage = useCallback(async (raw: string) => {
    let text = raw.trim();
    if (!text || !activeBot) return;

    const canonId =
      activeBot.canonical_session?.resolved_id || activeBot.canonical_session?.id;
    const inCanonical = !isDraftNew && (!storedSessionRef.current || storedSessionRef.current === canonId);

    // Canonical forever-chat reroutes /new & /reset to /compact; side sessions stay free
    if (inCanonical && (text === "/new" || text === "/reset")) {
      text = "/compact";
      pushToast({ tone: "info", title: "Bot Chat stays permanent — routed to /compact" });
    }

    if (gateway.state !== "open") {
      try {
        await gateway.connect(activeBot.name);
        rpcSessionRef.current = null;
      } catch {
        onRequireAuth();
        return;
      }
    }

    const activeRpcId = rpcSessionRef.current;
    if (streaming && activeRpcId) {
      await gateway.request("session.steer", { session_id: activeRpcId, text }).catch((e) =>
        pushToast({ tone: "err", title: "Steer failed", detail: String(e) }),
      );
      setMessages((p) => [...p, { id: `u_${Date.now()}`, role: "user", text, timestamp: Date.now() }]);
      return;
    }

    let rpcId = rpcSessionRef.current;
    if (!rpcId && storedSessionRef.current && !isDraftNew) {
      // Ensure the stored session is attached to a live WS runtime handle before submitting
      const resumed = await gateway
        .request<{ session_id?: string }>("session.resume", { session_id: storedSessionRef.current })
        .catch(() => null);
      rpcId = resumed?.session_id || storedSessionRef.current;
      rpcSessionRef.current = rpcId;
    }

    if (!rpcId) {
      const createParams = isDraftNew ? {} : { title: "Bot Chat" };
      const created = await gateway.request<{
        session_id: string;
        stored_session_id?: string;
      }>("session.create", createParams);
      rpcId = created.session_id;
      const storedId = created.stored_session_id || created.session_id;
      rpcSessionRef.current = rpcId;
      storedSessionRef.current = storedId;
      justCreatedIdRef.current = storedId;
      setSessionId(storedId);
      onSessionCreatedRef.current?.(storedId);
    }

    offsetsRef.current.clear();
    setMessages((p) => [
      ...p,
      { id: `u_${Date.now()}`, role: "user", text, timestamp: Date.now() },
      { id: `a_${Date.now() + 1}`, role: "assistant", text: "", streaming: true, timestamp: Date.now() },
    ]);
    setStreaming(true);
    setTurnState("thinking");

    try {
      await gateway.request("prompt.submit", { session_id: rpcId, text });
    } catch (e) {
      setStreaming(false);
      settleLater("blocked");
      patchStreaming((m) => ({ ...m, streaming: false, error: e instanceof Error ? e.message : String(e) }));
    }
  }, [activeBot, gateway, isDraftNew, onRequireAuth, patchStreaming, pushToast, settleLater, streaming]);

  const interrupt = useCallback(async () => {
    const rpcId = rpcSessionRef.current || storedSessionRef.current;
    if (!rpcId) return;
    await gateway.request("session.interrupt", { session_id: rpcId }).catch(() => {});
    setStreaming(false);
    setTurnState("idle");
  }, [gateway]);

  /**
   * Switch the model of the open chat only, like the TUI's `/model <model> --provider <p> --session`
   * (slash.exec; `--session` keeps config.yaml untouched). Returns false when no chat exists yet,
   * so the caller can fall back to changing the bot's default model.
   */
  const switchModel = useCallback(
    async (provider: string, model: string): Promise<{ ok: boolean; output?: string }> => {
      if (!activeBot || gateway.state !== "open") return { ok: false };
      let rpcId = rpcSessionRef.current;
      if (!rpcId && storedSessionRef.current && !isDraftNew) {
        const resumed = await gateway
          .request<{ session_id?: string }>("session.resume", { session_id: storedSessionRef.current })
          .catch(() => null);
        rpcId = resumed?.session_id || null;
        if (rpcId) rpcSessionRef.current = rpcId;
      }
      if (!rpcId) return { ok: false };
      const r = await gateway.request<{ output?: string }>("slash.exec", {
        session_id: rpcId,
        command: `/model ${model} --provider ${provider} --session`,
      });
      setSessionModel({ provider, model });
      return { ok: true, output: r?.output };
    },
    [activeBot, gateway, isDraftNew],
  );

  const activeRequests = serverRequests.filter(
    (r) =>
      !r.params.session_id ||
      (!sessionId && !rpcSessionRef.current) ||
      r.params.session_id === rpcSessionRef.current ||
      r.params.session_id === sessionId,
  );
  const avatarState: BotLiveState = activeRequests.length > 0 ? "waiting" : turnState;

  return {
    sessionId,
    messages,
    loading,
    streaming,
    avatarState,
    activeRequests,
    sessionModel,
    contextUsage,
    sendMessage,
    interrupt,
    switchModel,
  };
}

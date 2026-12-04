import type { DemoStore } from "./demoData";
import { createDemoGroups } from "./demoGroups";
import type {
  GatewayClientInterface,
  GatewayConnectionState,
  GatewayEvent,
  GatewayEventName,
  ServerRequestFrame,
} from "./rpcTypes";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createDemoGateway(store: DemoStore): GatewayClientInterface {
  let state: GatewayConnectionState = "idle";
  let activeProfile = "default";
  const listeners = new Map<string, Set<(ev: GatewayEvent) => void>>();
  const stateListeners = new Set<(s: GatewayConnectionState, e: string | null) => void>();
  const reqListeners = new Set<(req: ServerRequestFrame) => void>();
  const pendingApprovals = new Map<string, (v: unknown) => void>();
  const cancelled = new Set<string>();

  const setState = (next: GatewayConnectionState) => {
    state = next;
    stateListeners.forEach((cb) => cb(next, null));
  };

  const emit = (ev: GatewayEvent) => {
    listeners.get(ev.type)?.forEach((cb) => cb(ev));
    listeners.get("*")?.forEach((cb) => cb(ev));
  };
  const groups = createDemoGroups(store, emit);

  async function runTurn(sid: string, prompt: string) {
    const turnId = `t_${Date.now()}`;
    const list = (store.messages[sid] ??= []);
    const now = Math.floor(Date.now() / 1000);
    list.push({ id: list.length + 1, role: "user", content: prompt, timestamp: now });

    const bot = store.bots.find((b) => b.canonical_session?.id === sid || b.name === activeProfile);
    emit({ type: "message.start", session_id: sid, payload: { turn_id: turnId } });

    const thought = `Checking context for ${bot?.display_name || activeProfile}...`;
    for (const w of thought.split(" ")) {
      if (cancelled.has(sid)) return endCancelled(sid);
      emit({ type: "reasoning.delta", session_id: sid, payload: { text: `${w} ` } });
      await wait(35);
    }

    const askApproval = /\b(restart|deploy|delete|rm|approve|reload|send)\b/i.test(prompt);
    let choice = "once";
    if (askApproval && reqListeners.size > 0) {
      const id = `srq_${Date.now()}`;
      const decision = await new Promise<unknown>((resolve) => {
        pendingApprovals.set(id, resolve);
        reqListeners.forEach((cb) =>
          cb({
            id,
            method: "approval",
            params: {
              session_id: sid,
              tool_name: "terminal",
              command: "systemctl reload caddy && notify #ops-status",
              description: "Demo approval request — watch the avatar wait for your decision.",
            },
          }),
        );
      });
      choice = String((decision as { choice?: string } | null)?.choice ?? "deny");
    }

    if (choice !== "deny") {
      const toolId = `call_${Date.now()}`;
      emit({
        type: "tool.start",
        session_id: sid,
        payload: {
          tool_id: toolId,
          name: askApproval ? "terminal" : "search_notes",
          context: askApproval ? "Reloading service" : "Reading workspace memory",
        },
      });
      await wait(480);
      if (cancelled.has(sid)) return endCancelled(sid);
      emit({
        type: "tool.complete",
        session_id: sid,
        payload: {
          tool_id: toolId,
          name: askApproval ? "terminal" : "search_notes",
          duration_s: 0.46,
          summary: askApproval ? `Completed (${choice})` : "Found 2 matching notes",
          inline_diff: askApproval ? "@@ -1,2 +1,3 @@\n status: healthy\n+reloaded: true" : undefined,
        },
      });
    }

    const reply =
      choice === "deny"
        ? "Oke, aksi dibatalkan (`deny`). Belum ada perubahan yang dijalankan."
        : `Siap! Ini balasan **Demo Mode** dari **${bot?.display_name || activeProfile}**. Klik akun di kiri bawah untuk login ke ` +
          "`hermes.yourdomain.com` dan chat langsung dengan 5 bot asli lo di #brightside-shared.";

    let offset = 0;
    for (const chunk of reply.match(/.{1,6}/gs) ?? [reply]) {
      if (cancelled.has(sid)) return endCancelled(sid);
      emit({ type: "message.delta", session_id: sid, payload: { text: chunk, turn_id: turnId, segment: 0, offset } });
      offset += chunk.length;
      await wait(16);
    }

    list.push({ id: list.length + 1, role: "assistant", content: reply, reasoning: thought, timestamp: Math.floor(Date.now() / 1000) });
    if (bot?.canonical_session) {
      bot.canonical_session.preview = reply.replace(/[*`#]/g, "").slice(0, 88);
      bot.canonical_session.last_active = Math.floor(Date.now() / 1000);
      bot.canonical_session.message_count = list.length;
    }

    emit({ type: "message.complete", session_id: sid, payload: { text: reply, reasoning: thought, response_reused: true, status: "completed" } });
  }

  function endCancelled(sid: string) {
    cancelled.delete(sid);
    emit({ type: "message.complete", session_id: sid, payload: { status: "cancelled", warning: "Stopped" } });
  }

  return {
    get state() { return state; },
    get lastError() { return null; },
    async connect(profile = "default") {
      activeProfile = profile || "default";
      setState("open");
      setTimeout(() => emit({ type: "gateway.ready", payload: { demo: true } }), 20);
    },
    disconnect() { setState("closed"); },
    respondServerRequest(id, result) {
      const r = pendingApprovals.get(id);
      if (r) { pendingApprovals.delete(id); r(result); }
    },
    rejectServerRequest(id) {
      const r = pendingApprovals.get(id);
      if (r) { pendingApprovals.delete(id); r({ choice: "deny" }); }
    },
    on(type: GatewayEventName | "*", cb: (ev: GatewayEvent) => void) {
      const set = listeners.get(type) ?? new Set();
      set.add(cb);
      listeners.set(type, set);
      return () => { set.delete(cb); };
    },
    onState(cb) {
      stateListeners.add(cb);
      return () => { stateListeners.delete(cb); };
    },
    onServerRequest(cb) {
      reqListeners.add(cb);
      return () => { reqListeners.delete(cb); };
    },
    async request<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}) {
      if (method.startsWith("groups.")) {
        await wait(60);
        return (groups.handle(method, params) ?? { ok: true }) as T;
      }
      if (method === "profiles.list") {
        return { profiles: structuredClone(store.bots) } as T;
      }
      if (method === "session.create") {
        const id = `bot_${activeProfile}_${Date.now()}`;
        store.messages[id] = [];
        return { session_id: id, stored_session_id: id, messages: [] } as T;
      }
      if (method === "session.resume") {
        const sid = String(params.session_id || "");
        return { session_id: sid, stored_session_id: sid, messages: structuredClone(store.messages[sid] ?? []) } as T;
      }
      if (method === "session.interrupt") {
        cancelled.add(String(params.session_id || ""));
        return { ok: true } as T;
      }
      if (method === "prompt.submit") {
        const sid = String(params.session_id || "");
        cancelled.delete(sid);
        void runTurn(sid, String(params.text || ""));
        return { ok: true } as T;
      }
      return { ok: true } as T;
    },
  };
}

import type { HermesRestApi } from "./rest";
import type {
  GatewayClientInterface,
  GatewayConnectionState,
  GatewayEvent,
  GatewayEventName,
  ServerRequestFrame,
} from "./rpcTypes";
import { encodeBasicBase64 } from "./storage";
import type { ConnectionConfig, ProxyMeta } from "./types";

/** Stable gateway subprotocol (hermes_cli/web_server_boundary.py). */
const GATEWAY_WS_PROTOCOL = "hermes-gateway-v1";
/** Prefix of the one-use ticket carried as a subprotocol. */
const GATEWAY_WS_TICKET_PREFIX = "hermes-gateway-ticket.";

interface PendingRpc {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * JSON-RPC 2.0 WebSocket client for Hermes `tui_gateway` (`/api/ws`).
 * Wire facts: 1 JSON object per WS text frame (not NDJSON), plus
 * `client.capabilities({ server_requests: true })` once per connection.
 */
export class HermesGatewayClient implements GatewayClientInterface {
  private ws: WebSocket | null = null;
  private activeProfile = "";
  private nextId = 1;
  private pending = new Map<number, PendingRpc>();
  private eventListeners = new Map<string, Set<(ev: GatewayEvent) => void>>();
  private stateListeners = new Set<(s: GatewayConnectionState, e: string | null) => void>();
  private reqListeners = new Set<(req: ServerRequestFrame) => void>();

  private _state: GatewayConnectionState = "idle";
  private _lastError: string | null = null;
  private shouldReconnect = false;
  private attempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private capsTimer: ReturnType<typeof setTimeout> | null = null;
  private capsSent = false;
  private connectSeq = 0;

  constructor(
    private readonly getConfig: () => ConnectionConfig,
    private readonly getProxyMeta: () => ProxyMeta,
    private readonly rest: HermesRestApi,
  ) {}

  get state() {
    return this._state;
  }
  get lastError() {
    return this._lastError;
  }

  private setState(next: GatewayConnectionState, err: string | null = null) {
    this._state = next;
    this._lastError = err;
    this.stateListeners.forEach((cb) => cb(next, err));
  }

  on(type: GatewayEventName | "*", cb: (ev: GatewayEvent) => void) {
    const set = this.eventListeners.get(type) ?? new Set();
    set.add(cb);
    this.eventListeners.set(type, set);
    return () => {
      set.delete(cb);
    };
  }

  onState(cb: (s: GatewayConnectionState, e: string | null) => void) {
    this.stateListeners.add(cb);
    return () => {
      this.stateListeners.delete(cb);
    };
  }

  onServerRequest(cb: (req: ServerRequestFrame) => void) {
    this.reqListeners.add(cb);
    return () => {
      this.reqListeners.delete(cb);
    };
  }

  /**
   * WebSocket URL plus subprotocols. A ticket travels in the subprotocol list
   * (`hermes-gateway-v1, hermes-gateway-ticket.<ticket>`), the primary path in
   * hermes_cli/web_server_chat.py, so it never lands in URLs or access logs.
   * The server answers only `hermes-gateway-v1`, and only when a ticket protocol
   * is present: never offer the bare protocol without a ticket, or the browser
   * drops the socket. `hermes-gateway-v1` must stay first (server/proxy.ts
   * echoes protocols[0] to the browser).
   */
  private async buildUrl(profile: string): Promise<{ url: string; protocols: string[] }> {
    const cfg = this.getConfig();
    const proxy = this.getProxyMeta();
    const params = new URLSearchParams();
    let protocols: string[] = [];
    const useTicket = (ticket: string) => {
      protocols = [GATEWAY_WS_PROTOCOL, `${GATEWAY_WS_TICKET_PREFIX}${ticket}`];
    };
    if (profile && profile !== "default") params.set("profile", profile);

    if (cfg.authMode === "password" || cfg.authMode === "cookie") {
      const { ticket } = await this.rest.getWsTicket();
      useTicket(ticket);
    } else if (cfg.authMode === "token" && cfg.sessionToken.trim()) {
      params.set("token", cfg.sessionToken.trim());
    } else if (cfg.authMode === "http-basic") {
      try {
        const { ticket } = await this.rest.getWsTicket();
        useTicket(ticket);
      } catch {
        // Basic auth wrapper without cookie gate
      }
      if (cfg.useProxy && proxy.dynamicAllowed && cfg.username && cfg.basicPassword) {
        params.set("_basic", encodeBasicBase64(cfg.username.trim(), cfg.basicPassword));
      }
    }

    if (cfg.useProxy) {
      if (cfg.targetUrl.trim() && proxy.mode !== "vite-dev") {
        params.set("_target", cfg.targetUrl.trim().replace(/\/+$/, ""));
      }
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      return { url: `${proto}//${window.location.host}/api/ws?${params.toString()}`, protocols };
    }

    const base = new URL(cfg.targetUrl.trim().replace(/\/+$/, ""));
    const proto = base.protocol === "https:" ? "wss:" : "ws:";
    return {
      url: `${proto}//${base.host}${base.pathname.replace(/\/+$/, "")}/api/ws?${params.toString()}`,
      protocols,
    };
  }

  async connect(profile?: string): Promise<void> {
    const targetProfile = profile ?? this.activeProfile;
    if (
      this.ws &&
      this.activeProfile === targetProfile &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (this.ws) this.teardownSocket();
    const seq = ++this.connectSeq;
    this.activeProfile = targetProfile;
    this.shouldReconnect = true;
    this.capsSent = false;
    this.setState(this.attempts > 0 ? "reconnecting" : "connecting");

    let target: { url: string; protocols: string[] };
    try {
      target = await this.buildUrl(targetProfile);
    } catch (e) {
      if (seq !== this.connectSeq) return;
      const msg = e instanceof Error ? e.message : "WebSocket auth failed";
      this.setState("error", msg);
      throw e;
    }

    if (seq !== this.connectSeq) return;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const socket = target.protocols.length
        ? new WebSocket(target.url, target.protocols)
        : new WebSocket(target.url);
      this.ws = socket;

      socket.addEventListener("open", () => {
        if (this.ws !== socket) return;
        settled = true;
        this.attempts = 0;
        this.setState("open");
        this.pingTimer = setInterval(() => {
          void this.request("gateway.ping", {}, 8000).catch(() => {});
        }, 25_000);
        this.capsTimer = setTimeout(() => void this.sendCapabilities(), 450);
        resolve();
      });

      socket.addEventListener("message", (ev) => {
        if (this.ws !== socket) return;
        if (typeof ev.data === "string") this.onFrame(ev.data);
      });

      socket.addEventListener("error", () => {
        if (this.ws !== socket) return;
        if (!settled) {
          settled = true;
          this.setState("error", "WebSocket connection failed");
          reject(new Error("WebSocket connection failed"));
        }
      });

      socket.addEventListener("close", (ev) => {
        if (this.ws !== socket) return;
        this.ws = null;
        this.clearTimers();
        this.rejectPending(new Error(ev.reason || `Closed (${ev.code})`));
        const authErr = [1008, 4001, 4003, 4401, 4403].includes(ev.code);

        if (!settled) {
          settled = true;
          this.setState("error", ev.reason || `Closed (${ev.code})`);
          reject(new Error(ev.reason || `Closed (${ev.code})`));
          return;
        }
        if (authErr) {
          this.shouldReconnect = false;
          this.setState("error", ev.reason || "Unauthorized");
          return;
        }
        if (this.shouldReconnect) this.scheduleReconnect(ev.reason || `Closed (${ev.code})`);
        else this.setState("closed");
      });
    });
  }

  disconnect() {
    this.connectSeq += 1;
    this.shouldReconnect = false;
    this.teardownSocket();
    this.setState("closed");
  }

  private teardownSocket() {
    this.clearTimers();
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      try {
        s.close(1000, "Switch");
      } catch {
        // ignore
      }
    }
    this.rejectPending(new Error("Disconnected"));
  }

  private async sendCapabilities() {
    if (this.capsSent || this._state !== "open") return;
    this.capsSent = true;
    try {
      await this.request("client.capabilities", { server_requests: true }, 6000);
    } catch {
      // Optional on older Hermes builds
    }
  }

  private onFrame(raw: string) {
    let f: Record<string, unknown>;
    try {
      f = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    if (f.method === "event" && f.params && typeof f.params === "object") {
      const ev = f.params as GatewayEvent;
      if (ev.type === "gateway.ready") void this.sendCapabilities();
      this.eventListeners.get(ev.type)?.forEach((cb) => cb(ev));
      this.eventListeners.get("*")?.forEach((cb) => cb(ev));
      return;
    }

    if (typeof f.id === "string" && typeof f.method === "string") {
      const frame: ServerRequestFrame = {
        id: f.id,
        method: f.method,
        params: (f.params as ServerRequestFrame["params"]) ?? {},
      };
      if (this.reqListeners.size === 0) {
        this.rejectServerRequest(frame.id, -32601, `Unhandled ${frame.method}`);
      } else {
        this.reqListeners.forEach((cb) => cb(frame));
      }
      return;
    }

    if (f.id !== undefined && !("method" in f)) {
      const entry = this.pending.get(Number(f.id));
      if (!entry) return;
      this.pending.delete(Number(f.id));
      clearTimeout(entry.timer);
      if (f.error && typeof f.error === "object") {
        const err = f.error as { code?: number; message?: string };
        entry.reject(new Error(err.message || `RPC error ${err.code ?? ""}`));
      } else {
        entry.resolve(f.result);
      }
    }
  }

  request<T = Record<string, unknown>>(
    method: string,
    params: Record<string, unknown> = {},
    timeoutMs = 30_000,
  ): Promise<T> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error("WebSocket is not open"));
    }
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`RPC timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve: (v) => resolve(v as T), reject, timer });
      this.ws!.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
    });
  }

  respondServerRequest(id: string, result: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ jsonrpc: "2.0", id, result }));
    }
  }

  rejectServerRequest(id: string, code: number, message: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }));
    }
  }

  private scheduleReconnect(reason: string) {
    this.attempts += 1;
    const ms = Math.min(1000 * 1.7 ** (this.attempts - 1), 15_000);
    this.setState("reconnecting", reason);
    this.reconnectTimer = setTimeout(() => {
      if (!this.shouldReconnect) return;
      void this.connect(this.activeProfile).catch(() => {
        if (this.shouldReconnect && this.attempts < 8) this.scheduleReconnect("Retrying...");
      });
    }, ms);
  }

  private clearTimers() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.capsTimer) clearTimeout(this.capsTimer);
    this.reconnectTimer = this.pingTimer = this.capsTimer = null;
  }

  private rejectPending(err: Error) {
    this.pending.forEach((p) => {
      clearTimeout(p.timer);
      p.reject(err);
    });
    this.pending.clear();
  }
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createDemoStore } from "@/hermes/demoData";
import { createDemoGateway } from "@/hermes/demoGateway";
import { createDemoRest } from "@/hermes/demoRest";
import { HermesGatewayClient } from "@/hermes/gateway";
import { createLiveRestClient, HermesApiError, type HermesRestApi } from "@/hermes/rest";
import {
  SUPPORTED_SERVER_REQUESTS,
  type GatewayClientInterface,
  type GatewayConnectionState,
  type ServerRequestFrame,
} from "@/hermes/rpcTypes";
import {
  clearStoredSecrets,
  extractHostLabel,
  fetchProxyMeta,
  loadConnectionConfig,
  saveConnectionConfig,
} from "@/hermes/storage";
import type {
  AuthMeResponse,
  BotProfile,
  ConnectionConfig,
  ProxyMeta,
  StatusResponse,
} from "@/hermes/types";
import { getLatestBotSession } from "@/lib/format";

export interface ToastItem {
  id: string;
  tone: "info" | "ok" | "err";
  title: string;
  detail?: string;
}

interface HermesContextValue {
  config: ConnectionConfig;
  proxyMeta: ProxyMeta;
  proxyReady: boolean;
  hostLabel: string;
  rest: HermesRestApi;
  gateway: GatewayClientInterface;
  wsState: GatewayConnectionState;
  wsError: string | null;
  status: StatusResponse | null;
  authUser: AuthMeResponse | null;
  authNeeded: boolean;
  bots: BotProfile[];
  activeBotName: string;
  activeBot: BotProfile | null;
  unreadBots: Set<string>;
  selectBot: (name: string) => void;
  refreshRoster: () => Promise<void>;
  serverRequests: ServerRequestFrame[];
  resolveServerRequest: (id: string, result: unknown) => void;
  rejectServerRequest: (id: string, reason?: string) => void;
  updateConnection: (patch: Partial<ConnectionConfig>, opts?: { reconnect?: boolean }) => void;
  loginWithPassword: (
    username: string,
    password: string,
    provider?: string,
    override?: Partial<ConnectionConfig>,
  ) => Promise<void>;
  logout: () => Promise<void>;
  toasts: ToastItem[];
  pushToast: (t: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
}

const HermesContext = createContext<HermesContextValue | null>(null);

function sortRoster(list: BotProfile[]): BotProfile[] {
  return [...list].sort((a, b) => {
    if (a.is_default && !b.is_default) return -1;
    if (!a.is_default && b.is_default) return 1;
    const at = getLatestBotSession(a)?.last_active ?? 0;
    const bt = getLatestBotSession(b)?.last_active ?? 0;
    return bt - at || a.name.localeCompare(b.name);
  });
}

export function HermesProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConnectionConfig>(() => loadConnectionConfig());
  const [proxyMeta, setProxyMeta] = useState<ProxyMeta>({
    mode: "none", configured: false, targetHost: null, hasToken: false, dynamicAllowed: false,
  });
  const [proxyReady, setProxyReady] = useState(false);
  const configRef = useRef(config);
  configRef.current = config;
  const proxyRef = useRef(proxyMeta);
  proxyRef.current = proxyMeta;

  const [wsState, setWsState] = useState<GatewayConnectionState>("idle");
  const [wsError, setWsError] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [authUser, setAuthUser] = useState<AuthMeResponse | null>(null);
  const [authNeeded, setAuthNeeded] = useState(false);
  const [bots, setBots] = useState<BotProfile[]>([]);
  const [activeBotName, setActiveBotName] = useState("default");
  const [unreadBots, setUnreadBots] = useState<Set<string>>(() => new Set());
  const [serverRequests, setServerRequests] = useState<ServerRequestFrame[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const activeBotRef = useRef(activeBotName);
  activeBotRef.current = activeBotName;

  const pushToast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((p) => [...p.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((p) => p.filter((x) => x.id !== id)), 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((p) => p.filter((x) => x.id !== id));
  }, []);

  const demo = useMemo(() => {
    const store = createDemoStore();
    return { rest: createDemoRest(store), gateway: createDemoGateway(store) };
  }, []);

  const live = useMemo(() => {
    const rest = createLiveRestClient(() => configRef.current, () => proxyRef.current);
    const gateway = new HermesGatewayClient(() => configRef.current, () => proxyRef.current, rest);
    return { rest, gateway };
  }, []);

  const active = config.mode === "demo" ? demo : live;

  useEffect(() => {
    void fetchProxyMeta().then((meta) => {
      setProxyMeta(meta);
      proxyRef.current = meta;
      if (!localStorage.getItem("hermaxx.connection.v1") && meta.configured) {
        const next: ConnectionConfig = { ...configRef.current, mode: "live", useProxy: true };
        configRef.current = next;
        setConfig(next);
      }
      setProxyReady(true);
    });
  }, []);

  useEffect(() => {
    const other = config.mode === "demo" ? live.gateway : demo.gateway;
    other.disconnect();
    setServerRequests([]);
    setWsState(active.gateway.state);
    const u1 = active.gateway.onState((s, e) => { setWsState(s); setWsError(e); });
    const u2 = active.gateway.onServerRequest((req) => {
      // The protocol asks hosts to answer -32601 for server requests they cannot render
      // (connection, terminal.read, window.read, preview.act, tour, …) so the agent does not wait.
      if (!SUPPORTED_SERVER_REQUESTS.has(req.method)) {
        active.gateway.rejectServerRequest(req.id, -32601, `hermaxx does not support ${req.method}`);
        return;
      }
      setServerRequests((p) => (p.some((x) => x.id === req.id) ? p : [...p, req]));
    });
    const u3 = active.gateway.on("request.cancel", (ev) => {
      const id = String(ev.payload?.id ?? "");
      if (id) setServerRequests((p) => p.filter((x) => x.id !== id));
    });
    return () => { u1(); u2(); u3(); };
  }, [active, config.mode, demo.gateway, live.gateway]);

  const refreshRoster = useCallback(async () => {
    const bundle = configRef.current.mode === "demo" ? demo : live;
    try {
      const st = await bundle.rest.getStatus();
      setStatus(st);
      const me = await bundle.rest.getAuthMe().catch(() => null);
      setAuthUser(me);
      if (configRef.current.mode === "live" && st.auth_required && configRef.current.authMode === "password" && !me) {
        setAuthNeeded(true);
        return;
      }
      setAuthNeeded(false);

      let list: BotProfile[] = [];
      if (bundle.gateway.state === "open") {
        try {
          const r = await bundle.gateway.request<{ profiles?: BotProfile[] }>("profiles.list", { include_sessions: true });
          list = r.profiles ?? [];
        } catch {
          // fallback to REST
        }
      }
      if (list.length === 0) {
        list = await bundle.rest.getProfiles();
      }
      const sorted = sortRoster(list);
      setBots(sorted);
      if (sorted.length > 0 && !sorted.some((b) => b.name === activeBotRef.current)) {
        setActiveBotName(sorted[0].name);
      }
    } catch (e) {
      if (e instanceof HermesApiError && e.isUnauthorized) setAuthNeeded(true);
    }
  }, [demo, live]);

  // Boot & reconnect when mode or activeBot changes (wait until proxy-status resolves)
  useEffect(() => {
    if (!proxyReady) return;
    const bundle = config.mode === "demo" ? demo : live;
    const hasTarget = config.mode === "demo" || Boolean(config.targetUrl.trim() || proxyMeta.configured);
    if (!hasTarget) return;

    void bundle.gateway
      .connect(activeBotName)
      .then(() => refreshRoster())
      .catch(() => void refreshRoster());
  }, [proxyReady, activeBotName, config.mode, config.authMode, config.useProxy, proxyMeta.configured, demo, live, refreshRoster]);

  const selectBot = useCallback((name: string) => {
    setActiveBotName(name);
    setUnreadBots((prev) => {
      if (!prev.has(name)) return prev;
      const next = new Set(prev);
      next.delete(name);
      return next;
    });
  }, []);

  const updateConnection = useCallback((patch: Partial<ConnectionConfig>, opts?: { reconnect?: boolean }) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      configRef.current = next;
      saveConnectionConfig(next);
      return next;
    });
    if (opts?.reconnect) {
      setTimeout(() => {
        const bundle = configRef.current.mode === "demo" ? demo : live;
        bundle.gateway.disconnect();
        void bundle.gateway.connect(activeBotRef.current).then(refreshRoster).catch(refreshRoster);
      }, 15);
    }
  }, [demo, live, refreshRoster]);

  const loginWithPassword = useCallback(
    async (username: string, password: string, provider?: string, override?: Partial<ConnectionConfig>) => {
      const prev = configRef.current;
      const next: ConnectionConfig = {
        ...prev,
        ...override,
        mode: "live",
        authMode: "password",
        username: username.trim(),
        authProvider: (provider || prev.authProvider || "basic").trim(),
      };
      configRef.current = next;
      try {
        const res = await live.rest.passwordLogin(username.trim(), password, next.authProvider);
        if (!res?.ok) throw new Error("Invalid credentials");
      } catch (e) {
        configRef.current = prev;
        throw e;
      }
      setAuthNeeded(false);
      setConfig(next);
      saveConnectionConfig(next);
      live.gateway.disconnect();
      await live.gateway.connect(activeBotRef.current);
      await refreshRoster();
      pushToast({ tone: "ok", title: `Signed in as ${username.trim()}` });
    },
    [live, pushToast, refreshRoster],
  );

  const logout = useCallback(async () => {
    if (configRef.current.mode === "live") {
      await live.rest.logout();
      live.gateway.disconnect();
    }
    clearStoredSecrets();
    setAuthUser(null);
    setBots([]);
    setAuthNeeded(configRef.current.mode === "live");
    setConfig((prev) => {
      const next = { ...prev, sessionToken: "", basicPassword: "" };
      configRef.current = next;
      saveConnectionConfig(next);
      return next;
    });
    pushToast({ tone: "info", title: "Signed out" });
  }, [live, pushToast]);

  const resolveServerRequest = useCallback((id: string, result: unknown) => {
    active.gateway.respondServerRequest(id, result);
    setServerRequests((p) => p.filter((x) => x.id !== id));
  }, [active.gateway]);

  const rejectServerRequest = useCallback((id: string, reason = "Dismissed") => {
    active.gateway.rejectServerRequest(id, -32601, reason);
    setServerRequests((p) => p.filter((x) => x.id !== id));
  }, [active.gateway]);

  const activeBot = useMemo(
    () => bots.find((b) => b.name === activeBotName) ?? bots[0] ?? null,
    [bots, activeBotName],
  );
  const hostLabel = useMemo(() => extractHostLabel(config, proxyMeta), [config, proxyMeta]);

  return (
    <HermesContext.Provider
      value={{
        config, proxyMeta, proxyReady, hostLabel,
        rest: active.rest, gateway: active.gateway,
        wsState, wsError, status, authUser, authNeeded,
        bots, activeBotName, activeBot, unreadBots, selectBot, refreshRoster,
        serverRequests, resolveServerRequest, rejectServerRequest,
        updateConnection, loginWithPassword, logout,
        toasts, pushToast, dismissToast,
      }}
    >
      {children}
    </HermesContext.Provider>
  );
}

export function useHermes() {
  const ctx = useContext(HermesContext);
  if (!ctx) throw new Error("useHermes must be inside <HermesProvider>");
  return ctx;
}

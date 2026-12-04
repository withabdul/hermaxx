import type { ConnectionConfig, ProxyMeta } from "./types";

const CONFIG_KEY = "hermaxx.connection.v1";
const SECRET_TOKEN_KEY = "hermaxx.secret.token.v1";
const SECRET_BASIC_KEY = "hermaxx.secret.basic.v1";

export const DEFAULT_CONNECTION: ConnectionConfig = {
  mode: "demo",
  targetUrl: "",
  username: "",
  basicPassword: "",
  sessionToken: "",
  authMode: "password",
  authProvider: "basic",
  useProxy: true,
  profile: "",
};

export function loadConnectionConfig(): ConnectionConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<ConnectionConfig>) : {};
    const sessionToken = sessionStorage.getItem(SECRET_TOKEN_KEY) ?? "";
    const basicPassword = sessionStorage.getItem(SECRET_BASIC_KEY) ?? "";
    return {
      ...DEFAULT_CONNECTION,
      ...parsed,
      sessionToken,
      basicPassword,
    };
  } catch {
    return { ...DEFAULT_CONNECTION };
  }
}

export function saveConnectionConfig(cfg: ConnectionConfig): void {
  try {
    const nonSecret = {
      mode: cfg.mode,
      targetUrl: cfg.targetUrl.trim().replace(/\/+$/, ""),
      username: cfg.username.trim(),
      authMode: cfg.authMode,
      authProvider: cfg.authProvider.trim() || "basic",
      useProxy: cfg.useProxy,
      profile: cfg.profile,
    };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(nonSecret));

    if (cfg.sessionToken) {
      sessionStorage.setItem(SECRET_TOKEN_KEY, cfg.sessionToken);
    } else {
      sessionStorage.removeItem(SECRET_TOKEN_KEY);
    }

    if (cfg.basicPassword) {
      sessionStorage.setItem(SECRET_BASIC_KEY, cfg.basicPassword);
    } else {
      sessionStorage.removeItem(SECRET_BASIC_KEY);
    }
  } catch {
    // storage disabled in private browsing
  }
}

export function clearStoredSecrets(): void {
  try {
    sessionStorage.removeItem(SECRET_TOKEN_KEY);
    sessionStorage.removeItem(SECRET_BASIC_KEY);
  } catch {
    // ignore
  }
}

export async function fetchProxyMeta(): Promise<ProxyMeta> {
  try {
    const res = await fetch("/__hermaxx/proxy-status", {
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        mode: "none",
        configured: false,
        targetHost: null,
        hasToken: false,
        hasBasic: false,
        dynamicAllowed: false,
      };
    }
    return (await res.json()) as ProxyMeta;
  } catch {
    return {
      mode: "none",
      configured: false,
      targetHost: null,
      hasToken: false,
      hasBasic: false,
      dynamicAllowed: false,
    };
  }
}

export function encodeBasicBase64(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function extractHostLabel(
  cfg: ConnectionConfig,
  proxy: ProxyMeta,
): string {
  if (cfg.mode === "demo") return "local-sandbox";
  if (cfg.targetUrl) {
    try {
      return new URL(cfg.targetUrl).host;
    } catch {
      return cfg.targetUrl;
    }
  }
  if (proxy.targetHost) return proxy.targetHost;
  return window.location.host;
}

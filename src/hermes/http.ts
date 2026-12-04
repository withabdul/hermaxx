import { encodeBasicBase64 } from "./storage";
import type { ConnectionConfig, ProxyMeta } from "./types";

export class HermesApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "HermesApiError";
    this.status = status;
    this.code = code;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

export function appendProfile(url: string, profile?: string): string {
  const clean = profile?.trim();
  if (!clean || clean === "default" || url.includes("profile=")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}profile=${encodeURIComponent(clean)}`;
}

/** Raw fetch with Hermes auth headers. Returns the Response after the error check. */
export function createRawTransport(
  getConfig: () => ConnectionConfig,
  getProxyMeta: () => ProxyMeta,
) {
  return async function rawRequest(path: string, init?: RequestInit): Promise<Response> {
    const cfg = getConfig();
    const proxy = getProxyMeta();
    const base = cfg.useProxy ? "" : cfg.targetUrl.trim().replace(/\/+$/, "");
    const headers = new Headers(init?.headers);

    if (cfg.useProxy && cfg.targetUrl.trim() && proxy.mode !== "vite-dev") {
      headers.set("X-Hermaxx-Target", cfg.targetUrl.trim().replace(/\/+$/, ""));
    }
    if (cfg.authMode === "token" && cfg.sessionToken.trim()) {
      headers.set("X-Hermes-Session-Token", cfg.sessionToken.trim());
    }
    if (cfg.authMode === "http-basic" && cfg.username.trim() && cfg.basicPassword) {
      headers.set(
        "Authorization",
        `Basic ${encodeBasicBase64(cfg.username.trim(), cfg.basicPassword)}`,
      );
    }
    if (init?.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(`${base}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (!res.ok) {
      let detail = res.statusText || `HTTP ${res.status}`;
      let code: string | undefined;
      try {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const body = (await res.json()) as {
            detail?: string;
            message?: string;
            error?: string;
          };
          detail = body.detail || body.message || body.error || detail;
          code = body.error;
        } else {
          const txt = (await res.text()).trim();
          if (txt) detail = txt.slice(0, 220);
        }
      } catch {
        // ignore parse failure
      }
      throw new HermesApiError(detail, res.status, code);
    }

    return res;
  };
}

export function createHttpTransport(
  getConfig: () => ConnectionConfig,
  getProxyMeta: () => ProxyMeta,
) {
  const raw = createRawTransport(getConfig, getProxyMeta);
  return async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await raw(path, init);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return text ? (JSON.parse(text) as T) : ({} as T);
  };
}

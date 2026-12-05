import path from "node:path";
import type { ServerWebSocket } from "bun";
import { handleCanvasRequest, isCanvasSsePath } from "./canvas/http";

const DIST_DIR = path.resolve(import.meta.dir, "..", "dist");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const ENV_TARGET = (process.env.HERMES_TARGET_URL || "").trim().replace(/\/+$/, "");
const ENV_TOKEN = (process.env.HERMES_SESSION_TOKEN || "").trim();
const ENV_BASIC_USER = (process.env.HERMES_BASIC_USER || "").trim();
const ENV_BASIC_PASS = process.env.HERMES_BASIC_PASS || "";
const ENV_BASIC_HEADER =
  ENV_BASIC_USER && ENV_BASIC_PASS
    ? `Basic ${Buffer.from(`${ENV_BASIC_USER}:${ENV_BASIC_PASS}`).toString("base64")}`
    : "";

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, "");
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1";
}

const LOOPBACK_HOST = isLoopbackHost(HOST);
const DYNAMIC_ENV = (process.env.HERMAXX_ALLOW_DYNAMIC_TARGET ?? "").trim().toLowerCase();
const DYNAMIC_ENABLED =
  LOOPBACK_HOST && (DYNAMIC_ENV ? DYNAMIC_ENV === "true" : !ENV_TARGET);
const TRUST_PROXY_ENV = (process.env.HERMAXX_TRUST_PROXY ?? "").trim().toLowerCase();
const TRUST_PROXY = TRUST_PROXY_ENV ? TRUST_PROXY_ENV === "true" : LOOPBACK_HOST;
const IDLE_TIMEOUT_SECONDS = 120;

function isForwardedRequest(req: Request): boolean {
  return Boolean(
    req.headers.get("x-forwarded-for") ||
      req.headers.get("x-forwarded-proto") ||
      req.headers.get("x-forwarded-host") ||
      req.headers.get("forwarded") ||
      req.headers.get("tailscale-user-login"),
  );
}

function canUseDynamicTarget(req: Request): boolean {
  return DYNAMIC_ENABLED && !isForwardedRequest(req);
}

function isHttpsClientRequest(req: Request, url: URL): boolean {
  if (url.protocol === "https:") return true;
  if (!TRUST_PROXY) return false;
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (!forwardedProto) return false;
  return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
}

interface WsRelayData {
  upstreamUrl: string;
  upstreamOrigin: string;
  cookieHeader: string | null;
  authHeader: string | null;
  protocols: string[];
  upstream?: WebSocket;
  pending: Array<string | Uint8Array>;
}

function parseSafeTarget(raw: string): URL | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim().replace(/\/+$/, ""));
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u;
  } catch {
    return null;
  }
}

function resolveTarget(req: Request, queryTarget?: string | null): URL | null {
  if (canUseDynamicTarget(req)) {
    const override = queryTarget || req.headers.get("x-hermaxx-target");
    if (override) {
      const parsed = parseSafeTarget(override);
      if (parsed) return parsed;
    }
  }
  return parseSafeTarget(ENV_TARGET);
}

function resolveToken(req: Request, queryToken?: string | null): string {
  const fromHeader = req.headers.get("x-hermes-session-token");
  if (fromHeader) return fromHeader;
  if (canUseDynamicTarget(req)) {
    const override = queryToken || req.headers.get("x-hermaxx-token");
    if (override) return override;
  }
  return ENV_TOKEN;
}

function isProxyPath(pathname: string): boolean {
  return pathname.startsWith("/api/") || pathname.startsWith("/auth/");
}

const STRIP_REQUEST_HEADERS = new Set([
  "host",
  "origin",
  "referer",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-length",
  "accept-encoding",
  "cookie",
  "x-hermaxx-target",
  "x-hermaxx-token",
]);

const STRIP_RESPONSE_HEADERS = new Set([
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "set-cookie",
]);

function rewriteSetCookie(raw: string, isHttpsClient: boolean): string {
  const normalized = raw
    .replace(/;\s*Domain=[^;]+/gi, "")
    .replace(/;\s*Path=[^;]+/gi, "; Path=/")
    .replace(/;\s*SameSite=None/gi, "; SameSite=Lax");

  if (isHttpsClient) {
    const withPath = /;\s*Path=/i.test(normalized)
      ? normalized
      : `${normalized}; Path=/`;
    return /;\s*Secure\b/i.test(withPath) ? withPath : `${withPath}; Secure`;
  }

  return normalized
    .replace(/^__Host-/i, "__hx_host_")
    .replace(/^__Secure-/i, "__hx_sec_")
    .replace(/;\s*Secure\b/gi, "");
}

function restoreCookieHeaderForUpstream(raw: string | null): string | null {
  if (!raw) return null;
  return raw
    .split(";")
    .map((part) => {
      const trimmed = part.trim();
      if (trimmed.startsWith("__hx_host_")) {
        return `__Host-${trimmed.slice("__hx_host_".length)}`;
      }
      if (trimmed.startsWith("__hx_sec_")) {
        return `__Secure-${trimmed.slice("__hx_sec_".length)}`;
      }
      return trimmed;
    })
    .filter(Boolean)
    .join("; ");
}

function safeHost(raw: string): string | null {
  return parseSafeTarget(raw)?.host ?? null;
}

const server = Bun.serve<WsRelayData>({
  hostname: HOST,
  port: PORT,
  idleTimeout: IDLE_TIMEOUT_SECONDS,
  async fetch(req, srv) {
    const url = new URL(req.url);

    if (url.pathname === "/__hermaxx/health") {
      return Response.json({ ok: true });
    }

    if (url.pathname === "/__hermaxx/proxy-status") {
      return Response.json({
        mode: "bun-proxy",
        configured: Boolean(parseSafeTarget(ENV_TARGET)),
        targetHost: safeHost(ENV_TARGET),
        hasToken: Boolean(ENV_TOKEN),
        hasBasic: Boolean(ENV_BASIC_HEADER),
        dynamicAllowed: canUseDynamicTarget(req),
      });
    }

    if (req.method === "GET" && isCanvasSsePath(url.pathname)) {
      srv.timeout(req, 0);
    }

    const canvasRes = await handleCanvasRequest(req);
    if (canvasRes) return canvasRes;

    if (isProxyPath(url.pathname)) {
      const isWsUpgrade =
        req.headers.get("upgrade")?.toLowerCase() === "websocket";

      if (isWsUpgrade) {
        const dynamicTarget = url.searchParams.get("_target");
        const target = resolveTarget(req, dynamicTarget);
        if (!target) {
          console.warn(`[hermaxx] WS ${url.pathname} -> 503 (no target)`);
          return new Response("HERMES_TARGET_URL is not configured", {
            status: 503,
          });
        }

        const forwardParams = new URLSearchParams(url.searchParams);
        forwardParams.delete("_target");
        const queryBasic = forwardParams.get("_basic");
        forwardParams.delete("_basic");

        const token = resolveToken(req, forwardParams.get("token"));
        if (token && !forwardParams.has("token") && !forwardParams.has("ticket")) {
          forwardParams.set("token", token);
        }

        const wsProto = target.protocol === "https:" ? "wss:" : "ws:";
        const qs = forwardParams.toString();
        const upstreamUrl = `${wsProto}//${target.host}${target.pathname.replace(/\/+$/, "")}${url.pathname}${qs ? `?${qs}` : ""}`;

        const rawProto = req.headers.get("sec-websocket-protocol") || "";
        const protocols = rawProto
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        const authHeader =
          req.headers.get("authorization") ||
          (canUseDynamicTarget(req) && queryBasic ? `Basic ${queryBasic}` : null) ||
          (ENV_BASIC_HEADER || null);

        const ok = srv.upgrade(req, {
          data: {
            upstreamUrl,
            upstreamOrigin: target.origin,
            cookieHeader: restoreCookieHeaderForUpstream(
              req.headers.get("cookie"),
            ),
            authHeader,
            protocols,
            pending: [],
          },
          headers: protocols[0]
            ? { "Sec-WebSocket-Protocol": protocols[0] }
            : undefined,
        });
        return ok
          ? undefined
          : new Response("WebSocket upgrade failed", { status: 400 });
      }

      const target = resolveTarget(req);
      if (!target) {
        return Response.json(
          {
            error: "proxy_not_configured",
            detail:
              "Set HERMES_TARGET_URL in .env or enter your VPS HTTPS URL in Connection settings.",
          },
          { status: 503 },
        );
      }

      const basePath = target.pathname.replace(/\/+$/, "");
      const upstreamUrl = `${target.origin}${basePath}${url.pathname}${url.search}`;

      const outHeaders = new Headers();
      req.headers.forEach((value, key) => {
        if (!STRIP_REQUEST_HEADERS.has(key.toLowerCase())) {
          outHeaders.set(key, value);
        }
      });
      outHeaders.set("Origin", target.origin);
      outHeaders.set("Referer", `${target.origin}/`);

      const restoredCookie = restoreCookieHeaderForUpstream(
        req.headers.get("cookie"),
      );
      if (restoredCookie) {
        outHeaders.set("Cookie", restoredCookie);
      }

      if (ENV_BASIC_HEADER && !outHeaders.has("authorization")) {
        outHeaders.set("Authorization", ENV_BASIC_HEADER);
      }

      const token = resolveToken(req);
      if (token && !outHeaders.has("x-hermes-session-token")) {
        outHeaders.set("X-Hermes-Session-Token", token);
      }

      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const bodyBytes = hasBody ? await req.arrayBuffer() : undefined;

      const isHttpsClient = isHttpsClientRequest(req, url);

      try {
        const upstreamRes = await fetch(upstreamUrl, {
          method: req.method,
          headers: outHeaders,
          body: bodyBytes && bodyBytes.byteLength > 0 ? bodyBytes : undefined,
          redirect: "manual",
          signal: req.signal,
        });

        const resHeaders = new Headers();
        upstreamRes.headers.forEach((value, key) => {
          if (STRIP_RESPONSE_HEADERS.has(key.toLowerCase())) return;
          resHeaders.append(key, value);
        });

        // Preserve every individual Set-Cookie header (headers.forEach joins them!)
        const setCookies =
          typeof upstreamRes.headers.getSetCookie === "function"
            ? upstreamRes.headers.getSetCookie()
            : [];
        for (const cookie of setCookies) {
          resHeaders.append("set-cookie", rewriteSetCookie(cookie, isHttpsClient));
        }

        const contentType = upstreamRes.headers.get("content-type") || "";
        if (contentType.toLowerCase().includes("text/event-stream")) {
          srv.timeout(req, 0);
          resHeaders.set("X-Accel-Buffering", "no");
        }

        if (upstreamRes.status >= 400) {
          console.warn(
            `[hermaxx] ${req.method} ${url.pathname} -> ${upstreamRes.status} (${target.host})`,
          );
        }

        const isBodyless =
          req.method === "HEAD" ||
          upstreamRes.status === 204 ||
          upstreamRes.status === 205 ||
          upstreamRes.status === 304;
        return new Response(isBodyless ? null : upstreamRes.body, {
          status: upstreamRes.status,
          statusText: upstreamRes.statusText,
          headers: resHeaders,
        });
      } catch (err) {
        if (req.signal.aborted) {
          return new Response(null, { status: 499 });
        }
        const msg = err instanceof Error ? err.message : String(err);
        console.error(
          `[hermaxx] ${req.method} ${url.pathname} -> 502 (${target.host}): ${msg}`,
        );
        return Response.json(
          {
            error: "upstream_unreachable",
            detail: msg,
          },
          { status: 502 },
        );
      }
    }

    const requested = url.pathname === "/" ? "/index.html" : url.pathname;
    const candidate = path.resolve(DIST_DIR, `.${requested}`);
    if (candidate === DIST_DIR || candidate.startsWith(DIST_DIR + path.sep)) {
      const file = Bun.file(candidate);
      if (await file.exists()) {
        return new Response(file);
      }
    }

    const indexFile = Bun.file(path.join(DIST_DIR, "index.html"));
    if (await indexFile.exists()) {
      return new Response(indexFile, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    return new Response(
      "Build output not found. Run `bun run build` first, or use `bun run dev` for development.",
      { status: 404 },
    );
  },

  websocket: {
    open(ws: ServerWebSocket<WsRelayData>) {
      const headers: Record<string, string> = {
        Origin: ws.data.upstreamOrigin,
      };
      if (ws.data.cookieHeader) {
        headers.Cookie = ws.data.cookieHeader;
      }
      if (ws.data.authHeader) {
        headers.Authorization = ws.data.authHeader;
      }

      const upstream = new WebSocket(ws.data.upstreamUrl, {
        headers,
        protocols: ws.data.protocols.length ? ws.data.protocols : undefined,
      } as unknown as string[]);

      ws.data.upstream = upstream;

      upstream.addEventListener("open", () => {
        for (const msg of ws.data.pending) {
          upstream.send(msg);
        }
        ws.data.pending = [];
      });

      upstream.addEventListener("message", (ev) => {
        if (typeof ev.data === "string") {
          ws.sendText(ev.data);
        } else if (ev.data instanceof ArrayBuffer) {
          ws.sendBinary(new Uint8Array(ev.data));
        } else if (ArrayBuffer.isView(ev.data)) {
          ws.sendBinary(
            new Uint8Array(
              ev.data.buffer,
              ev.data.byteOffset,
              ev.data.byteLength,
            ),
          );
        }
      });

      upstream.addEventListener("close", (ev) => {
        if (ev.code !== 1000) {
          console.warn(
            `[hermaxx] WS upstream closed code=${ev.code} reason=${ev.reason || "(none)"}`,
          );
        }
        const code =
          ev.code >= 1000 && ev.code <= 4999 && ev.code !== 1005 && ev.code !== 1006
            ? ev.code
            : 1000;
        try {
          ws.close(code, ev.reason || "Upstream closed");
        } catch {
          // already closed
        }
      });

      upstream.addEventListener("error", () => {
        console.error("[hermaxx] WS upstream error");
        try {
          ws.close(1011, "Upstream WebSocket error");
        } catch {
          // already closed
        }
      });
    },

    message(ws: ServerWebSocket<WsRelayData>, message) {
      const upstream = ws.data.upstream;
      const payload =
        typeof message === "string" ? message : new Uint8Array(message);
      if (upstream && upstream.readyState === WebSocket.OPEN) {
        upstream.send(payload);
      } else {
        ws.data.pending.push(payload);
      }
    },

    close(ws: ServerWebSocket<WsRelayData>, code, reason) {
      const upstream = ws.data.upstream;
      if (
        upstream &&
        (upstream.readyState === WebSocket.OPEN || upstream.readyState === WebSocket.CONNECTING)
      ) {
        const safeCode =
          code >= 1000 && code <= 4999 && code !== 1005 && code !== 1006
            ? code
            : 1000;
        try {
          upstream.close(safeCode, reason || "Client closed");
        } catch {}
      }
    },
  },
});

const targetSummary =
  ENV_TARGET ||
  (DYNAMIC_ENABLED
    ? "(dynamic — set URL in Connection modal)"
    : "(unconfigured — set HERMES_TARGET_URL)");

console.log(
  `[hermaxx] proxy listening on http://${server.hostname}:${server.port} -> ${targetSummary}`,
);

import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { handleCanvasNodeMiddleware } from "./server/canvas/http";

function rewriteSetCookieForLocalhost(
  header: string | string[] | undefined,
): string[] | undefined {
  if (!header) return undefined;
  const list = Array.isArray(header) ? header : [header];
  return list.map((cookie) =>
    cookie
      .replace(/^__Host-/i, "__hx_host_")
      .replace(/^__Secure-/i, "__hx_sec_")
      .replace(/;\s*Domain=[^;]+/gi, "")
      .replace(/;\s*Path=[^;]+/gi, "; Path=/")
      .replace(/;\s*Secure\b/gi, "")
      .replace(/;\s*SameSite=None/gi, "; SameSite=Lax"),
  );
}

function restoreCookieHeaderForUpstream(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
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

function hermaxxMetaPlugin(
  targetUrl: string,
  hasToken: boolean,
  hasBasic: boolean,
  canvasMcpToken: string,
  canvasUpstreamUrl: string,
): Plugin {
  let targetHost: string | null = null;
  if (targetUrl) {
    try {
      targetHost = new URL(targetUrl).host;
    } catch {
      targetHost = targetUrl;
    }
  }
  return {
    name: "hermaxx-proxy-meta",
    configureServer(server) {
      server.middlewares.use("/__hermaxx/proxy-status", (_req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            mode: "vite-dev",
            configured: Boolean(targetUrl),
            targetHost,
            hasToken,
            hasBasic,
            dynamicAllowed: false,
          }),
        );
      });
      server.middlewares.use((req, res, next) => {
        handleCanvasNodeMiddleware(req, res, {
          mcpToken: canvasMcpToken,
          upstreamCanvasUrl: canvasUpstreamUrl,
        })
          .then((handled) => {
            if (!handled) next();
          })
          .catch((err) => next(err));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const targetUrl = (env.HERMES_TARGET_URL || "").trim().replace(/\/+$/, "");
  const sessionToken = (env.HERMES_SESSION_TOKEN || "").trim();
  const basicUser = (env.HERMES_BASIC_USER || "").trim();
  const basicPass = env.HERMES_BASIC_PASS || "";
  const canvasMcpToken = (env.HERMAXX_CANVAS_MCP_TOKEN || "").trim();
  const canvasUpstreamUrl = (env.HERMAXX_CANVAS_URL || "").trim();
  const basicHeader =
    basicUser && basicPass
      ? `Basic ${Buffer.from(`${basicUser}:${basicPass}`).toString("base64")}`
      : "";

  let targetOrigin = "";
  if (targetUrl) {
    try {
      targetOrigin = new URL(targetUrl).origin;
    } catch {
      targetOrigin = "";
    }
  }

  const makeProxyEntry = (withWs: boolean): ProxyOptions => ({
    target: targetUrl,
    changeOrigin: true,
    secure: true,
    ws: withWs,
    rewriteWsOrigin: withWs,
    configure(proxy) {
      proxy.on("proxyReq", (proxyReq, req) => {
        if (targetOrigin) {
          proxyReq.setHeader("Origin", targetOrigin);
          proxyReq.setHeader("Referer", `${targetOrigin}/`);
        }
        const restored = restoreCookieHeaderForUpstream(req.headers.cookie);
        if (restored) {
          proxyReq.setHeader("Cookie", restored);
        }
        if (basicHeader && !req.headers.authorization) {
          proxyReq.setHeader("Authorization", basicHeader);
        }
        if (sessionToken && !req.headers["x-hermes-session-token"]) {
          proxyReq.setHeader("X-Hermes-Session-Token", sessionToken);
        }
      });
      proxy.on("proxyRes", (proxyRes) => {
        const rewritten = rewriteSetCookieForLocalhost(
          proxyRes.headers["set-cookie"],
        );
        if (rewritten) {
          proxyRes.headers["set-cookie"] = rewritten;
        }
      });
      if (withWs) {
        proxy.on("proxyReqWs", (proxyReq, req) => {
          if (targetOrigin) {
            proxyReq.setHeader("Origin", targetOrigin);
          }
          const restored = restoreCookieHeaderForUpstream(req.headers.cookie);
          if (restored) {
            proxyReq.setHeader("Cookie", restored);
          }
          if (basicHeader && !req.headers.authorization) {
            proxyReq.setHeader("Authorization", basicHeader);
          }
          const url = req.url || "";
          if (
            sessionToken &&
            !url.includes("token=") &&
            !url.includes("ticket=")
          ) {
            const sep = url.includes("?") ? "&" : "?";
            proxyReq.path = `${url}${sep}token=${encodeURIComponent(sessionToken)}`;
          }
        });
      }
    },
  });

  return {
    plugins: [
      react(),
      tailwindcss(),
      hermaxxMetaPlugin(
        targetUrl,
        Boolean(sessionToken),
        Boolean(basicHeader),
        canvasMcpToken,
        canvasUpstreamUrl,
      ),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Split stable libraries into their own chunks: smaller files, and app
          // updates do not bust the browser cache of library code.
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return "react";
            if (/[\\/]node_modules[\\/]@phosphor-icons[\\/]/.test(id)) return "icons";
            if (/[\\/]node_modules[\\/](@xyflow|@dagrejs|perfect-freehand)[\\/]/.test(id)) return "canvas";
            if (/[\\/]node_modules[\\/](highlight\.js|lowlight)[\\/]/.test(id)) return "highlight";
            if (
              /[\\/]node_modules[\\/](react-markdown|remark-[^\\/]+|rehype-[^\\/]+|micromark[^\\/]*|mdast-[^\\/]+|hast-[^\\/]+|hastscript|unist-[^\\/]+|unified|vfile[^\\/]*|property-information|space-separated-tokens|comma-separated-tokens|decode-named-character-reference|character-entities[^\\/]*|html-url-attributes|devlop|bail|trough|zwitch|ccount|markdown-table|longest-streak|estree-util-[^\\/]+|style-to-[^\\/]+|inline-style-parser|trim-lines|is-plain-obj|web-namespaces)[\\/]/.test(id)
            )
              return "markdown";
            return "vendor";
          },
        },
      },
    },
    server: {
      port: 5173,
      strictPort: false,
      proxy: targetUrl
        ? {
            "/api": makeProxyEntry(true),
            "/auth": makeProxyEntry(false),
          }
        : undefined,
    },
  };
});

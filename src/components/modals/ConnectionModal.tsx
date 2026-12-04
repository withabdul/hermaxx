import { useEffect, useState, type FormEvent } from "react";
import { EyeIcon, EyeSlashIcon, SignOutIcon, WarningCircleIcon } from "@phosphor-icons/react";
import clsx from "clsx";
import { useHermes } from "@/context/HermesContext";
import type { AuthMode } from "@/hermes/types";
import { Button, ModalFrame } from "@/components/ui/Ui";
import { ServeSetupHint } from "./ServeSetupHint";

const AUTH_OPTIONS: Array<{ id: AuthMode; label: string }> = [
  { id: "password", label: "Basic Login" },
  { id: "http-basic", label: "HTTP Basic" },
  { id: "token", label: "Token" },
];

export function ConnectionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { config, proxyMeta, authUser, updateConnection, loginWithPassword, logout, pushToast } =
    useHermes();

  const [mode, setMode] = useState<"live" | "demo">(config.mode);
  const [authMode, setAuthMode] = useState<AuthMode>(config.authMode === "cookie" ? "password" : config.authMode);
  const [targetUrl, setTargetUrl] = useState(config.targetUrl);
  const [username, setUsername] = useState(config.username);
  const [password, setPassword] = useState("");
  const [token, setToken] = useState(config.sessionToken);
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(config.mode);
    setAuthMode(config.authMode === "cookie" ? "password" : config.authMode);
    setTargetUrl(config.targetUrl);
    setUsername(config.username);
    setPassword(config.basicPassword || "");
    setToken(config.sessionToken);
    setError(null);
  }, [open, config]);

  const needsViteEnv = mode === "live" && proxyMeta.mode === "vite-dev" && !proxyMeta.configured;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "demo") {
      updateConnection({ mode: "demo" });
      pushToast({ tone: "info", title: "Switched to Demo Sandbox" });
      onClose();
      return;
    }

    const raw = targetUrl.trim().replace(/\/+$/, "");
    const cleanUrl = raw && !/^https?:\/\//i.test(raw) ? `https://${raw}` : raw;
    if (proxyMeta.dynamicAllowed && !proxyMeta.configured && !cleanUrl) {
      setError("Enter your VPS domain (e.g. hermes.yourdomain.com).");
      return;
    }
    if (needsViteEnv) {
      setError("Set HERMES_TARGET_URL in .env for `bun run dev`, or use `bun run serve`.");
      return;
    }

    setBusy(true);
    try {
      if (authMode === "password") {
        if (!username.trim() || !password) throw new Error("Username and password are required.");
        await loginWithPassword(username.trim(), password, "basic", { targetUrl: cleanUrl, useProxy: true });
        setPassword("");
      } else if (authMode === "http-basic") {
        updateConnection({ mode: "live", authMode: "http-basic", targetUrl: cleanUrl, username: username.trim(), basicPassword: password, useProxy: true }, { reconnect: true });
      } else {
        updateConnection({ mode: "live", authMode: "token", targetUrl: cleanUrl, sessionToken: token.trim(), useProxy: true }, { reconnect: true });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame open={open} onClose={onClose} title="Hermes Connection" subtitle="Connect to hermes serve on your VPS">
      <form onSubmit={submit} className="space-y-4 p-5">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-soft p-1">
          {(["live", "demo"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(null); }}
              className={clsx(
                "rounded-lg py-1.5 text-[12.5px] font-medium transition-all cursor-pointer",
                mode === m ? "bg-white text-ink shadow-xs" : "text-ink-muted hover:text-ink",
              )}
            >
              {m === "live" ? "Live VPS" : "Demo Sandbox"}
            </button>
          ))}
        </div>

        {mode === "demo" ? (
          <p className="rounded-xl border border-line bg-surface-muted p-3.5 text-[12.5px] text-ink-mid">
            Preview Bot Mode locally with animated <code className="font-mono">open-bot-avatar</code> states, streaming bubbles, and approval cards (try sending <span className="font-mono text-ink">restart caddy</span>).
          </p>
        ) : (
          <>
            {(!proxyMeta.configured || proxyMeta.dynamicAllowed) && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-dim">VPS URL</label>
                <input
                  type="text"
                  inputMode="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  placeholder={proxyMeta.targetHost || "hermes.yourdomain.com"}
                  className="h-9 w-full rounded-xl border border-line-strong bg-white px-3 font-mono text-[12.5px] focus:border-imsg-blue focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-soft p-1">
              {AUTH_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setAuthMode(t.id); setError(null); }}
                  className={clsx(
                    "rounded-lg py-1.5 text-xs font-medium cursor-pointer",
                    authMode === t.id ? "bg-white text-ink shadow-xs" : "text-ink-muted",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {authMode === "token" ? (
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={proxyMeta.hasToken ? "Configured via .env" : "HERMES_DASHBOARD_SESSION_TOKEN"}
                  className="h-9 w-full rounded-xl border border-line-strong pl-3 pr-9 font-mono text-[12.5px] focus:border-imsg-blue focus:outline-none"
                />
                <button type="button" onClick={() => setShowSecret((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint cursor-pointer">
                  {showSecret ? <EyeSlashIcon size={15} /> : <EyeIcon size={15} />}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink-dim">Username</label>
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin"
                    className="h-9 w-full rounded-xl border border-line-strong px-3 text-[13px] focus:border-imsg-blue focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-ink-dim">Password</label>
                  <div className="relative">
                    <input
                      type={showSecret ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-9 w-full rounded-xl border border-line-strong pl-3 pr-9 text-[13px] focus:border-imsg-blue focus:outline-none"
                    />
                    <button type="button" onClick={() => setShowSecret((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint cursor-pointer">
                      {showSecret ? <EyeSlashIcon size={15} /> : <EyeIcon size={15} />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {authMode === "password" && !authUser && (
              <ServeSetupHint domain={targetUrl || proxyMeta.targetHost || ""} username={username} />
            )}
          </>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <WarningCircleIcon size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line-soft pt-3.5">
          <div>
            {config.mode === "live" && authUser && (
              <Button type="button" variant="ghost" onClick={() => void logout()}>
                <SignOutIcon size={14} /> Sign out
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={busy}>
              {busy ? "Signing in…" : mode === "demo" ? "Use Demo" : "Sign in"}
            </Button>
          </div>
        </div>
      </form>
    </ModalFrame>
  );
}

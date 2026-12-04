import { useEffect, useRef, useState } from "react";
import { useHermes } from "@/context/HermesContext";

/**
 * The bot's SOUL.md, fetched lazily: nothing loads while `enabled` is false.
 * Once loaded for a bot it is kept, so closing and reopening does not refetch.
 * Bump `version` to force a reload (e.g. after the Persona tab saves).
 */
export function useBotSoul(botName: string | undefined, version = 0, enabled = true) {
  const { rest, authNeeded, proxyReady } = useHermes();
  const [content, setContent] = useState("");
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(false);
  /** `${bot}:${version}` of what `content` holds, so a reopen reuses it. */
  const loadedKey = useRef<string | null>(null);

  // Another bot: forget the old text right away.
  useEffect(() => {
    loadedKey.current = null;
    setContent("");
    setExists(false);
  }, [botName]);

  useEffect(() => {
    if (!enabled || !botName || !proxyReady || authNeeded) return;
    const key = `${botName}:${version}`;
    if (loadedKey.current === key) return;
    let alive = true;
    setLoading(true);
    rest
      .getSoul(botName)
      .then((r) => {
        if (!alive) return;
        loadedKey.current = key;
        setContent(r.content || "");
        setExists(r.exists);
      })
      .catch(() => {
        if (alive) {
          // Mark it settled anyway so the UI leaves the spinner; a version bump retries.
          loadedKey.current = key;
          setContent("");
          setExists(false);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [authNeeded, botName, enabled, proxyReady, rest, version]);

  /** True once `content` belongs to this bot and version (not just "not loading yet"). */
  const ready = loadedKey.current === `${botName}:${version}`;

  return { content, exists, loading: loading || (enabled && !ready), ready };
}

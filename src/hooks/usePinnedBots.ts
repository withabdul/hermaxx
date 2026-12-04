import { useCallback, useEffect, useState } from "react";

/** Pins are a client-side view preference; Hermes has no pin field on profiles. */
const STORAGE_KEY = "hermaxx.pinnedBots.v1";

/** Same limit as iMessage: a 3×3 grid. */
export const MAX_PINNED_BOTS = 9;

function readPins(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Pinned bot names, in pin order. Stored names that are not in the roster are
 * kept (the roster may still be loading), so callers filter against `bots`.
 */
export function usePinnedBots() {
  const [pinned, setPinned] = useState<string[]>(readPins);

  // Keep other tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setPinned(readPins());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const write = useCallback((next: string[]) => {
    setPinned(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const pin = useCallback(
    (name: string) => {
      const cur = readPins();
      if (cur.includes(name) || cur.length >= MAX_PINNED_BOTS) return;
      write([...cur, name]);
    },
    [write],
  );

  const unpin = useCallback(
    (name: string) => write(readPins().filter((n) => n !== name)),
    [write],
  );

  return { pinned, pin, unpin };
}
